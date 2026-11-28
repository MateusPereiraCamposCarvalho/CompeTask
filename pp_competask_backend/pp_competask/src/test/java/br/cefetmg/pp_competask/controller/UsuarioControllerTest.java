package br.cefetmg.pp_competask.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import br.cefetmg.pp_competask.dto.UsuarioRequestDTO;
import br.cefetmg.pp_competask.service.UsuarioService;

class UsuarioControllerTest {
    @Test
    void retornaMensagemDeEmailDuplicadoNoCorpoDaResposta() {
        UsuarioService service = mock(UsuarioService.class);
        UsuarioController controller = new UsuarioController();
        ReflectionTestUtils.setField(controller, "usuarioService", service);
        UsuarioRequestDTO usuario = new UsuarioRequestDTO();
        when(service.inserir(usuario)).thenThrow(new IllegalArgumentException("E-mail já cadastrado."));

        var resposta = controller.inserir(usuario);

        assertEquals(HttpStatus.BAD_REQUEST, resposta.getStatusCode());
        assertEquals(Map.of("message", "E-mail já cadastrado."), resposta.getBody());
    }
}
