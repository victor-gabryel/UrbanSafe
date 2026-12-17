package br.com.urbansafe.backend.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

import br.com.urbansafe.backend.config.OpenApiConfig;
import br.com.urbansafe.backend.dto.EmergenciaDtos.AcionarVozRequest;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ChamadoResponse;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ComplementarRequest;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ConfiguracaoRequest;
import br.com.urbansafe.backend.dto.EmergenciaDtos.ConfiguracaoResponse;
import br.com.urbansafe.backend.security.UsuarioPrincipal;
import br.com.urbansafe.backend.service.EmergenciaService;

@RestController
@RequestMapping("/api/emergencias")
@Tag(name = "Emergência e denúncia por voz", description = "Palavra secreta, acionamento por voz, chamado privado e cancelamento. "
        + "Exige login; cada usuário acessa somente os próprios chamados.")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_BEARER)
public class EmergenciaController {

    private final EmergenciaService service;

    public EmergenciaController(EmergenciaService service) {
        this.service = service;
    }

    @Operation(summary = "Consultar a configuração da palavra secreta (dono)")
    @GetMapping("/configuracao")
    public ResponseEntity<ConfiguracaoResponse> configuracao(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return ResponseEntity.ok(service.configuracao(principal));
    }

    @Operation(summary = "Cadastrar/atualizar a palavra secreta e ativar o recurso (dono)")
    @PutMapping("/configuracao")
    public ResponseEntity<ConfiguracaoResponse> salvarConfiguracao(@AuthenticationPrincipal UsuarioPrincipal principal,
            @Valid @RequestBody ConfiguracaoRequest request) {
        return ResponseEntity.ok(service.salvarConfiguracao(principal, request));
    }

    @Operation(summary = "Acionar a denúncia por voz", description = "Chamado pelo app depois de reconhecer a palavra secreta no aparelho. "
            + "Cria o chamado privado (posição exata) e o marcador público de 24 h com localização aproximada, anônimo e sem mídia. "
            + "Reenvios dentro de 2 minutos devolvem o mesmo chamado; mais de 5 por hora → 429.")
    @ApiResponse(responseCode = "201", description = "Chamado registrado")
    @ApiResponse(responseCode = "400", description = "Coordenadas inválidas")
    @ApiResponse(responseCode = "409", description = "Recurso não ativado")
    @ApiResponse(responseCode = "429", description = "Limite de acionamentos por hora")
    @PostMapping("/voz")
    public ResponseEntity<ChamadoResponse> acionar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @Valid @RequestBody AcionarVozRequest request) {
        ChamadoResponse r = service.acionarPorVoz(principal, request);
        return ResponseEntity.created(URI.create("/api/emergencias/" + r.id())).body(r);
    }

    @Operation(summary = "Meus chamados")
    @GetMapping("/me")
    public ResponseEntity<List<ChamadoResponse>> meus(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return ResponseEntity.ok(service.meus(principal));
    }

    @Operation(summary = "Consultar um chamado (dono)")
    @GetMapping("/{id}")
    public ResponseEntity<ChamadoResponse> buscar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id) {
        return ResponseEntity.ok(service.buscar(principal, id));
    }

    @Operation(summary = "Complementar o chamado (tipo e descrição)", description = "O tipo usa a primeira edição livre do marcador. "
            + "A descrição fica só no chamado privado.")
    @PatchMapping("/{id}")
    public ResponseEntity<ChamadoResponse> complementar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id, @Valid @RequestBody ComplementarRequest request) {
        return ResponseEntity.ok(service.complementar(principal, id, request));
    }

    @Operation(summary = "Cancelar o acionamento (retira o marcador na hora)")
    @PostMapping("/{id}/cancelar")
    public ResponseEntity<ChamadoResponse> cancelar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id) {
        return ResponseEntity.ok(service.cancelar(principal, id));
    }

    @Operation(summary = "Encerrar o chamado (situação resolvida; retira o marcador)")
    @PostMapping("/{id}/encerrar")
    public ResponseEntity<ChamadoResponse> encerrar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id) {
        return ResponseEntity.ok(service.encerrar(principal, id));
    }
}
