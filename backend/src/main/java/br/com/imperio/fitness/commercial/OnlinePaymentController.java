package br.com.imperio.fitness.commercial;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.security.ClientIp;
import br.com.imperio.fitness.security.RateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import br.com.imperio.fitness.student.StudentService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.MissingNode;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Pagamento da mensalidade pelo aluno (PIX e cartão no Mercado Pago) e o aviso do Mercado Pago. */
@RestController
public class OnlinePaymentController {
  private final OnlinePaymentService service;
  private final StudentService students;
  private final ObjectMapper json;
  private final RateLimiter limiter;

  public OnlinePaymentController(
      OnlinePaymentService service,
      StudentService students,
      ObjectMapper json,
      RateLimiter limiter) {
    this.service = service;
    this.students = students;
    this.json = json;
    this.limiter = limiter;
  }

  @PostMapping("/api/me/mensalidades/{id}/pix")
  public Map<String, Object> pix(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    // Cada pedido abre uma cobrança no Mercado Pago; ninguém precisa de mais que isso.
    limiter.check("pagamento:" + a.id(), 15, 15);
    return service.pix(students.student(a), id);
  }

  @PostMapping("/api/me/mensalidades/{id}/cartao")
  public Map<String, Object> card(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    limiter.check("pagamento:" + a.id(), 15, 15);
    return service.card(students.student(a), id);
  }

  @GetMapping("/api/me/mensalidades/{id}/pagamento")
  public Map<String, Object> status(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @RequestParam(required = false) String paymentId) {
    return service.status(students.student(a), id, paymentId);
  }

  /** Aviso (webhook) do Mercado Pago. Sempre confere o pagamento na API antes de registrar. */
  @PostMapping("/api/public/mercadopago/webhook")
  public ResponseEntity<Void> webhook(
      @RequestParam Map<String, String> query,
      @RequestBody(required = false) String body,
      @RequestHeader(value = "x-signature", required = false) String signature,
      @RequestHeader(value = "x-request-id", required = false) String requestId,
      HttpServletRequest request) {
    // Rota pública que consulta a API do Mercado Pago: limite por IP contra abuso.
    limiter.check("webhook:ip:" + ClientIp.of(request), 300, 15);
    JsonNode parsed = MissingNode.getInstance();
    if (body != null && !body.isBlank()) {
      try {
        parsed = json.readTree(body);
      } catch (Exception e) {
        parsed = MissingNode.getInstance();
      }
    }
    service.webhook(query, parsed, signature, requestId);
    return ResponseEntity.ok().build();
  }
}
