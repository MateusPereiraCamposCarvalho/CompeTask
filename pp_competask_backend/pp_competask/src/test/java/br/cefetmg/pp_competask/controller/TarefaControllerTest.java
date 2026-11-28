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
import br.cefetmg.pp_competask.service.TarefaComCheckinException;
import br.cefetmg.pp_competask.service.TarefaService;

class TarefaControllerTest {
    @Test
    void identificaOConflitoDeCheckinNaResposta() {
        Usuario usuario = new Usuario();
        usuario.setIdUsuario(1L);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(new UsuarioAutenticado(usuario), null, List.of()));
        try {
            TarefaService service = mock(TarefaService.class);
            TarefaController controller = new TarefaController();
            ReflectionTestUtils.setField(controller, "tarefaService", service);
            doThrow(new TarefaComCheckinException()).when(service).excluir(5L, 1L);

            var resposta = controller.excluir(5L);

            assertEquals(HttpStatus.CONFLICT, resposta.getStatusCode());
            assertEquals(Map.of("code", "TAREFA_COM_CHECKIN",
                    "message", "Esta tarefa não pode ser excluída porque já recebeu um check-in."), resposta.getBody());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
