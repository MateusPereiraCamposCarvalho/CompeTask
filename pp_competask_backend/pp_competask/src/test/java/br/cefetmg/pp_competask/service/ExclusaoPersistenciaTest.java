package br.cefetmg.pp_competask.service;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import br.cefetmg.pp_competask.model.Checkin;
import br.cefetmg.pp_competask.model.Comunidade;
import br.cefetmg.pp_competask.model.MembroComunidade;
import br.cefetmg.pp_competask.model.Mensagem;
import br.cefetmg.pp_competask.model.Notificacao;
import br.cefetmg.pp_competask.model.PushPendente;
import br.cefetmg.pp_competask.model.Tarefa;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.CheckinRepository;
import br.cefetmg.pp_competask.repository.ComunidadeRepository;
import br.cefetmg.pp_competask.repository.MembroComunidadeRepository;
import br.cefetmg.pp_competask.repository.MensagemRepository;
import br.cefetmg.pp_competask.repository.NotificacaoRepository;
import br.cefetmg.pp_competask.repository.PushPendenteRepository;
import br.cefetmg.pp_competask.repository.TarefaRepository;
import jakarta.persistence.EntityManager;

@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=create-drop")
@Import({ComunidadeService.class, TarefaService.class})
class ExclusaoPersistenciaTest {
    @Autowired EntityManager entityManager;
    @Autowired ComunidadeService comunidadeService;
    @Autowired TarefaService tarefaService;
    @Autowired ComunidadeRepository comunidades;
    @Autowired TarefaRepository tarefas;
    @Autowired CheckinRepository checkins;
    @Autowired MembroComunidadeRepository membros;
    @Autowired MensagemRepository mensagens;
    @Autowired NotificacaoRepository notificacoes;
    @Autowired PushPendenteRepository pushes;
    @MockitoBean ImagemService imagens;
    @MockitoBean StreakService streak;

    @Test
    void bloqueiaTarefaComCheckinEMantemOsDados() {
        Usuario usuario = usuario();
        Comunidade comunidade = comunidade(usuario, "Comunidade");
        Tarefa tarefa = tarefa(usuario, comunidade);
        checkin(usuario, comunidade, tarefa);
        entityManager.flush();
        entityManager.clear();

        assertThrows(IllegalStateException.class, () -> tarefaService.excluir(tarefa.getIdTarefa(), usuario.getIdUsuario()));
        assertTrue(tarefas.existsById(tarefa.getIdTarefa()));
        assertTrue(checkins.existsByTarefaIdTarefa(tarefa.getIdTarefa()));
    }

    @Test
    void impedeExcluirComunidadeComTarefaOuCheckin() {
        Usuario usuario = usuario();
        Comunidade comunidade = comunidade(usuario, "Com tarefa");
        Tarefa tarefa = tarefa(usuario, comunidade);
        Comunidade comCheckin = comunidade(usuario, "Com check-in");
        Checkin checkin = checkin(usuario, comCheckin, tarefa);
        entityManager.flush();
        entityManager.clear();

        assertThrows(ComunidadeComDadosException.class,
                () -> comunidadeService.excluir(comunidade.getIdComunidade(), usuario.getIdUsuario()));
        assertThrows(ComunidadeComDadosException.class,
                () -> comunidadeService.excluir(comCheckin.getIdComunidade(), usuario.getIdUsuario()));
        assertTrue(comunidades.existsById(comunidade.getIdComunidade()));
        assertTrue(comunidades.existsById(comCheckin.getIdComunidade()));
        assertTrue(tarefas.existsById(tarefa.getIdTarefa()));
        assertTrue(checkins.existsById(checkin.getIdCheckin()));
    }

