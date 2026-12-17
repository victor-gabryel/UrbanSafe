package br.com.urbansafe.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "tipos_ocorrencia")
public class TipoOcorrencia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "nome", nullable = false, length = 100)
    private String nome;

    @Column(name = "descricao")
    private String descricao;

    @Column(name = "categoria", length = 80)
    private String categoria;

    @Column(name = "ativo", nullable = false)
    private boolean ativo = true;

    @Column(name = "exige_revisao", nullable = false)
    private boolean exigeRevisao = true;

    @Column(name = "duracao_marcador_dias", nullable = false)
    private int duracaoMarcadorDias = 30;

    @Column(name = "extensao_renovacao_dias", nullable = false)
    private int extensaoRenovacaoDias = 15;

    @Column(name = "max_renovacoes", nullable = false)
    private int maxRenovacoes = 3;

    /** Tipo de uso interno (ex.: "Emergência não classificada"): não é selecionável em registros comuns. */
    @Column(name = "reservado", nullable = false)
    private boolean reservado = false;

    public TipoOcorrencia() {
    }

    public Integer getId() {
        return id;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getDescricao() {
        return descricao;
    }

    public void setDescricao(String descricao) {
        this.descricao = descricao;
    }

    public String getCategoria() {
        return categoria;
    }

    public void setCategoria(String categoria) {
        this.categoria = categoria;
    }

    public boolean isAtivo() {
        return ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }

    public boolean isExigeRevisao() {
        return exigeRevisao;
    }

    public void setExigeRevisao(boolean exigeRevisao) {
        this.exigeRevisao = exigeRevisao;
    }

    public int getDuracaoMarcadorDias() {
        return duracaoMarcadorDias;
    }

    public void setDuracaoMarcadorDias(int duracaoMarcadorDias) {
        this.duracaoMarcadorDias = duracaoMarcadorDias;
    }

    public int getExtensaoRenovacaoDias() {
        return extensaoRenovacaoDias;
    }

    public void setExtensaoRenovacaoDias(int extensaoRenovacaoDias) {
        this.extensaoRenovacaoDias = extensaoRenovacaoDias;
    }

    public int getMaxRenovacoes() {
        return maxRenovacoes;
    }

    public void setMaxRenovacoes(int maxRenovacoes) {
        this.maxRenovacoes = maxRenovacoes;
    }

    public boolean isReservado() {
        return reservado;
    }
}