package br.com.urbansafe.backend.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import br.com.urbansafe.backend.dto.FiltroOcorrencia;
import br.com.urbansafe.backend.dto.MapaOcorrenciaResponse;
import br.com.urbansafe.backend.dto.OcorrenciaResponse;
import br.com.urbansafe.backend.dto.PontoCalorResponse;
import br.com.urbansafe.backend.entity.Relevancia;
import br.com.urbansafe.backend.entity.StatusOcorrencia;
import br.com.urbansafe.backend.util.BoundingBox;
import br.com.urbansafe.backend.util.MarcadorPrazo;

/**
 * Consultas de leitura que dependem do PostGIS. Todo filtro espacial é
 * executado NO BANCO
 * (ST_Intersects + ST_MakeEnvelope sobre a coluna geography indexada por GiST);
 * nada é filtrado em Java.
 *
 * <p>
 * Compatibilidade geography/geometry: o envelope é criado como geometry (SRID
 * 4326) e convertido
 * explicitamente com CAST(... AS geography) para que o operador de interseção
 * use o índice GiST de
 * {@code ocorrencias.localizacao}. A agregação do mapa de calor converte para
 * geometry explicitamente
 * apenas para usar ST_SnapToGrid.
 */
@Repository
public class OcorrenciaConsultaRepository {

    /**
     * Quem consulta e em qual contexto.
     *
     * @param mapa true nas rotas /api/mapa/**: dados públicos, só PUBLICADA (a
     *             equipe pode escolher outro status)
     */
    public record Escopo(Integer visualizadorId, boolean equipe, boolean mapa) {
    }

    private static final String ORIGEM = " FROM ocorrencias o JOIN tipos_ocorrencia t ON t.id = o.tipo_ocorrencia_id ";

    private final NamedParameterJdbcTemplate jdbc;

    public OcorrenciaConsultaRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<OcorrenciaResponse> listar(FiltroOcorrencia filtro, Escopo escopo, int limite, long deslocamento) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        String where = condicoes(filtro, escopo, p, true);
        p.addValue("limite", limite);
        p.addValue("deslocamento", deslocamento);

        String sql = "SELECT o.id, o.usuario_id, o.tipo_ocorrencia_id, t.nome AS tipo_nome, t.categoria AS tipo_categoria,"
                + " o.titulo, o.descricao, o.latitude, o.longitude, o.endereco, o.data_ocorrencia,"
                + " o.data_cadastro, o.data_atualizacao, o.status, o.relevancia, o.anonimato,"
                + " o.marcador_expira_em, o.removido_em, o.total_renovacoes, t.duracao_marcador_dias,"
                + " t.extensao_renovacao_dias, t.max_renovacoes"
                + ORIGEM + "WHERE " + where
                + " ORDER BY o.data_cadastro DESC, o.id DESC LIMIT :limite OFFSET :deslocamento";

