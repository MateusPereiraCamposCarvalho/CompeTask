package br.cefetmg.pp_competask.config;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.lang.reflect.Type;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.converter.MappingJackson2MessageConverter;
import org.springframework.messaging.converter.ByteArrayMessageConverter;
import org.springframework.messaging.converter.CompositeMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.util.MimeType;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import br.cefetmg.pp_competask.controller.ChatController;
import br.cefetmg.pp_competask.dto.DigitandoRequestDTO;
import br.cefetmg.pp_competask.dto.DigitandoResponseDTO;
import br.cefetmg.pp_competask.model.MembroComunidade;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.ComunidadeRepository;
import br.cefetmg.pp_competask.repository.MembroComunidadeRepository;
import br.cefetmg.pp_competask.repository.MensagemRepository;
import br.cefetmg.pp_competask.repository.UsuarioRepository;
import br.cefetmg.pp_competask.security.JwtService;
import br.cefetmg.pp_competask.security.UsuarioAutenticado;
import br.cefetmg.pp_competask.security.UsuarioDetailsService;
import br.cefetmg.pp_competask.service.MensagemService;

@SpringBootTest(classes = ChatWebSocketTest.TestApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ChatWebSocketTest {
    @SpringBootConfiguration
    @EnableAutoConfiguration(exclude = { DataSourceAutoConfiguration.class, HibernateJpaAutoConfiguration.class,
            SecurityAutoConfiguration.class })
    @Import({ WebSocketConfig.class, ChatController.class, MensagemService.class })
    static class TestApplication {
    }

    @LocalServerPort
    private int porta;
    @MockitoBean private JwtService jwt;
    @MockitoBean private UsuarioDetailsService usuarios;
    @MockitoBean private MembroComunidadeRepository membros;
    @MockitoBean private MensagemRepository mensagens;
    @MockitoBean private UsuarioRepository usuariosRepository;
    @MockitoBean private ComunidadeRepository comunidades;

    @Test
    void transmiteDigitacaoDoUsuarioAutenticadoParaOutroMembro() throws Exception {
        when(jwt.validarToken(anyString())).thenReturn(true);
        when(jwt.pertenceASessaoAtual(anyString(), any(UsuarioAutenticado.class))).thenReturn(true);
        when(jwt.getEmail("emissor")).thenReturn("emissor");
        when(jwt.getEmail("receptor")).thenReturn("receptor");
        when(usuarios.loadUserByUsername("emissor")).thenReturn(usuario(1L));
        when(usuarios.loadUserByUsername("receptor")).thenReturn(usuario(2L));
        when(membros.existsByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(2L, 12L)).thenReturn(true);
        Usuario autora = new Usuario();
        autora.setNome("Ana");
        MembroComunidade membro = new MembroComunidade();
        membro.setUsuario(autora);
        when(membros.findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 12L)).thenReturn(membro);

        WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new CompositeMessageConverter(
                java.util.List.of(new ByteArrayMessageConverter() {
                    @Override protected MimeType getDefaultContentType(Object payload) { return null; }
                }, new MappingJackson2MessageConverter())));
        StompSession emissor = null;
        StompSession receptor = null;
        try {
            emissor = conectar(client, "emissor");
            receptor = conectar(client, "receptor");
            CountDownLatch recebido = new CountDownLatch(1);
            CountDownLatch parado = new CountDownLatch(1);
            AtomicReference<DigitandoResponseDTO> evento = new AtomicReference<>();
            AtomicReference<DigitandoResponseDTO> eventoParado = new AtomicReference<>();
            receptor.subscribe("/topico/comunidade/12/digitando", new StompFrameHandler() {
                @Override public Type getPayloadType(StompHeaders headers) { return DigitandoResponseDTO.class; }
                @Override public void handleFrame(StompHeaders headers, Object payload) {
                    DigitandoResponseDTO digitacao = (DigitandoResponseDTO) payload;
                    if (digitacao.digitando()) {
                        evento.set(digitacao);
                        recebido.countDown();
                    } else {
                        eventoParado.set(digitacao);
                        parado.countDown();
                    }
                }
            });

            for (int tentativa = 0; tentativa < 8 && recebido.getCount() > 0; tentativa++) {
                StompHeaders envio = new StompHeaders();
                envio.setDestination("/app/comunidade/12/digitando");
                envio.setContentType(MimeTypeUtils.APPLICATION_JSON);
                emissor.send(envio, new DigitandoRequestDTO(true));
                recebido.await(250, TimeUnit.MILLISECONDS);
            }

            assertNotNull(evento.get());
            assertEquals(new DigitandoResponseDTO(1L, "Ana", true), evento.get());
            verify(membros, atLeastOnce()).findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 12L);

            StompHeaders envio = new StompHeaders();
            envio.setDestination("/app/comunidade/12/digitando");
            envio.setContentType(MimeTypeUtils.APPLICATION_JSON);
            emissor.send(envio, new DigitandoRequestDTO(false));
            assertTrue(parado.await(5, TimeUnit.SECONDS));
            assertEquals(new DigitandoResponseDTO(1L, "Ana", false), eventoParado.get());
            verify(membros, atLeast(2)).findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 12L);
        } finally {
            if (emissor != null && emissor.isConnected()) emissor.disconnect();
            if (receptor != null && receptor.isConnected()) receptor.disconnect();
            client.stop();
        }
    }

    private StompSession conectar(WebSocketStompClient client, String token) throws Exception {
        StompHeaders headers = new StompHeaders();
        headers.add("Authorization", "Bearer " + token);
        return client.connectAsync("ws://localhost:" + porta + "/ws-chat/websocket", new WebSocketHttpHeaders(),
                headers, new StompSessionHandlerAdapter() {}).get(5, TimeUnit.SECONDS);
    }

    private UsuarioAutenticado usuario(Long id) {
        Usuario usuario = new Usuario();
        usuario.setIdUsuario(id);
        usuario.setEmail("usuario" + id + "@example.test");
        usuario.setAtivo(true);
        return new UsuarioAutenticado(usuario);
    }
}
