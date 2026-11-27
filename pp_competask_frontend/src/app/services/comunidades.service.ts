import { Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { SINCRONIZACAO_EM_SEGUNDO_PLANO } from '../loading.interceptor';
import { LembreteEventosService } from './lembrete-eventos.service';

import { ComunidadeInput, ComunidadeModel, MensagemModel, MembroComunidadeModel, RankingModel } from '../models/comunidade.model';
import { TarefaModel } from '../models/tarefa.model';

export type PeriodoRankingBackend = 'SEMANAL' | 'MENSAL' | 'ANUAL';

@Injectable({
  providedIn: 'root',
})
export class ComunidadesService {
  // private readonly API_URL = 'http://localhost:8080/api/v1/comunidades';
  // private readonly API_URL = 'https://competask.onrender.com/api/v1/comunidades';
  private readonly API_URL = 'https://studious-lamp-qv964qgqg996h9wrv-8080.app.github.dev/api/v1/comunidades';

  constructor(private http: HttpClient, private readonly lembreteEventos: LembreteEventosService) { }

  listar(): Observable<ComunidadeModel[]> {
    return this.http.get<any[]>(this.API_URL).pipe(
      map((comunidades) => comunidades.map((comunidade) => this.converterParaModelo(comunidade)))
    );
  }

  listarPublicas(): Observable<ComunidadeModel[]> {
    return this.http.get<any[]>(`${this.API_URL}/publicas`).pipe(
      map((comunidades) => comunidades.map((comunidade) => this.converterParaModelo(comunidade)))
    );
  }

  listarPorUsuario(emSegundoPlano = false): Observable<ComunidadeModel[]> {
    return this.http.get<any[]>(`${this.API_URL}/minhas`, {
      context: new HttpContext().set(SINCRONIZACAO_EM_SEGUNDO_PLANO, emSegundoPlano),
    }).pipe(
      map((comunidades) => comunidades.map((comunidade) => this.converterParaModelo(comunidade)))
    );
  }

  entrar(idComunidade: number): Observable<ComunidadeModel> {
    return this.http.post<any>(`${this.API_URL}/entrar/${idComunidade}`, {}).pipe(
      map((comunidade) => this.converterParaModelo(comunidade)),
      tap(() => this.lembreteEventos.notificar()),
    );
  }

  entrarPrivada(codigo: string, senha: string): Observable<ComunidadeModel> {
    return this.http.post<any>(`${this.API_URL}/entrar-privada`, { codigo, senha }).pipe(
      map((comunidade) => this.converterParaModelo(comunidade)),
      tap(() => this.lembreteEventos.notificar()),
    );
  }

  obterAcesso(idComunidade: number | string): Observable<ComunidadeModel> {
    return this.http.get<any>(`${this.API_URL}/${idComunidade}/acesso`).pipe(
      map((comunidade) => this.converterParaModelo(comunidade))
    );
  }

  listarMembros(idComunidade: number): Observable<MembroComunidadeModel[]> {
    return this.http.get<any[]>(`${this.API_URL}/${idComunidade}/membros`).pipe(
      map((membros) => membros.map((membro) => this.converterMembroParaModelo(membro)))
    );
  }

  sair(idComunidade: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${idComunidade}/membros/me`).pipe(
      tap(() => this.lembreteEventos.notificar({ comunidadeId: String(idComunidade) })),
    );
  }

  listarTarefas(idComunidade: number, emSegundoPlano = false): Observable<TarefaModel[]> {
    return this.http.get<TarefaModel[]>(`${this.API_URL}/${idComunidade}/tarefas`, {
      context: new HttpContext().set(SINCRONIZACAO_EM_SEGUNDO_PLANO, emSegundoPlano),
    }).pipe(
      map((tarefas) => tarefas.map((tarefa) => ({ ...tarefa, inComunidade: true, comunidadeId: idComunidade })))
    );
  }

  buscarPorId(id: string): Observable<ComunidadeModel | null> {
    return this.listar().pipe(
      map((comunidades) => comunidades.find((comunidade) => String(comunidade.idComunidade) === id) || null)
    );
  }

  buscarRanking(idComunidade: number, periodo: PeriodoRankingBackend): Observable<RankingModel[]> {
    return this.http.get<RankingModel[]>(`${this.API_URL}/${idComunidade}/ranking`, {
      params: { periodo },
    });
  }

  listarMensagens(idComunidade: number): Observable<MensagemModel[]> {
    return this.http.get<MensagemModel[]>(`${this.API_URL}/${idComunidade}/mensagens`);
  }

  inserir(comunidade: ComunidadeInput): Observable<ComunidadeModel> {
    return this.http.post<any>(this.API_URL, this.converterParaBackend(comunidade)).pipe(
      map((resultado) => this.converterParaModelo(resultado))
    );
  }

  atualizar(id: string, comunidade: ComunidadeInput): Observable<ComunidadeModel> {
    return this.http.put<any>(`${this.API_URL}/${id}`, this.converterParaBackend(comunidade)).pipe(
      map((resultado) => this.converterParaModelo(resultado))
    );
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`).pipe(tap(() => this.lembreteEventos.notificar({ comunidadeId: id })));
  }

  private converterParaBackend(comunidade: ComunidadeInput) {
    return {
      nome: comunidade.nome,
      descricao: comunidade.descricao,
      tipoAcesso: comunidade.acesso === 'publico' ? 'PUBLICA' : 'PRIVADA',
      foto: comunidade.foto,
      idUsuarioCriador: comunidade.idUsuarioCriador,
    };
  }

  private converterParaModelo(comunidade: any): ComunidadeModel {
    return {
      idComunidade: Number(comunidade?.id ?? comunidade?.idComunidade ?? 0),
      nome: String(comunidade?.nome ?? ''),
      descricao: String(comunidade?.descricao ?? ''),
      acesso: comunidade?.tipoAcesso === 'PRIVADA' ? 'privado' : 'publico',
      foto: String(comunidade?.foto ?? ''),
      codigoAcesso: comunidade?.codigoAcesso ?? undefined,
      senhaAcesso: comunidade?.senhaAcesso ?? undefined,
      membros: Array.isArray(comunidade?.membros)
        ? comunidade.membros.map((membro: any) => this.converterMembroParaModelo(membro))
        : [],
    };
  }

  private converterMembroParaModelo(membro: any): MembroComunidadeModel {
    return {
      usuarioId: Number(membro?.usuarioId ?? 0),
      nomeUsuario: String(membro?.nomeUsuario ?? ''),
      adm: Boolean(membro?.adm ?? membro?.isAdm ?? false),
      pontuacao: Number(membro?.pontuacao ?? 0),
    };
  }
}
