package br.com.imperio.fitness.commercial;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Optional;

/**
 * Quando avisar o aluno sobre a mensalidade e o que dizer. Regra sem banco, para poder testar.
 *
 * <p>Três avisos por mensalidade: de 1 a 3 dias antes do vencimento, no dia do vencimento e com 4
 * ou 5 dias de atraso (o portal bloqueia depois de {@link #PRAZO_DIAS} dias). As janelas
 * de mais de um dia cobrem dias em que o servidor não acordou; cada aviso sai uma vez só.
 */
public final class BillingReminders {
  private BillingReminders() {}

  /** Dias depois do vencimento para pagar antes de o portal ser bloqueado. */
  public static final int PRAZO_DIAS = 5;

  /** A academia funciona das 6h às 22h; os avisos só saem nesse horário. */
  public static final LocalTime OPENS = LocalTime.of(6, 0);

  public static final LocalTime CLOSES = LocalTime.of(22, 0);

  public static boolean withinOpeningHours(LocalTime now) {
    return !now.isBefore(OPENS) && now.isBefore(CLOSES);
  }

  public enum Stage {
    ANTES,
    HOJE,
    ATRASO
  }

  public record Text(String title, String message) {}

  private static final String[] MESES = {
    "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro",
    "outubro", "novembro", "dezembro"
  };
  private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");
  private static final String COMO_PAGAR = "É só abrir Meu plano e pagar com PIX ou cartão, ou pagar na recepção.";

  public static Optional<Stage> stage(LocalDate due, LocalDate today) {
    long daysUntil = ChronoUnit.DAYS.between(today, due);
    if (daysUntil >= 1 && daysUntil <= 3) return Optional.of(Stage.ANTES);
    if (daysUntil == 0) return Optional.of(Stage.HOJE);
    long late = -daysUntil;
    if (late >= PRAZO_DIAS - 1 && late <= PRAZO_DIAS)
      return Optional.of(Stage.ATRASO);
    return Optional.empty();
  }

  public static Text text(
      Stage stage, LocalDate competencia, LocalDate due, BigDecimal amount, LocalDate today) {
    String start =
        "A mensalidade de "
            + MESES[competencia.getMonthValue() - 1]
            + ", de "
            + money(amount)
            + ", ";
    return switch (stage) {
      case ANTES ->
          new Text(
              "Sua mensalidade vence dia " + due.format(DIA),
              start
                  + "vence dia "
                  + due.format(DIA)
                  + ". Você pode pagar pelo portal, em Meu plano, com PIX ou cartão, ou na recepção.");
      case HOJE ->
          new Text(
              "Sua mensalidade vence hoje",
              start + "vence hoje. Pague pelo portal, em Meu plano, com PIX ou cartão, ou na recepção.");
      case ATRASO -> {
        LocalDate limit = due.plusDays(PRAZO_DIAS);
        String when =
            limit.equals(today)
                ? "Hoje é o último dia para pagar sem o portal ser bloqueado. "
                : "Pague até " + limit.format(DIA) + " para o portal não ser bloqueado. ";
        yield new Text(
            "Mensalidade atrasada",
            start + "venceu dia " + due.format(DIA) + ". " + when + COMO_PAGAR);
      }
    };
  }

  static String money(BigDecimal amount) {
    NumberFormat f = NumberFormat.getNumberInstance(Locale.forLanguageTag("pt-BR"));
    f.setMinimumFractionDigits(2);
    f.setMaximumFractionDigits(2);
    return "R$ " + f.format(amount);
  }
}
