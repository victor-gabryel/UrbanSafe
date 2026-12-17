package br.com.urbansafe.backend.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "Reativação, pelo moderador, de um marcador expirado (ação excepcional e auditada).")
public record ReativarMarcadorRequest(
        @NotBlank(message = "A justificativa é obrigatória") @Size(max = 1000) String justificativa) {
}
