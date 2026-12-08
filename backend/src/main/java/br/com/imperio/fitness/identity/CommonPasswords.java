package br.com.imperio.fitness.identity;

import java.util.Locale;
import java.util.Set;

/**
 * Senhas fáceis demais, que aparecem primeiro em qualquer tentativa de adivinhar. Com o mínimo de
 * 6 caracteres, barrar estas é o que mais protege a conta do aluno.
 */
public final class CommonPasswords {
  private CommonPasswords() {}

  private static final Set<String> LIST =
      Set.of(
          "123456", "1234567", "12345678", "123456789", "1234567890", "12345", "654321",
          "123123", "123321", "112233", "121212", "123654", "102030", "010203", "000000",
          "111111", "222222", "666666", "696969", "777777", "888888", "999999", "abc123",
          "abcdef", "abcd1234", "qwerty", "qwerty123", "asdfgh", "zxcvbn", "senha", "senha1",
          "senha12", "senha123", "senha1234", "mudar123", "password", "password1", "iloveyou",
          "brasil", "brasil123", "flamengo", "corinthians", "palmeiras", "saopaulo", "vasco",
          "gremio", "cruzeiro", "remo", "paysandu", "jesus", "deus123", "amor123", "teamo",
          "academia", "academia1", "academia123", "imperio", "imperio1", "imperio123",
          "imperiofitness", "fitness", "fitness1", "fitness123", "treino", "treino123",
          "maromba", "admin", "admin123", "aluno", "aluno123", "102030aa", "a1b2c3");

  public static boolean isCommon(String password) {
    if (password == null) return false;
    String p = password.trim().toLowerCase(Locale.ROOT);
    if (LIST.contains(p)) return true;
    // Um caractere só repetido (aaaaaa, 999999).
    return p.chars().distinct().count() == 1;
  }
}
