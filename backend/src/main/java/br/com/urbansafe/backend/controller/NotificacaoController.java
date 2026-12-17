package br.com.urbansafe.backend.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

import br.com.urbansafe.backend.config.OpenApiConfig;
import br.com.urbansafe.backend.dto.NotificacaoResponse;
import br.com.urbansafe.backend.dto.PaginaResponse;
import br.com.urbansafe.backend.security.UsuarioPrincipal;
import br.com.urbansafe.backend.service.NotificacaoService;

@RestController
@RequestMapping("/api/notificacoes")
@Tag(name = "Notificações", description = "Avisos do próprio usuário (ex.: marcador próximo do vencimento). Exige login.")
@SecurityRequirement(name = OpenApiConfig.ESQUEMA_BEARER)
public class NotificacaoController {

    private final NotificacaoService service;

    public NotificacaoController(NotificacaoService service) {
        this.service = service;
    }

    @Operation(summary = "Listar minhas notificações", description = "Perfis: qualquer usuário autenticado; cada um vê só as próprias.")
    @ApiResponse(responseCode = "200", description = "Página de notificações")
    @GetMapping
    public ResponseEntity<PaginaResponse<NotificacaoResponse>> listar(
            @AuthenticationPrincipal UsuarioPrincipal principal,
            @RequestParam(name = "apenasNaoLidas", defaultValue = "false") boolean apenasNaoLidas,
            @RequestParam(name = "page", defaultValue = "1") int page,
            @RequestParam(name = "limit", defaultValue = "20") int limit) {
        return ResponseEntity.ok(service.listar(principal, apenasNaoLidas, page, limit));
    }

    @Operation(summary = "Quantidade de notificações não lidas")
    @GetMapping("/nao-lidas/contagem")
    public ResponseEntity<Map<String, Long>> contar(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return ResponseEntity.ok(Map.of("naoLidas", service.contarNaoLidas(principal)));
    }

    @Operation(summary = "Marcar uma notificação como lida")
    @ApiResponse(responseCode = "204", description = "Marcada como lida")
    @ApiResponse(responseCode = "404", description = "Notificação inexistente ou de outro usuário")
    @PatchMapping("/{id}/lida")
    public ResponseEntity<Void> marcarLida(@AuthenticationPrincipal UsuarioPrincipal principal,
            @PathVariable Integer id) {
        service.marcarLida(principal, id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Marcar todas as notificações como lidas")
    @PostMapping("/lidas")
    public ResponseEntity<Map<String, Integer>> marcarTodas(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return ResponseEntity.ok(Map.of("atualizadas", service.marcarTodasLidas(principal)));
    }
}
