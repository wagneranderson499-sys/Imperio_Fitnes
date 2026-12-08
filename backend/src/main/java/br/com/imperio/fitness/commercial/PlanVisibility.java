package br.com.imperio.fitness.commercial;

/**
 * Quem pode colocar um aluno em um plano. Plano "visível para todos" ({@code publico}) aparece na
 * Home e o próprio aluno escolhe; plano "só no administrador" só a academia atribui (ex.: plano
 * família). Plano inativo ninguém atribui.
 */
public final class PlanVisibility {
  private PlanVisibility() {}

  public static boolean canEnroll(boolean ativo, boolean publico, boolean byAcademy) {
    return ativo && (publico || byAcademy);
  }

  /** Mensagem quando a academia tenta excluir um plano que ainda tem alunos dentro. */
  public static String archiveBlocked(long students) {
    return students == 1
        ? "Não dá para excluir: 1 aluno ainda está nesse plano. Mude o plano dele em Gerenciar"
            + " alunos (botão Plano) e tente de novo. Para só impedir que alguém novo entre,"
            + " use Desativar."
        : "Não dá para excluir: "
            + students
            + " alunos ainda estão nesse plano. Mude o plano deles em Gerenciar alunos (botão"
            + " Plano) e tente de novo. Para só impedir que alguém novo entre, use Desativar.";
  }
}
