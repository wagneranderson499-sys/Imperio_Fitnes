package br.com.imperio.fitness.commercial;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

public final class CommercialDtos {
  private CommercialDtos() {}

  public record Plan(
      @NotBlank @Size(max = 120) String nome,
      @NotNull @Size(max = 2000) String descricao,
      @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal precoAtual,
      @NotBlank @Pattern(regexp = "MENSAL|TRIMESTRAL|ANUAL") String periodicidade,
      @Min(1) @Max(7) Integer limiteAcessosSemana,
      boolean ativo,
      boolean publico,
      @NotNull @Size(max = 30) List<@NotBlank @Size(max = 200) String> beneficios,
      @Min(0) long revisao) {}

  public record Enrollment(@NotNull UUID planoId) {}

  public record Swap(@NotNull UUID planoId) {}

  /** Plano do aluno definido pela academia: plano, vencimento da mensalidade e situação. */
  public record AdminPlan(
      @NotNull UUID planoId,
      LocalDate vencimento,
      @Pattern(regexp = "ATIVO|SUSPENSO|CANCELADO") String situacao) {}

  public record Decision(
      boolean aprovar,
      @NotBlank @Size(max = 500) String motivo,
      @NotNull LocalDate inicioEm,
      @Min(1) @Max(31) int diaVencimento) {}

  public record Charge(
      @NotNull UUID contratoId,
      @NotNull LocalDate competencia,
      @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal valor,
      @NotNull LocalDate vencimento) {}

  /** Desconto numa mensalidade em aberto. A recepção escolhe o valor e o motivo. */
  public record Discount(
      @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal valor,
      @NotBlank @Size(max = 160) String motivo) {}

  public record Payment(
      @NotNull UUID cobrancaId,
      @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal valor,
      @NotBlank @Pattern(regexp = "PIX|CARTAO|DINHEIRO|TRANSFERENCIA") String forma,
      @NotBlank @Size(max = 160) String referenciaExterna) {}

  public record Request(
      @NotNull UUID contratoId,
      @NotBlank @Pattern(regexp = "TROCA|CANCELAMENTO") String tipo,
      UUID planoDestinoId,
      @NotBlank @Size(max = 500) String motivo) {}

  public record RequestDecision(boolean aprovar, @NotBlank @Size(max = 500) String motivo) {}

  public record ContractStatus(
      @NotBlank @Pattern(regexp = "SUSPENSO|ATIVO") String status,
      @NotBlank @Size(max = 500) String motivo) {}
}
