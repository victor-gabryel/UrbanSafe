package br.com.urbansafe.backend.dto;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

@Schema(description = "Pedido de renovação do marcador. É obrigatório informar NOVA evidência: ao menos uma mídia "
        + "enviada como evidência de renovação OU uma nova ocorrência do mesmo autor, próxima ao marcador.")
public record RenovarMarcadorRequest(
        @Schema(description = "Observação opcional para o moderador") @Size(max = 500, message = "A observação deve ter no máximo 500 caracteres") String observacao,
        @Schema(description = "Ids de mídias enviadas com finalidade de evidência (POST .../midias/evidencia)") List<Integer> midiaIds,
        @Schema(description = "Id de uma NOVA ocorrência do mesmo autor, registrada depois do último ciclo e próxima ao marcador") Integer ocorrenciaEvidenciaId) {
}
