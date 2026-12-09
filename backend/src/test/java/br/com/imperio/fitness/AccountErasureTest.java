package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.imperio.fitness.identity.AccountErasure;
import java.util.List;
import org.junit.jupiter.api.Test;

class AccountErasureTest {
  private static int at(String fragment) {
    List<String> steps = AccountErasure.STEPS;
    for (int i = 0; i < steps.size(); i++) if (steps.get(i).contains(fragment)) return i;
    throw new AssertionError("passo não encontrado: " + fragment);
  }

  @Test
  void childRowsAreDeletedBeforeTheirParents() {
    assertThat(at("DELETE FROM evolucao_carga")).isLessThan(at("DELETE FROM ficha_exercicio"));
    assertThat(at("DELETE FROM treino_realizado")).isLessThan(at("DELETE FROM ficha_treino"));
    assertThat(at("DELETE FROM ficha_exercicio")).isLessThan(at("DELETE FROM ficha_treino"));
    assertThat(at("DELETE FROM rotina_dia")).isLessThan(at("DELETE FROM rotina_semanal"));
    assertThat(at("DELETE FROM tentativa_entrega")).isLessThan(at("DELETE FROM entrega_notificacao"));
  }

  @Test
  void personalDataIsReplacedLastAndPaymentsAreKept() {
    assertThat(at("UPDATE usuario SET email='excluido-'")).isEqualTo(AccountErasure.STEPS.size() - 1);
    assertThat(String.join("\n", AccountErasure.STEPS))
        .doesNotContain("DELETE FROM pagamento")
        .doesNotContain("DELETE FROM cobranca")
        .doesNotContain("DELETE FROM contrato");
  }

  @Test
  void everyStepOnlyTakesTheUserId() {
    for (String step : AccountErasure.STEPS) assertThat(AccountErasure.parameters(step)).isPositive();
    assertThat(AccountErasure.parameters(AccountErasure.CANCEL_CONTRACTS)).isEqualTo(2);
  }
}
