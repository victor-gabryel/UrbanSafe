package br.com.urbansafe.backend.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.OffsetDateTime;

import org.junit.jupiter.api.Test;

import br.com.urbansafe.backend.util.MarcadorPrazo.Situacao;

class MarcadorPrazoTest {

    private static final OffsetDateTime AGORA = OffsetDateTime.parse("2026-12-05T12:00:00Z");

    @Test
    void prazoInicialUsaDataDoFatoQuandoInformada() {
        assertEquals(AGORA.plusDays(27), MarcadorPrazo.prazoInicial(AGORA.minusDays(3), AGORA, 30));
        assertEquals(AGORA.plusDays(7), MarcadorPrazo.prazoInicial(null, AGORA, 7));
    }

    @Test
    void relatoAntigoJaNasceExpirado() {
        OffsetDateTime prazo = MarcadorPrazo.prazoInicial(AGORA.minusDays(40), AGORA, 30);
        assertTrue(MarcadorPrazo.expirado(prazo, AGORA));
    }

    @Test
    void janelaSao25PorCentoArredondadosParaCima() {
        assertEquals(8, MarcadorPrazo.diasJanela(30));
        assertEquals(2, MarcadorPrazo.diasJanela(7));
        assertEquals(4, MarcadorPrazo.diasJanela(15));
        assertEquals(1, MarcadorPrazo.diasJanela(1));
    }

    @Test
    void prorrogacaoEhAditivaEContaDaDecisaoQuandoVencido() {
        assertEquals(AGORA.plusDays(20), MarcadorPrazo.prorrogar(AGORA.plusDays(5), AGORA, 15));
        assertEquals(AGORA.plusDays(15), MarcadorPrazo.prorrogar(AGORA.minusDays(2), AGORA, 15));
    }

    @Test
    void situacoes() {
        assertEquals(Situacao.ATIVO, MarcadorPrazo.situacao(true, false, AGORA.plusDays(20), AGORA, 30));
        assertEquals(Situacao.ATIVO_JANELA_RENOVACAO, MarcadorPrazo.situacao(true, false, AGORA.plusDays(8), AGORA, 30));
        assertEquals(Situacao.EXPIRADO, MarcadorPrazo.situacao(true, false, AGORA, AGORA, 30));
        assertEquals(Situacao.SEM_MARCADOR, MarcadorPrazo.situacao(true, true, AGORA.plusDays(8), AGORA, 30));
        assertEquals(Situacao.SEM_MARCADOR, MarcadorPrazo.situacao(false, false, AGORA.plusDays(8), AGORA, 30));
    }

    @Test
    void cicloELimite() {
        assertEquals(30, MarcadorPrazo.cicloDias(0, 30, 15));
        assertEquals(15, MarcadorPrazo.cicloDias(2, 30, 15));
        assertTrue(MarcadorPrazo.limiteAtingido(3, 3));
        assertFalse(MarcadorPrazo.limiteAtingido(2, 3));
    }
}
