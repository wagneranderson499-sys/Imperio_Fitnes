package br.com.imperio.fitness.student;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public final class StudentDtos {
  private StudentDtos() {}

  public record Profile(
      @NotBlank @Size(min = 3, max = 160) String nome,
      @NotBlank @Pattern(regexp = "\\+?[0-9]{10,15}") String celular,
      @Size(max = 120) String objetivo,
      @Min(0) @Max(62) int metaMensal,
      @Min(0) long revisao,
      // Opcional: o aluno pode corrigir a data de nascimento no Perfil; vazio mantém a atual.
      @PastOrPresent java.time.LocalDate dataNascimento) {}

  public record AdminProfile(
      @NotBlank @Size(min = 3, max = 160) String nome,
      @NotBlank @Pattern(regexp = "\\+?[0-9]{10,15}") String celular,
      @NotNull @PastOrPresent LocalDate dataNascimento,
      boolean ativo,
      @Min(0) long revisao,
      @NotBlank @Size(max = 500) String motivo) {}

  public record Consent(
      @NotBlank @Pattern(regexp = "TERMOS|PROMOCOES|NOTIFICACOES") String finalidade,
      @NotBlank @Size(max = 40) String versao,
      boolean aceito) {}
}
