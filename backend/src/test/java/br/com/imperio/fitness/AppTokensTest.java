package br.com.imperio.fitness;

import static org.junit.jupiter.api.Assertions.*;

import br.com.imperio.fitness.identity.AppTokensRules;
import org.junit.jupiter.api.Test;

class AppTokensTest {
  @Test
  void tokenFormatAndHash() {
    String token = "A".repeat(43);
    assertTrue(AppTokensRules.wellFormed(token));
    assertFalse(AppTokensRules.wellFormed("curto"));
    assertFalse(AppTokensRules.wellFormed("A".repeat(42) + "!"));
    assertFalse(AppTokensRules.wellFormed(null));
    assertEquals(64, AppTokensRules.hash(token).length());
    assertNotEquals(AppTokensRules.hash(token), AppTokensRules.hash("B".repeat(43)));
  }

  @Test
  void deviceNameIsCleaned() {
    assertNull(AppTokensRules.device("  "));
    assertEquals("iPhone de Ana", AppTokensRules.device(" iPhone\n de Ana "));
    assertEquals(80, AppTokensRules.device("x".repeat(200)).length());
  }
}
