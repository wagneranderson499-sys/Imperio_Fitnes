package br.com.imperio.fitness.identity;

import br.com.imperio.fitness.security.Actor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Contas da equipe no painel. Só a dona. */
@RestController
public class TeamController {
  public record NewMember(
      @NotBlank @Size(max = 160) String nome,
      @NotBlank @Size(max = 254) String email,
      @NotBlank @Size(max = 64) String senha) {}

  public record Active(boolean ativo) {}

  private final TeamService team;

  public TeamController(TeamService team) {
    this.team = team;
  }

  @GetMapping("/api/admin/equipe")
  public Map<String, Object> list(@AuthenticationPrincipal Actor a) {
    return Map.of("itens", team.list(a.id()));
  }

  @PostMapping("/api/admin/equipe")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, UUID> create(@AuthenticationPrincipal Actor a, @Valid @RequestBody NewMember b) {
    return Map.of("id", team.create(a.id(), b.nome(), b.email(), b.senha()));
  }

  @PatchMapping("/api/admin/equipe/{id}")
  public void active(@AuthenticationPrincipal Actor a, @PathVariable UUID id, @RequestBody Active b) {
    team.setActive(a.id(), id, b.ativo());
  }
}
