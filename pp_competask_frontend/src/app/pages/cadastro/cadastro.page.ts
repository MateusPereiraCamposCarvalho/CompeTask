import { CommonModule } from '@angular/common';
import { Component, ElementRef, ViewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraDirection, CameraResultType, CameraSource } from '@capacitor/camera';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ActionSheetController, IonButton, IonContent, IonIcon } from '@ionic/angular/standalone';
import { FalhaLoginAposRestauracao, UsuarioService } from 'src/app/services/usuario.service';
import { addIcons } from 'ionicons';
import { mailOutline, lockClosedOutline, eyeOutline, eyeOffOutline, personOutline, cameraOutline, imageOutline } from 'ionicons/icons';
import { UsuarioModel } from 'src/app/models/usuario.model';
import { ToastController } from '@ionic/angular';
import { AjustarFotoComponent } from '../../components/ajustar-foto/ajustar-foto.component';
import { finalize } from 'rxjs/operators';

@Component({
  selector: 'app-cadastro',
  templateUrl: './cadastro.page.html',
  styleUrls: ['./cadastro.page.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonContent, IonIcon, IonButton, AjustarFotoComponent],
})
export class CadastroPage {

  cadastroForm: FormGroup;
  fotoPreview: string | null = null;
  fotoParaAjustar: string | null = null;

  private readonly MAX_BYTES = 1 * 1024 * 1024; // 1 MB

  senhaVisivel = false;
  mensagemErro = '';
  contaDesativada = false;
  cadastrando = false;

  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;
  @ViewChild('cameraInput') cameraInput?: ElementRef<HTMLInputElement>;
  @ViewChild('videoCamera') videoCamera?: ElementRef<HTMLVideoElement>;
  cameraAberta = false;
  erroCamera = '';
  private streamCamera: MediaStream | null = null;

  constructor(private readonly formBuilder: FormBuilder, private readonly router: Router, private usuarioService: UsuarioService, private readonly toastController: ToastController, private readonly actionSheetController: ActionSheetController) {
    this.cadastroForm = this.formBuilder.group({
      'nome': ['', Validators.compose([Validators.required, Validators.pattern(/\S/)])],
      'email': ['', Validators.compose([Validators.required, Validators.email])],
      'senha': ['', Validators.compose([Validators.required, Validators.minLength(6)])],
      'foto': ['']
    });

    addIcons({
      'mail-outline': mailOutline,
      'lock-closed-outline': lockClosedOutline,
      'eye-outline': eyeOutline,
      'eye-off-outline': eyeOffOutline,
      'person-outline': personOutline,
      'camera-outline': cameraOutline,
      'image-outline': imageOutline
    });
  }

  capturarFoto(): void {
    const video = this.videoCamera?.nativeElement;
    if (!video || !video.videoWidth) {
      this.erroCamera = 'A câmera ainda não está pronta para capturar a foto.';
      return;
    }

    const escala = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * escala);
    canvas.height = Math.round(video.videoHeight * escala);
    const contexto = canvas.getContext('2d');
    if (!contexto) {
      this.erroCamera = 'Não foi possível capturar a foto.';
      return;
    }

    contexto.drawImage(video, 0, 0, canvas.width, canvas.height);

    const fotoBase64 = canvas.toDataURL('image/jpeg', 0.85);
    this.fotoParaAjustar = fotoBase64;
    this.fecharCamera();
  }

  fecharCamera(): void {
    this.streamCamera?.getTracks().forEach((faixa) => faixa.stop());
    this.streamCamera = null;
    if (this.videoCamera?.nativeElement) {
      this.videoCamera.nativeElement.srcObject = null;
    }
    this.cameraAberta = false;
  }

  ionViewWillLeave(): void {
    this.fecharCamera();
    this.fotoParaAjustar = null;
  }

  async escolherOrigemFoto(): Promise<void> {
    const sheet = await this.actionSheetController.create({
      header: 'Foto de perfil',
      buttons: [
        { text: 'Tirar foto com a câmera', icon: 'camera-outline', handler: () => { void this.abrirCamera(); } },
        { text: 'Escolher da galeria', icon: 'image-outline', handler: () => this.fileInput?.nativeElement.click() },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async abrirCamera(): Promise<void> {
    this.erroCamera = '';

    if (!Capacitor.isNativePlatform()) {
      if (!navigator.mediaDevices?.getUserMedia) {
        this.cameraInput?.nativeElement.click();
        return;
      }

      this.cameraAberta = true;
      try {
        this.streamCamera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        const video = this.videoCamera?.nativeElement;
        if (video) {
          video.srcObject = this.streamCamera;
          await video.play().catch(() => undefined);
        }
      } catch {
        this.erroCamera = 'Não foi possível acessar a câmera. Verifique a permissão do navegador.';
      }
      return;
    }

    try {
      const foto = await Camera.getPhoto({
        quality: 80,
        width: 1280,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        direction: CameraDirection.Front,
      });

      if (foto.dataUrl) {
        this.fotoParaAjustar = foto.dataUrl;
      }
    } catch (erro) {
      const mensagem = String((erro as { message?: string })?.message ?? '').toLowerCase();
      if (!mensagem.includes('cancel')) {
        this.exibirMensagem('Não foi possível acessar a câmera. Verifique a permissão do aplicativo.');
      }
    }
  }

  cadastrar(): void {
    if (this.cadastrando) {
      return;
    }
    this.mensagemErro = '';
    if (this.cadastroForm.invalid) {
      this.cadastroForm.markAllAsTouched();
      return;
    }

    const emailEnviado = String(this.cadastroForm.value.email);
    const restaurando = this.contaDesativada;
    this.cadastrando = true;
    this.usuarioService.salvar(this.cadastroForm.value, restaurando).pipe(
      finalize(() => this.cadastrando = false),
    ).subscribe({
      next: (resultado: UsuarioModel) => {
        this.usuarioService.salvarSessao(resultado);
        if (restaurando) {
          void this.exibirMensagem('Sua conta foi restaurada com seus dados anteriores.');
        }
        this.router.navigate(['/tarefas']);
      },
      error: (erro: HttpErrorResponse | FalhaLoginAposRestauracao) => {
        if (erro instanceof FalhaLoginAposRestauracao) {
          this.contaDesativada = false;
          this.mensagemErro = 'Conta restaurada, mas não foi possível entrar automaticamente. Acesse pela tela de login.';
          return;
        }
        if (erro.status === 400 && erro.error?.message === 'Esta conta está desativada. Para restaurá-la, confirme usando sua senha anterior.') {
          if (this.cadastroForm.get('email')?.value === emailEnviado) {
            this.contaDesativada = true;
          }
          return;
        }

        if (erro.status === 400 && erro.error?.message === 'Senha anterior incorreta. A conta continua desativada.') {
          this.mensagemErro = erro.error.message;
          return;
        }

        if (erro.status === 400 && erro.error?.message === 'E-mail já cadastrado.') {
          this.informarEmailEmUso(emailEnviado);
          return;
        }

        if (erro.status === 400) {
          this.usuarioService.emailEmUso(emailEnviado).subscribe({
            next: (emUso) => {
              if (emUso) {
                this.informarEmailEmUso(emailEnviado);
              } else {
                this.mensagemErro = 'Não foi possível cadastrar. Confira seus dados e tente novamente.';
              }
            },
            error: () => {
              this.mensagemErro = 'Não foi possível verificar o e-mail. Confira sua conexão e tente novamente.';
            },
          });
          return;
        }

        if (erro.status === 0) {
          this.mensagemErro = 'Não foi possível conectar. Verifique sua internet e tente novamente.';
        } else if (erro.status === 429) {
          this.mensagemErro = 'Muitas tentativas de cadastro. Aguarde um pouco e tente novamente.';
        } else if (erro.status >= 500) {
          this.mensagemErro = 'O serviço está indisponível no momento. Tente novamente em alguns instantes.';
        } else {
          this.mensagemErro = 'Não foi possível cadastrar. Confira seus dados e tente novamente.';
        }
      }
    });
  }

  private informarEmailEmUso(email: string): void {
    const controle = this.cadastroForm.get('email');
    if (controle?.value !== email) {
      this.mensagemErro = 'Não foi possível cadastrar. Confira seus dados e tente novamente.';
      return;
    }
    controle.setErrors({ ...controle.errors, emailEmUso: true });
    controle.markAsTouched();
  }

  ngOnInit() {
    this.usuarioService.inicializar();
  }

  ionViewWillEnter() {
    this.mensagemErro = '';
    this.contaDesativada = false;
    this.cadastroForm.reset();
    this.fotoPreview = null;
    this.cadastroForm.markAsPristine(); // indica que o formulário não foi modificado desde seu estado inicial — remove o estado dirty que poderia disparar validações visuais.
    this.cadastroForm.markAsUntouched(); //marca todos os controles como não tocados — remove o estado touched para que mensagens de erro baseadas em toque não apareçam imediatamente.
  }

  irParaLogin(): void {
    this.router.navigate(['/login']);
  }

  alternarSenhaVisibilidade(): void {
    this.senhaVisivel = !this.senhaVisivel;
  }

  selecionarFoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files && input.files.length > 0 ? input.files[0] : null;

    if (!arquivo) {
      return;
    }

    // validar tamanho
    if (arquivo.size > this.MAX_BYTES) {
      this.exibirMensagem('Imagem muito grande. Máx 1 MB.');
      input.value = '';
      return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
      if (typeof leitor.result === 'string') {
        this.fotoParaAjustar = leitor.result;
      } else {
        this.exibirMensagem('Não foi possível ler a imagem selecionada.');
      }
    };
    leitor.onerror = () => this.exibirMensagem('Não foi possível ler a imagem selecionada.');
    leitor.readAsDataURL(arquivo);
    input.value = '';
  }

  aplicarFoto(foto: string): void {
    this.fotoPreview = foto;
    this.cadastroForm.patchValue({ foto });
    this.fotoParaAjustar = null;
  }

  async exibirMensagem(texto: string) {
    const toast = await this.toastController.create({
      message: texto,
      duration: 1500
    });
    toast.present();
  }
}
