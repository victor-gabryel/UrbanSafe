package br.com.urbansafe.backend.util;

import java.time.OffsetDateTime;

/**
 * Regras puras de prazo do marcador (escopo, seção 16.2). Sem dependência de Spring, para serem testadas
 * isoladamente. NENHUMA função aqui estende o prazo por conta própria: a prorrogação só é calculada quando o
 * serviço a chama após uma renovação legítima (nova evidência + aprovação do moderador).
 */
public final class MarcadorPrazo {

    /** Fração final do prazo vigente em que o autor é avisado e pode pedir a renovação (25%). */
    public static final double FRACAO_JANELA = 0.25;

    public enum Situacao {
        SEM_MARCADOR, ATIVO, ATIVO_JANELA_RENOVACAO, EXPIRADO
    }

    private MarcadorPrazo() {
    }

    /** Prazo inicial = data de referência (data do fato, se houver; senão a publicação) + duração do tipo. */
    public static OffsetDateTime prazoInicial(OffsetDateTime dataFato, OffsetDateTime publicacao, int duracaoDias) {
        OffsetDateTime referencia = dataFato != null ? dataFato : publicacao;
        return referencia.plusDays(duracaoDias);
    }

    /**
     * Prorrogação aditiva: soma a extensão ao prazo vigente; se a decisão ocorrer após o vencimento, conta a
     * partir da data da decisão.
     */
    public static OffsetDateTime prorrogar(OffsetDateTime prazoAtual, OffsetDateTime agora, int extensaoDias) {
        OffsetDateTime base = prazoAtual != null && prazoAtual.isAfter(agora) ? prazoAtual : agora;
        return base.plusDays(extensaoDias);
    }

    /** Duração do ciclo vigente: a duração inicial até a primeira renovação e a extensão depois dela. */
    public static int cicloDias(int totalRenovacoes, int duracaoDias, int extensaoDias) {
        return totalRenovacoes == 0 ? duracaoDias : extensaoDias;
    }

    /** Janela de renovação/aviso: últimos 25% do ciclo, arredondados para cima em dias inteiros (mínimo 1). */
    public static int diasJanela(int cicloDias) {
        return Math.max(1, (int) Math.ceil(cicloDias * FRACAO_JANELA));
    }

    public static boolean limiteAtingido(int totalRenovacoes, int maxRenovacoes) {
        return totalRenovacoes >= maxRenovacoes;
    }

    public static boolean expirado(OffsetDateTime prazo, OffsetDateTime agora) {
        return prazo != null && !agora.isBefore(prazo);
    }

    public static boolean emJanela(OffsetDateTime prazo, OffsetDateTime agora, int cicloDias) {
        return prazo != null && agora.isBefore(prazo)
                && !agora.isBefore(prazo.minusDays(diasJanela(cicloDias)));
    }

    public static Situacao situacao(boolean publicada, boolean removido, OffsetDateTime prazo, OffsetDateTime agora,
            int cicloDias) {
        if (!publicada || removido || prazo == null) {
            return Situacao.SEM_MARCADOR;
        }
        if (expirado(prazo, agora)) {
            return Situacao.EXPIRADO;
        }
        return emJanela(prazo, agora, cicloDias) ? Situacao.ATIVO_JANELA_RENOVACAO : Situacao.ATIVO;
    }
}
