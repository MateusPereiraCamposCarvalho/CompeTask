import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ActionSheetController } from '@ionic/angular/standalone';
import { of, throwError } from 'rxjs';
import { TarefaModel } from '../../models/tarefa.model';
import { CheckinModel, CheckinsService } from '../../services/checkins.service';
import { ComunidadesService } from '../../services/comunidades.service';
import { UsuarioService } from '../../services/usuario.service';
import { NovaComunidadePage } from './nova-comunidade.page';

describe('Exclusão de comunidade', () => {
  let pagina: NovaComunidadePage;
  let comunidades: jasmine.SpyObj<ComunidadesService>;
  let checkins: jasmine.SpyObj<CheckinsService>;
  let confirmar: jasmine.Spy;
  let router: Router;

  beforeEach(() => {
    comunidades = jasmine.createSpyObj('ComunidadesService', ['listarTarefas', 'excluir']);
    checkins = jasmine.createSpyObj('CheckinsService', ['listarPorComunidade']);
    TestBed.configureTestingModule({
      imports: [NovaComunidadePage],
      providers: [
        provideRouter([]),
        { provide: ComunidadesService, useValue: comunidades },
        { provide: CheckinsService, useValue: checkins },
        { provide: UsuarioService, useValue: {} },
        { provide: ActionSheetController, useValue: {} },
      ],
    });
    pagina = TestBed.createComponent(NovaComunidadePage).componentInstance;
    pagina.comunidadeId = '7';
    confirmar = spyOn(window, 'confirm').and.returnValue(true);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate');
  });

  it('impede a exclusão quando existem tarefas ou check-ins', () => {
    const tarefa: TarefaModel = {
      id: '2', usuarioId: '1', titulo: 'Tarefa', descricao: '', prioridade: 1,
      dataRealizacao: '', lembreteData: '', lembreteHora: '', tempoExecucao: '',
      dataConfeccao: '', concluida: true, criadaEm: '', atualizadaEm: '',
    };
    const checkin: CheckinModel = {
      id: 1, usuarioId: 1, comunidadeId: 7, tarefaId: 2,
      descricao: '', foto: '', dataHoraEnvio: '',
    };
    comunidades.listarTarefas.and.returnValues(of([tarefa]), of([]));
    checkins.listarPorComunidade.and.returnValues(of([]), of([checkin]));

    pagina.excluirComunidade();
    expect(pagina.mensagemAcao).toContain('possui tarefas ou check-ins');
    pagina.excluirComunidade();
    expect(pagina.mensagemAcao).toContain('possui tarefas ou check-ins');
    expect(comunidades.excluir).not.toHaveBeenCalled();
    expect(confirmar).not.toHaveBeenCalled();
    expect(pagina.salvando).toBeFalse();
  });

  it('exclui uma comunidade sem tarefas ou check-ins após confirmação', () => {
    comunidades.listarTarefas.and.returnValue(of([]));
    checkins.listarPorComunidade.and.returnValue(of([]));
    comunidades.excluir.and.returnValue(of(undefined));

    confirmar.and.returnValue(false);
    pagina.excluirComunidade();
    expect(comunidades.excluir).not.toHaveBeenCalled();
    expect(pagina.salvando).toBeFalse();
    confirmar.and.returnValue(true);
    pagina.excluirComunidade();

    expect(confirmar).toHaveBeenCalled();
    expect(comunidades.excluir).toHaveBeenCalledOnceWith('7');
    expect(router.navigate).toHaveBeenCalledWith(['/comunidades']);
  });

  it('não exclui quando a verificação falha ou o servidor informa conflito', () => {
    comunidades.listarTarefas.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    checkins.listarPorComunidade.and.returnValue(of([]));
    pagina.excluirComunidade();
    expect(comunidades.excluir).not.toHaveBeenCalled();
    expect(pagina.mensagemAcao).toContain('Não foi possível verificar');
    expect(pagina.salvando).toBeFalse();

    comunidades.listarTarefas.and.returnValue(of([]));
    comunidades.excluir.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409, error: { code: 'COMUNIDADE_COM_DADOS' },
    })));
    pagina.excluirComunidade();
    expect(pagina.mensagemAcao).toContain('possui tarefas ou check-ins');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(pagina.salvando).toBeFalse();
  });
});
