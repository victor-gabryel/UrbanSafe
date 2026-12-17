package br.com.urbansafe.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import br.com.urbansafe.backend.dto.DecidirRenovacaoRequest;
import br.com.urbansafe.backend.dto.RenovarMarcadorRequest;
import br.com.urbansafe.backend.entity.AcaoHistorico;
import br.com.urbansafe.backend.entity.MidiaOcorrencia;
import br.com.urbansafe.backend.entity.Ocorrencia;
import br.com.urbansafe.backend.entity.SolicitacaoMarcador;
import br.com.urbansafe.backend.entity.StatusOcorrencia;
import br.com.urbansafe.backend.entity.StatusSolicitacao;
import br.com.urbansafe.backend.entity.TipoOcorrencia;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.repository.MidiaOcorrenciaRepository;
import br.com.urbansafe.backend.repository.OcorrenciaRepository;
import br.com.urbansafe.backend.repository.SolicitacaoMarcadorRepository;
import br.com.urbansafe.backend.security.UsuarioPrincipal;

class MarcadorServiceTest {

    private static final UsuarioPrincipal AUTOR = new UsuarioPrincipal(10, "a@x.com", "USUARIO");
    private static final UsuarioPrincipal OUTRO = new UsuarioPrincipal(11, "b@x.com", "USUARIO");
    private static final UsuarioPrincipal GESTOR = new UsuarioPrincipal(20, "g@x.com", "GESTOR");

    private OcorrenciaRepository ocorrenciaRepository;
    private SolicitacaoMarcadorRepository solicitacaoRepository;
    private MidiaOcorrenciaRepository midiaRepository;
    private HistoricoService historico;
    private NotificacaoService notificacoes;
    private MarcadorService service;
    private Ocorrencia ocorrencia;

    @BeforeEach
    void preparar() {
        ocorrenciaRepository = mock(OcorrenciaRepository.class);
        solicitacaoRepository = mock(SolicitacaoMarcadorRepository.class);
        midiaRepository = mock(MidiaOcorrenciaRepository.class);
        historico = mock(HistoricoService.class);
        notificacoes = mock(NotificacaoService.class);
        service = new MarcadorService(ocorrenciaRepository, new OcorrenciaAcesso(ocorrenciaRepository),
                solicitacaoRepository, midiaRepository, historico, notificacoes, mock(OcorrenciaService.class), 200.0);

        TipoOcorrencia tipo = new TipoOcorrencia(); // padrões: 30 dias, +15, máx. 3
        ocorrencia = new Ocorrencia();
        ReflectionTestUtils.setField(ocorrencia, "id", 1);
        ocorrencia.setUsuarioId(10);
        ocorrencia.setTipo(tipo);
        ocorrencia.setTitulo("Furto no ponto");
        ocorrencia.setLatitude(new BigDecimal("-8.0500000"));
        ocorrencia.setLongitude(new BigDecimal("-34.9000000"));
        ocorrencia.setStatus(StatusOcorrencia.PUBLICADA);
        ReflectionTestUtils.setField(ocorrencia, "dataCadastro", agora().minusDays(24));
        ocorrencia.setMarcadorExpiraEm(agora().plusDays(5)); // dentro da janela (últimos 8 dias)
        when(ocorrenciaRepository.findByIdAndExcluidaEmIsNull(1)).thenReturn(Optional.of(ocorrencia));
        when(ocorrenciaRepository.saveAndFlush(any(Ocorrencia.class))).thenAnswer(i -> i.getArgument(0));
        when(solicitacaoRepository.saveAndFlush(any(SolicitacaoMarcador.class))).thenAnswer(i -> i.getArgument(0));
    }

    private static OffsetDateTime agora() {
        return OffsetDateTime.now(ZoneOffset.UTC);
    }

