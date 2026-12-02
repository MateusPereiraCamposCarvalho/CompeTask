package br.cefetmg.pp_competask.service;

import java.io.IOException;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.multipart.MultipartFile;

// import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import br.cefetmg.pp_competask.dto.AutentificacaoRequestDTO;
import br.cefetmg.pp_competask.dto.AutentificacaoResponseDTO;
import br.cefetmg.pp_competask.dto.ImagemUploadDTO;
import br.cefetmg.pp_competask.dto.UsuarioRequestDTO;
import br.cefetmg.pp_competask.dto.UsuarioResponseDTO;
import br.cefetmg.pp_competask.model.Usuario;
import br.cefetmg.pp_competask.repository.UsuarioRepository;
import br.cefetmg.pp_competask.security.JwtService;

@Service
public class UsuarioService {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private ImagemService imagemService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AuthenticationManager authenticationManager;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private SessaoService sessaoService;

    @Transactional
    public UsuarioResponseDTO inserir(UsuarioRequestDTO dto){
        Usuario existente = usuarioRepository.buscarPorEmailParaAlteracao(dto.getEmail());
        if (existente == null) {
            if (dto.isRestaurarConta()) {
                throw new IllegalArgumentException("Conta desativada não encontrada.");
            }
            Usuario usuario = new Usuario();
            usuario.setAtivo(true);
            usuario.setEmail(dto.getEmail());
            usuario.setFoto(dto.getFoto());
            usuario.setNome(dto.getNome());
            usuario.setStreak(0);
            usuario.setSenha(passwordEncoder.encode(dto.getSenha()));
            return new UsuarioResponseDTO(usuarioRepository.save(usuario));
        }

        if (Boolean.TRUE.equals(existente.getAtivo())) {
            throw new IllegalArgumentException("E-mail já cadastrado.");
        }

        if (!dto.isRestaurarConta()) {
            throw new IllegalArgumentException("Esta conta está desativada. Para restaurá-la, confirme usando sua senha anterior.");
        }
        if (!passwordEncoder.matches(dto.getSenha(), existente.getSenha())) {
            throw new IllegalArgumentException("Senha anterior incorreta. A conta continua desativada.");
        }

        sessaoService.revogarTodas(existente.getIdUsuario());
        existente.setVersaoSessao(UUID.randomUUID().toString());
        existente.setAtivo(true);
        return new UsuarioResponseDTO(usuarioRepository.save(existente));
    }

    @Transactional(readOnly = true)
    public UsuarioResponseDTO findById(Long id) {
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new IllegalStateException("Usuário não encontrado."));

        if (!usuario.getAtivo()){
            throw new IllegalStateException("Usuário não encontrado.");
        }

        return new UsuarioResponseDTO(usuario);
    }

    @Transactional(readOnly = true)
    public boolean existeEmail(String email) {
        Usuario usuario = usuarioRepository.findByEmail(email);

        return usuario != null && usuario.getAtivo();
    }

    @Transactional
    public AutentificacaoResponseDTO login(AutentificacaoRequestDTO dto){
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(dto.getEmail(), dto.getSenha()));
        } catch (AuthenticationException ex) {
            throw new IllegalArgumentException("Email ou senha inválidos.");
        }

        Usuario usuario = usuarioRepository.findByEmail(dto.getEmail());

        return new AutentificacaoResponseDTO(jwtService.gerarToken(usuario), sessaoService.criar(usuario));
    }


    @Transactional
    public UsuarioResponseDTO excluir(Long id){
        if (!usuarioRepository.existsById(id)) {
            throw new IllegalArgumentException("Usuário não encontrado.");
        }

        Usuario usuario = usuarioRepository.findById(id).orElse(null);
        if (usuario.getAtivo()){
            usuario.setAtivo(false);
        }

        return new UsuarioResponseDTO(usuarioRepository.save(usuario));
    }


    @Transactional // -> não pode alterar email
    public UsuarioResponseDTO alterar(Long id, UsuarioRequestDTO dto){
        Usuario usuario = usuarioRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));

        //ver se usuario ta ativo? meio que não precisa mas adicionaria uma segurança a mais

        usuario.setFoto(dto.getFoto());
        usuario.setNome(dto.getNome());
        if (dto.getSenha() != null && !dto.getSenha().isBlank()) {
            usuario.setSenha(passwordEncoder.encode(dto.getSenha()));
        }

        return new UsuarioResponseDTO(usuarioRepository.save(usuario));

    }

    @Transactional
    public UsuarioResponseDTO atualizarFoto(Long id, MultipartFile arquivo) throws IOException {
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));

        ImagemUploadDTO imagem = imagemService.salvar(arquivo);
            if (imagem == null) {
                return new UsuarioResponseDTO(usuario);
            }

        String fotoPublicIdAnterior = usuario.getFotoPublicId();

        usuario.setFoto(imagem.getUrl());
        usuario.setFotoPublicId(imagem.getPublicId());
        usuarioRepository.save(usuario);

        imagemService.excluir(fotoPublicIdAnterior);

        return new UsuarioResponseDTO(usuario);
    }

    @Transactional(readOnly = true)
    public String obterNome(Long id) {
        Usuario usuario = usuarioRepository.findById(id).orElse(null);
        return usuario.getNome();
    }
}