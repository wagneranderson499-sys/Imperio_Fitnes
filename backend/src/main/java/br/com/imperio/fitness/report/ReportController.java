package br.com.imperio.fitness.report;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.ApiException;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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

  /** Quem está no painel é a dona? O painel usa para mostrar ou esconder valores em dinheiro. */
  @GetMapping("/api/admin/eu")
  public Map<String, Object> me(@AuthenticationPrincipal Actor a) {
    return Map.of("dono", service.isOwner(a.id()));
  }

  /** Página Vendas. Só a conta da dona da academia. */
  @GetMapping("/api/admin/vendas/resumo")
  public Map<String, Object> sales(
      @AuthenticationPrincipal Actor a, @RequestParam(defaultValue = "12") int meses) {
    if (!service.isOwner(a.id()))
      throw new ApiException(403, "Só a dona da academia pode ver as vendas.");
    return service.sales(meses);
  }

  /** Vendas pelo link do celular da dona. A chave vem no cabeçalho, nunca no endereço. */
  @GetMapping("/api/public/vendas")
  public Map<String, Object> salesByLink(
      @RequestHeader(value = "X-Vendas-Chave", required = false) String key) {
    return service
        .salesByKey(key)
        .orElseThrow(() -> new ApiException(401, "Link de vendas inválido ou desativado."));
  }
}
