import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DigitandoModel, MensagemModel } from '../../models/comunidade.model';
import { ChatService } from '../../services/chat.service';
import { CheckinsService } from '../../services/checkins.service';
import { ComunidadesService } from '../../services/comunidades.service';
import { TarefasService } from '../../services/tarefas.service';
import { UsuarioService } from '../../services/usuario.service';
import { ComunidadeDetalhePage } from './comunidade-detalhe.page';

describe('Indicador de digitação do chat', () => {
  let fixture: ComponentFixture<ComunidadeDetalhePage>;
  let pagina: ComunidadeDetalhePage;
  let chat: jasmine.SpyObj<ChatService>;
  let receberDigitacao: (evento: DigitandoModel) => void;
  let receberMensagem: (mensagem: MensagemModel) => void;
  let mudarConexao: (conectado: boolean) => void;

  beforeEach(async () => {
    chat = jasmine.createSpyObj<ChatService>('ChatService', ['conectar', 'enviar', 'enviarDigitacao', 'desconectar']);
    chat.enviarDigitacao.and.returnValue(true);
    chat.enviar.and.returnValue(true);
    chat.conectar.and.callFake((_id, receber, digitacao, conexao) => {
      receberMensagem = receber;
      receberDigitacao = digitacao;
      mudarConexao = conexao;
    });
    TestBed.configureTestingModule({
      imports: [ComunidadeDetalhePage],
      providers: [
        provideRouter([]),
        { provide: ChatService, useValue: chat },
        { provide: ComunidadesService, useValue: { listarMensagens: () => of([]), listarTarefas: () => of([]) } },
        { provide: TarefasService, useValue: {} },
        { provide: CheckinsService, useValue: {} },
        { provide: UsuarioService, useValue: { obterUsuarioSessao: () => ({ id: '1' }) } },
      ],
    });
    fixture = TestBed.createComponent(ComunidadeDetalhePage);
    pagina = fixture.componentInstance;
    pagina.comunidade.idComunidade = 12;
    pagina.usuarioAtualId = 1;
    pagina.selecionarAba('chat');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('envia o estado ao digitar e o encerra quando para ou envia', fakeAsync(() => {
    const input = fixture.nativeElement.querySelector('.chat-form input') as HTMLInputElement;
    input.value = 'Olá';
    input.dispatchEvent(new Event('input'));
    expect(chat.enviarDigitacao).toHaveBeenCalledOnceWith(12, true);

    tick(2000);
    expect(chat.enviarDigitacao).toHaveBeenCalledWith(12, false);

    input.value = 'Olá novamente';
    input.dispatchEvent(new Event('input'));
    pagina.enviarMensagem();
    expect(chat.enviar).toHaveBeenCalledWith(12, 1, 'Olá novamente');
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, false]);
    fixture.destroy();
  }));

  it('repete o estado enquanto digita para quem entrou no chat depois', fakeAsync(() => {
    pagina.atualizarMensagemChat('Olá');
    chat.enviarDigitacao.calls.reset();

    tick(1000);
    expect(chat.enviarDigitacao).toHaveBeenCalledOnceWith(12, true);

    pagina.atualizarMensagemChat('Olá novamente');
    tick(1000);
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, true]);
    tick(1000);
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, false]);
    chat.enviarDigitacao.calls.reset();
    tick(2000);
    expect(chat.enviarDigitacao).not.toHaveBeenCalled();
    fixture.destroy();
  }));

  it('exibe outras pessoas e remove indicadores ao parar, enviar ou expirar', fakeAsync(() => {
    receberDigitacao({ usuarioId: 1, nomeUsuario: 'Eu', digitando: true });
    receberDigitacao({ usuarioId: 2, nomeUsuario: 'Ana', digitando: true });
    receberDigitacao({ usuarioId: 3, nomeUsuario: 'Bia', digitando: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.typing-indicator').textContent).toContain('Ana, Bia estão digitando');

    receberDigitacao({ usuarioId: 2, nomeUsuario: 'Ana', digitando: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.typing-indicator').textContent).toContain('Bia está digitando');

    receberMensagem({ id: 1, usuarioId: 3, nomeUsuario: 'Bia', comunidadeId: 12, conteudo: 'Oi', dataHoraEnvio: '' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.typing-indicator')).toBeNull();

    receberDigitacao({ usuarioId: 2, nomeUsuario: 'Ana', digitando: true });
    tick(5000);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.typing-indicator')).toBeNull();
    fixture.destroy();
  }));

  it('interrompe a digitação ao mudar de aba ou sair da página', fakeAsync(() => {
    pagina.atualizarMensagemChat('Olá');
    pagina.selecionarAba('tarefas');
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, false]);

    pagina.selecionarAba('chat');
    pagina.atualizarMensagemChat('Outra mensagem');
    pagina.ionViewWillLeave();
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, false]);
    expect(chat.desconectar).toHaveBeenCalledTimes(1);
    tick(5000);
    fixture.destroy();
  }));

  it('envia a digitação após conectar se o usuário começou a digitar antes da conexão', fakeAsync(() => {
    chat.enviarDigitacao.and.returnValue(false);
    pagina.atualizarMensagemChat('Olá');
    chat.enviarDigitacao.and.returnValue(true);
    mudarConexao(true);
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, true]);
    tick(2000);
    expect(chat.enviarDigitacao.calls.mostRecent().args).toEqual([12, false]);
    fixture.destroy();
  }));

  it('informa falha de conexão e preserva a mensagem não enviada', () => {
    chat.enviar.and.returnValue(false);
    pagina.mensagemChat = 'Olá';
    mudarConexao(false);
    pagina.enviarMensagem();
    fixture.detectChanges();
    expect(pagina.mensagemChat).toBe('Olá');
    expect(fixture.nativeElement.textContent).toContain('Chat desconectado');
    mudarConexao(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Chat desconectado');
    fixture.destroy();
  });

  it('abre o histórico na última mensagem, acima do campo de envio', async () => {
    const mensagens: MensagemModel[] = Array.from({ length: 40 }, (_, indice) => ({
      id: indice + 1, usuarioId: 2, nomeUsuario: 'Ana', comunidadeId: 12,
      conteudo: `Mensagem ${indice + 1}`, dataHoraEnvio: '',
    }));
    spyOn(TestBed.inject(ComunidadesService), 'listarMensagens').and.returnValue(of(mensagens));
    const host = fixture.nativeElement as HTMLElement;
    host.style.cssText = 'display:block; position:fixed; inset:0; width:100%; height:100%;';

    pagina.selecionarAba('tarefas');
    pagina.selecionarAba('chat');
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    const scroll = await (host.querySelector('ion-content') as HTMLIonContentElement).getScrollElement();
    const ultima = host.querySelector('.chat-bubble:last-child') as HTMLElement;
    const formulario = host.querySelector('.chat-form') as HTMLElement;
    expect(scroll.scrollTop).toBeGreaterThan(0);
    expect(ultima.textContent).toContain('Mensagem 40');
    expect(ultima.getBoundingClientRect().bottom).toBeLessThanOrEqual(formulario.getBoundingClientRect().top + 2);

    pagina.selecionarAba('tarefas');
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    expect(scroll.scrollTop).toBe(0);
    fixture.destroy();
  });

  it('mantém o cabeçalho visível ao rolar o conteúdo da comunidade', () => {
    const shell = fixture.nativeElement.querySelector('.community-detail-shell') as HTMLElement;
    const header = shell.querySelector('.community-detail-header') as HTMLElement;
    const conteudo = shell.querySelector('.community-chat') as HTMLElement;
    const scroll = document.createElement('div');
    scroll.style.cssText = 'height: 200px; width: 320px; overflow-y: auto;';
    document.body.appendChild(scroll);
    scroll.appendChild(shell);
    const espaco = document.createElement('div');
    espaco.style.height = '1000px';
    conteudo.appendChild(espaco);

    const topo = header.getBoundingClientRect().top;
    scroll.scrollTop = 300;
    expect(scroll.scrollTop).toBeGreaterThan(0);
    expect(header.getBoundingClientRect().top).toBeCloseTo(topo, 0);
    expect(getComputedStyle(header).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');

    scroll.remove();
    fixture.destroy();
  });

  it('respeita a área segura do sistema no cabeçalho fixo', () => {
    const root = document.documentElement;
    const anterior = root.style.getPropertyValue('--safe-area-inset-top');
    root.style.setProperty('--safe-area-inset-top', '30px');
    const header = fixture.nativeElement.querySelector('.community-detail-header') as HTMLElement;
    expect(getComputedStyle(header).top).toBe('0px');
    expect(getComputedStyle(header).paddingTop).toBe('38px');
    if (anterior) {
      root.style.setProperty('--safe-area-inset-top', anterior);
    } else {
      root.style.removeProperty('--safe-area-inset-top');
    }
    fixture.destroy();
  });

  it('mantém o conteúdo das abas abaixo do cabeçalho com área segura', () => {
    const root = document.documentElement;
    const anterior = root.style.getPropertyValue('--safe-area-inset-top');
    root.style.setProperty('--safe-area-inset-top', '30px');
    const shell = fixture.nativeElement.querySelector('.community-detail-shell') as HTMLElement;
    const scroll = document.createElement('div');
    scroll.style.cssText = 'height: 600px; width: 390px; overflow-y: auto;';
    document.body.appendChild(scroll);
    scroll.appendChild(shell);
    for (const aba of ['chat', 'tarefas'] as const) {
      pagina.selecionarAba(aba);
      fixture.detectChanges();
      const header = shell.querySelector('.community-detail-header') as HTMLElement;
      const conteudo = shell.querySelector('.community-tab-content') as HTMLElement;
      scroll.scrollTop = 0;
      expect(conteudo.getBoundingClientRect().top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom);
    }
    if (anterior) {
      root.style.setProperty('--safe-area-inset-top', anterior);
    } else {
      root.style.removeProperty('--safe-area-inset-top');
    }
    scroll.remove();
    fixture.destroy();
  });

  it('mantém chat e tarefas visíveis no conteúdo rolável da comunidade', async () => {
    const root = document.documentElement;
    const anterior = root.style.getPropertyValue('--safe-area-inset-top');
    root.style.setProperty('--safe-area-inset-top', '30px');
    const host = fixture.nativeElement as HTMLElement;
    host.style.cssText = 'display:block; position:fixed; inset:0; width:100%; height:100%;';
    const screen = host.querySelector('ion-content') as HTMLIonContentElement;
    const scroll = await screen.getScrollElement();
    const header = host.querySelector('.community-detail-header') as HTMLElement;
    const nav = host.querySelector('.community-tabs') as HTMLElement;
    const form = host.querySelector('.chat-form') as HTMLElement;

    expect(form.getBoundingClientRect().top).toBeGreaterThan(header.getBoundingClientRect().bottom);
    expect(form.getBoundingClientRect().bottom).toBeLessThanOrEqual(nav.getBoundingClientRect().top + 2);

    pagina.selecionarAba('tarefas');
    fixture.detectChanges();
    const toolbar = host.querySelector('.task-toolbar') as HTMLElement;
    const tasks = host.querySelector('.community-tasks') as HTMLElement;
    const espaco = document.createElement('div');
    espaco.style.height = '1500px';
    tasks.appendChild(espaco);
    expect(toolbar.getBoundingClientRect().top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom);
    scroll.scrollTop = 300;
    expect(scroll.scrollTop).toBeGreaterThan(0);
    expect(header.getBoundingClientRect().top).toBeCloseTo(screen.getBoundingClientRect().top, 0);

    if (anterior) {
      root.style.setProperty('--safe-area-inset-top', anterior);
    } else {
      root.style.removeProperty('--safe-area-inset-top');
    }
    fixture.destroy();
  });

  it('mantém os campos claros e deixa legível o check-in publicado', () => {
    pagina.abaAtual = 'checkins';
    pagina.checkins = [{
      id: 1, usuarioId: 2, comunidadeId: 12, tarefaId: 3,
      descricao: 'Título: Exercício\nDescrição do exercício', foto: '', dataHoraEnvio: '2026-01-01T10:00:00',
    }];
    pagina.novoCheckinAberto = true;
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.checkin-body') as HTMLElement;
    const titulo = card.querySelector('h2') as HTMLElement;
    const descricao = card.querySelector('.checkin-description') as HTMLElement;
    const campo = fixture.nativeElement.querySelector('input[name="checkinTitulo"]') as HTMLInputElement;
    const textarea = fixture.nativeElement.querySelector('textarea[name="checkinDescricao"]') as HTMLTextAreaElement;
    expect(titulo.textContent).toContain('Exercício');
    expect(descricao.textContent).toContain('Descrição do exercício');
    expect(getComputedStyle(campo).backgroundColor).toBe('rgb(244, 246, 251)');
    expect(getComputedStyle(textarea).backgroundColor).toBe('rgb(244, 246, 251)');
    expect(getComputedStyle(card).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(titulo).color).toBe('rgb(27, 33, 77)');
    expect(getComputedStyle(descricao).color).toBe('rgb(27, 33, 77)');
    fixture.destroy();
  });
});
