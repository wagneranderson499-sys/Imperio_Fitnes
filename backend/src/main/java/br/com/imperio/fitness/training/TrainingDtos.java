package br.com.imperio.fitness.training;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.*;

public final class TrainingDtos {
  public record SheetEdit(
      @NotBlank @Size(max = 160) String nome,
      @NotNull @Size(min = 1, max = 100) List<@Valid Prescription> exercicios,
      @Min(0) long revisao) {}

  private TrainingDtos() {}

  public record Exercise(
      @NotBlank @Size(max = 160) String nome,
      @NotBlank @Size(max = 80) String grupoMuscular,
      @NotNull @Size(max = 2000) String instrucoes,
      UUID midiaId,
      boolean ativo,
      // Link do vídeo de execução (YouTube ou outro, sempre https). Opcional.
      @Size(max = 500) @Pattern(regexp = "https://\\S+") String videoUrl,
      // Foto do fim do movimento enviada pelo painel.
      UUID midiaFimId,
      // Fotos por link (catálogo antigo). Uma foto enviada no lugar apaga o link daquela posição.
      @Size(max = 300) @Pattern(regexp = "(https://|/img/)\\S+") String imagemUrl,
      @Size(max = 300) @Pattern(regexp = "(https://|/img/)\\S+") String imagemFimUrl,
      // Trecho do vídeo que mostra só a execução, em segundos. Fim vazio = até o fim do vídeo.
      @Min(0) @Max(36000) Integer videoInicio,
      @Min(1) @Max(36000) Integer videoFim) {}

  public record Prescription(
      @NotNull UUID exercicioId,
      @NotBlank @Pattern(regexp = "[A-Z0-9]{1,10}") String diaTreino,
      @Min(0) @Max(200) int ordem,
      @Min(1) @Max(30) int series,
      @NotBlank @Size(max = 40) String repeticoes) {}

  public record Template(
      @NotBlank @Size(max = 160) String nome,
      @NotBlank @Size(max = 20) String divisao,
      // Dias de treino por semana; decide para quais planos o treino aparece. Opcional.
      @Min(1) @Max(7) Integer frequenciaSemanal,
      @NotNull @Size(max = 2000) String descricao,
      @NotBlank @Pattern(regexp = "RASCUNHO|APROVADO|ARQUIVADO") String status,
      @NotNull @Size(min = 1, max = 100) List<@Valid Prescription> exercicios,
      @Min(0) long revisao) {}

  public record Sheet(
      @NotBlank @Size(max = 160) String nome,
      UUID modeloId,
      @NotNull @Size(max = 100) List<@Valid Prescription> exercicios) {}

  public record Rename(@NotBlank @Size(max = 160) String nome, @Min(0) long revisao) {}

  public record Assignment(
      @NotNull UUID alunoId, @NotNull UUID modeloId, @NotBlank @Size(max = 160) String nome) {}

  public record Review(boolean aprovar, @NotBlank @Size(max = 500) String observacao) {}

  public record Done(
      @NotNull UUID fichaId, @NotBlank @Pattern(regexp = "[A-Z0-9]{1,10}") String diaTreino) {}

  public record Load(
      @NotNull UUID fichaExercicioId,
      @NotNull @DecimalMin("0") @Digits(integer = 5, fraction = 2) BigDecimal cargaKg,
      @Size(max = 300) String observacao) {}
}
