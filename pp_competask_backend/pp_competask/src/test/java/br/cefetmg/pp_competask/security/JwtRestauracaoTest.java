package br.cefetmg.pp_competask.security;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import br.cefetmg.pp_competask.model.Usuario;
import jakarta.servlet.FilterChain;

class JwtRestauracaoTest {
    @AfterEach
    void limparContexto() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void filtroRejeitaTokenAnteriorERespeitaTokenAtual() throws Exception {
        JwtService jwt = new JwtService();
        ReflectionTestUtils.setField(jwt, "secret", "chave-para-teste-com-mais-de-trinta-e-dois-caracteres");
        ReflectionTestUtils.setField(jwt, "expiration", 3600000L);
        Usuario usuario = new Usuario();
        usuario.setIdUsuario(1L);
        usuario.setEmail("pessoa@example.test");
        String antigo = jwt.gerarToken(usuario);
        usuario.setVersaoSessao("nova-versao");
        String atual = jwt.gerarToken(usuario);

        UsuarioDetailsService detalhes = mock(UsuarioDetailsService.class);
        when(detalhes.loadUserByUsername(usuario.getEmail())).thenReturn(new UsuarioAutenticado(usuario));
        JwtAuthenticationFilter filtro = new JwtAuthenticationFilter();
        ReflectionTestUtils.setField(filtro, "jwtService", jwt);
        ReflectionTestUtils.setField(filtro, "usuarioDetailsService", detalhes);

        MockHttpServletRequest requisicaoAntiga = new MockHttpServletRequest();
        requisicaoAntiga.addHeader("Authorization", "Bearer " + antigo);
        filtro.doFilter(requisicaoAntiga, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        MockHttpServletRequest requisicaoAtual = new MockHttpServletRequest();
        requisicaoAtual.addHeader("Authorization", "Bearer " + atual);
        filtro.doFilter(requisicaoAtual, new MockHttpServletResponse(), mock(FilterChain.class));
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
    }
}
