import { Injectable } from '@angular/core';
import { Client, StompSubscription } from '@stomp/stompjs';

import { DigitandoModel, MensagemModel } from '../models/comunidade.model';

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  // Endpoint WebSocket puro do SockJS: evita a requisição /info, que o CORS bloqueava.
  // private readonly WS_URL = 'wss://competask.onrender.com/ws-chat/websocket';
  private readonly WS_URL = 'wss://studious-lamp-qv964qgqg996h9wrv-8080.app.github.dev/ws-chat/websocket';

  private client: Client | null = null;
  private subscricao: StompSubscription | null = null;
  private subscricaoDigitando: StompSubscription | null = null;

  conectar(
    comunidadeId: number,
    aoReceber: (mensagem: MensagemModel) => void,
    aoReceberDigitacao: (evento: DigitandoModel) => void,
  ): void {
    this.client = new Client({
      brokerURL: this.WS_URL,
      connectHeaders: { Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` },
      onConnect: () => {
        this.subscricao = this.client!.subscribe(`/topico/comunidade/${comunidadeId}`, (frame) => {
          aoReceber(JSON.parse(frame.body));
        });
        this.subscricaoDigitando = this.client!.subscribe(`/topico/comunidade/${comunidadeId}/digitando`, (frame) => {
          aoReceberDigitacao(JSON.parse(frame.body));
        });
      },
    });

    this.client.activate();
  }

  enviar(comunidadeId: number, usuarioId: number, conteudo: string): void {
    if (!this.client?.connected) {
      return;
    }

    this.client.publish({
      destination: `/app/comunidade/${comunidadeId}/enviar`,
      body: JSON.stringify({ usuarioId, comunidadeId, conteudo }),
    });
  }

  enviarDigitacao(comunidadeId: number, digitando: boolean): boolean {
    if (!this.client?.connected) {
      return false;
    }

    this.client.publish({
      destination: `/app/comunidade/${comunidadeId}/digitando`,
      body: JSON.stringify({ digitando }),
    });
    return true;
  }

  desconectar(): void {
    this.subscricao?.unsubscribe();
    this.subscricao = null;
    this.subscricaoDigitando?.unsubscribe();
    this.subscricaoDigitando = null;
    this.client?.deactivate();
    this.client = null;
  }
}
