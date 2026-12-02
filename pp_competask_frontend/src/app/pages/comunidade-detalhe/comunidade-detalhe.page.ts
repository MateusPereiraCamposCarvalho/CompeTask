import { CommonModule } from '@angular/common';
import { afterNextRender, Component, Injector, OnDestroy, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  arrowBackOutline,
  cameraOutline,
  caretDownOutline,
  chatbubbleOutline,
  checkmarkCircleOutline,
  checkboxOutline,
  chevronDownOutline,
  flagOutline,
  filterOutline,
  imageOutline,
  paperPlaneOutline,
  peopleOutline,
  trophyOutline, calendarOutline, chevronForwardOutline } from 'ionicons/icons';

import { ComunidadesService, PeriodoRankingBackend } from '../../services/comunidades.service';
import { TarefaModel } from '../../models/tarefa.model';
import { TarefasService } from '../../services/tarefas.service';
import { UsuarioService } from '../../services/usuario.service';
import { CheckinModel, CheckinsService } from '../../services/checkins.service';
import { ChatService } from '../../services/chat.service';
import { DigitandoModel, MensagemModel, MembroComunidadeModel, RankingModel } from '../../models/comunidade.model';

type AbaComunidade = 'tarefas' | 'chat' | 'checkins' | 'ranking' | 'membros';
type PeriodoRanking = 'semanal' | 'mensal' | 'anual';
type OrdenacaoComunidade = 'status' | 'data' | 'prioridade' | 'alfabetica';

const PERIODOS_BACKEND: Record<PeriodoRanking, PeriodoRankingBackend> = {
  semanal: 'SEMANAL',
  mensal: 'MENSAL',
  anual: 'ANUAL',
};

