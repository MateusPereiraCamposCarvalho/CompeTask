package br.cefetmg.pp_competask.config;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.util.ReflectionTestUtils;

import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.MembroComunidadeRepository;
import br.cefetmg.pp_competask.security.UsuarioAutenticado;
import br.cefetmg.pp_competask.security.UsuarioDetailsService;
import br.cefetmg.pp_competask.security.JwtService;

class WebSocketConfigTest {
    private final MembroComunidadeRepository membros = mock(MembroComunidadeRepository.class);

    private static class TestRegistration extends ChannelRegistration {
        List<ChannelInterceptor> interceptors() {
            return getInterceptors();
        }
    }

    @Test
    void permiteSomenteInscricaoDeMembroAtivoEmTopicosEspecificos() {
        WebSocketConfig config = new WebSocketConfig();
        ReflectionTestUtils.setField(config, "membroComunidadeRepository", membros);
        TestRegistration registration = new TestRegistration();
        config.configureClientInboundChannel(registration);
        ChannelInterceptor interceptor = registration.interceptors().get(0);
        when(membros.existsByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 2L)).thenReturn(true);

        assertNotNull(interceptor.preSend(inscricao("/topico/comunidade/2/digitando"), null));
        assertNotNull(interceptor.preSend(inscricao("/topico/comunidade/2"), null));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(inscricao("/topico/comunidade/3/digitando"), null));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(inscricao("/topico/**"), null));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(mensagem(StompCommand.SEND, "/topico/comunidade/2/digitando"), null));
    }

    @Test
    void rejeitaConexaoComTokenDeSessaoAnterior() {
        WebSocketConfig config = new WebSocketConfig();
        JwtService jwt = mock(JwtService.class);
        UsuarioDetailsService detalhes = mock(UsuarioDetailsService.class);
        Usuario usuario = new Usuario();
        usuario.setEmail("pessoa@example.test");
        usuario.setVersaoSessao("nova-versao");
        when(jwt.validarToken("antigo")).thenReturn(true);
        when(jwt.getEmail("antigo")).thenReturn(usuario.getEmail());
        when(detalhes.loadUserByUsername(usuario.getEmail())).thenReturn(new UsuarioAutenticado(usuario));
        when(jwt.pertenceASessaoAtual(eq("antigo"), any(UsuarioAutenticado.class))).thenReturn(false);
        ReflectionTestUtils.setField(config, "jwtService", jwt);
        ReflectionTestUtils.setField(config, "usuarioDetailsService", detalhes);
        TestRegistration registration = new TestRegistration();
        config.configureClientInboundChannel(registration);
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setNativeHeader("Authorization", "Bearer antigo");
        Message<byte[]> mensagem = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(MessageDeliveryException.class, () -> registration.interceptors().get(0).preSend(mensagem, null));
    }

    private Message<byte[]> inscricao(String destino) {
        return mensagem(StompCommand.SUBSCRIBE, destino);
    }

    private Message<byte[]> mensagem(StompCommand comando, String destino) {
        Usuario usuario = new Usuario();
        usuario.setIdUsuario(1L);
        usuario.setAtivo(true);
        StompHeaderAccessor accessor = StompHeaderAccessor.create(comando);
        accessor.setDestination(destino);
        accessor.setUser(new UsernamePasswordAuthenticationToken(new UsuarioAutenticado(usuario), null, List.of()));
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