        return jdbc.query(sql, p, mapeadorOcorrencia(escopo));
    }

    public long contar(FiltroOcorrencia filtro, Escopo escopo) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        String where = condicoes(filtro, escopo, p, true);
        Long total = jdbc.queryForObject("SELECT COUNT(*)" + ORIGEM + "WHERE " + where, p, Long.class);
        return total == null ? 0L : total;
    }

    public List<MapaOcorrenciaResponse> marcadores(FiltroOcorrencia filtro, Escopo escopo, int limite) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        String where = condicoes(filtro, escopo, p, true);
        p.addValue("limite", limite);

        String sql = "SELECT o.id, o.tipo_ocorrencia_id, t.nome AS tipo_nome, o.titulo, o.latitude, o.longitude,"
                + " o.status, o.relevancia, o.data_ocorrencia, o.marcador_expira_em, o.removido_em,"
                + " o.total_renovacoes, o.modalidade, t.duracao_marcador_dias, t.extensao_renovacao_dias"
                + ORIGEM + "WHERE " + where
                + " ORDER BY COALESCE(o.data_ocorrencia, o.data_cadastro) DESC, o.id DESC LIMIT :limite";

        return jdbc.query(sql, p, (rs, n) -> new MapaOcorrenciaResponse(
                rs.getInt("id"),
                rs.getInt("tipo_ocorrencia_id"),
                rs.getString("tipo_nome"),
                rs.getString("titulo"),
                rs.getBigDecimal("latitude"),
                rs.getBigDecimal("longitude"),
                StatusOcorrencia.valueOf(rs.getString("status")),
                Relevancia.valueOf(rs.getString("relevancia")),
                rs.getObject("data_ocorrencia", OffsetDateTime.class),
                rs.getObject("marcador_expira_em", OffsetDateTime.class),
                situacao(rs),
                rs.getString("modalidade")));
    }

    /** Situação do marcador calculada na consulta (sem coluna própria, escopo 16.2.3). */
    private static String situacao(ResultSet rs) throws SQLException {
        int ciclo = MarcadorPrazo.cicloDias(rs.getInt("total_renovacoes"), rs.getInt("duracao_marcador_dias"),
                rs.getInt("extensao_renovacao_dias"));
        return MarcadorPrazo.situacao(StatusOcorrencia.PUBLICADA.name().equals(rs.getString("status")),
                rs.getObject("removido_em") != null, rs.getObject("marcador_expira_em", OffsetDateTime.class),
                OffsetDateTime.now(java.time.ZoneOffset.UTC), ciclo).name();
    }

    /**
     * Agrega por célula de grade (ST_SnapToGrid). Retorna no máximo {@code limite}
     * células, as mais densas primeiro.
     */
    public List<PontoCalorResponse> calor(FiltroOcorrencia filtro, Escopo escopo, double celulaGraus, int limite) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        String where = condicoes(filtro, escopo, p, false);
        p.addValue("celula", celulaGraus);
        p.addValue("limite", limite);

        String sql = "SELECT ST_Y(c.centro) AS lat, ST_X(c.centro) AS lon, c.qtd FROM ("
                + " SELECT ST_SnapToGrid(CAST(o.localizacao AS geometry), :celula) AS centro, COUNT(*) AS qtd"
                + ORIGEM + "WHERE " + where
                + " GROUP BY 1) c"
                + " ORDER BY c.qtd DESC, lat, lon LIMIT :limite";

        // A intensidade (0-1) é calculada pelo serviço, que conhece o maior valor
        // retornado.
        return jdbc.query(sql, p, (rs, n) -> new PontoCalorResponse(
                rs.getDouble("lat"), rs.getDouble("lon"), rs.getLong("qtd"), 0.0));
    }

    /**
     * Ocorrência PUBLICADA próxima de um percurso, usada no indicador de exposição das rotas.
     *
     * @param distanciaMetros distância mínima entre a ocorrência e a linha do percurso
     */
    public record OcorrenciaProxima(Relevancia relevancia, OffsetDateTime dataReferencia, OffsetDateTime atualizadaEm,
            double distanciaMetros) {
    }

    /**
     * Ocorrências publicadas (não excluídas) a até {@code raioMetros} do percurso e com data de referência
     * a partir de {@code desde}. O filtro roda no banco (ST_DWithin sobre geography com índice GiST). As mais
     * próximas vêm primeiro e o resultado é limitado a {@code limite} linhas.
     *
     * @param linhaGeoJson geometria LineString em GeoJSON (coordenadas [longitude, latitude])
     */
    public List<OcorrenciaProxima> proximasDoPercurso(String linhaGeoJson, double raioMetros, OffsetDateTime desde,
            int limite) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        p.addValue("linha", linhaGeoJson);
        p.addValue("raio", raioMetros);
        p.addValue("desde", desde);
        p.addValue("limite", limite);

        String sql = "SELECT o.relevancia, COALESCE(o.data_ocorrencia, o.data_cadastro) AS data_referencia,"
                + " o.data_atualizacao, ST_Distance(o.localizacao, r.g) AS distancia"
                + " FROM ocorrencias o"
                + " CROSS JOIN (SELECT CAST(ST_SetSRID(ST_GeomFromGeoJSON(CAST(:linha AS text)), 4326) AS geography) AS g) r"
                + " WHERE o.excluida_em IS NULL AND o.removido_em IS NULL"
                + " AND o.status = CAST('PUBLICADA' AS status_ocorrencia)"
                + " AND COALESCE(o.data_ocorrencia, o.data_cadastro) >= :desde"
                + " AND ST_DWithin(o.localizacao, r.g, :raio)"
                + " ORDER BY distancia ASC LIMIT :limite";

        return jdbc.query(sql, p, (rs, n) -> new OcorrenciaProxima(
                Relevancia.valueOf(rs.getString("relevancia")),
                rs.getObject("data_referencia", OffsetDateTime.class),
                rs.getObject("data_atualizacao", OffsetDateTime.class),
                rs.getDouble("distancia")));
    }

    /** Data da última atualização de uma ocorrência publicada, ou null se não houver nenhuma. */
    public OffsetDateTime ultimaAtualizacaoPublicada() {
        return jdbc.queryForObject(
                "SELECT MAX(data_atualizacao) FROM ocorrencias WHERE excluida_em IS NULL"
                        + " AND status = CAST('PUBLICADA' AS status_ocorrencia)",
                new MapSqlParameterSource(), OffsetDateTime.class);
    }

    // ---------------------------------------------------------------------------------------------

    /**
     * @param apenasAtivos aplica a regra de visibilidade do marcador (escopo 16.2.1): relato PUBLICADO só aparece com
     *                     marcador não removido e com prazo vigente, a menos que o filtro de período seja informado
     *                     (aí os expirados entram, identificados pela situação) ou que a consulta seja "minhas".
     *                     O mapa de calor passa false: expirados seguem compondo-o com peso temporal, mas
     *                     marcadores removidos pelo autor nunca entram.
     */
    private String condicoes(FiltroOcorrencia f, Escopo e, MapSqlParameterSource p, boolean apenasAtivos) {
        List<String> c = new ArrayList<>();
        c.add("o.excluida_em IS NULL");
        boolean propriasDoAutor = f.apenasMinhas() && !e.mapa();
        if (!propriasDoAutor && !(e.equipe() && !e.mapa())) {
            // Marcador removido pelo autor nunca é público (equipe fora do mapa continua vendo para moderar).
            c.add("o.removido_em IS NULL");
        }
        boolean periodoExplicito = f.dataInicio() != null || f.dataFim() != null;
        if (apenasAtivos && !propriasDoAutor && !(e.equipe() && !e.mapa()) && !periodoExplicito) {
            c.add("(o.status <> CAST('PUBLICADA' AS status_ocorrencia) OR o.marcador_expira_em > CURRENT_TIMESTAMP)");
        }

        if (e.mapa()) {
            // Mapa público: somente PUBLICADA; GESTOR/ADMINISTRADOR podem pedir outro
            // status explicitamente.
            StatusOcorrencia alvo = (e.equipe() && f.status() != null) ? f.status() : StatusOcorrencia.PUBLICADA;
            c.add("o.status = CAST(:status AS status_ocorrencia)");
            p.addValue("status", alvo.name());
        } else {
            if (!e.equipe() && e.visualizadorId() == null) {
                // Visitante anônimo: somente relatos publicados.
                c.add("o.status = CAST('PUBLICADA' AS status_ocorrencia)");
            } else if (!e.equipe()) {
                // Usuário comum: relatos publicados + os próprios (em qualquer status).
                c.add("(o.status = CAST('PUBLICADA' AS status_ocorrencia) OR o.usuario_id = :visualizadorId)");
                p.addValue("visualizadorId", e.visualizadorId());
            }
            if (f.status() != null) {
                c.add("o.status = CAST(:status AS status_ocorrencia)");
                p.addValue("status", f.status().name());
            }
            if (f.apenasMinhas()) {
                c.add("o.usuario_id = :minhasId");
                p.addValue("minhasId", e.visualizadorId());
            }
        }

        if (f.tipoId() != null) {
            c.add("o.tipo_ocorrencia_id = :tipoId");
            p.addValue("tipoId", f.tipoId());
        }
        if (f.dataInicio() != null) {
            c.add("COALESCE(o.data_ocorrencia, o.data_cadastro) >= :dataInicio");
            p.addValue("dataInicio", f.dataInicio());
        }
        if (f.dataFim() != null) {
            c.add("COALESCE(o.data_ocorrencia, o.data_cadastro) <= :dataFim");
            p.addValue("dataFim", f.dataFim());
        }
        if (f.bbox() != null) {
            BoundingBox b = f.bbox();
            c.add("ST_Intersects(o.localizacao, CAST(ST_MakeEnvelope(:minLon, :minLat, :maxLon, :maxLat, 4326) AS geography))");
            p.addValue("minLon", b.minLon());
            p.addValue("minLat", b.minLat());
            p.addValue("maxLon", b.maxLon());
            p.addValue("maxLat", b.maxLat());
        }
        return String.join(" AND ", c);
    }

    private RowMapper<OcorrenciaResponse> mapeadorOcorrencia(Escopo escopo) {
        return (ResultSet rs, int n) -> mapear(rs, escopo);
    }

    private OcorrenciaResponse mapear(ResultSet rs, Escopo escopo) throws SQLException {
        int autor = rs.getInt("usuario_id");
        boolean mostrarAutor = escopo.equipe()
                || (escopo.visualizadorId() != null && escopo.visualizadorId() == autor);

        return new OcorrenciaResponse(
                rs.getInt("id"),
                new OcorrenciaResponse.TipoResumo(
                        rs.getInt("tipo_ocorrencia_id"), rs.getString("tipo_nome"), rs.getString("tipo_categoria")),
                rs.getString("titulo"),
                rs.getString("descricao"),
                rs.getBigDecimal("latitude"),
                rs.getBigDecimal("longitude"),
                rs.getString("endereco"),
                rs.getObject("data_ocorrencia", OffsetDateTime.class),
                rs.getObject("data_cadastro", OffsetDateTime.class),
                rs.getObject("data_atualizacao", OffsetDateTime.class),
                StatusOcorrencia.valueOf(rs.getString("status")),
                Relevancia.valueOf(rs.getString("relevancia")),
                rs.getBoolean("anonimato"),
                mostrarAutor ? autor : null,
                rs.getObject("marcador_expira_em", OffsetDateTime.class),
                situacao(rs),
                rs.getInt("total_renovacoes"),
                rs.getInt("max_renovacoes"));
    }
}
