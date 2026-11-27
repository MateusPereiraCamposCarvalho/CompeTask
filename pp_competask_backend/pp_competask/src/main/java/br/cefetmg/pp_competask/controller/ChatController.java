package br.cefetmg.pp_competask.controller;

import java.security.Principal;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import br.cefetmg.pp_competask.dto.MensagemRequestDTO;
import br.cefetmg.pp_competask.dto.MensagemResponseDTO;
import br.cefetmg.pp_competask.dto.DigitandoRequestDTO;
import br.cefetmg.pp_competask.dto.DigitandoResponseDTO;
import br.cefetmg.pp_competask.security.UsuarioLogado;
import br.cefetmg.pp_competask.service.MensagemService;

// controller STOMP: recebe mensagens enviadas para /app/comunidade/{id}/enviar e retransmite para /topico/comunidade/{id}
@Controller
public class ChatController {

	@Autowired
	private MensagemService mensagemService;

	@MessageMapping("/comunidade/{id}/enviar")
	@SendTo("/topico/comunidade/{id}")
	public MensagemResponseDTO enviar(@DestinationVariable Long id, @Payload MensagemRequestDTO mensagemRequestDTO,
			Principal principal) {
		mensagemRequestDTO.setUsuarioId(UsuarioLogado.getId(principal));
		mensagemRequestDTO.setComunidadeId(id);
		return mensagemService.enviar(mensagemRequestDTO);
	}

	@MessageMapping("/comunidade/{id}/digitando")
	@SendTo("/topico/comunidade/{id}/digitando")
	public DigitandoResponseDTO digitando(@DestinationVariable Long id, @Payload DigitandoRequestDTO requisicao,
			Principal principal) {
		return mensagemService.informarDigitacao(id, UsuarioLogado.getId(principal), requisicao.digitando());
	}
}
