package br.com.imperio.fitness.home;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;

public final class HomeDtos {
  private HomeDtos() {}

  public record Banner(
      UUID imagemId,
      @NotBlank @Size(max = 200) String titulo,
      @NotNull @Size(max = 2000) String descricao,
      @NotBlank @Size(max = 80) String textoBotao,
      @NotBlank
          @Pattern(
              regexp = "#(planos|contato|academia)|/cadastro-login\\.html(\\?plano=[a-f0-9-]{36})?")
          String destinoBotao,
      boolean ativo) {}

  public record Feature(
      @NotBlank @Size(max = 160) String titulo,
      @NotBlank @Size(max = 500) String descricao,
      boolean ativo) {}

  public record About(
      @NotBlank @Size(max = 200) String titulo,
      @NotNull @Size(max = 4000) String descricao,
      UUID imagemId,
      @NotNull @Size(max = 30) List<@Valid Feature> diferenciais) {}

  public record Contact(
      // Nome mostrado no cartão do WhatsApp (ex.: "Império Fitness"); o número fica só no link.
      @NotNull @Size(max = 80) String whatsapp,
      @NotNull @Pattern(regexp = "|https://wa\\.me/[0-9]{10,15}") String waLink,
      @NotNull @Size(max = 80) String instagram,
      @NotNull @Pattern(regexp = "|https://(www\\.)?instagram\\.com/[A-Za-z0-9._/]{1,100}")
          String igLink,
      @NotNull @Size(max = 500) String endereco,
      @NotNull @Size(max = 1000) String horarios,
      @NotNull @Size(max = 500) String outros) {}

  public record Gallery(
      @NotNull UUID arquivoId, @NotBlank @Size(max = 200) String legenda, boolean ativo) {}

  public record PlanReference(@NotNull UUID planoId, boolean destaque) {}

  public record Content(
      @NotNull @Valid Banner banner,
      @NotNull @Valid About apresentacao,
      @NotNull @Valid Contact contato,
      @NotNull @Size(min = 8, max = 8)
          Map<String, @Pattern(regexp = "#[0-9a-fA-F]{6}") String> identidade,
      @NotNull @Size(max = 50) List<@Valid Gallery> galeria,
      @NotNull @Size(max = 30) List<@Valid PlanReference> planos) {}

  public record Draft(@Min(0) long revisao, @NotNull @Valid Content conteudo) {}

  public record Publish(@NotNull UUID id, @Min(0) long revisao) {}

  public record Restore(@Min(0) long revisaoRascunho) {}
}
