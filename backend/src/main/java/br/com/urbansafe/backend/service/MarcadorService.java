package br.com.urbansafe.backend.service;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.urbansafe.backend.dto.DecidirRenovacaoRequest;
import br.com.urbansafe.backend.dto.OcorrenciaResponse;
import br.com.urbansafe.backend.dto.PaginaResponse;
import br.com.urbansafe.backend.dto.ReativarMarcadorRequest;
import br.com.urbansafe.backend.dto.RenovacaoResponse;
import br.com.urbansafe.backend.dto.RenovarMarcadorRequest;
import br.com.urbansafe.backend.entity.AcaoHistorico;
import br.com.urbansafe.backend.entity.MidiaOcorrencia;
import br.com.urbansafe.backend.entity.Ocorrencia;
import br.com.urbansafe.backend.entity.SolicitacaoMarcador;
import br.com.urbansafe.backend.entity.StatusOcorrencia;
import br.com.urbansafe.backend.entity.StatusSolicitacao;
import br.com.urbansafe.backend.entity.TipoOcorrencia;
import br.com.urbansafe.backend.entity.TipoSolicitacao;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.repository.MidiaOcorrenciaRepository;
import br.com.urbansafe.backend.repository.OcorrenciaRepository;
import br.com.urbansafe.backend.repository.SolicitacaoMarcadorRepository;
import br.com.urbansafe.backend.security.UsuarioPrincipal;
import br.com.urbansafe.backend.util.Geografia;
import br.com.urbansafe.backend.util.MarcadorPrazo;

/**
 * Ciclo de vida do marcador (escopo 16.2). Princípios:
 * <ul>
 * <li>NENHUMA renovação automática: o prazo só avança quando um moderador aprova um pedido do autor que traga
 * NOVA evidência (mídia enviada como evidência ou nova ocorrência próxima), ou por reativação excepcional,
 * justificada e registrada no histórico.</li>
 * <li>Nada é apagado: pedidos, decisões e eventos ficam em solicitacoes_marcador e historico_ocorrencia.</li>
 * <li>Todas as permissões são verificadas aqui, no back-end.</li>
 * </ul>
 */
@Service
public class MarcadorService {

    private static final ZoneId FUSO = ZoneId.of("America/Recife");
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final OcorrenciaRepository ocorrenciaRepository;
    private final OcorrenciaAcesso acesso;
    private final SolicitacaoMarcadorRepository solicitacaoRepository;
    private final MidiaOcorrenciaRepository midiaRepository;
    private final HistoricoService historico;
    private final NotificacaoService notificacoes;
    private final OcorrenciaService ocorrenciaService;
    private final double raioEvidenciaMetros;

    public MarcadorService(OcorrenciaRepository ocorrenciaRepository, OcorrenciaAcesso acesso,
            SolicitacaoMarcadorRepository solicitacaoRepository, MidiaOcorrenciaRepository midiaRepository,
            HistoricoService historico, NotificacaoService notificacoes, OcorrenciaService ocorrenciaService,
            @Value("${app.marcadores.raio-evidencia-metros:200}") double raioEvidenciaMetros) {
        this.ocorrenciaRepository = ocorrenciaRepository;
        this.acesso = acesso;
        this.solicitacaoRepository = solicitacaoRepository;
        this.midiaRepository = midiaRepository;
        this.historico = historico;
        this.notificacoes = notificacoes;
        this.ocorrenciaService = ocorrenciaService;
        this.raioEvidenciaMetros = raioEvidenciaMetros;
    }

    // ---------------------------------------------------------------------------------------------
    // Autor: pedir renovação com nova evidência
    // ---------------------------------------------------------------------------------------------

