package br.cefetmg.pp_competask.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import br.cefetmg.pp_competask.model.MembroComunidade;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.MembroComunidadeRepository;

class DigitacaoChatTest {
    private final MembroComunidadeRepository membros = mock(MembroComunidadeRepository.class);
    private final MensagemService service = new MensagemService();

    DigitacaoChatTest() {
        ReflectionTestUtils.setField(service, "membroComunidadeRepository", membros);
    }

    @Test
    void identificaOMembroPeloUsuarioAutenticado() {
        Usuario usuario = new Usuario();
        usuario.setNome("Ana");
        MembroComunidade membro = new MembroComunidade();
        membro.setUsuario(usuario);
        when(membros.findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 2L)).thenReturn(membro);

        var evento = service.informarDigitacao(2L, 1L, true);

        assertEquals(1L, evento.usuarioId());
        assertEquals("Ana", evento.nomeUsuario());
        assertTrue(evento.digitando());
        assertFalse(service.informarDigitacao(2L, 1L, false).digitando());
    }

    @Test
    void rejeitaQuemNaoForMembroAtivo() {
        assertThrows(IllegalArgumentException.class, () -> service.informarDigitacao(2L, 1L, true));
    }
}
