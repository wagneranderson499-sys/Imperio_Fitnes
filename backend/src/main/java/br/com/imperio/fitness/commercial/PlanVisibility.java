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
}
