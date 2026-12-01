package br.com.imperio.fitness.notification;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;

public final class NotificationDtos {
  private NotificationDtos() {}

  public enum Category {
    GERAL,
    TREINO,
    COBRANCA,
    PROMOCOES,
    FREQUENCIA,
    ANIVERSARIO
  }

  public enum Channel {
    PORTAL,
    EMAIL,
    PUSH,
    WHATSAPP
  }

  public enum Audience {
    TODOS,
    ATIVOS,
    ALUNO
  }

  public record Preference(
      @NotNull Category categoria, @NotNull Channel canal, boolean habilitada) {}

  public record Preferences(@NotNull @Size(max = 24) List<@Valid Preference> preferencias) {}

  public record Campaign(
      @NotBlank @Size(max = 160) String titulo,
      @NotNull Category categoria,
      @NotBlank @Size(max = 2000) String mensagem,
      @NotNull Audience destinatarios,
      UUID alunoId,
      @NotNull Channel canal,
      @NotBlank @Size(max = 160) String chaveDeduplicacao) {}
}
