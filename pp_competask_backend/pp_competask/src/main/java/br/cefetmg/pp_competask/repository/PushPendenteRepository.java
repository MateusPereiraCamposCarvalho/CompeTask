package br.cefetmg.pp_competask.repository;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import br.cefetmg.pp_competask.model.PushPendente;

public interface PushPendenteRepository extends JpaRepository<PushPendente, Long> {
    List<PushPendente> findTop100ByProximaTentativaLessThanEqualOrderByProximaTentativaAsc(Instant instante);

    @Modifying
    @Query("DELETE FROM PushPendente p WHERE p.tarefaId = :tarefaId")
    void excluirPorTarefaId(@Param("tarefaId") Long tarefaId);

    @Modifying
    @Query("DELETE FROM PushPendente p WHERE p.tarefaId IN "
            + "(SELECT t.idTarefa FROM Tarefa t WHERE t.comunidade.idComunidade = :comunidadeId)")
    void excluirPorComunidadeId(@Param("comunidadeId") Long comunidadeId);
}