    @Transactional
    public RenovacaoResponse solicitarRenovacao(UsuarioPrincipal principal, Integer ocorrenciaId,
            RenovarMarcadorRequest request) {
        Ocorrencia o = acesso.carregarVisivel(principal, ocorrenciaId);
        if (!acesso.ehAutor(principal, o)) {
            throw ApiException.forbidden("Somente o autor do registro pode solicitar a renovação do marcador.");
        }
        if (o.getStatus() != StatusOcorrencia.PUBLICADA || o.isMarcadorRemovido()) {
            throw ApiException.conflict("Só é possível renovar o marcador de uma ocorrência PUBLICADA e não removida.");
        }

        OffsetDateTime agora = OffsetDateTime.now(ZoneOffset.UTC);
        TipoOcorrencia tipo = o.getTipo();
        OffsetDateTime prazo = o.getMarcadorExpiraEm();
        if (MarcadorPrazo.expirado(prazo, agora)) {
            throw ApiException.conflict("O marcador já venceu e não é renovado automaticamente. Registre uma nova "
                    + "ocorrência confirmando a situação ou peça a reativação a um moderador.");
        }
        int ciclo = MarcadorPrazo.cicloDias(o.getTotalRenovacoes(), tipo.getDuracaoMarcadorDias(),
                tipo.getExtensaoRenovacaoDias());
        if (!MarcadorPrazo.emJanela(prazo, agora, ciclo)) {
            throw ApiException.conflict("A renovação só pode ser solicitada nos últimos "
                    + MarcadorPrazo.diasJanela(ciclo) + " dia(s) de validade (a partir de "
                    + prazo.minusDays(MarcadorPrazo.diasJanela(ciclo)).atZoneSameInstant(FUSO).format(DATA) + ").");
        }
        if (MarcadorPrazo.limiteAtingido(o.getTotalRenovacoes(), tipo.getMaxRenovacoes())) {
            throw ApiException.conflict("O limite de " + tipo.getMaxRenovacoes()
                    + " renovação(ões) deste tipo foi atingido. Se a situação persistir, faça um novo registro.");
        }
        if (solicitacaoRepository.existsByOcorrenciaIdAndTipoAndStatus(ocorrenciaId, TipoSolicitacao.RENOVACAO,
                StatusSolicitacao.PENDENTE)) {
            throw ApiException.conflict("Já existe uma solicitação de renovação aguardando decisão do moderador.");
        }

        Set<Integer> midiaIds = request.midiaIds() == null ? Set.of() : new LinkedHashSet<>(request.midiaIds());
        Integer evidenciaOcorrencia = request.ocorrenciaEvidenciaId();
        if (midiaIds.isEmpty() && evidenciaOcorrencia == null) {
            throw ApiException.badRequest("Para manter a região como perigosa é preciso enviar uma NOVA mídia "
                    + "ou registrar uma nova ocorrência que confirme a situação. A validade não é renovada sem isso.");
        }
        OffsetDateTime inicioCiclo = o.inicioDoCiclo();
        for (Integer midiaId : midiaIds) {
            validarMidiaEvidencia(principal, o, midiaId, inicioCiclo);
        }
        if (evidenciaOcorrencia != null) {
            validarOcorrenciaEvidencia(principal, o, evidenciaOcorrencia, inicioCiclo);
        }

        String observacao = request.observacao() == null || request.observacao().isBlank() ? null
                : request.observacao().trim();
        SolicitacaoMarcador s = solicitacaoRepository.saveAndFlush(SolicitacaoMarcador.renovacao(ocorrenciaId,
                principal.id(), observacao, midiaIds, evidenciaOcorrencia, prazo));

        historico.registrar(ocorrenciaId, principal.id(), AcaoHistorico.RENOVACAO_SOLICITADA, o.getStatus(),
                o.getStatus(), "Renovação solicitada com nova evidência (" + midiaIds.size() + " mídia(s)"
                        + (evidenciaOcorrencia != null ? " e nova ocorrência #" + evidenciaOcorrencia : "") + ").");
        return RenovacaoResponse.de(s);
    }

