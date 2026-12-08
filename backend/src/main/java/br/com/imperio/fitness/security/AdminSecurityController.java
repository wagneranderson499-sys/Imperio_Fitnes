package br.com.imperio.fitness.security;

import java.util.Map;
import org.springframework.web.bind.annotation.*;

/** Atividade suspeita para o painel do admin (só ADMIN, pela regra de /api/admin/**). */
@RestController
@RequestMapping("/api/admin/seguranca")
public class AdminSecurityController {
  private final SecurityEvents events;

  public AdminSecurityController(SecurityEvents events) {
    this.events = events;
  }

  @GetMapping("/eventos")
  public Map<String, Object> recent(@RequestParam(defaultValue = "24") int horas) {
    return events.recent(horas);
  }
}
