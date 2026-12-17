package br.com.urbansafe.backend.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** DTOs da denúncia por voz e do chamado de emergência (escopo 9.4 e 16.3). */
public final class EmergenciaDtos {

    private EmergenciaDtos() {
    }

    @Schema(description = "Configuração da palavra secreta. A palavra só é devolvida ao próprio dono.")
    public record ConfiguracaoRequest(
            @NotBlank(message = "A palavra secreta é obrigatória") @Size(min = 3, max = 100, message = "A palavra secreta deve ter entre 3 e 100 caracteres") String palavraChave,
            @NotNull(message = "Informe se o recurso está ativo") Boolean ativo) {
    }

    public record ConfiguracaoResponse(boolean configurada, boolean ativo, String palavraChave,
            OffsetDateTime dataAtualizacao) {
    }

    @Schema(description = "Acionamento depois que o aplicativo reconheceu a palavra secreta. Nenhum outro campo é exigido.")
    public record AcionarVozRequest(
            @NotNull @DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
            @NotNull @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude,
            @Schema(description = "Precisão estimada do GPS, em metros") @DecimalMin("0.0") BigDecimal precisaoMetros) {
    }

    @Schema(description = "Complemento do chamado quando for seguro (tipo e descrição). A descrição NUNCA vai para o marcador público.")
    public record ComplementarRequest(
            Integer tipoOcorrenciaId,
            @Size(max = 2000, message = "A descrição deve ter no máximo 2000 caracteres") String descricao) {
        public boolean vazio() {
            return tipoOcorrenciaId == null && (descricao == null || descricao.isBlank());
        }
    }

    @Schema(description = "Chamado privado do dono. A localização exata só aparece aqui, nunca no marcador público.")
    public record ChamadoResponse(Integer id, String status, BigDecimal latitude, BigDecimal longitude,
            BigDecimal precisaoMetros, OffsetDateTime dataAcionamento, OffsetDateTime dataAtualizacao,
            Integer tipoOcorrenciaId, String descricao, Integer ocorrenciaId, OffsetDateTime marcadorExpiraEm,
            @Schema(description = "O reconhecimento da palavra NÃO confirma que uma autoridade recebeu o chamado") String aviso) {
        public static final String AVISO = "O chamado foi registrado no UrbanSafe, mas isso não significa que uma "
                + "autoridade o recebeu ou está atendendo. Em perigo, ligue 190 (Polícia Militar) ou 192 (SAMU).";
    }
}
