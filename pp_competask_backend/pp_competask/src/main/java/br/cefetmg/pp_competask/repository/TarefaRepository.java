package br.cefetmg.pp_competask.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import br.cefetmg.pp_competask.model.Tarefa;
import jakarta.persistence.LockModeType;

@Repository
public interface TarefaRepository extends JpaRepository<Tarefa, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Tarefa t WHERE t.idTarefa = :id")
    Optional<Tarefa> buscarParaAlteracao(@Param("id") Long id);

    List<Tarefa> findAllByUsuarioIdUsuario(Long id);

    List<Tarefa> findAllByUsuarioIdUsuarioAndInComunidadeFalse(Long id);

    List<Tarefa> findAllByComunidadeIdComunidade(Long id);

    boolean existsByComunidadeIdComunidade(Long id);

    @Query("SELECT t FROM Tarefa t WHERE t.lembreteData IS NOT NULL AND t.lembreteHora IS NOT NULL "
            + "AND (t.lembreteNotificada IS NULL OR t.lembreteNotificada = false) AND t.concluida = false")
    List<Tarefa> findLembretesPendentes();
} 
