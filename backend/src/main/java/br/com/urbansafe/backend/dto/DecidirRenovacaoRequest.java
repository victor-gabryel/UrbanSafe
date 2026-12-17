package br.com.urbansafe.backend.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "Decisão do moderador sobre uma renovação. Justificativa obrigatória ao rejeitar e nas exceções.")
public record DecidirRenovacaoRequest(
        @NotNull(message = "Informe aprovar = true ou false") Boolean aprovar,
        @Size(max = 1000, message = "A justificativa deve ter no máximo 1000 caracteres") String justificativa,
        @Schema(description = "true para aprovar acima do limite de renovações do tipo (exige justificativa)") Boolean excecao) {
}
