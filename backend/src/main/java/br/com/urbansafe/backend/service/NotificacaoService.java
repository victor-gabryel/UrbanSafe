package br.com.urbansafe.backend.service;

import java.time.OffsetDateTime;
import java.util.List;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.urbansafe.backend.dto.NotificacaoResponse;
import br.com.urbansafe.backend.dto.PaginaResponse;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.security.UsuarioPrincipal;

/**
 * Notificações internas (aparecem no app). Cada notificação pertence a UM usuário e só ele a lê. A coluna
 * chave_dedup é UNIQUE: criar duas vezes o mesmo aviso é impossível, mesmo com duas instâncias do agendador.
 */
@Service
public class NotificacaoService {

    public static final String MARCADOR_PROXIMO_VENCIMENTO = "MARCADOR_PROXIMO_VENCIMENTO";
    public static final String MARCADOR_EXPIRADO = "MARCADOR_EXPIRADO";
    public static final String RENOVACAO_APROVADA = "RENOVACAO_APROVADA";
    public static final String RENOVACAO_REJEITADA = "RENOVACAO_REJEITADA";

    private final NamedParameterJdbcTemplate jdbc;

    public NotificacaoService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** @return true se criou; false se já existia uma notificação com a mesma chave. */
    @Transactional
    public boolean criarSeAusente(Integer usuarioId, String tipo, Integer ocorrenciaId, String titulo,
            String mensagem, String chaveDedup) {
        int linhas = jdbc.update("INSERT INTO notificacoes (usuario_id, tipo, ocorrencia_id, titulo, mensagem, chave_dedup)"
                + " VALUES (:u, :tipo, :o, :titulo, :msg, :chave) ON CONFLICT (chave_dedup) DO NOTHING",
                new MapSqlParameterSource()
                        .addValue("u", usuarioId)
                        .addValue("tipo", tipo)
                        .addValue("o", ocorrenciaId)
                        .addValue("titulo", titulo)
                        .addValue("msg", mensagem)
                        .addValue("chave", chaveDedup));
        return linhas > 0;
    }

    @Transactional(readOnly = true)
    public PaginaResponse<NotificacaoResponse> listar(UsuarioPrincipal principal, boolean apenasNaoLidas, int pagina,
            int limite) {
        if (pagina < 1) {
            throw ApiException.badRequest("O parâmetro page deve ser maior ou igual a 1.");
        }
        if (limite < 1 || limite > 100) {
            throw ApiException.badRequest("O parâmetro limit deve estar entre 1 e 100.");
        }
        String filtro = apenasNaoLidas ? " AND lida_em IS NULL" : "";
        var p = new MapSqlParameterSource().addValue("u", principal.id()).addValue("limite", limite)
                .addValue("desloc", (long) (pagina - 1) * limite);
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM notificacoes WHERE usuario_id = :u" + filtro, p,
                Long.class);
        List<NotificacaoResponse> itens = jdbc.query(
                "SELECT id, tipo, ocorrencia_id, titulo, mensagem, criada_em, lida_em FROM notificacoes"
                        + " WHERE usuario_id = :u" + filtro
                        + " ORDER BY criada_em DESC, id DESC LIMIT :limite OFFSET :desloc",
                p, (rs, n) -> new NotificacaoResponse(rs.getInt("id"), rs.getString("tipo"),
                        (Integer) rs.getObject("ocorrencia_id"), rs.getString("titulo"), rs.getString("mensagem"),
                        rs.getObject("criada_em", OffsetDateTime.class), rs.getObject("lida_em") != null));
        return PaginaResponse.de(itens, pagina, limite, total == null ? 0 : total);
    }

    @Transactional(readOnly = true)
    public long contarNaoLidas(UsuarioPrincipal principal) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM notificacoes WHERE usuario_id = :u AND lida_em IS NULL",
                new MapSqlParameterSource("u", principal.id()), Long.class);
        return n == null ? 0 : n;
    }

    @Transactional
    public void marcarLida(UsuarioPrincipal principal, Integer id) {
        int linhas = jdbc.update("UPDATE notificacoes SET lida_em = COALESCE(lida_em, CURRENT_TIMESTAMP)"
                + " WHERE id = :id AND usuario_id = :u",
                new MapSqlParameterSource().addValue("id", id).addValue("u", principal.id()));
        if (linhas == 0) {
            // Notificação de outro usuário é indistinguível de inexistente.
            throw ApiException.notFound("Notificação não encontrada.");
        }
    }

    @Transactional
    public int marcarTodasLidas(UsuarioPrincipal principal) {
        return jdbc.update("UPDATE notificacoes SET lida_em = CURRENT_TIMESTAMP WHERE usuario_id = :u AND lida_em IS NULL",
                new MapSqlParameterSource("u", principal.id()));
    }
}
