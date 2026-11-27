import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { TarefaModel } from '../../models/tarefa.model';
import { TarefasService } from '../../services/tarefas.service';
import { UsuarioService } from '../../services/usuario.service';
import { TimerPage } from './timer.page';

describe('Busca de tarefas do cronômetro', () => {
  let fixture: ComponentFixture<TimerPage>;
  let pagina: TimerPage;
  let tarefasService: jasmine.SpyObj<TarefasService>;
  let tarefas: TarefaModel[];

  function tarefa(id: string, titulo: string, concluida = false): TarefaModel {
    return {
      id, titulo, concluida, usuarioId: '1', descricao: '', prioridade: 1,
      dataRealizacao: '', lembreteData: '', lembreteHora: '', tempoExecucao: 'Registro anterior',
      dataConfeccao: '', criadaEm: '', atualizadaEm: '',
    };
  }

  function buscar(termo: string): void {
    const input = fixture.nativeElement.querySelector('#busca-tarefa') as HTMLInputElement;
    input.value = termo;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    tarefas = [tarefa('1', 'Planejar projeto'), tarefa('2', 'Revisar projeto'), tarefa('3', 'Revisar relatório', true)];
    tarefasService = jasmine.createSpyObj<TarefasService>('TarefasService', ['buscarTarefasUsuario', 'atualizarTempoExecucao']);
    tarefasService.buscarTarefasUsuario.and.returnValue(of(tarefas));
    tarefasService.atualizarTempoExecucao.and.returnValue(of(tarefas[1]));
    TestBed.configureTestingModule({
      imports: [TimerPage],
      providers: [
        provideRouter([]),
        { provide: TarefasService, useValue: tarefasService },
        { provide: UsuarioService, useValue: { obterUsuarioSessao: () => ({ id: '1' }) } },
      ],
    });
    fixture = TestBed.createComponent(TimerPage);
    pagina = fixture.componentInstance;
    pagina.ionViewWillEnter();
    pagina.tempoDecorridoMs = 1000;
    pagina.pararCronometro();
    fixture.detectChanges();
  });

  it('filtra pelo nome sem diferenciar maiúsculas e mantém apenas tarefas em andamento', () => {
    buscar('  REVISAR ');

    const opcoes = fixture.nativeElement.querySelectorAll('.task-option');
    expect(opcoes.length).toBe(1);
    expect(opcoes[0].textContent).toContain('Revisar projeto');
    expect(pagina.tarefaSelecionadaId).toBe('');
  });

  it('não salva uma seleção oculta e permite selecionar e salvar o resultado', () => {
    buscar('revisar');
    pagina.salvarRegistro();
    expect(tarefasService.atualizarTempoExecucao).not.toHaveBeenCalled();
    expect(pagina.mensagemModal).toContain('Selecione uma tarefa');

    const opcao = fixture.nativeElement.querySelector('.task-option input') as HTMLInputElement;
    opcao.click();
    fixture.detectChanges();
    const registro = pagina.registroPendente;
    pagina.salvarRegistro();

    expect(tarefasService.atualizarTempoExecucao).toHaveBeenCalledWith('2', `Registro anterior\n${registro}`);
    expect(pagina.modalSalvarAberto).toBeFalse();
    expect(pagina.tempoDecorridoMs).toBe(0);
  });

  it('informa quando não há resultados e limpa a busca ao reabrir o modal', async () => {
    buscar('inexistente');
    expect(fixture.nativeElement.textContent).toContain('Nenhuma tarefa encontrada.');
    expect(fixture.nativeElement.querySelectorAll('.task-option').length).toBe(0);

    pagina.fecharModalSalvar();
    fixture.detectChanges();
    pagina.pararCronometro();
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement.querySelector('#busca-tarefa') as HTMLInputElement).value).toBe('');
    expect(fixture.nativeElement.querySelectorAll('.task-option').length).toBe(2);
  });

  it('mostra o sucesso por alguns segundos e depois o remove', fakeAsync(() => {
    pagina.salvarRegistro();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Registro salvo em Planejar projeto.');

    tick(4000);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Registro salvo em Planejar projeto.');
  }));

  it('limpa o sucesso ao voltar à página sem esconder erros de carregamento', fakeAsync(() => {
    pagina.salvarRegistro();
    expect(pagina.mensagemAcao).toContain('Registro salvo');

    pagina.ionViewWillEnter();
    expect(pagina.mensagemAcao).toBe('');

    pagina.tempoDecorridoMs = 1000;
    pagina.pararCronometro();
    pagina.salvarRegistro();
    tarefasService.buscarTarefasUsuario.and.returnValue(throwError(() => new Error('Falha')));
    pagina.ionViewWillEnter();
    expect(pagina.mensagemAcao).toBe('Não foi possível carregar suas tarefas.');

    tick(4000);
    expect(pagina.mensagemAcao).toBe('Não foi possível carregar suas tarefas.');
  }));
});
