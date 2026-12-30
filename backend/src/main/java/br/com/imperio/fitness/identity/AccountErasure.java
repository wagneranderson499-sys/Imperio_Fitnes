package br.com.imperio.fitness.identity;

import java.util.List;

/**
 * O SQL da exclusão de conta pelo aluno, na ordem certa por causa das chaves estrangeiras. Precisa
 * rodar numa transação só (a rotina semanal confere a quantidade de dias no fim da transação).
 *
 * <p>Fica guardado só o que a academia precisa para a contabilidade: contratos, mensalidades e
 * pagamentos, ligados a um aluno sem nome. Todo o resto que identifica a pessoa ou descreve o
 * treino dela é apagado; o e-mail fica livre para um cadastro novo.
 *
 * <p>Em {@link #STEPS}, todo {@code ?} é o id do usuário que está excluindo a conta.
 */
public final class AccountErasure {
  private AccountErasure() {}

  private static final String ALUNO = "(SELECT id FROM aluno WHERE usuario_id=?)";

  /** Parâmetros: a data de hoje e o id do usuário. */
  public static final String CANCEL_CONTRACTS =
      "UPDATE contrato SET status='CANCELADO',fim_em=greatest(inicio_em,?::date) WHERE aluno_id="
          + ALUNO
          + " AND status IN ('ATIVO','AGUARDANDO','SUSPENSO')";

  public static final List<String> STEPS =
      List.of(
          "UPDATE cobranca b SET status='CANCELADA' FROM contrato c WHERE c.id=b.contrato_id AND c.aluno_id="
              + ALUNO
              + " AND b.status='ABERTA'",
          "UPDATE matricula SET status='REJEITADA',decidida_em=now(),decidida_por=?,motivo='Conta excluída pelo aluno.' WHERE aluno_id="
              + ALUNO
              + " AND status='PENDENTE'",
          "UPDATE solicitacao_contrato s SET status='NEGADA',decidida_em=now(),decidida_por=? FROM contrato c WHERE c.id=s.contrato_id AND c.aluno_id="
              + ALUNO
              + " AND s.status='PENDENTE'",
          "DELETE FROM evolucao_carga WHERE aluno_id=" + ALUNO,
          "DELETE FROM treino_realizado WHERE aluno_id=" + ALUNO,
          "DELETE FROM ficha_exercicio WHERE aluno_id=" + ALUNO,
          "DELETE FROM ficha_treino WHERE aluno_id=" + ALUNO,
          "DELETE FROM rotina_dia WHERE rotina_id IN (SELECT id FROM rotina_semanal WHERE aluno_id="
              + ALUNO
              + ")",
          "DELETE FROM rotina_semanal WHERE aluno_id=" + ALUNO,
          "DELETE FROM excecao_rotina WHERE aluno_id=" + ALUNO,
          "DELETE FROM acesso_catraca WHERE aluno_id=" + ALUNO,
          "DELETE FROM tentativa_entrega WHERE entrega_id IN (SELECT id FROM entrega_notificacao WHERE aluno_id="
              + ALUNO
              + ")",
          "DELETE FROM entrega_notificacao WHERE aluno_id=" + ALUNO,
          "DELETE FROM preferencia_notificacao WHERE aluno_id=" + ALUNO,
          "DELETE FROM token_seguranca WHERE usuario_id=?",
          "DELETE FROM token_app WHERE usuario_id=?",
          "DELETE FROM usuario_foto WHERE usuario_id=?",
          "DELETE FROM envio_seguranca WHERE usuario_id=?",
          "DELETE FROM spring_session WHERE principal_name=CAST(? AS text)",
          // A foto do rosto sai do sistema e entra na fila para a ponte apagar do leitor facial.
          "INSERT INTO rosto_remover(id_catraca) SELECT a.id_catraca FROM aluno a JOIN rosto_catraca r ON r.aluno_id=a.id"
              + " WHERE a.usuario_id=? AND a.id_catraca IS NOT NULL ON CONFLICT DO NOTHING",
          "DELETE FROM rosto_catraca WHERE aluno_id=" + ALUNO,
          "UPDATE aluno SET celular='0000000000',data_nascimento=DATE '1900-01-01',objetivo=NULL,meta_mensal=0,revisao=revisao+1 WHERE usuario_id=?",
          "UPDATE usuario SET email='excluido-'||id||'@excluido.invalid',nome='Aluno excluído',senha_hash='!',ativo=false,"
              + "email_verificado_em=NULL,auth_version=auth_version+1,excluido_em=now(),atualizado_em=now() WHERE id=? AND papel='ALUNO'");

  /** Quantos {@code ?} o passo tem, para repetir o id do usuário em cada um. */
  public static int parameters(String step) {
    return (int) step.chars().filter(c -> c == '?').count();
  }
}
