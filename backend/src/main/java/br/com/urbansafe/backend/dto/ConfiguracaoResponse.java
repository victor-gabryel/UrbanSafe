package br.com.urbansafe.backend.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Parâmetros operacionais do sistema, somente leitura. Nunca inclui segredos (chave JWT, senhas, tokens).
 */
@Schema(description = "Parâmetros operacionais vigentes (somente leitura). Alterados por variáveis de ambiente, não pela API.")
public record ConfiguracaoResponse(
                @Schema(description = "Máximo de mídias por ocorrência") int midiasMaxPorOcorrencia,
                @Schema(description = "Tamanho máximo de imagem, em bytes") long midiasMaxBytesImagem,
                @Schema(description = "Tamanho máximo de vídeo, em bytes") long midiasMaxBytesVideo,
                @Schema(description = "Tamanho máximo de áudio, em bytes") long midiasMaxBytesAudio,
                @Schema(description = "Tamanho máximo de documento, em bytes") long midiasMaxBytesDocumento,
                @Schema(description = "Máximo de marcadores por consulta ao mapa") int mapaMaxMarcadores,
                @Schema(description = "Lado máximo da área consultada, em graus") double mapaMaxLadoBboxGraus,
                @Schema(description = "Máximo de células do mapa de calor") int mapaCalorMaxCelulas,
                @Schema(description = "Distância máxima de uma rota, em km") double rotasDistanciaMaximaKm,
                @Schema(description = "Raio de busca de ocorrências ao redor da rota, em metros") int rotasExposicaoDistanciaMetros,
                @Schema(description = "Período considerado no indicador de exposição, em dias") int rotasExposicaoPeriodoDias,
                @Schema(description = "Meia-vida do peso das ocorrências no indicador, em dias") int rotasExposicaoMeiaVidaDias,
                @Schema(description = "Duração do marcador de emergência por voz, em horas") int emergenciaDuracaoMarcadorHoras,
                @Schema(description = "Validade do token de acesso, em minutos") int jwtAccessExpiracaoMinutos,
                @Schema(description = "Validade do token de renovação, em dias") int jwtRefreshExpiracaoDias) {
}
