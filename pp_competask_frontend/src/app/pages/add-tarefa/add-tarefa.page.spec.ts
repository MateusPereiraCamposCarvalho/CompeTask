import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CheckinModel, CheckinsService } from '../../services/checkins.service';
import { TarefasService } from '../../services/tarefas.service';
import { UsuarioService } from '../../services/usuario.service';
import { TarefaPage } from './add-tarefa.page';

describe('Formulário de tarefa', () => {
  it('explica a ordem da prioridade e mostra o motivo de uma exclusão impedida', () => {
    let erro = new HttpErrorResponse({
      status: 409, error: { code: 'TAREFA_COM_CHECKIN', message: 'detalhe técnico' },
    });
    TestBed.configureTestingModule({
      imports: [TarefaPage],
      providers: [
        provideRouter([]),
        { provide: TarefasService, useValue: {
          excluir: () => throwError(() => erro),
        } },
        { provide: CheckinsService, useValue: {} },
        { provide: UsuarioService, useValue: { obterUsuarioSessao: () => ({ id: '1' }) } },
      ],
    });
    const fixture = TestBed.createComponent(TarefaPage);
    fixture.componentInstance.tarefaId = '2';
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector('.priority-help-button') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('1 é a mais prioritária');
    spyOn(window, 'confirm').and.returnValue(true);
    fixture.componentInstance.excluirTarefa();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('já foi concluída por um usuário que fez check-in');
    expect(fixture.nativeElement.textContent).not.toContain('detalhe técnico');
    erro = new HttpErrorResponse({ status: 500, error: { message: 'erro de banco de dados' } });
    fixture.componentInstance.excluirTarefa();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível excluir a tarefa.');
    expect(fixture.nativeElement.textContent).not.toContain('erro de banco de dados');
    erro = new HttpErrorResponse({
      status: 409, error: { message: 'Esta tarefa não pode ser excluída porque já recebeu um check-in.' },
    });
    fixture.componentInstance.excluirTarefa();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('já foi concluída por um usuário que fez check-in');
    fixture.destroy();
  });

  it('verifica check-ins da comunidade e impede excluir a tarefa concluída por outra pessoa', () => {
    const tarefas = jasmine.createSpyObj<TarefasService>('TarefasService', ['excluir']);
    const checkins = jasmine.createSpyObj<CheckinsService>('CheckinsService', ['listarPorComunidade']);
    const checkin: CheckinModel = {
      id: 1, usuarioId: 99, comunidadeId: 7, tarefaId: 2,
      descricao: '', foto: '', dataHoraEnvio: '',
    };
    TestBed.configureTestingModule({
      imports: [TarefaPage],
      providers: [
        provideRouter([]),
        { provide: TarefasService, useValue: tarefas },
        { provide: CheckinsService, useValue: checkins },
        { provide: UsuarioService, useValue: { obterUsuarioSessao: () => ({ id: '1' }) } },
      ],
    });
    const fixture = TestBed.createComponent(TarefaPage);
    const pagina = fixture.componentInstance;
    pagina.tarefaId = '2';
    pagina.comunidadeId = '7';
    spyOn(window, 'confirm').and.returnValue(true);
    spyOn(pagina, 'voltar');
    checkins.listarPorComunidade.and.returnValue(of([checkin]));

    pagina.excluirTarefa();
    expect(checkins.listarPorComunidade).toHaveBeenCalledWith(7);
    expect(tarefas.excluir).not.toHaveBeenCalled();
    expect(pagina.mensagemAcao).toContain('já foi concluída por um usuário que fez check-in');
    expect(pagina.exclusaoEmAndamento).toBeFalse();

    checkins.listarPorComunidade.and.returnValue(of([{ ...checkin, tarefaId: 3 }]));
    tarefas.excluir.and.returnValue(of(undefined));
    pagina.excluirTarefa();
    expect(tarefas.excluir).toHaveBeenCalledOnceWith('2');
    expect(pagina.voltar).toHaveBeenCalled();

    tarefas.excluir.calls.reset();
    checkins.listarPorComunidade.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    pagina.excluirTarefa();
    expect(tarefas.excluir).not.toHaveBeenCalled();
    expect(pagina.mensagemAcao).toContain('Não foi possível verificar');
    expect(pagina.exclusaoEmAndamento).toBeFalse();

    checkins.listarPorComunidade.and.returnValues(of([]), of([checkin]));
    tarefas.excluir.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    pagina.excluirTarefa();
    expect(pagina.mensagemAcao).toContain('já foi concluída por um usuário que fez check-in');
    expect(pagina.exclusaoEmAndamento).toBeFalse();
    fixture.destroy();
  });
});
