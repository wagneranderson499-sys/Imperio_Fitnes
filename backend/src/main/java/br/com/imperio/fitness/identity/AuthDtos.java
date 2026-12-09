package br.com.imperio.fitness.identity;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.UUID;

public final class AuthDtos {
  public record EmailChange(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 64) String senhaAtual) {}

  public record Token(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token) {}

  private AuthDtos() {}

  public record Register(
      @NotBlank @Size(min = 3, max = 160) String nome,
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 30) String celular,
      @NotNull @PastOrPresent LocalDate dataNascimento,
      // Opcional: sem plano, o aluno escolhe depois, na aba Planos do Portal (POST /api/me/matriculas).
      UUID planoId,
      @NotBlank @Size(min = 6, max = 64) String senha,
      @NotBlank String confirmacaoSenha,
      @AssertTrue boolean aceite,
      @NotBlank @Size(max = 40) String versaoTermos) {}

  public record Invite(
      @NotBlank @Size(min = 3, max = 160) String nome,
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 30) String celular,
      @NotNull @PastOrPresent LocalDate dataNascimento,
      @NotNull UUID planoId) {}

  public record Login(
      @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 64) String senha) {}

  public record EmailRequest(@NotBlank @Email @Size(max = 254) String email) {}

  public record TokenPassword(
      @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
      @NotBlank @Size(min = 6, max = 64) String senha,
      @NotBlank String confirmacaoSenha) {}

  /** Exclusão da conta pelo próprio aluno: confirma com a senha atual. */
  public record AccountDeletion(@NotBlank @Size(max = 64) String senha) {}

  public record PasswordChange(
      @NotBlank @Size(max = 64) String senhaAtual,
      @NotBlank @Size(min = 6, max = 64) String senha,
      @NotBlank String confirmacaoSenha) {}

  public record Session(UUID id, String nome, String papel) {}

  /** Login do aplicativo: o mesmo e-mail e senha, mais o nome do aparelho (só para referência). */
  public record AppLogin(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(max = 64) String senha,
      @Size(max = 80) String dispositivo) {}

  public record AppSession(String token, UUID id, String nome, String papel, int validadeDias) {}
}
