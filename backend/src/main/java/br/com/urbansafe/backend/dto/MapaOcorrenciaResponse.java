package br.com.urbansafe.backend.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import io.swagger.v3.oas.annotations.media.Schema;

import br.com.urbansafe.backend.entity.Relevancia;
import br.com.urbansafe.backend.entity.StatusOcorrencia;

/**
 * DTO enxuto do marcador: sem descrição, endereço, autor ou qualquer dado
 * pessoal.
 */
@Schema(description = "Marcador de ocorrência no mapa (sem dados pessoais)")
public record MapaOcorrenciaResponse(
                Integer id,
                Integer tipoId,
                String tipoNome,
                String titulo,
                BigDecimal latitude,
                BigDecimal longitude,
                StatusOcorrencia status,
                Relevancia relevancia,
                OffsetDateTime dataOcorrencia,
                @Schema(description = "Fim da validade do marcador") OffsetDateTime marcadorExpiraEm,
                @Schema(description = "ATIVO ou ATIVO_JANELA_RENOVACAO (o mapa só traz marcadores ativos por padrão)") String situacaoMarcador,
                @Schema(description = "PADRAO, RAPIDA_TERCEIRO ou RAPIDA_VOZ. Nas rápidas, o rótulo de tempo vem de marcadorExpiraEm - 24h") String modalidade) {
}