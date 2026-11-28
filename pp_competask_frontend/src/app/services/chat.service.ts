import { Injectable, NgZone } from '@angular/core';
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

  constructor(private readonly zone: NgZone) {}

  conectar(
    comunidadeId: number,
    aoReceber: (mensagem: MensagemModel) => void,
    aoReceberDigitacao: (evento: DigitandoModel) => void,
    aoMudarConexao: (conectado: boolean) => void,
  ): void {
    const client = new Client({
      brokerURL: this.WS_URL,
      connectHeaders: { Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` },
      beforeConnect: () => {
        client.connectHeaders = { Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` };
      },
      onConnect: () => {
        if (this.client !== client) return;
        this.subscricao = client.subscribe(`/topico/comunidade/${comunidadeId}`, (frame) => {
          this.zone.run(() => aoReceber(JSON.parse(frame.body)));
        });
        this.subscricaoDigitando = client.subscribe(`/topico/comunidade/${comunidadeId}/digitando`, (frame) => {
          this.zone.run(() => aoReceberDigitacao(JSON.parse(frame.body)));
        });
        this.zone.run(() => aoMudarConexao(true));
      },
      onWebSocketClose: () => {
        if (this.client === client) this.zone.run(() => aoMudarConexao(false));
      },
      onStompError: () => {
        if (this.client === client) this.zone.run(() => aoMudarConexao(false));
      },
    });
    this.client = client;
    client.activate();
  }

  enviar(comunidadeId: number, usuarioId: number, conteudo: string): boolean {
    if (!this.client?.connected) {
      return false;
    }

    this.client.publish({
      destination: `/app/comunidade/${comunidadeId}/enviar`,
      body: JSON.stringify({ usuarioId, comunidadeId, conteudo }),
    });
    return true;
  }

  enviarDigitacao(comunidadeId: number, digitando: boolean): boolean {
    if (!this.client?.connected) {
      return false;
    }

    this.client.publish({
      destination: `/app/comunidade/${comunidadeId}/digitando`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ digitando }),
    });
    return true;
  }

  desconectar(): void {
    if (this.client?.connected) {
      this.subscricao?.unsubscribe();
      this.subscricaoDigitando?.unsubscribe();
    }
    this.subscricao = null;
    this.subscricaoDigitando = null;
    this.client?.deactivate();
    this.client = null;
  }
}
