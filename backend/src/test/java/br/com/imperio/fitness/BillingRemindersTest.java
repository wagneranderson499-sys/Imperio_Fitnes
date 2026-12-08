package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.imperio.fitness.commercial.BillingReminders;
import br.com.imperio.fitness.commercial.BillingReminders.Stage;
import br.com.imperio.fitness.notification.DefaultPreferences;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class BillingRemindersTest {
  private static final LocalDate DUE = LocalDate.of(2026, 12, 10);

  @Test
  void remindsBeforeOnTheDayAndNearTheBlock() {
    assertThat(BillingReminders.stage(DUE, DUE.minusDays(4))).isEmpty();
    assertThat(BillingReminders.stage(DUE, DUE.minusDays(3))).isEqualTo(Optional.of(Stage.ANTES));
    assertThat(BillingReminders.stage(DUE, DUE)).isEqualTo(Optional.of(Stage.HOJE));
    assertThat(BillingReminders.stage(DUE, DUE.plusDays(3))).isEmpty();
    assertThat(BillingReminders.stage(DUE, DUE.plusDays(4))).isEqualTo(Optional.of(Stage.ATRASO));
    assertThat(BillingReminders.stage(DUE, DUE.plusDays(5))).isEqualTo(Optional.of(Stage.ATRASO));
    assertThat(BillingReminders.stage(DUE, DUE.plusDays(6))).isEmpty();
  }

  @Test
  void lateNoticeGivesTheLastDayToPay() {
    var text =
        BillingReminders.text(
            Stage.ATRASO, LocalDate.of(2026, 12, 1), DUE, new BigDecimal("99.99"), DUE.plusDays(4));
    assertThat(text.message()).contains("R$ 99,99").contains("Pague até 15/12");
  }

  @Test
  void remindersOnlyDuringOpeningHours() {
    assertThat(BillingReminders.withinOpeningHours(java.time.LocalTime.of(5, 59))).isFalse();
    assertThat(BillingReminders.withinOpeningHours(java.time.LocalTime.of(6, 0))).isTrue();
    assertThat(BillingReminders.withinOpeningHours(java.time.LocalTime.of(21, 59))).isTrue();
    assertThat(BillingReminders.withinOpeningHours(java.time.LocalTime.of(22, 0))).isFalse();
  }

  @Test
  void portalNoticesArriveByDefaultAndEmailOnlyForBilling() {
    assertThat(DefaultPreferences.enabled("GERAL", "PORTAL")).isTrue();
    assertThat(DefaultPreferences.enabled("COBRANCA", "EMAIL")).isTrue();
    assertThat(DefaultPreferences.enabled("PROMOCOES", "EMAIL")).isFalse();
    assertThat(DefaultPreferences.enabled("FREQUENCIA", "PORTAL")).isFalse();
  }
}
