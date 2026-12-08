package br.com.imperio.fitness.notification;

/**
 * O que vale quando o aluno nunca mexeu na preferência daquela categoria e canal.
 *
 * <p>Avisos da academia no próprio portal chegam por padrão; o aluno pode desligar no perfil. O
 * e-mail só sai por padrão para a mensalidade, que faz parte do plano. Frequência (dados da
 * catraca), aniversário e canais externos só com o aluno ligando.
 */
public final class DefaultPreferences {
  private DefaultPreferences() {}

  public static boolean enabled(String category, String channel) {
    if ("PORTAL".equals(channel))
      return switch (category) {
        case "GERAL", "TREINO", "COBRANCA", "PROMOCOES" -> true;
        default -> false;
      };
    return "EMAIL".equals(channel) && "COBRANCA".equals(category);
  }
}
