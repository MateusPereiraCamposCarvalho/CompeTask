package br.cefetmg.pp_competask.service;

public class TarefaComCheckinException extends IllegalStateException {
    public TarefaComCheckinException() {
        super("Esta tarefa não pode ser excluída porque já recebeu um check-in.");
    }
}
