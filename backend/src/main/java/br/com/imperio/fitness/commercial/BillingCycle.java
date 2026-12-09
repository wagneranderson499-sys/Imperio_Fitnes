package br.com.imperio.fitness.commercial;

import java.time.LocalDate;

/**
 * O mês de treino pago adiantado. A mensalidade vence no último dia do mês pago; quem paga antes
 * ou no dia continua com o mesmo vencimento, sem perder dias; quem paga depois (nos dias extras do
 * portal ou meses depois) começa um mês novo no dia do pagamento, e esse dia vira o vencimento.
 * Não existe dívida acumulada.
 */
public final class BillingCycle {
  private BillingCycle() {}

  /** Dia em que começa o mês que está sendo pago. */
  public static LocalDate start(LocalDate due, LocalDate paidOn) {
    return paidOn.isAfter(due) ? paidOn : due;
  }

  /** Dia do mês em que as próximas mensalidades vencem. */
  public static int billingDay(LocalDate due, LocalDate paidOn, int currentDay) {
    return paidOn.isAfter(due) ? paidOn.getDayOfMonth() : currentDay;
  }

  /** Vencimento seguinte: a duração do plano depois do início, no dia de vencimento. */
  public static LocalDate nextDue(LocalDate start, int billingDay, int months) {
    LocalDate base = start.plusMonths(months);
    return base.withDayOfMonth(Math.min(billingDay, base.lengthOfMonth()));
  }

  /** Dias depois de um pagamento em que o aluno ainda pode trocar de plano (mudou de ideia). */
  public static final int SWAP_DAYS = 7;

  /**
   * O aluno pode trocar de plano pelo portal quando o mês de treino acabou (vence hoje ou já
   * venceu) ou nos {@link #SWAP_DAYS} dias depois do último pagamento. Diferença de preço do mês já
   * pago fica com a recepção.
   */
  public static boolean swapAllowed(LocalDate due, LocalDate today, LocalDate lastPaidOn) {
    return !due.isAfter(today)
        || (lastPaidOn != null && !today.isAfter(lastPaidOn.plusDays(SWAP_DAYS)));
  }
}
