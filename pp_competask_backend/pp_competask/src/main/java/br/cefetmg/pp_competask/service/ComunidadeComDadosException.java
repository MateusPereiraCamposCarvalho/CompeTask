package br.cefetmg.pp_competask.service;

public class ComunidadeComDadosException extends IllegalStateException {
    public ComunidadeComDadosException() {
        super("Não é possível excluir uma comunidade que possui tarefas ou check-ins.");
    }
}
