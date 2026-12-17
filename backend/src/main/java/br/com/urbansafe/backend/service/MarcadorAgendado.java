package br.com.urbansafe.backend.service;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.urbansafe.backend.entity.AcaoHistorico;
import br.com.urbansafe.backend.entity.StatusOcorrencia;

/**
 * Rotina periódica dos marcadores. Ela NUNCA renova nada. Faz apenas duas coisas:
 * <ol>
 * <li>AVISAR o autor quando o marcador entra na janela de renovação (últimos 25% do ciclo, em dias inteiros),
 * uma única vez por vencimento (chave de deduplicação) e somente se não houver pedido pendente;</li>
 * <li>REGISTRAR no histórico o marcador que expirou e avisar o autor, também uma única vez.</li>
 * </ol>
 * A visibilidade no mapa não depende desta rotina: as consultas comparam marcador_expira_em com a hora atual,
 * então uma falha aqui nunca mantém marcador vencido no mapa.
 */
@Component
public class MarcadorAgendado {

    private static final Logger log = LoggerFactory.getLogger(MarcadorAgendado.class);
    private static final ZoneId FUSO = ZoneId.of("America/Recife");
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final int LOTE = 500;

    private record Candidato(int id, int usuarioId, String titulo, String endereco, double latitude,
            double longitude, OffsetDateTime expiraEm, int totalRenovacoes, int maxRenovacoes) {
    }

    private final NamedParameterJdbcTemplate jdbc;
    private final NotificacaoService notificacoes;
    private final HistoricoService historico;

    public MarcadorAgendado(NamedParameterJdbcTemplate jdbc, NotificacaoService notificacoes,
            HistoricoService historico) {
        this.jdbc = jdbc;
        this.notificacoes = notificacoes;
        this.historico = historico;
    }

    @Scheduled(cron = "${app.marcadores.rotina-cron:0 */15 * * * *}")
    public void executar() {
        try {
            int avisos = avisarProximosDoVencimento();
            int expirados = registrarExpirados();
            if (avisos > 0 || expirados > 0) {
                log.info("Marcadores: {} aviso(s) de vencimento e {} expiração(ões) registrada(s).", avisos, expirados);
            }
        } catch (RuntimeException e) {
            log.error("Falha na rotina de marcadores (será repetida no próximo ciclo).", e);
        }
    }

    @Transactional
    public int avisarProximosDoVencimento() {
        String sql = "SELECT o.id, o.usuario_id, o.titulo, o.endereco, o.latitude, o.longitude, o.marcador_expira_em,"
                + " o.total_renovacoes, t.max_renovacoes FROM ocorrencias o"
                + " JOIN tipos_ocorrencia t ON t.id = o.tipo_ocorrencia_id"
                + " WHERE o.status = CAST('PUBLICADA' AS status_ocorrencia) AND o.removido_em IS NULL"
                + " AND o.excluida_em IS NULL AND o.marcador_expira_em > CURRENT_TIMESTAMP"
                + " AND o.marcador_expira_em <= CURRENT_TIMESTAMP + make_interval(days => GREATEST(1, CAST(CEIL(0.25 *"
                + "   CASE WHEN o.total_renovacoes = 0 THEN t.duracao_marcador_dias ELSE t.extensao_renovacao_dias END)"
                + "   AS integer)))"
                + " AND NOT EXISTS (SELECT 1 FROM solicitacoes_marcador s WHERE s.ocorrencia_id = o.id"
                + "   AND s.tipo = 'RENOVACAO' AND s.status = 'PENDENTE')"
                + " ORDER BY o.marcador_expira_em LIMIT " + LOTE;
        int criados = 0;
        for (Candidato c : candidatos(sql)) {
            String regiao = regiao(c);
            String orientacao = c.totalRenovacoes() >= c.maxRenovacoes()
                    ? "O limite de renovações deste tipo foi atingido: se a situação persistir, faça um novo registro."
                    : "Para mantê-lo, envie uma nova mídia ou registre uma nova confirmação da situação da região.";
            String msg = "O marcador de \"" + c.titulo() + "\" (" + regiao + ") está próximo do vencimento: vence em "
                    + c.expiraEm().atZoneSameInstant(FUSO).format(DATA) + ". É necessária uma nova confirmação da "
                    + "situação da região. " + orientacao;
            String chave = "VENC:" + c.id() + ":" + c.expiraEm().toEpochSecond();
            if (notificacoes.criarSeAusente(c.usuarioId(), NotificacaoService.MARCADOR_PROXIMO_VENCIMENTO, c.id(),
                    "Marcador próximo do vencimento", msg, chave)) {
                criados++;
            }
        }
        return criados;
    }

    @Transactional
    public int registrarExpirados() {
        String sql = "SELECT o.id, o.usuario_id, o.titulo, o.endereco, o.latitude, o.longitude, o.marcador_expira_em,"
                + " o.total_renovacoes, t.max_renovacoes FROM ocorrencias o"
                + " JOIN tipos_ocorrencia t ON t.id = o.tipo_ocorrencia_id"
                + " WHERE o.status = CAST('PUBLICADA' AS status_ocorrencia) AND o.removido_em IS NULL"
                + " AND o.excluida_em IS NULL AND o.marcador_expira_em <= CURRENT_TIMESTAMP"
                + " AND NOT EXISTS (SELECT 1 FROM historico_ocorrencia h WHERE h.ocorrencia_id = o.id"
                + "   AND h.acao = 'MARCADOR_EXPIRADO' AND h.data_evento >= o.marcador_expira_em)"
                + " ORDER BY o.marcador_expira_em LIMIT " + LOTE;
        int n = 0;
        for (Candidato c : candidatos(sql)) {
            historico.registrar(c.id(), null, AcaoHistorico.MARCADOR_EXPIRADO, StatusOcorrencia.PUBLICADA,
                    StatusOcorrencia.PUBLICADA, "Marcador expirado em " + c.expiraEm().atZoneSameInstant(FUSO)
                            .format(DATA) + " sem nova confirmação. O relato segue PUBLICADO, sem marcador ativo.");
            notificacoes.criarSeAusente(c.usuarioId(), NotificacaoService.MARCADOR_EXPIRADO, c.id(),
                    "Marcador expirado", "O marcador de \"" + c.titulo() + "\" (" + regiao(c) + ") expirou e deixou "
                            + "de aparecer no mapa. Para manter a região sinalizada, registre uma nova ocorrência "
                            + "confirmando a situação.",
                    "EXP:" + c.id() + ":" + c.expiraEm().toEpochSecond());
            n++;
        }
        return n;
    }

    private List<Candidato> candidatos(String sql) {
        return jdbc.query(sql, new MapSqlParameterSource(), (rs, i) -> new Candidato(rs.getInt("id"),
                rs.getInt("usuario_id"), rs.getString("titulo"), rs.getString("endereco"),
                rs.getBigDecimal("latitude").doubleValue(), rs.getBigDecimal("longitude").doubleValue(),
                rs.getObject("marcador_expira_em", OffsetDateTime.class), rs.getInt("total_renovacoes"),
                rs.getInt("max_renovacoes")));
    }

    /** Região descrita sem expor mais do que o autor já informou (endereço, ou coordenadas aproximadas). */
    static String regiao(Candidato c) {
        if (c.endereco() != null && !c.endereco().isBlank()) {
            return c.endereco().trim();
        }
        return String.format(java.util.Locale.ROOT, "região próxima a %.3f, %.3f", c.latitude(), c.longitude());
    }
}
