package br.com.urbansafe.backend.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

import br.com.urbansafe.backend.dto.ConfiguracaoResponse;
import br.com.urbansafe.backend.exception.ApiException;
import br.com.urbansafe.backend.security.UsuarioPrincipal;

class ConfiguracaoControllerTest {

    private final ConfiguracaoController controller = new ConfiguracaoController(10, 10485760L, 52428800L, 10485760L,
            10485760L, 500, 5.0, 2000, 30.0, 150, 180, 60, 24, 15, 7);

    @Test
    void administradorConsultaOsParametros() {
        var admin = new UsuarioPrincipal(1, "admin@urbansafe.test", "ADMINISTRADOR");
        ConfiguracaoResponse r = controller.consultar(admin).getBody();
        assertEquals(10, r.midiasMaxPorOcorrencia());
        assertEquals(500, r.mapaMaxMarcadores());
        assertEquals(15, r.jwtAccessExpiracaoMinutos());
    }

    @Test
    void gestorEUsuarioComumRecebemProibido() {
        var gestor = new UsuarioPrincipal(2, "gestor@urbansafe.test", "GESTOR");
        var usuario = new UsuarioPrincipal(3, "user@urbansafe.test", "USUARIO");
        assertThrows(ApiException.class, () -> controller.consultar(gestor));
        assertThrows(ApiException.class, () -> controller.consultar(usuario));
        assertThrows(ApiException.class, () -> controller.consultar(null));
    }
}
