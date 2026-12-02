import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ActionSheetController } from '@ionic/angular/standalone';
import { ToastController } from '@ionic/angular';
import { of, throwError } from 'rxjs';
import { FalhaLoginAposRestauracao, UsuarioService } from '../../services/usuario.service';
import { CadastroPage } from './cadastro.page';

describe('Erros de cadastro', () => {
  let usuarios: jasmine.SpyObj<UsuarioService>;

  beforeEach(() => {
    usuarios = jasmine.createSpyObj<UsuarioService>('UsuarioService', ['inicializar', 'salvar', 'emailEmUso', 'salvarSessao']);
    TestBed.configureTestingModule({
      imports: [CadastroPage],
      providers: [
        provideRouter([]),
        { provide: UsuarioService, useValue: usuarios },
        { provide: ToastController, useValue: {} },
        { provide: ActionSheetController, useValue: {} },
      ],
    });
  });

  it('apresenta orientações sob cada campo inválido', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('#nome-erro')?.textContent).toContain('Informe seu nome');
    expect(elemento.querySelector('#email-erro')?.textContent).toContain('Informe seu e-mail');
    expect(elemento.querySelector('#senha-erro')?.textContent).toContain('Informe uma senha');
    expect(usuarios.salvar).not.toHaveBeenCalled();
  });

  it('mostra o e-mail duplicado no campo e remove o erro ao alterá-lo', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: '123456', foto: '' });
    usuarios.salvar.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { message: 'E-mail já cadastrado.' },
    })));
    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('input[formControlName=email]') as HTMLInputElement;
    expect(fixture.nativeElement.querySelector('#email-erro').textContent).toContain('já está cadastrado');
    expect(campo.getAttribute('aria-describedby')).toBe('email-erro');
    campo.value = 'outro@example.test';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#email-erro')).toBeNull();
  });

  it('identifica e-mail duplicado em servidor antigo sem detalhes no erro', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: '123456', foto: '' });
    usuarios.salvar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'No message available' } })));
    usuarios.emailEmUso.and.returnValue(of(true));
    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    expect(usuarios.emailEmUso).toHaveBeenCalledWith('ana@example.test');
    expect(fixture.nativeElement.querySelector('#email-erro').textContent).toContain('já está cadastrado');
  });

  it('informa falha de validação sem classificá-la como e-mail duplicado', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: '123456', foto: '' });
    usuarios.salvar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
    usuarios.emailEmUso.and.returnValue(of(false));
    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.form-error').textContent).toContain('Confira seus dados');
    expect(fixture.nativeElement.querySelector('#email-erro')).toBeNull();
  });

  it('exibe falhas de conexão junto ao formulário sem atribuí-las ao e-mail', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: '123456', foto: '' });
    usuarios.salvar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.form-error').textContent).toContain('Verifique sua internet');
    expect(fixture.nativeElement.querySelector('#email-erro')).toBeNull();
  });

  it('informa que a conta está desativada e pede confirmação antes de restaurar', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: 'senha-antiga', foto: '' });
    usuarios.salvar.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { message: 'Esta conta está desativada. Para restaurá-la, confirme usando sua senha anterior.' },
    })));

    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    expect(usuarios.salvar).toHaveBeenCalledWith(jasmine.any(Object), false);
    expect(fixture.nativeElement.textContent).toContain('Esta conta está desativada');
    expect(fixture.nativeElement.textContent).toContain('RESTAURAR CONTA');

    usuarios.salvar.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { message: 'Senha anterior incorreta. A conta continua desativada.' },
    })));
    fixture.componentInstance.cadastrar();
    fixture.detectChanges();
    expect(usuarios.salvar).toHaveBeenCalledWith(jasmine.any(Object), true);
    expect(fixture.nativeElement.textContent).toContain('Senha anterior incorreta');

    const campo = fixture.nativeElement.querySelector('input[formControlName=email]') as HTMLInputElement;
    campo.value = 'outro@example.test';
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.contaDesativada).toBeFalse();
  });

  it('entra na conta restaurada e informa o sucesso', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: 'senha-antiga', foto: '' });
    fixture.componentInstance.contaDesativada = true;
    const usuario = { id: '1', nome: 'Nome anterior', email: 'ana@example.test' };
    usuarios.salvar.and.returnValue(of(usuario));
    spyOn(fixture.componentInstance, 'exibirMensagem').and.resolveTo();

    fixture.componentInstance.cadastrar();

    expect(usuarios.salvar).toHaveBeenCalledWith(jasmine.any(Object), true);
    expect(usuarios.salvarSessao).toHaveBeenCalledWith(usuario);
    expect(fixture.componentInstance.exibirMensagem).toHaveBeenCalledWith('Sua conta foi restaurada com seus dados anteriores.');
  });

  it('orienta a entrar pelo login quando a restauração ocorre mas a autenticação falha', () => {
    const fixture = TestBed.createComponent(CadastroPage);
    fixture.detectChanges();
    fixture.componentInstance.cadastroForm.setValue({ nome: 'Ana', email: 'ana@example.test', senha: 'senha-antiga', foto: '' });
    fixture.componentInstance.contaDesativada = true;
    usuarios.salvar.and.returnValue(throwError(() => new FalhaLoginAposRestauracao(new Error('rede'))));

    fixture.componentInstance.cadastrar();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Conta restaurada');
    expect(fixture.nativeElement.textContent).toContain('tela de login');
    expect(fixture.componentInstance.contaDesativada).toBeFalse();
    expect(usuarios.salvarSessao).not.toHaveBeenCalled();
  });
});
