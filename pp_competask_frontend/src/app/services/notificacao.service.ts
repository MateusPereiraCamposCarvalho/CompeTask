import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { NotificacaoModel } from '../models/notificacao.model';

@Injectable({
  providedIn: 'root',
})
export class NotificacaoService {
  // private readonly API_URL = 'https://competask.onrender.com/api/v1/notificacoes';
  private readonly API_URL = 'https://studious-lamp-qv964qgqg996h9wrv-8080.app.github.dev/api/v1/notificacoes';

  constructor(private readonly http: HttpClient) { }

  listar(somenteNaoLidas = false): Observable<NotificacaoModel[]> {
    return this.http.get<NotificacaoModel[]>(this.API_URL, {
      params: { somenteNaoLidas },
    });
  }

  marcarComoLida(id: number): Observable<NotificacaoModel> {
    return this.http.patch<NotificacaoModel>(`${this.API_URL}/${id}/lida`, {});
  }
}
