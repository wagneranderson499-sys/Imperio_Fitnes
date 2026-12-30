package br.com.imperio.fitness.report;

import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReportController {
  private final ReportService service;

  public ReportController(ReportService service) {
    this.service = service;
  }

  /** Resumo para o painel: meses, a vencer, alunos sumidos e aniversariantes. Só administrador. */
  @GetMapping("/api/admin/relatorios/resumo")
  public Map<String, Object> summary(@RequestParam(defaultValue = "6") int meses) {
    return service.summary(meses);
  }
}
