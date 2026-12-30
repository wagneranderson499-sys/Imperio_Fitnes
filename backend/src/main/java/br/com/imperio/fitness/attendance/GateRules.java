package br.com.imperio.fitness.attendance;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Quem passa na catraca. Regra da academia: a mensalidade é paga adiantada, então só entra quem
 * está com o mês de treino pago (em dia ou vencendo hoje). No plano com limite de dias por semana,
 * o primeiro acesso do dia conta um dia; voltar no mesmo dia não gasta outro.
 *
 * <p>As mensagens vão para o visor da catraca (2 linhas de 16 caracteres), por isso são curtas e
 * sem acento.
 */
public final class GateRules {
  private GateRules() {}

  public record Situation(
      boolean known,
      boolean accountActive,
      String planSituation,
      Integer weeklyLimit,
      int daysUsedThisWeek,
      boolean alreadyInToday) {}

  public record Decision(boolean allow, String reason, String message) {}

  public static Decision decide(Situation s, String firstName) {
    if (!s.known()) return deny("NAO_CADASTRADO", "Procure a recepcao");
    if (!s.accountActive()) return deny("CONTA_INATIVA", "Procure a recepcao");
    String plan = s.planSituation() == null ? "SEM_PLANO" : s.planSituation();
    switch (plan) {
      case "EM_DIA", "VENCE_HOJE" -> {}
      case "VENCIDA", "BLOQUEADO" -> {
        return deny("MENSALIDADE_VENCIDA", "Mensalidade vencida");
      }
      case "AGUARDANDO_PAGAMENTO" -> {
        return deny("AGUARDANDO_PAGAMENTO", "Pagamento pendente");
      }
      case "SUSPENSO" -> {
        return deny("PLANO_SUSPENSO", "Plano suspenso");
      }
      default -> {
        return deny("SEM_PLANO", "Sem plano ativo");
      }
    }
    if (s.weeklyLimit() != null
        && !s.alreadyInToday()
        && s.daysUsedThisWeek() >= s.weeklyLimit())
      return deny("LIMITE_SEMANA", "Limite da semana");
    String greeting = "VENCE_HOJE".equals(plan) ? "Vence hoje " : "Bom treino ";
    return new Decision(true, "LIBERADO", display(greeting + firstName));
  }

  private static Decision deny(String reason, String message) {
    return new Decision(false, reason, message);
  }

  /** Primeiro nome sem acento, para o visor. */
  public static String firstName(String fullName) {
    if (fullName == null || fullName.isBlank()) return "";
    String first = fullName.trim().split("\\s+")[0];
    return ascii(first);
  }

  /** Corta para as duas linhas do visor. */
  public static String display(String text) {
    String clean = ascii(text).trim();
    return clean.length() <= 32 ? clean : clean.substring(0, 32);
  }

  static String ascii(String text) {
    return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
  }

  /** Nome para comparar na importação: sem acento, minúsculo, espaços simples. */
  public static String matchKey(String name) {
    if (name == null) return "";
    return ascii(name).toLowerCase(Locale.ROOT).trim().replaceAll("\\s+", " ");
  }

  /** Número de um aluno do sistema antigo no leitor: de 1 a 5 dígitos, sem começar com 0. */
  public static boolean validLegacyId(String id) {
    return id != null && id.matches("[1-9][0-9]{0,4}");
  }

  /**
   * Aluno do sistema antigo que ainda não passou para este: entra até a data de validade que a
   * recepção anotou (o último dia do plano pago lá).
   */
  public static Decision legacy(java.time.LocalDate validUntil, java.time.LocalDate today, String firstName) {
    if (validUntil.isBefore(today)) return deny("PLANO_ANTIGO_VENCIDO", "Renove pelo app Imperio");
    String greeting = validUntil.equals(today) ? "Vence hoje " : "Bom treino ";
    return new Decision(true, "LIBERADO", display(greeting + firstName));
  }

  /** ID da academia no leitor facial: sempre 6 dígitos, sem começar com 0. */
  public static boolean validId(String id) {
    return id != null && id.matches("[1-9][0-9]{5}");
  }
}