    private MidiaOcorrencia midia(int id, int usuario, boolean evidencia, OffsetDateTime envio) {
        MidiaOcorrencia m = new MidiaOcorrencia();
        ReflectionTestUtils.setField(m, "id", id);
        ReflectionTestUtils.setField(m, "dataEnvio", envio);
        m.setOcorrenciaId(1);
        m.setUsuarioId(usuario);
        m.setFinalidade(evidencia ? MidiaOcorrencia.FINALIDADE_EVIDENCIA : MidiaOcorrencia.FINALIDADE_RELATO);
        when(midiaRepository.findByIdAndOcorrenciaIdAndRemovidaEmIsNull(id, 1)).thenReturn(Optional.of(m));
        return m;
    }

    private static ApiException erro(Runnable r) {
        return assertThrows(ApiException.class, r::run);
    }

    @Test
    void renovacaoSemNovaEvidenciaRetorna400() {
        var req = new RenovarMarcadorRequest("ainda perigoso", List.of(), null);
        assertEquals(HttpStatus.BAD_REQUEST, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
        verify(solicitacaoRepository, never()).saveAndFlush(any());
    }

    @Test
    void somenteOAutorSolicita() {
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.FORBIDDEN, erro(() -> service.solicitarRenovacao(OUTRO, 1, req)).getStatus());
    }

    @Test
    void foraDaJanelaERetorna409() {
        ocorrencia.setMarcadorExpiraEm(agora().plusDays(20));
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.CONFLICT, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
    }

    @Test
    void marcadorVencidoNaoEhRenovadoPorPedido() {
        ocorrencia.setMarcadorExpiraEm(agora().minusHours(1));
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.CONFLICT, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
    }

    @Test
    void midiaDoRelatoOriginalNaoServeComoEvidencia() {
        midia(5, 10, false, agora().minusDays(1));
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.BAD_REQUEST, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
    }

    @Test
    void midiaAnteriorAoCicloNaoEhNova() {
        midia(5, 10, true, agora().minusDays(30));
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.BAD_REQUEST, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
    }

    @Test
    void midiaJaUsadaEmOutraRenovacaoEhRecusada() {
        midia(5, 10, true, agora().minusDays(1));
        when(solicitacaoRepository.midiaJaUtilizada(5)).thenReturn(true);
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.CONFLICT, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
    }

    @Test
    void comMidiaNovaCriaSolicitacaoPendenteSemAlterarOPrazo() {
        midia(5, 10, true, agora().minusDays(1));
        OffsetDateTime prazo = ocorrencia.getMarcadorExpiraEm();

        var r = service.solicitarRenovacao(AUTOR, 1, new RenovarMarcadorRequest("continua", List.of(5), null));

        assertEquals(StatusSolicitacao.PENDENTE, r.status());
        assertEquals(List.of(5), r.midiaIds());
        assertEquals(prazo, ocorrencia.getMarcadorExpiraEm(), "pedir não prorroga: só a aprovação prorroga");
        verify(historico).registrar(eq(1), eq(10), eq(AcaoHistorico.RENOVACAO_SOLICITADA), any(), any(), any());
    }

    @Test
    void jaExistindoPedidoPendenteRetorna409() {
        when(solicitacaoRepository.existsByOcorrenciaIdAndTipoAndStatus(any(), any(), any())).thenReturn(true);
        var req = new RenovarMarcadorRequest(null, List.of(5), null);
        assertEquals(HttpStatus.CONFLICT, erro(() -> service.solicitarRenovacao(AUTOR, 1, req)).getStatus());
    }

    // ----------------------------------------------------------------------------------------- decisão

    private SolicitacaoMarcador pendente() {
        SolicitacaoMarcador s = SolicitacaoMarcador.renovacao(1, 10, null, Set.of(5), null,
                ocorrencia.getMarcadorExpiraEm());
        ReflectionTestUtils.setField(s, "id", 7);
        when(solicitacaoRepository.findById(7)).thenReturn(Optional.of(s));
        return s;
    }

