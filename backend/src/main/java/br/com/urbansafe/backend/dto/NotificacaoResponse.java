package br.com.urbansafe.backend.dto;

import java.time.OffsetDateTime;

public record NotificacaoResponse(
        Integer id,
        String tipo,
        Integer ocorrenciaId,
        String titulo,
        String mensagem,
        OffsetDateTime criadaEm,
        boolean lida) {
}
