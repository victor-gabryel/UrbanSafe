package br.com.urbansafe.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.com.urbansafe.backend.dto.EmergenciaDtos.AcionarVozRequest;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ChamadoResponse;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ComplementarRequest;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ConfiguracaoRequest;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ConfiguracaoResponse;
import br.com.urbansafe.backend.entity.AcaoHistorico;
import br.com.urbansafe.backend.entity.Ocorrencia;
import br.com.urbansafe.backend.entity.Relevancia;
import br.com.urbansafe.backend.entity.StatusOcorrencia;
import br.com.urbansafe.backend.entity.TipoOcorrencia;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.repository.EmergenciaRepository;
import br.com.urbansafe.backend.repository.EmergenciaRepository.Chamado;
import br.com.urbansafe.backend.repository.OcorrenciaRepository;
import br.com.urbansafe.backend.repository.TipoOcorrenciaRepository;
import br.com.urbansafe.backend.security.UsuarioPrincipal;

/**
 * Denúncia por voz (escopo 9.4 e 16.3.6). O aplicativo reconhece a palavra secreta NO APARELHO (nenhum áudio é
 * enviado nem guardado) e chama {@link #acionarPorVoz}. A API então cria, na mesma transação:
 * <ol>
 * <li>o CHAMADO privado (localização exata, estados e histórico), visível só ao dono;</li>
 * <li>a denúncia PÚBLICA por voz: marcador de 24 h, anônimo, sem texto livre e com localização generalizada em
 * uma grade (a posição exata nunca sai do chamado), no tipo reservado "Emergência não classificada".</li>
 * </ol>
 * Proteções contra falso acionamento: recurso precisa estar ativo, limite por hora, idempotência por janela curta
 * e cancelamento que retira o marcador na hora. A API não afirma que uma autoridade foi acionada.
 */
@Service
public class EmergenciaService {

    static final String TIPO_RESERVADO = "Emergência não classificada";

    private final EmergenciaRepository repository;
    private final OcorrenciaRepository ocorrenciaRepository;
    private final TipoOcorrenciaRepository tipoRepository;
    private final HistoricoService historicoOcorrencia;
    private final int maxPorHora;
    private final long janelaDuplicidadeSegundos;
    private final int duracaoHoras;
    private final double grade;

    public EmergenciaService(EmergenciaRepository repository, OcorrenciaRepository ocorrenciaRepository,
            TipoOcorrenciaRepository tipoRepository, HistoricoService historicoOcorrencia,
            @Value("${app.emergencia.max-acionamentos-por-hora:5}") int maxPorHora,
            @Value("${app.emergencia.janela-duplicidade-segundos:120}") long janelaDuplicidadeSegundos,
            @Value("${app.emergencia.duracao-marcador-horas:24}") int duracaoHoras,
            @Value("${app.emergencia.grade-graus:0.003}") double grade) {
        this.repository = repository;
        this.ocorrenciaRepository = ocorrenciaRepository;
        this.tipoRepository = tipoRepository;
        this.historicoOcorrencia = historicoOcorrencia;
        this.maxPorHora = maxPorHora;
        this.janelaDuplicidadeSegundos = janelaDuplicidadeSegundos;
        this.duracaoHoras = duracaoHoras;
        this.grade = grade;
    }

    // ---------------------------------------------------------------------- configuração

    @Transactional(readOnly = true)
    public ConfiguracaoResponse configuracao(UsuarioPrincipal principal) {
        return repository.configuracao(principal.id())
                .map(c -> new ConfiguracaoResponse(true, c.ativo(), c.palavraChave(), c.dataAtualizacao()))
                .orElse(new ConfiguracaoResponse(false, false, null, null));
    }

    @Transactional
    public ConfiguracaoResponse salvarConfiguracao(UsuarioPrincipal principal, ConfiguracaoRequest r) {
        String palavra = r.palavraChave().trim().replaceAll("\\s+", " ");
        if (palavra.length() < 3) {
            throw ApiException.badRequest("A palavra secreta deve ter ao menos 3 caracteres.");
        }
        repository.salvarConfiguracao(principal.id(), palavra, Boolean.TRUE.equals(r.ativo()));
        return configuracao(principal);
    }

    // ---------------------------------------------------------------------- acionamento

