import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ChatService } from '../../services/chat.service';
import { CheckinsService } from '../../services/checkins.service';
import { ComunidadesService } from '../../services/comunidades.service';
import { TarefasService } from '../../services/tarefas.service';
import { UsuarioService } from '../../services/usuario.service';
import { TarefaModel } from '../../models/tarefa.model';
import { ComunidadeDetalhePage } from './comunidade-detalhe.page';

describe('Atualização da comunidade', () => {
  const tarefa: TarefaModel = {
    id: '2', usuarioId: '1', titulo: 'Tarefa', descricao: '', prioridade: 1,
    dataRealizacao: '', lembreteData: '', lembreteHora: '', tempoExecucao: '',
    dataConfeccao: '', concluida: false, criadaEm: '', atualizadaEm: '',
  };
  let pagina: ComunidadeDetalhePage;
  let comunidades: jasmine.SpyObj<ComunidadesService>;
  let checkins: jasmine.SpyObj<CheckinsService>;

  function criarFoto(largura: number, altura: number): Promise<File> {
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = altura;
    const contexto = canvas.getContext('2d');
    if (!contexto) {
      return Promise.reject(new Error('Canvas indisponível no teste.'));
    }

    contexto.fillStyle = '#238baf';
    contexto.fillRect(0, 0, largura, altura);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Não foi possível gerar a foto de teste.'));
          return;
        }
        resolve(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
      }, 'image/jpeg', 0.95);
    });
  }

  beforeEach(() => {
    comunidades = jasmine.createSpyObj('ComunidadesService', ['listarTarefas', 'listarMensagens', 'buscarRanking', 'listarMembros']);
    comunidades.listarTarefas.and.returnValue(of([tarefa]));
    comunidades.listarMensagens.and.returnValue(of([]));
    comunidades.buscarRanking.and.returnValue(of([]));
    comunidades.listarMembros.and.returnValue(of([]));
    checkins = jasmine.createSpyObj('CheckinsService', ['listarPorComunidade', 'enviarImagem', 'criar']);
    checkins.listarPorComunidade.and.returnValue(of([]));
    checkins.enviarImagem.and.returnValue(of({ url: 'foto', publicId: 'id' }));
    checkins.criar.and.returnValue(of({}));
    TestBed.configureTestingModule({
      imports: [ComunidadeDetalhePage],
      providers: [
        provideRouter([]),
        { provide: ComunidadesService, useValue: comunidades },
        { provide: CheckinsService, useValue: checkins },
        { provide: TarefasService, useValue: {} },
        { provide: UsuarioService, useValue: { obterUsuarioSessao: () => ({ id: '1' }) } },
        { provide: ChatService, useValue: { conectar: () => {}, desconectar: () => {} } },
      ],
    });
    pagina = TestBed.createComponent(ComunidadeDetalhePage).componentInstance;
    pagina.comunidade.idComunidade = 7;
    pagina.usuarioAtualId = 1;
  });

  it('recarrega os dados de cada aba ao selecioná-la', () => {
    pagina.selecionarAba('tarefas');
    pagina.selecionarAba('checkins');
    pagina.selecionarAba('ranking');
    pagina.selecionarAba('membros');
    pagina.selecionarAba('chat');
    expect(comunidades.listarTarefas).toHaveBeenCalledTimes(2);
    expect(checkins.listarPorComunidade).toHaveBeenCalledWith(7);
    expect(comunidades.buscarRanking).toHaveBeenCalledWith(7, 'SEMANAL');
    expect(comunidades.listarMembros).toHaveBeenCalledWith(7);
    expect(comunidades.listarMensagens).toHaveBeenCalledWith(7);
  });

  it('remove a mensagem de sucesso após cinco segundos sem apagar erros posteriores', fakeAsync(() => {
    spyOn(pagina, 'carregarComunidade');
    pagina.tarefas = [{ ...tarefa }];
    pagina.checkinTarefaId = '2';
    pagina.checkinTitulo = 'Feito';
    pagina.fotoArquivo = new File(['foto'], 'foto.jpg');
    pagina.publicarCheckin();
    flushMicrotasks();
    expect(pagina.mensagemAcao).toContain('Check-in realizado!');
    tick(4999);
    expect(pagina.mensagemAcao).toContain('Check-in realizado!');
    tick(1);
    expect(pagina.mensagemAcao).toBe('');

    pagina.checkinTarefaId = '2';
    pagina.checkinTitulo = 'Feito';
    pagina.fotoArquivo = new File(['foto'], 'foto.jpg');
    pagina.publicarCheckin();
    flushMicrotasks();
    pagina.mensagemAcao = 'Outro erro';
    tick(5000);
    expect(pagina.mensagemAcao).toBe('Outro erro');
  }));

  it('compacta fotos grandes antes de enviá-las', async () => {
    const fotoOriginal = await criarFoto(2400, 1600);
    pagina.tarefas = [{ ...tarefa }];
    pagina.checkinTarefaId = '2';
    pagina.checkinTitulo = 'Feito';
    pagina.fotoArquivo = fotoOriginal;

    await pagina.publicarCheckin();

    const fotoEnviada = checkins.enviarImagem.calls.mostRecent().args[0];
    expect(fotoEnviada.type).toBe('image/jpeg');
    expect(fotoEnviada.size).toBeLessThan(fotoOriginal.size);
  });

  it('mantém fotos JPEG pequenas sem recodificá-las', async () => {
    const fotoOriginal = await criarFoto(800, 600);
    pagina.tarefas = [{ ...tarefa }];
    pagina.checkinTarefaId = '2';
    pagina.checkinTitulo = 'Feito';
    pagina.fotoArquivo = fotoOriginal;

    await pagina.publicarCheckin();

    expect(checkins.enviarImagem.calls.mostRecent().args[0]).toBe(fotoOriginal);
  });
});
