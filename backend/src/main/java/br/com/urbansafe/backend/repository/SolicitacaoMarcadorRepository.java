package br.com.urbansafe.backend.repository;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import br.com.urbansafe.backend.entity.SolicitacaoMarcador;
import br.com.urbansafe.backend.entity.StatusSolicitacao;
import br.com.urbansafe.backend.entity.TipoSolicitacao;

public interface SolicitacaoMarcadorRepository extends JpaRepository<SolicitacaoMarcador, Integer> {

    boolean existsByOcorrenciaIdAndTipoAndStatus(Integer ocorrenciaId, TipoSolicitacao tipo, StatusSolicitacao status);

    boolean existsByEvidenciaOcorrenciaId(Integer evidenciaOcorrenciaId);

    List<SolicitacaoMarcador> findByOcorrenciaIdOrderByDataSolicitacaoDescIdDesc(Integer ocorrenciaId);

    List<SolicitacaoMarcador> findByOcorrenciaIdAndStatus(Integer ocorrenciaId, StatusSolicitacao status);

    /** A mídia já foi usada para comprovar outra renovação? */
    @Query("select count(s) > 0 from SolicitacaoMarcador s join s.midiaIds m where m = :midiaId")
    boolean midiaJaUtilizada(@Param("midiaId") Integer midiaId);

    /** Fila de moderação: pendentes do marcador que vence primeiro. */
    @Query(value = "select s from SolicitacaoMarcador s, Ocorrencia o where o.id = s.ocorrenciaId "
            + "and s.status = br.com.urbansafe.backend.entity.StatusSolicitacao.PENDENTE "
            + "and s.tipo = br.com.urbansafe.backend.entity.TipoSolicitacao.RENOVACAO "
            + "order by o.marcadorExpiraEm asc, s.id asc",
            countQuery = "select count(s) from SolicitacaoMarcador s where "
                    + "s.status = br.com.urbansafe.backend.entity.StatusSolicitacao.PENDENTE "
                    + "and s.tipo = br.com.urbansafe.backend.entity.TipoSolicitacao.RENOVACAO")
    Page<SolicitacaoMarcador> filaPendentes(Pageable pageable);
}
