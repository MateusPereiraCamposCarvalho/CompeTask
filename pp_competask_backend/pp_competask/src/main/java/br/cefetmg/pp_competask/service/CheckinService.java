package br.cefetmg.pp_competask.service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.cefetmg.pp_competask.dto.CheckinRequestDTO;
import br.cefetmg.pp_competask.dto.CheckinResponseDTO;
import br.cefetmg.pp_competask.dto.PeriodoRanking;
import br.cefetmg.pp_competask.dto.RankingResponseDTO;
import br.cefetmg.pp_competask.model.Checkin;
import br.cefetmg.pp_competask.model.Comunidade;
import br.cefetmg.pp_competask.model.MembroComunidade;
import br.cefetmg.pp_competask.model.Tarefa;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.CheckinRepository;
import br.cefetmg.pp_competask.repository.ComunidadeRepository;
import br.cefetmg.pp_competask.repository.MembroComunidadeRepository;
import br.cefetmg.pp_competask.repository.NotificacaoRepository;
import br.cefetmg.pp_competask.repository.TarefaRepository;
import br.cefetmg.pp_competask.repository.UsuarioRepository;

@Service
public class CheckinService {

	@Autowired
	private CheckinRepository checkinRepository;

	@Autowired
	private UsuarioRepository usuarioRepository;

	@Autowired
	private ComunidadeRepository comunidadeRepository;

	@Autowired
	private TarefaRepository tarefaRepository;

	@Autowired
	private MembroComunidadeRepository membroComunidadeRepository;

	@Autowired
	private NotificacaoRepository notificacaoRepository;

	@Autowired
	private ImagemService imagemService;

	@Autowired
	private StreakService streakService;

	@Transactional(readOnly = true)
	public List<CheckinResponseDTO> buscarCheckinsPorComunidadeId(Long id) {
		List<Checkin> checkins = checkinRepository.findAllByComunidadeIdComunidade(id);
		return checkins.stream().map(CheckinResponseDTO::new).toList();
	}

	@Transactional
	public CheckinResponseDTO inserir(CheckinRequestDTO dto) {
		Usuario usuario = usuarioRepository.findById(dto.getUsuarioId())
				.orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));

		Comunidade comunidade = comunidadeRepository.findById(dto.getComunidadeId())
				.orElseThrow(() -> new IllegalArgumentException("Comunidade não encontrada."));

		Tarefa tarefa = tarefaRepository.buscarParaAlteracao(dto.getTarefaId())
				.orElseThrow(() -> new IllegalArgumentException("Tarefa não encontrada."));

		if (tarefa.isConcluida()) {
			throw new IllegalArgumentException(
					"Esta tarefa já foi concluída pelo administrador para todos os membros.");
		}

		if (tarefa.getComunidade() == null
				|| !tarefa.getComunidade().getIdComunidade().equals(comunidade.getIdComunidade())) {
			throw new IllegalArgumentException("A tarefa não pertence a esta comunidade.");
		}

		MembroComunidade membroComunidade = membroComunidadeRepository
				.findByUsuarioIdUsuarioAndComunidadeIdComunidadeAndAtivoTrue(
						dto.getUsuarioId(), dto.getComunidadeId());

		if (membroComunidade == null) {
			throw new IllegalArgumentException("Usuário não pertence a esta comunidade.");
		}

		if (checkinRepository.existsByUsuarioIdUsuarioAndComunidadeIdComunidadeAndTarefaIdTarefa(
				dto.getUsuarioId(), dto.getComunidadeId(), dto.getTarefaId())) {
			throw new IllegalArgumentException("O usuário já realizou check-in nesta tarefa.");
		}

		Checkin checkin = new Checkin();
		checkin.setDescricao(dto.getDescricao());
		checkin.setFoto(dto.getFoto());
		checkin.setFotoPublicId(dto.getFotoPublicId());
		checkin.setDataHoraEnvio(dto.getDataHoraEnvio());
		checkin.setUsuario(usuario);
		checkin.setComunidade(comunidade);
		checkin.setTarefa(tarefa);

		membroComunidade.setPontuacao(membroComunidade.getPontuacao() + 1);
		membroComunidadeRepository.save(membroComunidade);
		notificacaoRepository.excluirPendentesPorTarefaEUsuario(tarefa.getIdTarefa(), usuario.getIdUsuario());

		streakService.registrarAtividade(usuario);

		return new CheckinResponseDTO(checkinRepository.save(checkin));
	}

	@Transactional(readOnly = true)
	public List<RankingResponseDTO> buscarRanking(Long comunidadeId, PeriodoRanking periodo) {
		LocalDateTime fim = LocalDateTime.now();
		LocalDateTime inicio = switch (periodo) {
			case SEMANAL -> fim.minusWeeks(1);
			case MENSAL -> fim.minusMonths(1);
			case ANUAL -> fim.minusYears(1);
		};

		List<Object[]> resultado = checkinRepository.rankingPorPeriodo(comunidadeId, inicio, fim);

		List<RankingResponseDTO> ranking = new ArrayList<>();
		int posicao = 1;
		for (Object[] linha : resultado) {
			RankingResponseDTO dto = new RankingResponseDTO();
			dto.setUsuarioId((Long) linha[0]);
			dto.setNomeUsuario((String) linha[1]);
			dto.setPontos((Long) linha[2]);
			dto.setPosicao(posicao++);
			ranking.add(dto);
		}
		return ranking;
	}

	@Transactional
	public void excluir(Long id) throws java.io.IOException {
		Checkin checkin = checkinRepository.findById(id)
				.orElseThrow(() -> new IllegalArgumentException("Check-in não encontrado."));

		MembroComunidade membroComunidade = membroComunidadeRepository
				.findByUsuarioIdUsuarioAndComunidadeIdComunidade(
						checkin.getUsuario().getIdUsuario(),
						checkin.getComunidade().getIdComunidade());

		if (membroComunidade == null) {
			throw new IllegalArgumentException("Membro da comunidade não encontrado.");
		}

		membroComunidade.setPontuacao(Math.max(0, membroComunidade.getPontuacao() - 1));
		membroComunidadeRepository.save(membroComunidade);
		imagemService.excluir(checkin.getFotoPublicId());
		checkinRepository.delete(checkin);
	}
}
