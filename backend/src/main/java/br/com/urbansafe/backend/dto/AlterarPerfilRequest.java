package br.com.urbansafe.backend.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "Novo perfil de um usuário (somente ADMINISTRADOR)")
public record AlterarPerfilRequest(
        @Schema(description = "USUARIO (usuário comum; 'USUARIO_COMUM' também é aceito) ou GESTOR. ADMINISTRADOR é recusado (403).",
                example = "GESTOR")
        @NotBlank(message = "O perfil é obrigatório")
        String perfil) {
}
