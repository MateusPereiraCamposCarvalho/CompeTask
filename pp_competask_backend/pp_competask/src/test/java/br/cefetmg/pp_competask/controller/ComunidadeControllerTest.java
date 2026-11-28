package br.cefetmg.pp_competask.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.security.UsuarioAutenticado;
import br.cefetmg.pp_competask.service.ComunidadeComDadosException;
import br.cefetmg.pp_competask.service.ComunidadeService;

class ComunidadeControllerTest {
    @Test
    void informaOConflitoQuandoHaTarefasOuCheckins() throws Exception {
        Usuario usuario = new Usuario();
        usuario.setIdUsuario(1L);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(new UsuarioAutenticado(usuario), null, List.of()));
        try {
            ComunidadeService service = mock(ComunidadeService.class);
            ComunidadeController controller = new ComunidadeController();
            ReflectionTestUtils.setField(controller, "comunidadeService", service);
            doThrow(new ComunidadeComDadosException()).when(service).excluir(7L, 1L);

            var resposta = controller.excluir(7L);

            assertEquals(HttpStatus.CONFLICT, resposta.getStatusCode());
            assertEquals(Map.of("code", "COMUNIDADE_COM_DADOS",
                    "message", "Não é possível excluir uma comunidade que possui tarefas ou check-ins."), resposta.getBody());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