    @Transactional
    public ChamadoResponse acionarPorVoz(UsuarioPrincipal principal, AcionarVozRequest r) {
        var config = repository.configuracao(principal.id())
                .filter(c -> c.ativo())
                .orElseThrow(() -> ApiException.conflict(
                        "Ative a denúncia por voz e cadastre a palavra secreta antes de usá-la."));

        OffsetDateTime agora = OffsetDateTime.now(ZoneOffset.UTC);
        var duplicado = repository.abertoDesde(principal.id(), agora.minusSeconds(janelaDuplicidadeSegundos));
        if (duplicado.isPresent()) {
            return resposta(duplicado.get()); // reconhecimentos repetidos não geram denúncias duplicadas
        }
        if (repository.contarDesde(principal.id(), agora.minusHours(1)) >= maxPorHora) {
            throw ApiException.tooManyRequests("Muitos acionamentos na última hora. Se estiver em perigo, ligue 190.");
        }

        BigDecimal lat = r.latitude().setScale(7, RoundingMode.HALF_UP);
        BigDecimal lon = r.longitude().setScale(7, RoundingMode.HALF_UP);
        int chamadoId = repository.inserirChamado(principal.id(), lat, lon,
                r.precisaoMetros() == null ? null : r.precisaoMetros().setScale(2, RoundingMode.HALF_UP),
                config.id());
        repository.registrarHistorico(chamadoId, principal.id(), null, "ACIONADA",
                "Palavra secreta reconhecida no aparelho; fluxo de emergência iniciado.");
        repository.atualizarStatus(chamadoId, "RECEBIDA");
        repository.registrarHistorico(chamadoId, null, "ACIONADA", "RECEBIDA",
                "Chamado registrado pela API do UrbanSafe (não é confirmação de atendimento por autoridade).");

        TipoOcorrencia tipo = tipoRepository.findByNomeIgnoreCase(TIPO_RESERVADO)
                .orElseThrow(() -> new IllegalStateException("Tipo reservado '" + TIPO_RESERVADO + "' ausente."));

        Ocorrencia o = new Ocorrencia();
        o.setUsuarioId(principal.id());
        o.setTipo(tipo);
        o.setTitulo("Alerta de emergência");
        o.setDescricao("Alerta por voz, com localização aproximada.");
        o.setLatitude(generalizar(lat));
        o.setLongitude(generalizar(lon));
        o.setAnonimato(true);
        o.setRelevancia(Relevancia.ALTA);
        o.setStatus(StatusOcorrencia.PUBLICADA);
        o.setModalidade("RAPIDA_VOZ");
        o.setChamadoId(chamadoId);
        o.setMarcadorExpiraEm(agora.plusHours(duracaoHoras));
        Ocorrencia salva = ocorrenciaRepository.saveAndFlush(o);
        historicoOcorrencia.registrar(salva.getId(), principal.id(), AcaoHistorico.CRIACAO, null,
                StatusOcorrencia.PUBLICADA, "Denúncia por voz publicada (marcador de " + duracaoHoras
                        + " h, localização aproximada).");

        return resposta(repository.buscar(chamadoId).orElseThrow());
    }

    // ---------------------------------------------------------------------- complementar / cancelar / encerrar

    /**
     * Complementa o chamado quando for seguro. Informar o TIPO real usa a primeira edição livre da denúncia pública
     * (uma única vez, sem moderador); a descrição fica só no chamado privado e nunca vai ao marcador.
     */
    @Transactional
    public ChamadoResponse complementar(UsuarioPrincipal principal, Integer chamadoId, ComplementarRequest r) {
        if (r.vazio()) {
            throw ApiException.badRequest("Informe o tipo e/ou a descrição.");
        }
        Chamado c = doDono(principal, chamadoId);
        if (!List.of("ACIONADA", "RECEBIDA").contains(c.status())) {
            throw ApiException.conflict("O chamado está " + c.status() + " e não aceita mais complemento.");
        }
        String descricao = r.descricao() == null || r.descricao().isBlank() ? null : r.descricao().trim();
        Ocorrencia o = c.ocorrenciaId() == null ? null
                : ocorrenciaRepository.findByIdAndExcluidaEmIsNull(c.ocorrenciaId()).orElse(null);

        if (r.tipoOcorrenciaId() != null) {
            TipoOcorrencia tipo = tipoRepository.findById(r.tipoOcorrenciaId())
                    .orElseThrow(() -> ApiException.badRequest("Tipo de ocorrência inexistente."));
            if (!tipo.isAtivo() || tipo.isReservado()) {
                throw ApiException.badRequest("Tipo de ocorrência inválido ou inativo.");
            }
            if (o != null && !o.isMarcadorRemovido()) {
                if (o.getPrimeiraEdicaoLivreEm() != null) {
                    throw ApiException.conflict("A edição livre já foi usada; as próximas edições dependem de "
                            + "aprovação de um moderador.");
                }
                o.setTipo(tipo);
                o.usarPrimeiraEdicaoLivre();
                ocorrenciaRepository.saveAndFlush(o);
                historicoOcorrencia.registrar(o.getId(), principal.id(), AcaoHistorico.ATUALIZACAO, null, null,
                        "Primeira edição livre: tipo real informado (campos alterados: tipo).");
            }
        }
        repository.complementar(chamadoId, r.tipoOcorrenciaId(), descricao);
        repository.registrarHistorico(chamadoId, principal.id(), c.status(), c.status(),
                "Chamado complementado pelo usuário.");
        return resposta(repository.buscar(chamadoId).orElseThrow());
    }

