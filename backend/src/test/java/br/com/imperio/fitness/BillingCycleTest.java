package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.imperio.fitness.commercial.BillingCycle;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class BillingCycleTest {
  private static LocalDate next(String due, String paid, int day, int months) {
    LocalDate d = LocalDate.parse(due), p = LocalDate.parse(paid);
    return BillingCycle.nextDue(BillingCycle.start(d, p), BillingCycle.billingDay(d, p, day), months);
  }

  @Test
  void payingEarlyOrOnTheDayKeepsTheSameDueDay() {
    assertThat(next("2027-01-08", "2027-01-05", 8, 1)).isEqualTo("2027-02-08");
    assertThat(next("2027-01-08", "2027-01-08", 8, 1)).isEqualTo("2027-02-08");
    assertThat(BillingCycle.billingDay(LocalDate.parse("2027-01-08"), LocalDate.parse("2027-01-05"), 8))
        .isEqualTo(8);
  }

  @Test
  void payingAfterTheDueDateStartsANewMonthOnThePaymentDay() {
    assertThat(next("2027-01-08", "2027-01-10", 8, 1)).isEqualTo("2027-02-10");
    assertThat(next("2027-01-08", "2027-03-10", 8, 1)).isEqualTo("2027-04-10");
    assertThat(BillingCycle.billingDay(LocalDate.parse("2027-01-08"), LocalDate.parse("2027-01-10"), 8))
        .isEqualTo(10);
  }

  @Test
  void shortMonthsAndLongerPlans() {
    assertThat(next("2027-01-31", "2027-01-31", 31, 1)).isEqualTo("2027-02-28");
    assertThat(BillingCycle.nextDue(LocalDate.parse("2027-02-28"), 31, 1)).isEqualTo("2027-03-31");
    assertThat(next("2027-01-08", "2027-01-08", 8, 3)).isEqualTo("2027-04-08");
  }
}
