package br.com.imperio.fitness.home;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.SqlRepository;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class HomeController {
  private final HomeService service;

  public HomeController(HomeService service) {
    this.service = service;
  }

  @GetMapping("/api/public/home")
  public ResponseEntity<Map<String, Object>> published() {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.maxAge(java.time.Duration.ofSeconds(30)).cachePublic())
        .body(service.published());
  }

  @GetMapping({"/api/admin/home/rascunho", "/api/admin/home/previa"})
  public Map<String, Object> draft() {
    return service.draft();
  }

  @PutMapping("/api/admin/home/rascunho")
  public Map<String, Object> save(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody HomeDtos.Draft b) {
    return service.save(a, b);
  }

  @PostMapping("/api/admin/home/publicar")
  public Map<String, Object> publish(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody HomeDtos.Publish b) {
    return service.publish(a, b);
  }

  @GetMapping("/api/admin/home/versoes")
  public SqlRepository.Page history(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.history(page, size);
  }

  @GetMapping("/api/admin/home/versoes/{id}")
  public Map<String, Object> version(@PathVariable UUID id) {
    return service.view(id);
  }

  @PostMapping("/api/admin/home/versoes/{id}/restaurar")
  public Map<String, Object> restore(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody HomeDtos.Restore b) {
    return service.restore(a, id, b.revisaoRascunho());
  }
}
