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
}
