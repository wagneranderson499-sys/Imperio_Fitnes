package br.com.imperio.fitness.attendance;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.BusinessClock;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Rotas da catraca. As de /api/ponte são da ponte da recepção (token no cabeçalho
 * X-Ponte-Token, sem sessão); as de /api/admin/catraca são do painel.
 */
@RestController
public class GateController {
  public static final String TOKEN_HEADER = "X-Ponte-Token";
  public static final String VERSION_HEADER = "X-Ponte-Versao";

  public record Validate(
      @NotBlank @Size(max = 18) String idCatraca, @NotBlank @Size(max = 80) String eventoId) {}

  public record Offline(@NotNull @Size(max = 500) List<GateService.OfflineEvent> eventos) {}

  public record StudentId(@Size(max = 18) String idCatraca) {}

  public record Import(@NotNull @Size(max = 200_000) String linhas, boolean aplicar) {}

  public record Legacy(@NotNull LocalDate validoAte, UUID alunoId) {}

  private final GateService service;
  private final BusinessClock clock;

  public GateController(GateService service, BusinessClock clock) {
    this.service = service;
    this.clock = clock;
  }

  // ponte

  @PostMapping("/api/ponte/validar")
  public Map<String, Object> validate(
      @RequestHeader(value = TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = VERSION_HEADER, required = false) String version,
      @Valid @RequestBody Validate body) {
    service.authenticateBridge(token, version);
    return service.validate(body.idCatraca(), body.eventoId());
  }

  @GetMapping("/api/ponte/lista")
  public Map<String, Object> list(
      @RequestHeader(value = TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = VERSION_HEADER, required = false) String version) {
    service.authenticateBridge(token, version);
    return Map.of("geradaEm", java.time.Instant.now(), "alunos", service.offlineList());
  }

  @PostMapping("/api/ponte/eventos")
  public Map<String, Object> offline(
      @RequestHeader(value = TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = VERSION_HEADER, required = false) String version,
      @Valid @RequestBody Offline body) {
    service.authenticateBridge(token, version);
    return Map.of("gravados", service.recordOffline(body.eventos()));
  }

  // admin

  @GetMapping("/api/admin/catraca")
  public Map<String, Object> overview(@RequestParam(required = false) LocalDate dia) {
    return service.overview(dia == null ? clock.today() : dia);
  }

  @PostMapping("/api/admin/catraca/ponte")
  public Map<String, String> newToken(@AuthenticationPrincipal Actor a) {
    return Map.of("token", service.newBridgeToken(a));
  }

  @DeleteMapping("/api/admin/catraca/ponte")
  public void revoke(@AuthenticationPrincipal Actor a) {
    service.revokeBridge(a);
  }

  @PutMapping("/api/admin/alunos/{id}/catraca")
  public Map<String, Object> setId(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody StudentId body) {
    return Collections.singletonMap("idCatraca", service.setStudentId(a, id, body.idCatraca()));
  }

  @GetMapping("/api/admin/catraca/antigos")
  public Map<String, Object> legacyList() {
    return Map.of("itens", service.legacyList());
  }

  @PostMapping("/api/admin/catraca/antigos/importar")
  public Map<String, Object> importLegacy(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody Import body) {
    return service.importLegacy(a, body.linhas(), body.aplicar());
  }

  @PutMapping("/api/admin/catraca/antigos/{id}")
  public Map<String, Object> updateLegacy(
      @AuthenticationPrincipal Actor a, @PathVariable String id, @Valid @RequestBody Legacy body) {
    return service.updateLegacy(a, id, body.validoAte(), body.alunoId());
  }

  @DeleteMapping("/api/admin/catraca/antigos/{id}")
  public void deleteLegacy(@AuthenticationPrincipal Actor a, @PathVariable String id) {
    service.deleteLegacy(a, id);
  }

  @PostMapping("/api/admin/catraca/importar")
  public Map<String, Object> importIds(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody Import body) {
    return service.importIds(a, body.linhas(), body.aplicar());
  }
}
