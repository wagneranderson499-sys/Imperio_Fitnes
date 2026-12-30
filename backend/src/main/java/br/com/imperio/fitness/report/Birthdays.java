package br.com.imperio.fitness.report;

import java.time.LocalDate;
import java.time.MonthDay;
import java.time.temporal.ChronoUnit;

/** Contas de aniversário, sem banco: próximo aniversário e quantos dias faltam. */
public final class Birthdays {
  private Birthdays() {}

  /** Próximo aniversário a partir de hoje (hoje conta). Quem nasceu em 29/02 faz em 28/02 nos anos comuns. */
  public static LocalDate next(LocalDate birth, LocalDate today) {
    MonthDay md = MonthDay.from(birth);
    LocalDate thisYear = md.isValidYear(today.getYear()) ? md.atYear(today.getYear()) : LocalDate.of(today.getYear(), 2, 28);
    if (!thisYear.isBefore(today)) return thisYear;
    int y = today.getYear() + 1;
    return md.isValidYear(y) ? md.atYear(y) : LocalDate.of(y, 2, 28);
  }

  public static long daysUntil(LocalDate birth, LocalDate today) {
    return ChronoUnit.DAYS.between(today, next(birth, today));
  }

  /** Idade que a pessoa faz no próximo aniversário. */
  public static int turning(LocalDate birth, LocalDate today) {
    return next(birth, today).getYear() - birth.getYear();
  }
}
