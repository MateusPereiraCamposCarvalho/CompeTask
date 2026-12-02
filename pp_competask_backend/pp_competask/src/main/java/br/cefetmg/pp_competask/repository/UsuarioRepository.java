package br.cefetmg.pp_competask.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.cefetmg.pp_competask.model.Usuario;
import jakarta.persistence.LockModeType;

@Repository
public interface UsuarioRepository extends JpaRepository <Usuario, Long> {

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdUsuarioNot(String email, Long idUsuario);

    Usuario findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.email = :email")
    Usuario buscarPorEmailParaAlteracao(@Param("email") String email);

    Usuario findByIdUsuario(Long id);

    List<Usuario> findAllByStreakGreaterThanAndUltimaAtividadeStreakBefore(Integer streak, LocalDate data);
}