    /** Cancelamento: tem o mesmo efeito da remoção do marcador pelo autor (escopo 16.3.6). */
    @Transactional
    public ChamadoResponse cancelar(UsuarioPrincipal principal, Integer chamadoId) {
        Chamado c = doDono(principal, chamadoId);
        if (!List.of("ACIONADA", "RECEBIDA").contains(c.status())) {
            throw ApiException.conflict("O chamado está " + c.status() + " e não pode ser cancelado.");
        }
        repository.atualizarStatus(chamadoId, "CANCELADA");
        repository.registrarHistorico(chamadoId, principal.id(), c.status(), "CANCELADA",
                "Acionamento cancelado pelo usuário.");
        retirarMarcador(principal, c, "Acionamento cancelado pelo autor: marcador retirado.");
        return resposta(repository.buscar(chamadoId).orElseThrow());
    }

    /** O usuário informa que a situação acabou. Encerra o chamado e retira o marcador público. */
    @Transactional
    public ChamadoResponse encerrar(UsuarioPrincipal principal, Integer chamadoId) {
        Chamado c = doDono(principal, chamadoId);
        if (!"RECEBIDA".equals(c.status()) && !"ACIONADA".equals(c.status())) {
            throw ApiException.conflict("O chamado está " + c.status() + " e não pode ser encerrado.");
        }
        repository.atualizarStatus(chamadoId, "ENCERRADA");
        repository.registrarHistorico(chamadoId, principal.id(), c.status(), "ENCERRADA",
                "Encerrado pelo usuário (situação resolvida).");
        retirarMarcador(principal, c, "Chamado encerrado pelo autor: marcador retirado.");
        return resposta(repository.buscar(chamadoId).orElseThrow());
    }

    @Transactional(readOnly = true)
    public ChamadoResponse buscar(UsuarioPrincipal principal, Integer chamadoId) {
        return resposta(doDono(principal, chamadoId));
    }

    @Transactional(readOnly = true)
    public List<ChamadoResponse> meus(UsuarioPrincipal principal) {
        return repository.doUsuario(principal.id(), 50).stream().map(this::resposta).toList();
    }

    // ----------------------------------------------------------------------

    private void retirarMarcador(UsuarioPrincipal principal, Chamado c, String descricao) {
        if (c.ocorrenciaId() == null) {
            return;
        }
        ocorrenciaRepository.findByIdAndExcluidaEmIsNull(c.ocorrenciaId()).ifPresent(o -> {
            if (!o.isMarcadorRemovido()) {
                o.removerMarcador();
                ocorrenciaRepository.saveAndFlush(o);
                historicoOcorrencia.registrar(o.getId(), principal.id(), AcaoHistorico.MARCADOR_REMOVIDO,
                        o.getStatus(), o.getStatus(), descricao);
            }
        });
    }

    /** Chamado de outra pessoa é indistinguível de inexistente (404): a localização exata é privada. */
    private Chamado doDono(UsuarioPrincipal principal, Integer id) {
        return repository.buscar(id).filter(c -> principal.id().equals(c.usuarioId()))
                .orElseThrow(() -> ApiException.notFound("Chamado não encontrado."));
    }

    /** Centro da célula da grade: generaliza a posição pública (padrão ~330 m). */
    BigDecimal generalizar(BigDecimal valor) {
        double celula = Math.floor(valor.doubleValue() / grade) * grade + grade / 2.0;
        return BigDecimal.valueOf(celula).setScale(7, RoundingMode.HALF_UP);
    }

    private ChamadoResponse resposta(Chamado c) {
        return new ChamadoResponse(c.id(), c.status(), c.latitude(), c.longitude(), c.precisao(),
                c.dataAcionamento(), c.dataAtualizacao(), c.tipoOcorrenciaId(), c.descricao(), c.ocorrenciaId(),
                c.marcadorExpiraEm(), ChamadoResponse.AVISO);
    }
}