    private void validarMidiaEvidencia(UsuarioPrincipal principal, Ocorrencia o, Integer midiaId,
            OffsetDateTime inicioCiclo) {
        MidiaOcorrencia m = midiaRepository.findByIdAndOcorrenciaIdAndRemovidaEmIsNull(midiaId, o.getId())
                .orElseThrow(() -> ApiException.badRequest(
                        "A mídia " + midiaId + " não pertence a este marcador (ou foi removida)."));
        if (!principal.id().equals(m.getUsuarioId())) {
            throw ApiException.forbidden("Só é possível usar mídias enviadas por você.");
        }
        if (!m.isEvidenciaRenovacao()) {
            throw ApiException.badRequest("A mídia " + midiaId
                    + " é do relato original. Envie uma nova mídia como evidência de renovação.");
        }
        if (!m.getDataEnvio().isAfter(inicioCiclo)) {
            throw ApiException.badRequest("A mídia " + midiaId + " não é nova: foi enviada antes do ciclo atual.");
        }
        if (solicitacaoRepository.midiaJaUtilizada(midiaId)) {
            throw ApiException.conflict("A mídia " + midiaId + " já foi usada para comprovar outra renovação.");
        }
    }

    private void validarOcorrenciaEvidencia(UsuarioPrincipal principal, Ocorrencia o, Integer id,
            OffsetDateTime inicioCiclo) {
        if (id.equals(o.getId())) {
            throw ApiException.badRequest("A nova confirmação deve ser uma ocorrência diferente da original.");
        }
        Ocorrencia e = ocorrenciaRepository.findByIdAndExcluidaEmIsNull(id)
                .orElseThrow(() -> ApiException.badRequest("Ocorrência de evidência inexistente."));
        if (!acesso.ehAutor(principal, e)) {
            throw ApiException.forbidden("Só é possível usar um registro feito por você.");
        }
        if (e.isMarcadorRemovido() || (e.getStatus() != StatusOcorrencia.PENDENTE
                && e.getStatus() != StatusOcorrencia.PUBLICADA)) {
            throw ApiException.badRequest("O registro de evidência precisa estar PENDENTE ou PUBLICADO.");
        }
        if (!e.getDataCadastro().isAfter(inicioCiclo)) {
            throw ApiException.badRequest("O registro de evidência não é novo: foi criado antes do ciclo atual.");
        }
        double metros = Geografia.distanciaMetros(o.getLatitude().doubleValue(), o.getLongitude().doubleValue(),
                e.getLatitude().doubleValue(), e.getLongitude().doubleValue());
        if (metros > raioEvidenciaMetros) {
            throw ApiException.badRequest("O novo registro está a " + Math.round(metros)
                    + " m do marcador; o máximo aceito é " + Math.round(raioEvidenciaMetros) + " m.");
        }
        if (solicitacaoRepository.existsByEvidenciaOcorrenciaId(id)) {
            throw ApiException.conflict("Este registro já foi usado para comprovar outra renovação.");
        }
    }

    @Transactional(readOnly = true)
    public List<RenovacaoResponse> listar(UsuarioPrincipal principal, Integer ocorrenciaId) {
        Ocorrencia o = acesso.carregarVisivel(principal, ocorrenciaId);
        if (!principal.isEquipe() && !acesso.ehAutor(principal, o)) {
            throw ApiException.forbidden("Somente o autor, GESTOR ou ADMINISTRADOR consultam as renovações.");
        }
        return solicitacaoRepository.findByOcorrenciaIdOrderByDataSolicitacaoDescIdDesc(ocorrenciaId).stream()
                .map(RenovacaoResponse::de).toList();
    }

