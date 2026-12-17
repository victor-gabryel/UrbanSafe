package br.com.urbansafe.backend.dto;

import java.time.OffsetDateTime;
import java.util.List;

import br.com.urbansafe.backend.entity.SolicitacaoMarcador;
import br.com.urbansafe.backend.entity.StatusSolicitacao;
import br.com.urbansafe.backend.entity.TipoSolicitacao;

public record RenovacaoResponse(
        Integer id,
        Integer ocorrenciaId,
        TipoSolicitacao tipo,
        StatusSolicitacao status,
        String observacao,
        List<Integer> midiaIds,
        Integer ocorrenciaEvidenciaId,
        OffsetDateTime prazoAnterior,
        OffsetDateTime prazoNovo,
        OffsetDateTime dataSolicitacao,
        OffsetDateTime dataDecisao,
        String justificativaDecisao,
        boolean excecao) {

    public static RenovacaoResponse de(SolicitacaoMarcador s) {
        return new RenovacaoResponse(s.getId(), s.getOcorrenciaId(), s.getTipo(), s.getStatus(), s.getObservacao(),
                List.copyOf(s.getMidiaIds()), s.getEvidenciaOcorrenciaId(), s.getPrazoAnterior(), s.getPrazoNovo(),
                s.getDataSolicitacao(), s.getDataDecisao(), s.getJustificativaDecisao(), s.isExcecao());
    }
}
