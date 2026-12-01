package br.com.imperio.fitness.routine;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;

public final class RoutineDtos {
  private RoutineDtos() {}

  public record Days(
      @NotNull @Size(min = 1, max = 7) List<@NotNull @Min(0) @Max(6) Integer> dias) {}

  public record ExceptionDays(
      @NotNull LocalDate semanaInicio,
      @NotNull @Size(min = 1, max = 7) List<@NotNull @Min(0) @Max(6) Integer> dias,
      @NotBlank @Size(max = 200) String motivo) {}
}
