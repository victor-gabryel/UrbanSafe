package br.com.urbansafe.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import br.com.urbansafe.backend.dto.EmergenciaDtos.AcionarVozRequest;
import br.com.urbansafe.backend.entity.Ocorrencia;
import br.com.urbansafe.backend.entity.TipoOcorrencia;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.repository.EmergenciaRepository;
import br.com.urbansafe.backend.repository.EmergenciaRepository.Chamado;
import br.com.urbansafe.backend.repository.EmergenciaRepository.Configuracao;
import br.com.urbansafe.backend.repository.OcorrenciaRepository;
import br.com.urbansafe.backend.repository.TipoOcorrenciaRepository;
import br.com.urbansafe.backend.security.UsuarioPrincipal;

class EmergenciaServiceTest {

    private static final UsuarioPrincipal USER = new UsuarioPrincipal(10, "a@x.com", "USUARIO");
    private static final UsuarioPrincipal OUTRO = new UsuarioPrincipal(11, "b@x.com", "USUARIO");

    private EmergenciaRepository repo;
    private OcorrenciaRepository ocorrencias;
    private TipoOcorrenciaRepository tipos;
    private EmergenciaService service;
    private Ocorrencia criada;

    @BeforeEach
    void preparar() {
        repo = mock(EmergenciaRepository.class);
        ocorrencias = mock(OcorrenciaRepository.class);
        tipos = mock(TipoOcorrenciaRepository.class);
        service = new EmergenciaService(repo, ocorrencias, tipos, mock(HistoricoService.class), 5, 120, 24, 0.003);

        when(tipos.findByNomeIgnoreCase(EmergenciaService.TIPO_RESERVADO)).thenReturn(Optional.of(new TipoOcorrencia()));
        when(ocorrencias.saveAndFlush(any(Ocorrencia.class))).thenAnswer(i -> {
            criada = i.getArgument(0);
            ReflectionTestUtils.setField(criada, "id", 99);
            return criada;
        });
        when(repo.inserirChamado(anyInt(), any(), any(), any(), any())).thenReturn(7);
        when(repo.buscar(7)).thenReturn(Optional.of(chamado(10, "RECEBIDA")));
    }

    private static Chamado chamado(int dono, String status) {
        return new Chamado(7, dono, new BigDecimal("-8.0512345"), new BigDecimal("-34.9012345"), null,
                OffsetDateTime.now(), status, null, null, OffsetDateTime.now(), 99, OffsetDateTime.now().plusHours(24));
    }

    private static AcionarVozRequest req() {
        return new AcionarVozRequest(new BigDecimal("-8.0512345"), new BigDecimal("-34.9012345"), null);
    }

    @Test
    void semRecursoAtivoRetorna409ENadaEhCriado() {
        when(repo.configuracao(10)).thenReturn(Optional.empty());
        ApiException e = assertThrows(ApiException.class, () -> service.acionarPorVoz(USER, req()));
        assertEquals(HttpStatus.CONFLICT, e.getStatus());
        verify(repo, never()).inserirChamado(anyInt(), any(), any(), any(), any());
    }

    @Test
    void acionamentoPublicaMarcadorAnonimoDe24hComLocalizacaoGeneralizada() {
        when(repo.configuracao(10)).thenReturn(Optional.of(new Configuracao(3, 10, "luz azul", true, null)));
        when(repo.abertoDesde(eq(10), any())).thenReturn(Optional.empty());
        when(repo.contarDesde(eq(10), any())).thenReturn(0L);

        service.acionarPorVoz(USER, req());

        assertTrue(criada.isAnonimato());
        assertEquals("RAPIDA_VOZ", criada.getModalidade());
        assertEquals(7, criada.getChamadoId());
        assertNotEquals(new BigDecimal("-8.0512345"), criada.getLatitude(), "posição pública não é a exata");
        assertTrue(Math.abs(criada.getLatitude().doubleValue() + 8.0512345) <= 0.003);
        long horas = java.time.Duration.between(OffsetDateTime.now(), criada.getMarcadorExpiraEm()).toHours();
        assertTrue(horas >= 23 && horas <= 24);
    }

    @Test
    void reenvioDentroDaJanelaNaoDuplicaADenuncia() {
        when(repo.configuracao(10)).thenReturn(Optional.of(new Configuracao(3, 10, "luz azul", true, null)));
        when(repo.abertoDesde(eq(10), any())).thenReturn(Optional.of(chamado(10, "RECEBIDA")));

        service.acionarPorVoz(USER, req());

        verify(repo, never()).inserirChamado(anyInt(), any(), any(), any(), any());
        verify(ocorrencias, never()).saveAndFlush(any());
    }

    @Test
    void limitePorHoraRetorna429() {
        when(repo.configuracao(10)).thenReturn(Optional.of(new Configuracao(3, 10, "luz azul", true, null)));
        when(repo.abertoDesde(eq(10), any())).thenReturn(Optional.empty());
        when(repo.contarDesde(eq(10), any())).thenReturn(5L);
        ApiException e = assertThrows(ApiException.class, () -> service.acionarPorVoz(USER, req()));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, e.getStatus());
    }

    @Test
    void chamadoDeOutraPessoaEhInvisivel() {
        ApiException e = assertThrows(ApiException.class, () -> service.buscar(OUTRO, 7));
        assertEquals(HttpStatus.NOT_FOUND, e.getStatus());
    }

    @Test
    void cancelarRetiraOMarcadorPublico() {
        Ocorrencia o = new Ocorrencia();
        ReflectionTestUtils.setField(o, "id", 99);
        when(ocorrencias.findByIdAndExcluidaEmIsNull(99)).thenReturn(Optional.of(o));

        service.cancelar(USER, 7);

        verify(repo).atualizarStatus(7, "CANCELADA");
        assertTrue(o.isMarcadorRemovido());
    }
}
