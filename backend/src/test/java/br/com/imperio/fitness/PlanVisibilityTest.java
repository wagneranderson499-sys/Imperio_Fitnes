package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.imperio.fitness.commercial.PlanVisibility;
import org.junit.jupiter.api.Test;

class PlanVisibilityTest {
  @Test
  void planVisibleToEveryoneCanBeChosenByStudentOrAcademy() {
    assertThat(PlanVisibility.canEnroll(true, true, false)).isTrue();
    assertThat(PlanVisibility.canEnroll(true, true, true)).isTrue();
  }

  @Test
  void adminOnlyPlanIsAssignedOnlyByTheAcademy() {
    assertThat(PlanVisibility.canEnroll(true, false, false)).isFalse();
    assertThat(PlanVisibility.canEnroll(true, false, true)).isTrue();
  }

  @Test
  void inactivePlanIsNeverAssigned() {
    assertThat(PlanVisibility.canEnroll(false, true, true)).isFalse();
    assertThat(PlanVisibility.canEnroll(false, false, true)).isFalse();
    assertThat(PlanVisibility.canEnroll(false, true, false)).isFalse();
  }

  @Test
  void deletingAPlanWithStudentsExplainsWhatToDo() {
    assertThat(PlanVisibility.archiveBlocked(1))
        .isEqualTo(
            "Não dá para excluir: 1 aluno ainda está nesse plano. Mude o plano dele em Gerenciar"
                + " alunos (botão Plano) e tente de novo. Para só impedir que alguém novo entre,"
                + " use Desativar.");
    assertThat(PlanVisibility.archiveBlocked(3))
        .startsWith("Não dá para excluir: 3 alunos ainda estão nesse plano. Mude o plano deles");
  }
}
