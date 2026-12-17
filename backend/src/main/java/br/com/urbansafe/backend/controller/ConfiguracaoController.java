package br.com.urbansafe.backend.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import br.com.urbansafe.backend.config.OpenApiConfig;
import br.com.urbansafe.backend.dto.ConfiguracaoResponse;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.security.UsuarioPrincipal;

@RestController
@RequestMapping("/api/admin/configuracoes")
@Tag(name = "Administração", description = "Somente ADMINISTRADOR.")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_BEARER)
public class ConfiguracaoController {

    private final ConfiguracaoResponse configuracao;

    public ConfiguracaoController(
            @Value("${app.midias.max-por-ocorrencia:10}") int midiasMaxPorOcorrencia,
            @Value("${app.midias.max-bytes-imagem:10485760}") long midiasMaxBytesImagem,
            @Value("${app.midias.max-bytes-video:52428800}") long midiasMaxBytesVideo,
            @Value("${app.midias.max-bytes-audio:10485760}") long midiasMaxBytesAudio,
            @Value("${app.midias.max-bytes-documento:10485760}") long midiasMaxBytesDocumento,
            @Value("${app.mapa.max-resultados:500}") int mapaMaxMarcadores,
            @Value("${app.mapa.max-lado-bbox-graus:5.0}") double mapaMaxLadoBboxGraus,
            @Value("${app.mapa.calor.max-celulas:2000}") int mapaCalorMaxCelulas,
            @Value("${app.rotas.distancia-maxima-km:30}") double rotasDistanciaMaximaKm,
            @Value("${app.rotas.exposicao.distancia-metros:150}") int rotasExposicaoDistanciaMetros,
            @Value("${app.rotas.exposicao.periodo-dias:180}") int rotasExposicaoPeriodoDias,
            @Value("${app.rotas.exposicao.meia-vida-dias:60}") int rotasExposicaoMeiaVidaDias,
            @Value("${app.emergencia.duracao-marcador-horas:24}") int emergenciaDuracaoMarcadorHoras,
            @Value("${app.jwt.access-expiration-minutes:15}") int jwtAccessExpiracaoMinutos,
            @Value("${app.jwt.refresh-expiration-days:7}") int jwtRefreshExpiracaoDias) {
        this.configuracao = new ConfiguracaoResponse(midiasMaxPorOcorrencia, midiasMaxBytesImagem, midiasMaxBytesVideo,
                midiasMaxBytesAudio, midiasMaxBytesDocumento, mapaMaxMarcadores, mapaMaxLadoBboxGraus,
                mapaCalorMaxCelulas, rotasDistanciaMaximaKm, rotasExposicaoDistanciaMetros, rotasExposicaoPeriodoDias,
                rotasExposicaoMeiaVidaDias, emergenciaDuracaoMarcadorHoras, jwtAccessExpiracaoMinutos,
                jwtRefreshExpiracaoDias);
    }

    @Operation(summary = "Parâmetros operacionais do sistema", description = "Perfil: ADMINISTRADOR. Somente leitura: os valores vêm da configuração do servidor "
            + "(variáveis de ambiente) e não incluem segredos. A duração dos marcadores e as renovações são configuradas por tipo de ocorrência.")
    @ApiResponse(responseCode = "200", description = "Parâmetros vigentes")
    @ApiResponse(responseCode = "401", description = "Não autenticado")
    @ApiResponse(responseCode = "403", description = "Sem permissão (exige ADMINISTRADOR)")
    @GetMapping
    public ResponseEntity<ConfiguracaoResponse> consultar(@AuthenticationPrincipal UsuarioPrincipal principal) {
        if (principal == null || !principal.isAdministrador()) {
            throw ApiException.forbidden("Somente administradores podem consultar as configurações.");
        }
        return ResponseEntity.ok(configuracao);
    }
}
