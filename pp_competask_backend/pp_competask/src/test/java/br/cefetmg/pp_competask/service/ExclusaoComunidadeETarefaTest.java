package br.cefetmg.pp_competask.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import java.io.IOException;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import br.cefetmg.pp_competask.model.Comunidade;
import br.cefetmg.pp_competask.model.MembroComunidade;
import br.cefetmg.pp_competask.model.Tarefa;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.CheckinRepository;
import br.cefetmg.pp_competask.repository.ComunidadeRepository;
import br.cefetmg.pp_competask.repository.MembroComunidadeRepository;
import br.cefetmg.pp_competask.repository.MensagemRepository;
import br.cefetmg.pp_competask.repository.NotificacaoRepository;
import br.cefetmg.pp_competask.repository.PushPendenteRepository;
import br.cefetmg.pp_competask.repository.TarefaRepository;

class ExclusaoComunidadeETarefaTest {
    private final TarefaRepository tarefas = mock(TarefaRepository.class);
    private final CheckinRepository checkins = mock(CheckinRepository.class);
    private final ComunidadeRepository comunidades = mock(ComunidadeRepository.class);
    private final MembroComunidadeRepository membros = mock(MembroComunidadeRepository.class);
    private final MensagemRepository mensagens = mock(MensagemRepository.class);
    private final NotificacaoRepository notificacoes = mock(NotificacaoRepository.class);
    private final PushPendenteRepository pushes = mock(PushPendenteRepository.class);
    private final ImagemService imagens = mock(ImagemService.class);
    private final TarefaService tarefaService = new TarefaService();
    private final ComunidadeService comunidadeService = new ComunidadeService();

    @BeforeEach
    void configurar() {
        ReflectionTestUtils.setField(tarefaService, "tarefaRepository", tarefas);
        ReflectionTestUtils.setField(tarefaService, "checkinRepository", checkins);
        ReflectionTestUtils.setField(tarefaService, "membroComunidadeRepository", membros);
        ReflectionTestUtils.setField(tarefaService, "notificacaoRepository", notificacoes);
        ReflectionTestUtils.setField(tarefaService, "pushPendenteRepository", pushes);
        ReflectionTestUtils.setField(comunidadeService, "comunidadeRepository", comunidades);
        ReflectionTestUtils.setField(comunidadeService, "membroComunidadeRepository", membros);
        ReflectionTestUtils.setField(comunidadeService, "checkinRepository", checkins);
        ReflectionTestUtils.setField(comunidadeService, "mensagemRepository", mensagens);
        ReflectionTestUtils.setField(comunidadeService, "tarefaRepository", tarefas);
        ReflectionTestUtils.setField(comunidadeService, "notificacaoRepository", notificacoes);
        ReflectionTestUtils.setField(comunidadeService, "imagemService", imagens);
    }

    @Test
    void impedeExcluirTarefaComCheckinSemApagarNotificacoes() {
        Usuario dono = new Usuario();
        dono.setIdUsuario(1L);
        Tarefa tarefa = new Tarefa();
        tarefa.setUsuario(dono);
        when(tarefas.buscarParaAlteracao(5L)).thenReturn(Optional.of(tarefa));
        when(checkins.existsByTarefaIdTarefa(5L)).thenReturn(true);

        assertThrows(TarefaComCheckinException.class, () -> tarefaService.excluir(5L, 1L));
        verify(tarefas, never()).delete(any());
        verifyNoInteractions(pushes, notificacoes);
    }

    @Test
    void excluiTarefaSemCheckinELimpaPendencias() {
        Usuario dono = new Usuario();
        dono.setIdUsuario(1L);
        Tarefa tarefa = new Tarefa();
        tarefa.setUsuario(dono);
        when(tarefas.buscarParaAlteracao(5L)).thenReturn(Optional.of(tarefa));

        tarefaService.excluir(5L, 1L);

        verify(pushes).excluirPorTarefaId(5L);
        verify(notificacoes).excluirPorTarefaId(5L);
        verify(tarefas).delete(tarefa);
    }

    @Test
    void somenteAdministradorPodeExcluirComunidade() {
        when(comunidades.buscarParaAlteracao(7L)).thenReturn(Optional.of(new Comunidade()));
        assertThrows(IllegalStateException.class, () -> comunidadeService.excluir(7L, 2L));
        verifyNoInteractions(checkins, imagens, tarefas, mensagens, pushes, notificacoes);
        verify(comunidades, never()).delete(any());
    }

    @Test
    void impedeExcluirComunidadeComTarefaOuCheckinSemApagarDados() {
        Comunidade comunidade = new Comunidade();
        MembroComunidade admin = new MembroComunidade();
        admin.setAdm(true);
        when(comunidades.buscarParaAlteracao(7L)).thenReturn(Optional.of(comunidade));
        when(membros.findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 7L)).thenReturn(admin);
        when(tarefas.existsByComunidadeIdComunidade(7L)).thenReturn(true, false);
        when(checkins.existsByComunidadeIdComunidade(7L)).thenReturn(true);

        assertThrows(ComunidadeComDadosException.class, () -> comunidadeService.excluir(7L, 1L));
        assertThrows(ComunidadeComDadosException.class, () -> comunidadeService.excluir(7L, 1L));
        verifyNoInteractions(imagens, mensagens, pushes, notificacoes);
        verify(comunidades, never()).delete(any());
    }

    @Test
    void excluiComunidadeVaziaESeusDadosRestantes() throws IOException {
        Comunidade comunidade = new Comunidade();
        comunidade.setFotoPublicId("foto-comunidade");
        MembroComunidade admin = new MembroComunidade();
        admin.setAdm(true);
        when(comunidades.buscarParaAlteracao(7L)).thenReturn(Optional.of(comunidade));
        when(membros.findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(1L, 7L)).thenReturn(admin);

        comunidadeService.excluir(7L, 1L);

        verify(imagens).excluir("foto-comunidade");
        var ordem = inOrder(mensagens, comunidades);
        ordem.verify(mensagens).excluirPorComunidadeId(7L);
        ordem.verify(comunidades).delete(comunidade);
    }
}
