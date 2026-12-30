package br.com.imperio.fitness.commercial;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.SqlRepository;
import br.com.imperio.fitness.student.StudentService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class CommercialController {
  private final CommercialService service;
  private final StudentService students;
  private final PlanAccess access;
  private final OnlinePaymentService online;

  public CommercialController(
      CommercialService service,
      StudentService students,
      PlanAccess access,
      OnlinePaymentService online) {
    this.service = service;
    this.students = students;
    this.access = access;
    this.online = online;
  }

  /** Situação do plano do aluno: mensalidade em aberto, prazo de pagamento, bloqueio e pedidos. */
  @GetMapping("/api/me/plano")
  public Map<String, Object> myPlan(@AuthenticationPrincipal Actor a) {
    UUID student = students.student(a);
    online.reconcile(student);
    var summary = access.summary(student);
    summary.put("pagamentoOnline", online.enabled());
    return summary;
  }

  /** Troca de plano pelo aluno, liberada só quando o plano atual acabou. */
  @PostMapping("/api/me/plano/troca")
  public Map<String, Object> swap(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody CommercialDtos.Swap b) {
    UUID student = students.student(a);
    service.swap(a, student, b.planoId());
    return access.summary(student);
  }

  @GetMapping("/api/public/planos")
  public SqlRepository.Page publicPlans(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.plans(true, page, size);
  }

  @GetMapping("/api/admin/planos")
  public SqlRepository.Page plans(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.plans(false, page, size);
  }

  @PostMapping("/api/admin/planos")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Object> createPlan(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody CommercialDtos.Plan b) {
    return service.savePlan(a, null, b);
  }

  @PutMapping("/api/admin/planos/{id}")
  public Map<String, Object> updatePlan(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody CommercialDtos.Plan b) {
    return service.savePlan(a, id, b);
  }

  @DeleteMapping("/api/admin/planos/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deletePlan(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    service.archivePlan(a, id);
  }

  @PostMapping("/api/me/matriculas")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, UUID> enroll(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody CommercialDtos.Enrollment b) {
    return Map.of("id", service.enroll(students.student(a), b.planoId()));
  }

  @GetMapping("/api/me/matriculas")
  public SqlRepository.Page myEnrollments(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.enrollments(students.student(a), "TODOS", page, size);
  }

  @GetMapping("/api/admin/matriculas")
  public SqlRepository.Page enrollments(
      @RequestParam(defaultValue = "TODOS") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.enrollments(null, status, page, size);
  }

  @PostMapping("/api/admin/matriculas/{id}/decisao")
  public Map<String, Object> decide(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody CommercialDtos.Decision b) {
    return service.decideEnrollment(a, id, b);
  }

  @GetMapping("/api/me/contratos")
  public SqlRepository.Page myContracts(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.contracts(students.student(a), page, size);
  }

  @GetMapping("/api/admin/contratos")
  public SqlRepository.Page contracts(
      @RequestParam(required = false) UUID alunoId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.contracts(alunoId, page, size);
  }

  @PostMapping("/api/admin/alunos/{id}/plano")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void adminPlan(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody CommercialDtos.AdminPlan b) {
    service.adminPlan(a, id, b);
  }

  @PatchMapping("/api/admin/contratos/{id}/status")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void status(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody CommercialDtos.ContractStatus b) {
    service.status(a, id, b);
  }

  @GetMapping("/api/me/cobrancas")
  public SqlRepository.Page myCharges(
      @AuthenticationPrincipal Actor a,
      @RequestParam(required = false) java.time.LocalDate inicio,
      @RequestParam(required = false) java.time.LocalDate fim,
      @RequestParam(defaultValue = "TODOS") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.charges(students.student(a), page, size, inicio, fim, status);
  }

  @GetMapping("/api/admin/cobrancas")
  public SqlRepository.Page charges(
      @RequestParam(required = false) UUID alunoId,
      @RequestParam(required = false) java.time.LocalDate inicio,
      @RequestParam(required = false) java.time.LocalDate fim,
      @RequestParam(defaultValue = "TODOS") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    online.reconcile(alunoId);
    return service.charges(alunoId, page, size, inicio, fim, status);
  }

  @PostMapping("/api/admin/cobrancas")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, UUID> charge(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody CommercialDtos.Charge b) {
    return Map.of("id", service.charge(a, b));
  }

  @PostMapping("/api/admin/cobrancas/{id}/desconto")
  public Map<String, Object> discount(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody CommercialDtos.Discount b) {
    return service.discount(a, id, b);
  }

  @GetMapping("/api/me/pagamentos")
  public SqlRepository.Page myPayments(
      @AuthenticationPrincipal Actor a,
      @RequestParam(required = false) java.time.LocalDate inicio,
      @RequestParam(required = false) java.time.LocalDate fim,
      @RequestParam(defaultValue = "TODOS") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.payments(students.student(a), page, size, inicio, fim, status);
  }

  @PostMapping("/api/admin/pagamentos/{id}/estorno")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void reverse(@AuthenticationPrincipal Actor actor, @PathVariable UUID id) {
    service.reversePayment(actor, id);
  }

  @GetMapping("/api/admin/pagamentos")
  public SqlRepository.Page payments(
      @RequestParam(required = false) UUID alunoId,
      @RequestParam(required = false) java.time.LocalDate inicio,
      @RequestParam(required = false) java.time.LocalDate fim,
      @RequestParam(defaultValue = "TODOS") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.payments(alunoId, page, size, inicio, fim, status);
  }

  @PostMapping("/api/admin/pagamentos")
  public Map<String, Object> pay(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody CommercialDtos.Payment b) {
    return service.pay(a, b);
  }

  @PostMapping("/api/me/solicitacoes")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, UUID> request(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody CommercialDtos.Request b) {
    return Map.of("id", service.request(students.student(a), b));
  }

  @GetMapping("/api/me/solicitacoes")
  public SqlRepository.Page myRequests(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.requests(students.student(a), page, size);
  }

  @GetMapping("/api/admin/solicitacoes")
  public SqlRepository.Page requests(
      @RequestParam(required = false) UUID alunoId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.requests(alunoId, page, size);
  }

  @PostMapping("/api/admin/solicitacoes/{id}/decisao")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void decideRequest(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody CommercialDtos.RequestDecision b) {
    service.decideRequest(a, id, b);
  }
}
