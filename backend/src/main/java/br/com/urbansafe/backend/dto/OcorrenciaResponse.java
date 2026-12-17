package br.com.urbansafe.backend.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import io.swagger.v3.oas.annotations.media.Schema;

import br.com.urbansafe.backend.entity.Ocorrencia;
import br.com.urbansafe.backend.entity.Relevancia;
import br.com.urbansafe.backend.entity.StatusOcorrencia;
import br.com.urbansafe.backend.util.MarcadorPrazo;

@Schema(description = "Ocorrência. 'autorId' só é preenchido para o próprio autor, GESTOR e ADMINISTRADOR.")
public record OcorrenciaResponse(
        @Schema(example = "42") Integer id,
        TipoResumo tipo,
        @Schema(example = "Celular furtado no ponto de ônibus") String titulo,
        String descricao,
        @Schema(description = "Latitude (-90 a 90)", example = "-8.0476") BigDecimal latitude,
        @Schema(description = "Longitude (-180 a 180)", example = "-34.8770") BigDecimal longitude,
        String endereco,
        OffsetDateTime dataOcorrencia,
        OffsetDateTime dataCadastro,
        OffsetDateTime dataAtualizacao,
        StatusOcorrencia status,
        Relevancia relevancia,
        boolean anonimato,
        @Schema(description = "Id do autor; nulo para quem não é o autor nem GESTOR/ADMINISTRADOR", nullable = true) Integer autorId,
        @Schema(description = "Fim da validade do marcador (nulo se ainda não publicada)", nullable = true) OffsetDateTime marcadorExpiraEm,
        @Schema(description = "SEM_MARCADOR, ATIVO, ATIVO_JANELA_RENOVACAO ou EXPIRADO") String situacaoMarcador,
        @Schema(description = "Renovações aprovadas até agora (não é prova de veracidade)") int totalRenovacoes,
        @Schema(description = "Máximo de renovações do tipo") int maxRenovacoes) {

    public record TipoResumo(Integer id, String nome, String categoria) {
    }

    public static OcorrenciaResponse de(Ocorrencia o, boolean mostrarAutor) {
        return new OcorrenciaResponse(
                o.getId(),
                new TipoResumo(o.getTipo().getId(), o.getTipo().getNome(), o.getTipo().getCategoria()),
                o.getTitulo(),
                o.getDescricao(),
                o.getLatitude(),
                o.getLongitude(),
                o.getEndereco(),
                o.getDataOcorrencia(),
                o.getDataCadastro(),
                o.getDataAtualizacao(),
                o.getStatus(),
                o.getRelevancia(),
                o.isAnonimato(),
                mostrarAutor ? o.getUsuarioId() : null,
                o.getMarcadorExpiraEm(),
                MarcadorPrazo.situacao(o.getStatus() == StatusOcorrencia.PUBLICADA, o.isMarcadorRemovido(),
                        o.getMarcadorExpiraEm(), java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC),
                        MarcadorPrazo.cicloDias(o.getTotalRenovacoes(), o.getTipo().getDuracaoMarcadorDias(),
                                o.getTipo().getExtensaoRenovacaoDias())).name(),
                o.getTotalRenovacoes(),
                o.getTipo().getMaxRenovacoes());
    }
}