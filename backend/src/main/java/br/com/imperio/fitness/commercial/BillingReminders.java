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
 * <p>Três avisos por mês de treino: de 1 a 3 dias antes do vencimento, no dia do vencimento (o
 * último dia de treino) e 4 ou 5 dias depois, quando o portal está para fechar (ele fecha depois de
 * {@link #PRAZO_DIAS} dias). As janelas de mais de um dia cobrem dias em que o servidor não acordou;
 * cada aviso sai uma vez só.
 */
public final class BillingReminders {
  private BillingReminders() {}

  /** Dias depois do vencimento em que o portal fica aberto só para renovar, antes de fechar. */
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

  private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");

  public static Optional<Stage> stage(LocalDate due, LocalDate today) {
    long daysUntil = ChronoUnit.DAYS.between(today, due);
    if (daysUntil >= 1 && daysUntil <= 3) return Optional.of(Stage.ANTES);
    if (daysUntil == 0) return Optional.of(Stage.HOJE);
    long late = -daysUntil;
    if (late >= PRAZO_DIAS - 1 && late <= PRAZO_DIAS)
      return Optional.of(Stage.ATRASO);
    return Optional.empty();
  }

  /**
   * O que dizer em cada aviso. A mensalidade é o mês de treino pago adiantado: o vencimento é o
   * último dia de treino, e depois dele o portal fica aberto só para renovar, por {@link
   * #PRAZO_DIAS} dias. Não existe "atraso": quem paga depois começa um mês novo no dia do pagamento.
   */
  public static Text text(
      Stage stage, LocalDate competencia, LocalDate due, BigDecimal amount, LocalDate today) {
    String renew =
        "renove a mensalidade de " + money(amount) + " em Meu plano, com PIX ou cartão, ou na recepção.";
    return switch (stage) {
      case ANTES -> {
        long days = ChronoUnit.DAYS.between(today, due);
        yield new Text(
            days == 1 ? "Seu mês de treino acaba amanhã" : "Seu mês de treino acaba em " + days + " dias",
            "Seu mês de treino vai até "
                + due.format(DIA)
                + ". Para continuar treinando, "
                + renew
                + " Pagando antes, você não perde nenhum dia.");
      }
      case HOJE ->
          new Text(
              "Seu mês de treino termina hoje",
              "Hoje é o último dia do seu mês de treino. Para continuar treinando a partir de amanhã, "
                  + renew);
      case ATRASO -> {
        LocalDate lastOpenDay = due.plusDays(PRAZO_DIAS);
        long closesIn = ChronoUnit.DAYS.between(today, lastOpenDay) + 1;
        yield new Text(
            closesIn <= 1
                ? "Seu acesso ao portal fecha amanhã"
                : "Seu acesso ao portal fecha em " + closesIn + " dias",
            "Seu mês de treino acabou dia "
                + due.format(DIA)
                + ". O portal fica aberto até "
                + lastOpenDay.format(DIA)
                + " para você renovar; depois disso, ele fecha até o pagamento. "
                + Character.toUpperCase(renew.charAt(0))
                + renew.substring(1)
                + " O novo mês começa no dia em que você pagar.");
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
