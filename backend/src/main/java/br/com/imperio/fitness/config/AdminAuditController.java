package br.com.imperio.fitness.config;

import br.com.imperio.fitness.shared.SqlRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/auditoria")
public class AdminAuditController {
  private final SqlRepository sql;

  public AdminAuditController(SqlRepository sql) {
    this.sql = sql;
  }

  @GetMapping
  public SqlRepository.Page list(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return sql.page("SELECT * FROM auditoria ORDER BY ocorrido_em DESC,id", page, size);
  }
}
