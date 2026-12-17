package br.com.urbansafe.backend.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

import br.com.urbansafe.backend.config.OpenApiConfig;
import br.com.urbansafe.backend.dto.DecidirRenovacaoRequest;
import br.com.urbansafe.backend.dto.OcorrenciaResponse;
import br.com.urbansafe.backend.dto.PaginaResponse;
import br.com.urbansafe.backend.dto.ReativarMarcadorRequest;
import br.com.urbansafe.backend.dto.RenovacaoResponse;
import br.com.urbansafe.backend.dto.RenovarMarcadorRequest;
import br.com.urbansafe.backend.security.UsuarioPrincipal;
import br.com.urbansafe.backend.service.MarcadorService;

@RestController
@Tag(name = "Marcadores", description = "Renovação de marcadores com nova evidência, fila do moderador e reativação.")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_BEARER)
public class MarcadorController {

    private final MarcadorService service;

    public MarcadorController(MarcadorService service) {
        this.service = service;
    }

    @Operation(summary = "Solicitar renovação do marcador (autor)", description = "Perfil: somente o autor, na janela de renovação "
            + "(últimos 25% do prazo). Exige NOVA evidência: mídias enviadas em POST /api/ocorrencias/{id}/midias/evidencia "
            + "ou uma nova ocorrência do mesmo autor próxima ao marcador. Não há renovação automática; a prorrogação só "
            + "ocorre após aprovação de um moderador.")
    @ApiResponse(responseCode = "201", description = "Solicitação registrada (PENDENTE)")
    @ApiResponse(responseCode = "400", description = "Sem evidência nova ou evidência inválida")
    @ApiResponse(responseCode = "403", description = "Não é o autor")
    @ApiResponse(responseCode = "409", description = "Fora da janela, vencido, limite atingido ou já há pedido pendente")
    @PostMapping("/api/ocorrencias/{id}/renovacoes")
    public ResponseEntity<RenovacaoResponse> solicitar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id, @Valid @RequestBody RenovarMarcadorRequest request) {
        RenovacaoResponse r = service.solicitarRenovacao(principal, id, request);
        return ResponseEntity.created(URI.create("/api/ocorrencias/" + id + "/renovacoes")).body(r);
    }

    @Operation(summary = "Histórico de renovações do marcador", description = "Perfis: autor, GESTOR e ADMINISTRADOR.")
    @GetMapping("/api/ocorrencias/{id}/renovacoes")
    public ResponseEntity<List<RenovacaoResponse>> listar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id) {
        return ResponseEntity.ok(service.listar(principal, id));
    }

    @Operation(summary = "Fila de renovações pendentes", description = "Perfis: GESTOR e ADMINISTRADOR. Ordenada pelo vencimento mais próximo.")
    @GetMapping("/api/admin/ocorrencias/renovacoes/pendentes")
    public ResponseEntity<PaginaResponse<RenovacaoResponse>> pendentes(
            @AuthenticationPrincipal UsuarioPrincipal principal,
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "limit", defaultValue = "20") int limit) {
        return ResponseEntity.ok(service.pendentes(principal, page, limit));
    }

    @Operation(summary = "Aprovar ou rejeitar uma renovação", description = "Perfis: GESTOR e ADMINISTRADOR (não o próprio autor). "
            + "Rejeitar exige justificativa. Acima do limite do tipo só com excecao=true e justificativa.")
    @PostMapping("/api/admin/ocorrencias/renovacoes/{solicitacaoId}/decisao")
    public ResponseEntity<RenovacaoResponse> decidir(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer solicitacaoId, @Valid @RequestBody DecidirRenovacaoRequest request) {
        return ResponseEntity.ok(service.decidir(principal, solicitacaoId, request));
    }

    @Operation(summary = "Reativar marcador expirado (excepcional)", description = "Perfis: GESTOR e ADMINISTRADOR. Justificativa obrigatória; "
            + "fica no histórico da ocorrência.")
    @PostMapping("/api/admin/ocorrencias/{id}/reativar-marcador")
    public ResponseEntity<OcorrenciaResponse> reativar(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id, @Valid @RequestBody ReativarMarcadorRequest request) {
        return ResponseEntity.ok(service.reativar(principal, id, request));
    }
}
