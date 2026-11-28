package br.cefetmg.pp_competask.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.cefetmg.pp_competask.model.Comunidade;
import br.cefetmg.pp_competask.model.Comunidade.TipoAcesso;
import jakarta.persistence.LockModeType;

@Repository
public interface ComunidadeRepository extends JpaRepository<Comunidade, Long>{

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Comunidade c WHERE c.idComunidade = :id")
    Optional<Comunidade> buscarParaAlteracao(@Param("id") Long id);

    List<Comunidade> findByTipoAcesso(TipoAcesso tipoAcesso);

    Optional<Comunidade> findByCodigoAcesso(String codigoAcesso);

    boolean existsByCodigoAcesso(String codigoAcesso);
} 