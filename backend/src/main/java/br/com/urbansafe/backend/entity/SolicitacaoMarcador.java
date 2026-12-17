package br.com.urbansafe.backend.entity;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashSet;
import java.util.Set;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/**
 * Pedido de renovação de um marcador, com a EVIDÊNCIA que o sustenta (mídias novas e/ou uma nova ocorrência).
 * Nunca é apagada: o histórico de confirmações e renovações é preservado.
 */
@Entity
@Table(name = "solicitacoes_marcador")
public class SolicitacaoMarcador {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "ocorrencia_id", nullable = false, updatable = false)
    private Integer ocorrenciaId;

    @Column(name = "usuario_id", nullable = false, updatable = false)
    private Integer usuarioId;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo", nullable = false, updatable = false, length = 15)
    private TipoSolicitacao tipo;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 15)
    private StatusSolicitacao status = StatusSolicitacao.PENDENTE;

    @Column(name = "observacao")
    private String observacao;

    @Column(name = "evidencia_ocorrencia_id", updatable = false)
    private Integer evidenciaOcorrenciaId;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "solicitacao_marcador_midias", joinColumns = @JoinColumn(name = "solicitacao_id"))
    @Column(name = "midia_id")
    private Set<Integer> midiaIds = new LinkedHashSet<>();

    @Column(name = "prazo_anterior")
    private OffsetDateTime prazoAnterior;

    @Column(name = "prazo_novo")
    private OffsetDateTime prazoNovo;

    @Column(name = "decidido_por")
    private Integer decididoPor;

    @Column(name = "justificativa_decisao")
    private String justificativaDecisao;

    @Column(name = "excecao", nullable = false)
    private boolean excecao;

    @Column(name = "data_solicitacao", nullable = false, updatable = false)
    private OffsetDateTime dataSolicitacao;

    @Column(name = "data_decisao")
    private OffsetDateTime dataDecisao;

    public SolicitacaoMarcador() {
    }

    public static SolicitacaoMarcador renovacao(Integer ocorrenciaId, Integer usuarioId, String observacao,
            Set<Integer> midiaIds, Integer evidenciaOcorrenciaId, OffsetDateTime prazoAtual) {
        SolicitacaoMarcador s = new SolicitacaoMarcador();
        s.ocorrenciaId = ocorrenciaId;
        s.usuarioId = usuarioId;
        s.tipo = TipoSolicitacao.RENOVACAO;
        s.observacao = observacao;
        s.midiaIds = new LinkedHashSet<>(midiaIds);
        s.evidenciaOcorrenciaId = evidenciaOcorrenciaId;
        s.prazoAnterior = prazoAtual;
        return s;
    }

    @PrePersist
    protected void aoCriar() {
        if (dataSolicitacao == null) {
            dataSolicitacao = OffsetDateTime.now(ZoneOffset.UTC);
        }
    }

    public boolean pendente() {
        return status == StatusSolicitacao.PENDENTE;
    }

    public void aprovar(Integer decisor, OffsetDateTime quando, OffsetDateTime novoPrazo, String justificativa,
            boolean excecao) {
        this.status = StatusSolicitacao.APLICADA;
        this.decididoPor = decisor;
        this.dataDecisao = quando;
        this.prazoNovo = novoPrazo;
        this.justificativaDecisao = justificativa;
        this.excecao = excecao;
    }

    /** decisor nulo = encerramento automático (ex.: autor removeu o marcador). */
    public void rejeitar(Integer decisor, OffsetDateTime quando, String justificativa) {
        this.status = StatusSolicitacao.REJEITADA;
        this.decididoPor = decisor;
        this.dataDecisao = quando;
        this.justificativaDecisao = justificativa;
    }

    public Integer getId() {
        return id;
    }

    public Integer getOcorrenciaId() {
        return ocorrenciaId;
    }

    public Integer getUsuarioId() {
        return usuarioId;
    }

    public TipoSolicitacao getTipo() {
        return tipo;
    }

    public StatusSolicitacao getStatus() {
        return status;
    }

    public String getObservacao() {
        return observacao;
    }

    public Integer getEvidenciaOcorrenciaId() {
        return evidenciaOcorrenciaId;
    }

    public Set<Integer> getMidiaIds() {
        return midiaIds;
    }

    public OffsetDateTime getPrazoAnterior() {
        return prazoAnterior;
    }

    public OffsetDateTime getPrazoNovo() {
        return prazoNovo;
    }

    public String getJustificativaDecisao() {
        return justificativaDecisao;
    }

    public boolean isExcecao() {
        return excecao;
    }

    public OffsetDateTime getDataSolicitacao() {
        return dataSolicitacao;
    }

    public OffsetDateTime getDataDecisao() {
        return dataDecisao;
    }
}
