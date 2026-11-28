import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Client, IFrame, IMessage } from '@stomp/stompjs';
import { ChatService } from './chat.service';

describe('ChatService', () => {
  it('processa eventos WebSocket dentro da zona do Angular', () => {
    const zone = TestBed.inject(NgZone);
    const service = TestBed.inject(ChatService);
    let client: Client | undefined;
    let receber: ((frame: IMessage) => void) | undefined;
    let callbackNaZona = false;
    spyOn(Client.prototype, 'activate').and.callFake(function (this: Client) { client = this; });
    spyOn(Client.prototype, 'subscribe').and.callFake((destino, callback) => {
      if (destino.endsWith('/digitando')) receber = callback;
      return { id: destino, unsubscribe: () => undefined };
    });

    service.conectar(12, () => undefined, () => { callbackNaZona = NgZone.isInAngularZone(); }, () => undefined);
    const frame: IFrame = { command: 'CONNECTED', headers: {}, body: '', binaryBody: new Uint8Array(), isBinaryBody: false };
    const mensagem: IMessage = {
      ...frame, body: '{"usuarioId":2,"nomeUsuario":"Ana","digitando":true}',
      ack: () => undefined, nack: () => undefined,
    };
    expect(client).toBeDefined();
    zone.runOutsideAngular(() => {
      client!.onConnect(frame);
      receber!(mensagem);
    });
    expect(callbackNaZona).toBeTrue();
  });

  it('envia o estado de digitação como JSON na comunidade conectada', () => {
    const service = TestBed.inject(ChatService);
    let client: Client | undefined;
    spyOn(Client.prototype, 'activate').and.callFake(function (this: Client) { client = this; });
    spyOnProperty(Client.prototype, 'connected', 'get').and.returnValue(true);
    const publicar = spyOn(Client.prototype, 'publish');
    service.conectar(12, () => undefined, () => undefined, () => undefined);

    expect(service.enviarDigitacao(12, true)).toBeTrue();
    expect(publicar).toHaveBeenCalledWith({
      destination: '/app/comunidade/12/digitando',
      headers: { 'content-type': 'application/json' },
      body: '{"digitando":true}',
    });
    expect(client).toBeDefined();
  });
});
