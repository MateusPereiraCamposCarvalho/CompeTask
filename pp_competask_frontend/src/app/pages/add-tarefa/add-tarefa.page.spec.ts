import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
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
    expect(fixture.nativeElement.textContent).toContain('Esta tarefa não pode ser excluída porque alguém já fez check-in nela.');
    expect(fixture.nativeElement.textContent).not.toContain('detalhe técnico');
    erro = new HttpErrorResponse({ status: 500, error: { message: 'erro de banco de dados' } });
    fixture.componentInstance.excluirTarefa();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível excluir a tarefa. Tente novamente.');
    expect(fixture.nativeElement.textContent).not.toContain('erro de banco de dados');
    erro = new HttpErrorResponse({
      status: 409, error: { message: 'Esta tarefa não pode ser excluída porque já recebeu um check-in.' },
    });
    fixture.componentInstance.excluirTarefa();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('alguém já fez check-in nela');
    fixture.destroy();
  });
});