    // ---------------------------------------------------------------------------------------------
    // Moderador: fila, decisão e reativação excepcional
    // ---------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public PaginaResponse<RenovacaoResponse> pendentes(UsuarioPrincipal principal, int pagina, int limite) {
        exigirEquipe(principal);
        if (pagina < 1 || limite < 1 || limite > 100) {
            throw ApiException.badRequest("Paginação inválida (page >= 1, limit entre 1 e 100).");
        }
        var resultado = solicitacaoRepository.filaPendentes(PageRequest.of(pagina - 1, limite));
        return PaginaResponse.de(resultado.getContent().stream().map(RenovacaoResponse::de).toList(), pagina, limite,
                resultado.getTotalElements());
    }

    @Transactional
    public RenovacaoResponse decidir(UsuarioPrincipal principal, Integer solicitacaoId,
            DecidirRenovacaoRequest request) {
        exigirEquipe(principal);
        SolicitacaoMarcador s = solicitacaoRepository.findById(solicitacaoId)
                .orElseThrow(() -> ApiException.notFound("Solicitação não encontrada."));
        if (!s.pendente()) {
            throw ApiException.conflict("Esta solicitação já foi decidida (" + s.getStatus() + ").");
        }
        Ocorrencia o = acesso.carregar(s.getOcorrenciaId());
        if (acesso.ehAutor(principal, o)) {
            throw ApiException.forbidden("Você não pode decidir a renovação de um registro feito por você.");
        }
        String justificativa = texto(request.justificativa());
        OffsetDateTime agora = OffsetDateTime.now(ZoneOffset.UTC);

        if (!Boolean.TRUE.equals(request.aprovar())) {
            if (justificativa == null) {
                throw ApiException.badRequest("A justificativa é obrigatória para rejeitar a renovação.");
            }
            s.rejeitar(principal.id(), agora, justificativa);
            solicitacaoRepository.saveAndFlush(s);
            historico.registrar(o.getId(), principal.id(), AcaoHistorico.RENOVACAO_REJEITADA, o.getStatus(),
                    o.getStatus(), "Renovação rejeitada — " + justificativa);
            avisar(o, NotificacaoService.RENOVACAO_REJEITADA, "Renovação do marcador rejeitada",
                    "A renovação de \"" + o.getTitulo() + "\" foi rejeitada: " + justificativa
                            + (MarcadorPrazo.expirado(o.getMarcadorExpiraEm(), agora) ? ""
                                    : " O marcador vence em " + dia(o.getMarcadorExpiraEm()) + "."),
                    "RENOV-REJ:" + s.getId());
            return RenovacaoResponse.de(s);
        }

        if (o.getStatus() != StatusOcorrencia.PUBLICADA || o.isMarcadorRemovido()) {
            throw ApiException.conflict("A ocorrência não está mais PUBLICADA com marcador ativo; rejeite a solicitação.");
        }
        boolean excecao = Boolean.TRUE.equals(request.excecao());
        TipoOcorrencia tipo = o.getTipo();
        if (MarcadorPrazo.limiteAtingido(o.getTotalRenovacoes(), tipo.getMaxRenovacoes())) {
            if (!excecao) {
                throw ApiException.conflict("O limite de renovações do tipo foi atingido. Para aprovar mesmo assim, "
                        + "envie excecao=true com justificativa.");
            }
            if (justificativa == null) {
                throw ApiException.badRequest("A exceção ao limite exige justificativa.");
            }
        }
        boolean usouExcecao = excecao
                && MarcadorPrazo.limiteAtingido(o.getTotalRenovacoes(), tipo.getMaxRenovacoes());
        OffsetDateTime anterior = o.getMarcadorExpiraEm();
        OffsetDateTime novo = MarcadorPrazo.prorrogar(anterior, agora, tipo.getExtensaoRenovacaoDias());
        o.aplicarRenovacao(novo, agora, true);
        ocorrenciaRepository.saveAndFlush(o);
        s.aprovar(principal.id(), agora, novo, justificativa, usouExcecao);
        solicitacaoRepository.saveAndFlush(s);

        historico.registrar(o.getId(), principal.id(), AcaoHistorico.RENOVACAO_APROVADA, o.getStatus(), o.getStatus(),
                "Renovação aprovada: validade de " + dia(anterior) + " para " + dia(novo) + " (renovação "
                        + o.getTotalRenovacoes() + ")." + (justificativa == null ? "" : " " + justificativa));
        avisar(o, NotificacaoService.RENOVACAO_APROVADA, "Renovação do marcador aprovada",
                "O marcador de \"" + o.getTitulo() + "\" foi renovado e agora vale até " + dia(novo) + ".",
                "RENOV-OK:" + s.getId());
        return RenovacaoResponse.de(s);
    }

    /** Reativação excepcional de marcador EXPIRADO pelo moderador, sempre justificada e registrada. */
    @Transactional
    public OcorrenciaResponse reativar(UsuarioPrincipal principal, Integer ocorrenciaId,
            ReativarMarcadorRequest request) {
        exigirEquipe(principal);
        Ocorrencia o = acesso.carregar(ocorrenciaId);
        if (acesso.ehAutor(principal, o)) {
            throw ApiException.forbidden("Você não pode reativar o marcador de um registro feito por você.");
        }
        if (o.getStatus() != StatusOcorrencia.PUBLICADA || o.isMarcadorRemovido()) {
            throw ApiException.conflict("Só é possível reativar o marcador de uma ocorrência PUBLICADA e não removida.");
        }
        OffsetDateTime agora = OffsetDateTime.now(ZoneOffset.UTC);
        if (!MarcadorPrazo.expirado(o.getMarcadorExpiraEm(), agora)) {
            throw ApiException.conflict("O marcador ainda está ativo; use a renovação com nova evidência.");
        }
        OffsetDateTime novo = MarcadorPrazo.prorrogar(o.getMarcadorExpiraEm(), agora,
                o.getTipo().getExtensaoRenovacaoDias());
        o.aplicarRenovacao(novo, agora, false);
        ocorrenciaRepository.saveAndFlush(o);
        historico.registrar(o.getId(), principal.id(), AcaoHistorico.MARCADOR_REATIVADO, o.getStatus(), o.getStatus(),
                "Marcador reativado pelo moderador até " + dia(novo) + " — " + request.justificativa().trim());
        return OcorrenciaResponse.de(o, true);
    }

    // ---------------------------------------------------------------------------------------------
    // Autor: remover o próprio marcador (DELETE /api/ocorrencias/{id})
    // ---------------------------------------------------------------------------------------------

    /**
     * Autor de ocorrência PUBLICADA remove o MARCADOR (nada é apagado, removido_em é preenchido e as
     * solicitações pendentes são encerradas). Nos demais casos aplica a exclusão lógica já existente.
     */
    @Transactional
    public void remover(UsuarioPrincipal principal, Integer ocorrenciaId) {
        Ocorrencia o = acesso.carregarVisivel(principal, ocorrenciaId);
        if (acesso.ehAutor(principal, o) && !principal.isAdministrador() && o.getStatus() == StatusOcorrencia.PUBLICADA) {
            if (o.isMarcadorRemovido()) {
                return;
            }
            OffsetDateTime agora = OffsetDateTime.now(ZoneOffset.UTC);
            o.removerMarcador();
            ocorrenciaRepository.saveAndFlush(o);
            for (SolicitacaoMarcador s : solicitacaoRepository.findByOcorrenciaIdAndStatus(ocorrenciaId,
                    StatusSolicitacao.PENDENTE)) {
                s.rejeitar(null, agora, "Marcador removido pelo autor.");
                solicitacaoRepository.save(s);
            }
            historico.registrar(ocorrenciaId, principal.id(), AcaoHistorico.MARCADOR_REMOVIDO, o.getStatus(),
                    o.getStatus(), "Marcador removido pelo autor.");
            return;
        }
        ocorrenciaService.excluir(principal, ocorrenciaId);
    }

    // ---------------------------------------------------------------------------------------------

    private void avisar(Ocorrencia o, String tipo, String titulo, String mensagem, String chave) {
        notificacoes.criarSeAusente(o.getUsuarioId(), tipo, o.getId(), titulo, mensagem, chave);
    }

    private void exigirEquipe(UsuarioPrincipal principal) {
        if (principal == null || !principal.isEquipe()) {
            throw ApiException.forbidden("Somente GESTOR ou ADMINISTRADOR podem executar esta ação.");
        }
    }

    private static String dia(OffsetDateTime d) {
        return d == null ? "—" : d.atZoneSameInstant(FUSO).format(DATA);
    }

    private static String texto(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}