@Component({
  selector: 'app-comunidade-detalhe',
  templateUrl: './comunidade-detalhe.page.html',
  styleUrls: ['./comunidade-detalhe.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon],
})
export class ComunidadeDetalhePage implements OnDestroy {
  @ViewChild(IonContent) private conteudo?: IonContent;
  abaAtual: AbaComunidade = 'tarefas';
  rankingAtual: PeriodoRanking = 'semanal';
  novoCheckinAberto = false;
  mensagemChat = '';
  mensagemConexaoChat = '';
  checkinTitulo = '';
  checkinDescricao = '';
  checkinTarefaId = '';
  fotoPreview = '';
  fotoArquivo: File | null = null;
  checkinEnviando = false;
  saidaEmAndamento = false;
  membrosCarregando = false;
  statusMenuAberto = false;
  ordenacaoAtual: OrdenacaoComunidade = 'status';
  usuarioAtualId = 0;

  comunidade = {
    idComunidade: 0,
    nome: 'Carregando...',
    membros: 0,
    foto: '',
    adm: false,
  };
  mensagemAcao = '';

  tarefas: TarefaModel[] = [];
  mensagens: MensagemModel[] = [];
  membros: MembroComunidadeModel[] = [];
  checkins: CheckinModel[] = [];
  ranking: RankingModel[] = [];
  rankingCarregando = false;
  private chatConectado = false;
  private readonly nomesUsuarios = new Map<number, string>();
  private readonly usuariosDigitando = new Map<number, { nome: string; timeoutId: number }>();
  private timeoutDigitacaoId: number | null = null;
  private intervaloDigitacaoId: number | null = null;
  private timeoutMensagemCheckinId: number | null = null;
  private digitacaoEnviada = false;

  readonly opcoesOrdenacao: Array<{ chave: OrdenacaoComunidade; label: string }> = [
    { chave: 'status', label: 'Status' },
    { chave: 'data', label: 'Data planejada' },
    { chave: 'prioridade', label: 'Prioridade' },
    { chave: 'alfabetica', label: 'Alfabetica' },
  ];

  readonly abas: Array<{ id: AbaComunidade; label: string; icon: string }> = [
    { id: 'tarefas', label: 'Tarefas', icon: 'checkbox-outline' },
    { id: 'chat', label: 'Chat', icon: 'chatbubble-outline' },
    { id: 'checkins', label: 'Check-ins', icon: 'camera-outline' },
    { id: 'ranking', label: 'Ranking', icon: 'trophy-outline' },
    { id: 'membros', label: 'Membros', icon: 'people-outline' },
  ];

  readonly periodos: Array<{ id: PeriodoRanking; label: string }> = [
    { id: 'semanal', label: 'Semanal' },
    { id: 'mensal', label: 'Mensal' },
    { id: 'anual', label: 'Anual' },
  ];

  constructor(
    private readonly router: Router,
    private readonly route: ActivatedRoute,
    private readonly comunidadesService: ComunidadesService,
    private readonly tarefasService: TarefasService,
    private readonly usuarioService: UsuarioService,
    private readonly checkinsService: CheckinsService,
    private readonly chatService: ChatService,
    private readonly injector: Injector
  ) {
    addIcons({arrowBackOutline,peopleOutline,filterOutline,caretDownOutline,checkmarkCircleOutline,calendarOutline,flagOutline,chevronForwardOutline,addOutline,paperPlaneOutline,cameraOutline,imageOutline,chatbubbleOutline,checkboxOutline,chevronDownOutline,trophyOutline,});
  }

  ionViewWillLeave(): void {
    this.encerrarChat();
  }

  ngOnDestroy(): void {
    this.encerrarChat();
    if (this.timeoutMensagemCheckinId !== null) {
      window.clearTimeout(this.timeoutMensagemCheckinId);
    }
  }

  get nomesDigitando(): string[] {
    return Array.from(this.usuariosDigitando.values(), (usuario) => usuario.nome);
  }

  get textoOrdenacao(): string {
    return this.opcoesOrdenacao.find((opcao) => opcao.chave === this.ordenacaoAtual)?.label ?? 'Status';
  }

  get usuarioEhAdministrador(): boolean {
    return this.comunidade.adm;
  }

  get tarefasOrdenadas(): TarefaModel[] {
    return [...this.tarefas].sort((tarefaA, tarefaB) => {
      if (this.ordenacaoAtual === 'data') {
        return this.compararDatas(tarefaA.dataRealizacao, tarefaB.dataRealizacao);
      }

      if (this.ordenacaoAtual === 'prioridade') {
        return tarefaA.prioridade - tarefaB.prioridade;
      }

      if (this.ordenacaoAtual === 'alfabetica') {
        return tarefaA.titulo.localeCompare(tarefaB.titulo, 'pt-BR', { sensitivity: 'base' });
      }

      return Number(this.tarefaEstaConcluida(tarefaA)) - Number(this.tarefaEstaConcluida(tarefaB));
    });
  }

  ionViewWillEnter(): void {
    this.carregarComunidade();
  }

  carregarComunidade(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.mensagemAcao = 'Comunidade não encontrada.';
      return;
    }

    const usuarioAtual = this.usuarioService.obterUsuarioSessao();

    if (!usuarioAtual?.id) {
      this.mensagemAcao = 'Você precisa estar logado para ver esta comunidade.';
      return;
    }
    this.usuarioAtualId = Number(usuarioAtual.id);

    this.comunidadesService.listarPorUsuario().subscribe({
      next: (comunidades) => {
        const comunidade = comunidades.find((item) => String(item.idComunidade) === id) || null;

        if (!comunidade) {
          this.mensagemAcao = 'Comunidade não encontrada.';
          return;
        }

        this.comunidade = {
          idComunidade: comunidade.idComunidade,
          nome: comunidade.nome,
          membros: comunidade.membros.length,
          foto: comunidade.foto,
          adm: comunidade.membros.some((membro) => membro.usuarioId === Number(usuarioAtual.id) && membro.adm),
        };
        this.membros = comunidade.membros;
        comunidade.membros.forEach((membro) => this.nomesUsuarios.set(membro.usuarioId, membro.nomeUsuario));
        this.carregarTarefas(Number(usuarioAtual.id));
        this.carregarCheckins();
        if (this.abaAtual === 'chat') {
          this.carregarMensagens();
          this.conectarChat();
        } else if (this.abaAtual === 'ranking') {
          this.carregarRanking();
        } else if (this.abaAtual === 'membros') {
          this.carregarMembros();
        }
      },
      error: () => {
        this.mensagemAcao = 'Não foi possível carregar a comunidade.';
      },
    });
  }

  voltar(): void {
    this.router.navigate(['/comunidades']);
  }

  editarComunidade(): void {
    if (!this.usuarioEhAdministrador || !this.comunidade.idComunidade) {
      return;
    }

    this.router.navigate(['/comunidades/editar', this.comunidade.idComunidade]);
  }

  criarTarefaComunitaria(): void {
    if (!this.usuarioEhAdministrador || !this.comunidade.idComunidade) {
      return;
    }

    this.router.navigate(['/tarefas/nova'], {
      queryParams: { comunidadeId: this.comunidade.idComunidade },
    });
  }

  abrirTarefa(tarefa: TarefaModel): void {
    if (!this.usuarioEhAdministrador) {
      return;
    }

    this.router.navigate(['/tarefas/editar', tarefa.id], {
      queryParams: { comunidadeId: this.comunidade.idComunidade },
    });
  }

  alternarMenuStatus(event: Event): void {
    event.stopPropagation();
    this.statusMenuAberto = !this.statusMenuAberto;
  }

  selecionarOrdenacao(chave: OrdenacaoComunidade): void {
    this.ordenacaoAtual = chave;
    this.statusMenuAberto = false;
  }

  selecionarAba(aba: AbaComunidade): void {
    if (this.abaAtual === 'chat' && aba !== 'chat') {
      this.pararDigitacao();
      afterNextRender(() => {
        if (this.abaAtual !== 'chat') void this.conteudo?.scrollToTop(0);
      }, { injector: this.injector });
    }
    this.abaAtual = aba;
    if (aba === 'tarefas' && this.comunidade.idComunidade) {
      this.carregarTarefas(this.usuarioAtualId);
    }
    if (aba === 'checkins') {
      if (this.comunidade.idComunidade) {
        this.carregarTarefas(this.usuarioAtualId);
      }
      this.carregarCheckins();
    }
    if (aba === 'chat') {
      this.carregarMensagens();
      this.conectarChat();
    }
    if (aba === 'ranking') {
      this.carregarRanking();
    }
    if (aba === 'membros') {
      this.carregarMembros();
    }
  }

  selecionarRanking(periodo: PeriodoRanking): void {
    this.rankingAtual = periodo;
    this.carregarRanking();
  }

  abrirNovoCheckin(tarefa?: TarefaModel): void {
    if (tarefa?.concluida) {
      this.mensagemAcao = 'Esta tarefa já foi concluída para todos.';
      return;
    }

    this.checkinTarefaId = tarefa?.id ?? this.tarefas.find((item) => !item.concluida && !item.concluidaPeloUsuario)?.id ?? '';
    this.novoCheckinAberto = true;
  }

  fecharNovoCheckin(): void {
    this.novoCheckinAberto = false;
    this.limparCheckin();
  }

  async publicarCheckin(): Promise<void> {
    const usuarioAtual = this.usuarioService.obterUsuarioSessao();
    const tarefa = this.tarefas.find((item) => item.id === this.checkinTarefaId);

    if (!usuarioAtual?.id || !tarefa || tarefa.concluida || !this.fotoArquivo || !this.checkinTitulo.trim()) {
      this.mensagemAcao = !this.checkinTitulo.trim()
        ? 'Informe um título para o check-in.'
        : !this.fotoArquivo ? 'Adicione uma foto para fazer o check-in.' : 'Selecione uma tarefa válida.';
      return;
    }

    this.checkinEnviando = true;
    let fotoParaEnviar: File;
    try {
      fotoParaEnviar = await this.prepararFotoParaEnvio(this.fotoArquivo);
    } catch {
      this.checkinEnviando = false;
      this.mensagemAcao = 'Não foi possível preparar a foto para envio.';
      return;
    }

    this.checkinsService.enviarImagem(fotoParaEnviar).subscribe({
      next: (imagem) => {
        this.checkinsService.criar({
          usuarioId: Number(usuarioAtual.id),
          comunidadeId: this.comunidade.idComunidade,
          tarefaId: Number(tarefa.id),
          descricao: this.montarDescricaoCheckin(),
          foto: imagem.url,
          fotoPublicId: imagem.publicId,
          dataHoraEnvio: this.formatarDataHoraLocal(new Date()),
        }).subscribe({
          next: () => {
            this.checkinEnviando = false;
            tarefa.concluidaPeloUsuario = true;
            this.mostrarSucessoCheckin();
            this.fecharNovoCheckin();
            this.carregarComunidade();
          },
          error: (erro: HttpErrorResponse) => this.tratarErroCheckin(erro),
        });
      },
      error: (erro: HttpErrorResponse) => this.tratarErroCheckin(erro),
    });
  }

  private prepararFotoParaEnvio(arquivo: File): Promise<File> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      return Promise.resolve(arquivo);
    }

    return new Promise((resolve, reject) => {
      const imagem = new Image();
      const url = URL.createObjectURL(arquivo);
      imagem.onload = () => {
        URL.revokeObjectURL(url);
        const larguraOriginal = imagem.naturalWidth;
        const alturaOriginal = imagem.naturalHeight;

        if (!larguraOriginal || !alturaOriginal) {
          reject(new Error('A foto não possui dimensões válidas.'));
          return;
        }

        const escala = Math.min(1, 1600 / Math.max(larguraOriginal, alturaOriginal));
        if (escala === 1 && arquivo.type === 'image/jpeg' && arquivo.size <= 500 * 1024) {
          resolve(arquivo);
          return;
        }

        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(larguraOriginal * escala));
          canvas.height = Math.max(1, Math.round(alturaOriginal * escala));
          const contexto = canvas.getContext('2d');
          if (!contexto) {
            reject(new Error('Não foi possível preparar a foto.'));
            return;
          }

          contexto.fillStyle = '#fff';
          contexto.fillRect(0, 0, canvas.width, canvas.height);
          contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => {
            if (!blob) {
              reject(new Error('Não foi possível compactar a foto.'));
              return;
            }

            const nome = arquivo.name.replace(/\.[^.]+$/, '') || 'checkin';
            resolve(new File([blob], `${nome}.jpg`, {
              type: 'image/jpeg',
              lastModified: arquivo.lastModified,
            }));
          }, 'image/jpeg', 0.82);
        } catch (erro) {
          reject(erro);
        }
      };
      imagem.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Não foi possível ler a foto.'));
      };
      imagem.src = url;
    });
  }

  enviarMensagem(): void {
    const usuarioAtual = this.usuarioService.obterUsuarioSessao();
    const texto = this.mensagemChat.trim();

    if (!usuarioAtual?.id || !texto) {
      return;
    }

    if (!this.chatService.enviar(this.comunidade.idComunidade, Number(usuarioAtual.id), texto)) {
      this.mensagemConexaoChat = 'Chat desconectado. Aguarde a reconexão para enviar sua mensagem.';
      return;
    }
    this.mensagemChat = '';
    this.pararDigitacao();
  }

  atualizarMensagemChat(texto: string): void {
    this.mensagemChat = texto;
    if (!texto.trim()) {
      this.pararDigitacao();
      return;
    }

    if (this.timeoutDigitacaoId !== null) {
      window.clearTimeout(this.timeoutDigitacaoId);
    }
    this.timeoutDigitacaoId = window.setTimeout(() => this.pararDigitacao(), 2000);
    if (this.intervaloDigitacaoId === null) {
      this.enviarDigitacao();
      this.intervaloDigitacaoId = window.setInterval(() => this.enviarDigitacao(), 1000);
    }
  }

  pararDigitacao(): void {
    if (this.timeoutDigitacaoId !== null) {
      window.clearTimeout(this.timeoutDigitacaoId);
      this.timeoutDigitacaoId = null;
    }
    if (this.intervaloDigitacaoId !== null) {
      window.clearInterval(this.intervaloDigitacaoId);
      this.intervaloDigitacaoId = null;
    }
    if (this.digitacaoEnviada) {
      this.chatService.enviarDigitacao(this.comunidade.idComunidade, false);
      this.digitacaoEnviada = false;
    }
  }

  private enviarDigitacao(): void {
    if (this.chatService.enviarDigitacao(this.comunidade.idComunidade, true)) {
      this.digitacaoEnviada = true;
    }
  }

  ehMinhaMensagem(mensagem: MensagemModel): boolean {
    const usuarioAtual = this.usuarioService.obterUsuarioSessao();
    return !!usuarioAtual?.id && mensagem.usuarioId === Number(usuarioAtual.id);
  }

  usuarioAtual(membro: MembroComunidadeModel): boolean {
    return membro.usuarioId === this.usuarioAtualId;
  }

  sairDaComunidade(): void {
    if (this.comunidade.adm || this.saidaEmAndamento) {
      return;
    }
    if (!window.confirm('Tem certeza que deseja sair desta comunidade? Seus check-ins nela serão excluídos.')) {
      return;
    }

    this.saidaEmAndamento = true;
    this.comunidadesService.sair(this.comunidade.idComunidade).subscribe({
      next: () => {
        this.encerrarChat();
        this.router.navigate(['/comunidades']);
      },
      error: (erro: HttpErrorResponse) => {
        this.saidaEmAndamento = false;
        this.mensagemAcao = String(
          erro.error?.message ?? erro.error?.error ?? 'Não foi possível sair da comunidade.'
        );
      },
    });
  }

  obterNomeCheckin(checkin: CheckinModel): string {
    return this.nomesUsuarios.get(checkin.usuarioId) || `Usuário #${checkin.usuarioId}`;
  }

  concluirParaTodos(tarefa: TarefaModel, event: Event): void {
    event.stopPropagation();
    const usuarioAtual = this.usuarioService.obterUsuarioSessao();
    if (!usuarioAtual?.id || !this.usuarioEhAdministrador) {
      return;
    }

    this.tarefasService.concluirParaTodos(tarefa).subscribe({
      next: (resultado) => {
        tarefa.concluida = resultado.concluida;
        this.carregarTarefas(Number(usuarioAtual.id));
      },
      error: () => this.mensagemAcao = 'Não foi possível alterar a conclusão da tarefa.',
    });
  }

  selecionarFoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    if (!arquivo) {
      return;
    }

    this.fotoArquivo = arquivo;
    const leitor = new FileReader();
    leitor.onload = () => this.fotoPreview = String(leitor.result || '');
    leitor.readAsDataURL(arquivo);
  }

  tarefaEstaConcluida(tarefa: TarefaModel): boolean {
    return tarefa.inComunidade ? Boolean(tarefa.concluidaPeloUsuario) : tarefa.concluida;
  }

  getTituloCheckin(checkin: CheckinModel): string {
    const tituloSalvo = this.obterPartesDescricao(checkin).titulo;
    return tituloSalvo || this.tarefas.find((tarefa) => Number(tarefa.id) === checkin.tarefaId)?.titulo || `Tarefa #${checkin.tarefaId}`;
  }

  getDescricaoCheckin(checkin: CheckinModel): string {
    return this.obterPartesDescricao(checkin).descricao || 'Check-in realizado com sucesso.';
  }

  private carregarTarefas(idUsuario: number): void {
    this.comunidadesService.listarTarefas(this.comunidade.idComunidade).subscribe({
      next: (tarefas) => {
        this.tarefas = tarefas;
      },
      error: () => {
        this.mensagemAcao = 'Não foi possível carregar as tarefas da comunidade.';
      },
    });
  }

  private carregarCheckins(): void {
    if (!this.comunidade.idComunidade) {
      return;
    }

    this.checkinsService.listarPorComunidade(this.comunidade.idComunidade).subscribe({
      next: (checkins) => {
        this.checkins = checkins;
        this.carregarNomesUsuarios(checkins);
      },
      error: () => {
        this.mensagemAcao = 'Não foi possível carregar os check-ins da comunidade.';
      },
    });
  }

  private carregarNomesUsuarios(checkins: CheckinModel[]): void {
    const idsFaltantes = Array.from(new Set(checkins.map((checkin) => checkin.usuarioId)))
      .filter((id) => !this.nomesUsuarios.has(id));

    idsFaltantes.forEach((id) => this.nomesUsuarios.set(id, `Usuário #${id}`));
  }

  private carregarRanking(): void {
    if (!this.comunidade.idComunidade) {
      return;
    }

    this.rankingCarregando = true;
    this.comunidadesService.buscarRanking(this.comunidade.idComunidade, PERIODOS_BACKEND[this.rankingAtual]).subscribe({
      next: (ranking) => {
        this.ranking = ranking;
        this.rankingCarregando = false;
      },
      error: () => {
        this.mensagemAcao = 'Não foi possível carregar o ranking da comunidade.';
        this.rankingCarregando = false;
      },
    });
  }

  private carregarMensagens(): void {
    if (!this.comunidade.idComunidade) {
      return;
    }

    this.comunidadesService.listarMensagens(this.comunidade.idComunidade).subscribe({
      next: (mensagens) => {
        this.mensagens = mensagens;
        if (mensagens.length) {
          afterNextRender(() => {
            if (this.abaAtual === 'chat') void this.conteudo?.scrollToBottom(0);
          }, { injector: this.injector });
        }
      },
      error: () => {
        this.mensagemAcao = 'Não foi possível carregar o histórico do chat.';
      },
    });
  }

  private carregarMembros(): void {
    if (!this.comunidade.idComunidade) {
      return;
    }

    this.membrosCarregando = true;
    this.comunidadesService.listarMembros(this.comunidade.idComunidade).subscribe({
      next: (membros) => {
        this.membros = membros;
        this.comunidade.membros = membros.length;
        membros.forEach((membro) => this.nomesUsuarios.set(membro.usuarioId, membro.nomeUsuario));
        this.membrosCarregando = false;
      },
      error: () => {
        this.mensagemAcao = 'Não foi possível carregar os membros da comunidade.';
        this.membrosCarregando = false;
      },
    });
  }

  private conectarChat(): void {
    if (this.chatConectado || !this.comunidade.idComunidade) {
      return;
    }

    this.chatConectado = true;
    this.mensagemConexaoChat = 'Conectando ao chat...';
    this.chatService.conectar(this.comunidade.idComunidade, (mensagem) => {
      this.removerDigitacao(mensagem.usuarioId);
      this.mensagens = [...this.mensagens, mensagem];
    }, (evento) => this.receberDigitacao(evento), (conectado) => {
      this.mensagemConexaoChat = conectado ? '' : 'Chat desconectado. Tentando reconectar...';
      if (!conectado) {
        this.digitacaoEnviada = false;
        for (const usuarioId of this.usuariosDigitando.keys()) {
          this.removerDigitacao(usuarioId);
        }
      } else if (this.abaAtual === 'chat' && this.timeoutDigitacaoId !== null && this.mensagemChat.trim()) {
        this.digitacaoEnviada = false;
        this.enviarDigitacao();
      }
    });
  }

  private receberDigitacao(evento: DigitandoModel): void {
    if (evento.usuarioId === this.usuarioAtualId) {
      return;
    }
    this.removerDigitacao(evento.usuarioId);
    if (evento.digitando) {
      const timeoutId = window.setTimeout(() => this.removerDigitacao(evento.usuarioId), 5000);
      this.usuariosDigitando.set(evento.usuarioId, { nome: evento.nomeUsuario, timeoutId });
    }
  }

  private removerDigitacao(usuarioId: number): void {
    const usuario = this.usuariosDigitando.get(usuarioId);
    if (usuario) {
      window.clearTimeout(usuario.timeoutId);
      this.usuariosDigitando.delete(usuarioId);
    }
  }

  private encerrarChat(): void {
    this.pararDigitacao();
    for (const usuarioId of this.usuariosDigitando.keys()) {
      this.removerDigitacao(usuarioId);
    }
    if (this.chatConectado) {
      this.chatConectado = false;
      this.chatService.desconectar();
    }
    this.mensagemConexaoChat = '';
  }

  private formatarDataHoraLocal(data: Date): string {
    const doisDigitos = (valor: number) => String(valor).padStart(2, '0');
    const dataFormatada = `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
    const horaFormatada = `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}:${doisDigitos(data.getSeconds())}`;
    return `${dataFormatada}T${horaFormatada}`;
  }

  getStatus(tarefa: TarefaModel): string {
    return tarefa.concluida ? 'Concluída para todos' : this.tarefaEstaConcluida(tarefa) ? 'Concluída por você' : 'Em andamento';
  }

  private limparCheckin(): void {
    this.checkinTitulo = '';
    this.checkinDescricao = '';
    this.checkinTarefaId = '';
    this.fotoPreview = '';
    this.fotoArquivo = null;
    this.checkinEnviando = false;
  }

  private mostrarSucessoCheckin(): void {
    const mensagem = 'Check-in realizado! Sua pontuação aumentou.';
    if (this.timeoutMensagemCheckinId !== null) {
      window.clearTimeout(this.timeoutMensagemCheckinId);
    }
    this.mensagemAcao = mensagem;
    this.timeoutMensagemCheckinId = window.setTimeout(() => {
      if (this.mensagemAcao === mensagem) {
        this.mensagemAcao = '';
      }
      this.timeoutMensagemCheckinId = null;
    }, 5000);
  }

  private montarDescricaoCheckin(): string {
    return `Título: ${this.checkinTitulo.trim()}\n${this.checkinDescricao.trim()}`;
  }

  private obterPartesDescricao(checkin: CheckinModel): { titulo: string; descricao: string } {
    const descricao = checkin.descricao || '';
    if (!descricao.startsWith('Título: ')) {
      return { titulo: '', descricao };
    }

    const quebraLinha = descricao.indexOf('\n');
    return {
      titulo: descricao.slice(8, quebraLinha === -1 ? undefined : quebraLinha).trim(),
      descricao: quebraLinha === -1 ? '' : descricao.slice(quebraLinha + 1).trim(),
    };
  }

  private tratarErroCheckin(erro: HttpErrorResponse): void {
    this.checkinEnviando = false;
    const mensagem = typeof erro.error === 'string'
      ? erro.error
      : String(erro.error?.message ?? erro.error?.error ?? erro.message ?? 'Não foi possível realizar o check-in.');
    this.mensagemAcao = mensagem;
    this.carregarComunidade();
    if (mensagem.toLowerCase().includes('concluída') || mensagem.toLowerCase().includes('concluida')) {
      this.fecharNovoCheckin();
    }
  }

  getPlanejamento(tarefa: TarefaModel): string {
    if (!tarefa.dataRealizacao) {
      return 'Sem prazo definido';
    }

    const data = new Date(`${tarefa.dataRealizacao}T00:00:00`);
    return Number.isNaN(data.getTime()) ? tarefa.dataRealizacao : data.toLocaleDateString('pt-BR');
  }

  private compararDatas(dataA: string, dataB: string): number {
    const valorA = dataA ? new Date(`${dataA}T00:00:00`).getTime() : Number.MAX_SAFE_INTEGER;
    const valorB = dataB ? new Date(`${dataB}T00:00:00`).getTime() : Number.MAX_SAFE_INTEGER;
    return valorA - valorB;
  }
}