    @Test
    void aprovacaoProrrogaDeFormaAditivaEIncrementaContador() {
        SolicitacaoMarcador s = pendente();
        OffsetDateTime antes = ocorrencia.getMarcadorExpiraEm();

        var r = service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(true, null, null));

        assertEquals(StatusSolicitacao.APLICADA, r.status());
        assertEquals(antes.plusDays(15), ocorrencia.getMarcadorExpiraEm());
        assertEquals(1, ocorrencia.getTotalRenovacoes());
        assertEquals(StatusSolicitacao.APLICADA, s.getStatus());
        verify(historico).registrar(eq(1), eq(20), eq(AcaoHistorico.RENOVACAO_APROVADA), any(), any(), any());
        verify(notificacoes).criarSeAusente(eq(10), eq(NotificacaoService.RENOVACAO_APROVADA), eq(1), any(), any(),
                eq("RENOV-OK:7"));
    }

    @Test
    void rejeitarExigeJustificativaEMantemOPrazo() {
        pendente();
        OffsetDateTime antes = ocorrencia.getMarcadorExpiraEm();
        assertEquals(HttpStatus.BAD_REQUEST,
                erro(() -> service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(false, " ", null))).getStatus());

        var r = service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(false, "Mídia não comprova", null));
        assertEquals(StatusSolicitacao.REJEITADA, r.status());
        assertEquals(antes, ocorrencia.getMarcadorExpiraEm());
        assertEquals(0, ocorrencia.getTotalRenovacoes());
    }

    @Test
    void usuarioComumNaoDecideEModeradorNaoDecideOProprioRegistro() {
        pendente();
        assertEquals(HttpStatus.FORBIDDEN,
                erro(() -> service.decidir(AUTOR, 7, new DecidirRenovacaoRequest(true, null, null))).getStatus());
        UsuarioPrincipal gestorAutor = new UsuarioPrincipal(10, "a@x.com", "GESTOR");
        assertEquals(HttpStatus.FORBIDDEN,
                erro(() -> service.decidir(gestorAutor, 7, new DecidirRenovacaoRequest(true, null, null))).getStatus());
    }

    @Test
    void acimaDoLimiteSoComExcecaoJustificada() {
        pendente();
        ReflectionTestUtils.setField(ocorrencia, "totalRenovacoes", 3);

        assertEquals(HttpStatus.CONFLICT,
                erro(() -> service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(true, null, null))).getStatus());
        assertEquals(HttpStatus.BAD_REQUEST,
                erro(() -> service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(true, null, true))).getStatus());

        var r = service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(true, "Situação confirmada em campo", true));
        assertTrue(r.excecao());
        assertEquals(4, ocorrencia.getTotalRenovacoes());
    }

    @Test
    void solicitacaoJaDecididaNaoMudaDeNovo() {
        SolicitacaoMarcador s = pendente();
        s.rejeitar(20, agora(), "x");
        assertEquals(HttpStatus.CONFLICT,
                erro(() -> service.decidir(GESTOR, 7, new DecidirRenovacaoRequest(true, null, null))).getStatus());
    }

    // ------------------------------------------------------------------------------------------ remoção

    @Test
    void autorRemoveMarcadorEEncerraPedidosPendentesSemApagarNada() {
        SolicitacaoMarcador s = pendente();
        when(solicitacaoRepository.findByOcorrenciaIdAndStatus(1, StatusSolicitacao.PENDENTE)).thenReturn(List.of(s));

        service.remover(AUTOR, 1);

        assertTrue(ocorrencia.isMarcadorRemovido());
        assertEquals(StatusSolicitacao.REJEITADA, s.getStatus());
        assertEquals(StatusOcorrencia.PUBLICADA, ocorrencia.getStatus());
        verify(historico).registrar(eq(1), eq(10), eq(AcaoHistorico.MARCADOR_REMOVIDO), any(), any(), any());
    }
}
