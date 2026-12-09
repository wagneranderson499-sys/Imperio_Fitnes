package br.com.imperio.fitness.identity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

/** Regras puras dos tokens do app (formato, hash e nome do aparelho), sem banco. */
public final class AppTokensRules {
  private AppTokensRules() {}

  public static boolean wellFormed(String token) {
    return token != null && token.length() == 43 && token.matches("[A-Za-z0-9_-]+");
  }

  /** Nome do aparelho sem caracteres de controle e espaços repetidos, até 80 caracteres. */
  public static String device(String device) {
    if (device == null) return null;
    String clean = device.replaceAll("\\p{Cntrl}", " ").replaceAll("\\s+", " ").trim();
    if (clean.isEmpty()) return null;
    return clean.length() > 80 ? clean.substring(0, 80) : clean;
  }

  public static String hash(String token) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
