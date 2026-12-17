package br.com.urbansafe.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import br.com.urbansafe.backend.repository.PerfilRepository;
import br.com.urbansafe.backend.repository.UsuarioRepository;

/**
 * Único mecanismo autorizado para criar o PRIMEIRO administrador: na inicialização, se ADMIN_BOOTSTRAP_EMAIL
 * estiver definido, a conta existente, ativa e com e-mail verificado com esse endereço é promovida, desde que
 * ainda NÃO exista nenhum ADMINISTRADOR. Depois disso a variável não tem efeito, e a API nunca concede o perfil.
 */
@Component
public class AdministradorInicial implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdministradorInicial.class);

    private final UsuarioRepository usuarioRepository;
    private final PerfilRepository perfilRepository;
    private final AuditoriaService auditoria;
    private final String email;

    public AdministradorInicial(UsuarioRepository usuarioRepository, PerfilRepository perfilRepository,
            AuditoriaService auditoria, @Value("${app.admin.bootstrap-email:}") String email) {
        this.usuarioRepository = usuarioRepository;
        this.perfilRepository = perfilRepository;
        this.auditoria = auditoria;
        this.email = email == null ? "" : email.trim();
    }

    @Override
    public void run(ApplicationArguments args) {
        promover();
    }

    @Transactional
    public void promover() {
        if (email.isEmpty() || usuarioRepository.existsByPerfilNome("ADMINISTRADOR")) {
            return;
        }
        var alvo = usuarioRepository.findComPerfilByEmailIgnoreCase(email);
        if (alvo.isEmpty() || !alvo.get().isAtivo() || !alvo.get().isEmailVerificado()) {
            log.warn("ADMIN_BOOTSTRAP_EMAIL definido, mas não há conta ativa e verificada com esse e-mail.");
            return;
        }
        var usuario = alvo.get();
        usuario.setPerfil(perfilRepository.findByNome("ADMINISTRADOR")
                .orElseThrow(() -> new IllegalStateException("Perfil ADMINISTRADOR não encontrado no banco.")));
        usuarioRepository.save(usuario);
        auditoria.registrar(usuario.getId(), "ADMINISTRADOR_INICIAL", "usuarios", usuario.getId(),
                "Promovido pelo mecanismo de implantação (ADMIN_BOOTSTRAP_EMAIL).");
        log.info("Administrador inicial definido (id {}).", usuario.getId());
    }
}
