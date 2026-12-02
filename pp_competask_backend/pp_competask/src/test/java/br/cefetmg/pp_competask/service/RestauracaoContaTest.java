package br.cefetmg.pp_competask.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import br.cefetmg.pp_competask.controller.UsuarioController;
import br.cefetmg.pp_competask.dto.UsuarioRequestDTO;
import br.cefetmg.pp_competask.model.Sessao;
import br.cefetmg.pp_competask.model.Tarefa;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.SessaoRepository;
import br.cefetmg.pp_competask.repository.UsuarioRepository;
import br.cefetmg.pp_competask.security.JwtService;
import br.cefetmg.pp_competask.security.UsuarioAutenticado;
import jakarta.persistence.EntityManager;

@DataJpaTest(properties = {
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=chave-para-teste-com-mais-de-trinta-e-dois-caracteres",
        "jwt.expiration=3600000"
})
@Import({ UsuarioService.class, SessaoService.class, JwtService.class, BCryptPasswordEncoder.class })
class RestauracaoContaTest {
    @Autowired private UsuarioService service;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private SessaoRepository sessoes;
    @Autowired private BCryptPasswordEncoder encoder;
    @Autowired private JwtService jwt;
    @Autowired private EntityManager entityManager;
    @MockitoBean private ImagemService imagens;
    @MockitoBean private AuthenticationManager authenticationManager;

    @Test
    void restauraSomenteComConfirmacaoESenhaAnteriorPreservandoDadosERevogandoSessoes() {
        Usuario usuario = new Usuario();
        usuario.setNome("Nome antigo");
        usuario.setEmail("pessoa@example.test");
        usuario.setSenha(encoder.encode("senha-antiga"));
        usuario.setFoto("foto-antiga");
        usuario.setStreak(5);
        usuario.setAtivo(false);
        usuarios.saveAndFlush(usuario);
        Long id = usuario.getIdUsuario();
        String tokenAntigo = jwt.gerarToken(usuario);

        Tarefa tarefa = new Tarefa();
        tarefa.setTitulo("Tarefa preservada");
        tarefa.setUsuario(usuario);
        entityManager.persist(tarefa);
        entityManager.flush();
        Long tarefaId = tarefa.getIdTarefa();

        Sessao sessao = new Sessao();
        sessao.setUsuario(usuario);
        sessao.setTokenHash("token-antigo");
        sessao.setExpiraEm(Instant.now().plusSeconds(3600));
        sessoes.saveAndFlush(sessao);

        UsuarioRequestDTO pedido = pedido("pessoa@example.test", "senha-antiga");
        assertTrue(assertThrows(IllegalArgumentException.class, () -> service.inserir(pedido))
                .getMessage().contains("desativada"));
        pedido.setRestaurarConta(true);
        pedido.setSenha("senha-errada");
        assertTrue(assertThrows(IllegalArgumentException.class, () -> service.inserir(pedido))
                .getMessage().contains("incorreta"));
        assertFalse(usuarios.findById(id).orElseThrow().getAtivo());
        assertEquals(1, sessoes.count());

        pedido.setSenha("senha-antiga");
        assertEquals(id, service.inserir(pedido).getIdUsuario());
        entityManager.flush();
        entityManager.clear();

        Usuario restaurado = usuarios.findById(id).orElseThrow();
        assertTrue(restaurado.getAtivo());
        assertEquals("Nome antigo", restaurado.getNome());
        assertEquals("foto-antiga", restaurado.getFoto());
        assertEquals(5, restaurado.getStreak());
        assertTrue(encoder.matches("senha-antiga", restaurado.getSenha()));
        assertEquals(id, entityManager.find(Tarefa.class, tarefaId).getUsuario().getIdUsuario());
        assertEquals(0, sessoes.count());
        assertFalse(jwt.pertenceASessaoAtual(tokenAntigo, new UsuarioAutenticado(restaurado)));
        assertTrue(jwt.pertenceASessaoAtual(jwt.gerarToken(restaurado), new UsuarioAutenticado(restaurado)));
        assertThrows(IllegalArgumentException.class, () -> service.inserir(pedido));
    }

    @Test
    void cadastraContaNovaEImpedeRestauracaoDeEmailInexistente() {
        UsuarioRequestDTO pedido = pedido("nova@example.test", "senha-nova");
        pedido.setRestaurarConta(true);
        assertThrows(IllegalArgumentException.class, () -> service.inserir(pedido));
        pedido.setRestaurarConta(false);
        var resultado = service.inserir(pedido);
        assertTrue(usuarios.findById(resultado.getIdUsuario()).orElseThrow().getAtivo());
        assertThrows(IllegalArgumentException.class, () -> service.inserir(pedido));
    }

    @Test
    void endpointDesativaEInformaRestauracaoAoCadastrarMesmoEmail() throws Exception {
        UsuarioController controller = new UsuarioController();
        org.springframework.test.util.ReflectionTestUtils.setField(controller, "usuarioService", service);
        var mvc = MockMvcBuilders.standaloneSetup(controller).build();
        String corpo = """
                {"nome":"Pessoa","email":"teste-restauracao@example.test","senha":"senha-antiga"}
                """;
        mvc.perform(post("/api/v1/usuarios").contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated());

        Usuario usuario = usuarios.findByEmail("teste-restauracao@example.test");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(new UsuarioAutenticado(usuario), null, List.of()));
        try {
            mvc.perform(patch("/api/v1/usuarios/me/excluir"))
                    .andExpect(status().isOk());
        } finally {
            SecurityContextHolder.clearContext();
        }
        entityManager.flush();
        entityManager.clear();

        mvc.perform(post("/api/v1/usuarios").contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Esta conta está desativada. Para restaurá-la, confirme usando sua senha anterior."));

        String restauracao = """
                {"nome":"Pessoa","email":"teste-restauracao@example.test","senha":"senha-antiga","restaurarConta":true}
                """;
        mvc.perform(post("/api/v1/usuarios").contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON).content(restauracao))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.idUsuario").value(usuario.getIdUsuario()));
    }

    private UsuarioRequestDTO pedido(String email, String senha) {
        UsuarioRequestDTO dto = new UsuarioRequestDTO();
        dto.setNome("Novo nome");
        dto.setEmail(email);
        dto.setSenha(senha);
        dto.setFoto("foto-nova");
        return dto;
    }
}