    @Test
    void excluiComunidadeVaziaSemAfetarOutraComunidade() throws Exception {
        Usuario usuario = usuario();
        Comunidade excluida = comunidade(usuario, "Excluir");
        Comunidade preservada = comunidade(usuario, "Preservar");
        Tarefa tarefaPreservada = tarefa(usuario, preservada);
        Checkin checkinPreservado = checkin(usuario, preservada, tarefaPreservada);
        Mensagem mensagemExcluida = mensagem(usuario, excluida);
        Mensagem mensagemPreservada = mensagem(usuario, preservada);
        Notificacao notificacaoPreservada = notificacao(usuario, tarefaPreservada);
        PushPendente pushPreservado = push(usuario, tarefaPreservada);
        entityManager.flush();
        entityManager.clear();

        comunidadeService.excluir(excluida.getIdComunidade(), usuario.getIdUsuario());
        entityManager.flush();
        entityManager.clear();

        assertFalse(comunidades.existsById(excluida.getIdComunidade()));
        assertTrue(membros.findByComunidadeIdComunidade(excluida.getIdComunidade()).isEmpty());
        assertFalse(mensagens.existsById(mensagemExcluida.getIdMensagem()));
        assertTrue(comunidades.existsById(preservada.getIdComunidade()));
        assertTrue(tarefas.existsById(tarefaPreservada.getIdTarefa()));
        assertTrue(checkins.existsById(checkinPreservado.getIdCheckin()));
        assertEquals(1, membros.findByComunidadeIdComunidade(preservada.getIdComunidade()).get(0).getPontuacao());
        assertTrue(mensagens.existsById(mensagemPreservada.getIdMensagem()));
        assertTrue(notificacoes.existsById(notificacaoPreservada.getIdNotificacao()));
        assertTrue(pushes.existsById(pushPreservado.getId()));
        assertNotNull(entityManager.find(Usuario.class, usuario.getIdUsuario()));
    }

    private Usuario usuario() {
        Usuario usuario = new Usuario();
        usuario.setNome("Pessoa");
        usuario.setEmail("pessoa@example.com");
        usuario.setSenha("senha");
        entityManager.persist(usuario);
        return usuario;
    }

    private Comunidade comunidade(Usuario usuario, String nome) {
        Comunidade comunidade = new Comunidade();
        comunidade.setNome(nome);
        comunidade.setTipoAcesso(Comunidade.TipoAcesso.PUBLICA);
        entityManager.persist(comunidade);
        MembroComunidade membro = new MembroComunidade();
        membro.setUsuario(usuario);
        membro.setComunidade(comunidade);
        membro.setAdm(true);
        membro.setPontuacao(1);
        entityManager.persist(membro);
        return comunidade;
    }

    private Tarefa tarefa(Usuario usuario, Comunidade comunidade) {
        Tarefa tarefa = new Tarefa();
        tarefa.setUsuario(usuario);
        tarefa.setComunidade(comunidade);
        tarefa.setInComunidade(true);
        tarefa.setTitulo("Tarefa");
        tarefa.setPrioridade(1);
        entityManager.persist(tarefa);
        return tarefa;
    }

    private Checkin checkin(Usuario usuario, Comunidade comunidade, Tarefa tarefa) {
        Checkin checkin = new Checkin();
        checkin.setUsuario(usuario);
        checkin.setComunidade(comunidade);
        checkin.setTarefa(tarefa);
        checkin.setDescricao("Feito");
        checkin.setFotoPublicId("imagem");
        checkin.setDataHoraEnvio(LocalDateTime.now());
        entityManager.persist(checkin);
        return checkin;
    }

    private Mensagem mensagem(Usuario usuario, Comunidade comunidade) {
        Mensagem mensagem = new Mensagem();
        mensagem.setUsuario(usuario);
        mensagem.setComunidade(comunidade);
        mensagem.setConteudo("Olá");
        mensagem.setDataHoraEnvio(LocalDateTime.now());
        entityManager.persist(mensagem);
        return mensagem;
    }

    private Notificacao notificacao(Usuario usuario, Tarefa tarefa) {
        Notificacao notificacao = new Notificacao();
        notificacao.setUsuario(usuario);
        notificacao.setTarefa(tarefa);
        notificacao.setTitulo("Título");
        notificacao.setMensagem("Mensagem");
        notificacao.setDataHora(LocalDateTime.now());
        entityManager.persist(notificacao);
        return notificacao;
    }

    private PushPendente push(Usuario usuario, Tarefa tarefa) {
        PushPendente push = new PushPendente();
        push.setUsuarioId(usuario.getIdUsuario());
        push.setTarefaId(tarefa.getIdTarefa());
        push.setTokenHash("token");
        push.setHorario(LocalDateTime.now());
        push.setExpiraEm(Instant.now());
        push.setProximaTentativa(Instant.now());
        entityManager.persist(push);
        return push;
    }
}
