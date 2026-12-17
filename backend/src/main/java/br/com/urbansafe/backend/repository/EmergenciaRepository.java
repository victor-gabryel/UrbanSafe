package br.com.urbansafe.backend.repository;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

/** Persistência dos chamados de emergência, da configuração da palavra secreta e do histórico (somente acréscimo). */
@Repository
public class EmergenciaRepository {

    public record Configuracao(Integer id, Integer usuarioId, String palavraChave, boolean ativo,
            OffsetDateTime dataAtualizacao) {
    }

    public record Chamado(Integer id, Integer usuarioId, BigDecimal latitude, BigDecimal longitude,
            BigDecimal precisao, OffsetDateTime dataAcionamento, String status, String descricao,
            Integer tipoOcorrenciaId, OffsetDateTime dataAtualizacao, Integer ocorrenciaId,
            OffsetDateTime marcadorExpiraEm) {
    }

    private static final String SELECT_CHAMADO = "SELECT c.id, c.usuario_id, c.latitude, c.longitude, c.precisao_localizacao,"
            + " c.data_acionamento, c.status, c.descricao, c.tipo_ocorrencia_id, c.data_atualizacao,"
            + " o.id AS ocorrencia_id, o.marcador_expira_em FROM chamados_emergencia c"
            + " LEFT JOIN ocorrencias o ON o.chamado_id = c.id ";

    private static final RowMapper<Chamado> CHAMADO = (rs, n) -> new Chamado(rs.getInt("id"),
            (Integer) rs.getObject("usuario_id"), rs.getBigDecimal("latitude"), rs.getBigDecimal("longitude"),
            rs.getBigDecimal("precisao_localizacao"), rs.getObject("data_acionamento", OffsetDateTime.class),
            rs.getString("status"), rs.getString("descricao"), (Integer) rs.getObject("tipo_ocorrencia_id"),
            rs.getObject("data_atualizacao", OffsetDateTime.class), (Integer) rs.getObject("ocorrencia_id"),
            rs.getObject("marcador_expira_em", OffsetDateTime.class));

    private final NamedParameterJdbcTemplate jdbc;

    public EmergenciaRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Configuracao> configuracao(Integer usuarioId) {
        return jdbc.query("SELECT id, usuario_id, palavra_chave, ativo, data_atualizacao FROM configuracoes_emergencia"
                + " WHERE usuario_id = :u", new MapSqlParameterSource("u", usuarioId),
                (rs, n) -> new Configuracao(rs.getInt("id"), rs.getInt("usuario_id"), rs.getString("palavra_chave"),
                        rs.getBoolean("ativo"), rs.getObject("data_atualizacao", OffsetDateTime.class)))
                .stream().findFirst();
    }

    public void salvarConfiguracao(Integer usuarioId, String palavraChave, boolean ativo) {
        jdbc.update("INSERT INTO configuracoes_emergencia (usuario_id, palavra_chave, ativo, data_atualizacao)"
                + " VALUES (:u, :p, :a, CURRENT_TIMESTAMP) ON CONFLICT (usuario_id) DO UPDATE SET"
                + " palavra_chave = EXCLUDED.palavra_chave, ativo = EXCLUDED.ativo, data_atualizacao = CURRENT_TIMESTAMP",
                new MapSqlParameterSource().addValue("u", usuarioId).addValue("p", palavraChave).addValue("a", ativo));
    }

    public int inserirChamado(Integer usuarioId, BigDecimal lat, BigDecimal lon, BigDecimal precisao,
            Integer palavraChaveId) {
        var keys = new GeneratedKeyHolder();
        jdbc.update("INSERT INTO chamados_emergencia (usuario_id, latitude, longitude, precisao_localizacao,"
                + " palavra_chave_id, status) VALUES (:u, :lat, :lon, :prec, :pk, 'ACIONADA')",
                new MapSqlParameterSource().addValue("u", usuarioId).addValue("lat", lat).addValue("lon", lon)
                        .addValue("prec", precisao).addValue("pk", palavraChaveId),
                keys, new String[] { "id" });
        return keys.getKey().intValue();
    }

    public void atualizarStatus(Integer chamadoId, String status) {
        jdbc.update("UPDATE chamados_emergencia SET status = :s, data_atualizacao = CURRENT_TIMESTAMP WHERE id = :id",
                new MapSqlParameterSource().addValue("s", status).addValue("id", chamadoId));
    }

    public void complementar(Integer chamadoId, Integer tipoId, String descricao) {
        jdbc.update("UPDATE chamados_emergencia SET tipo_ocorrencia_id = COALESCE(:t, tipo_ocorrencia_id),"
                + " descricao = COALESCE(:d, descricao), data_atualizacao = CURRENT_TIMESTAMP WHERE id = :id",
                new MapSqlParameterSource().addValue("t", tipoId).addValue("d", descricao).addValue("id", chamadoId));
    }

    public void registrarHistorico(Integer chamadoId, Integer usuarioId, String anterior, String novo,
            String descricao) {
        jdbc.update("INSERT INTO historico_emergencia (chamado_id, usuario_id, status_anterior, status_novo, descricao)"
                + " VALUES (:c, :u, :a, :n, :d)",
                new MapSqlParameterSource().addValue("c", chamadoId).addValue("u", usuarioId)
                        .addValue("a", anterior).addValue("n", novo).addValue("d", descricao));
    }

    public Optional<Chamado> buscar(Integer id) {
        return jdbc.query(SELECT_CHAMADO + "WHERE c.id = :id", new MapSqlParameterSource("id", id), CHAMADO).stream()
                .findFirst();
    }

    public List<Chamado> doUsuario(Integer usuarioId, int limite) {
        return jdbc.query(SELECT_CHAMADO + "WHERE c.usuario_id = :u ORDER BY c.data_acionamento DESC, c.id DESC LIMIT :l",
                new MapSqlParameterSource().addValue("u", usuarioId).addValue("l", limite), CHAMADO);
    }

    /** Acionamentos do usuário desde {@code desde} (limite anti-falso-acionamento). */
    public long contarDesde(Integer usuarioId, OffsetDateTime desde) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM chamados_emergencia WHERE usuario_id = :u"
                + " AND data_acionamento >= :d", new MapSqlParameterSource().addValue("u", usuarioId)
                        .addValue("d", desde), Long.class);
        return n == null ? 0 : n;
    }

    /** Chamado aberto (ACIONADA/RECEBIDA) do usuário acionado depois de {@code desde}: evita duplicar a denúncia. */
    public Optional<Chamado> abertoDesde(Integer usuarioId, OffsetDateTime desde) {
        return jdbc.query(SELECT_CHAMADO + "WHERE c.usuario_id = :u AND c.status IN ('ACIONADA', 'RECEBIDA')"
                + " AND c.data_acionamento >= :d ORDER BY c.data_acionamento DESC LIMIT 1",
                new MapSqlParameterSource().addValue("u", usuarioId).addValue("d", desde), CHAMADO).stream()
                .findFirst();
    }
}
