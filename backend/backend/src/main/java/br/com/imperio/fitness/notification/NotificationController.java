package br.com.imperio.fitness.notification;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.SqlRepository;
import br.com.imperio.fitness.student.StudentService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class NotificationController {
  private final NotificationService service;
  private final StudentService students;

  public NotificationController(NotificationService service, StudentService students) {
    this.service = service;
    this.students = students;
  }

  @GetMapping("/api/me/notificacoes/entregas")
  public SqlRepository.Page personalHistory(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.personalHistory(students.student(a), page, size);
  }

  @GetMapping("/api/me/preferencias")
  public List<Map<String, Object>> preferences(@AuthenticationPrincipal Actor a) {
    return service.preferences(students.student(a));
  }

  @PutMapping("/api/me/preferencias")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void preferences(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody NotificationDtos.Preferences b) {
    service.preferences(a, students.student(a), b);
  }

  @GetMapping("/api/me/notificacoes")
  public SqlRepository.Page mine(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.mine(students.student(a), page, size);
  }

  @PostMapping("/api/me/notificacoes/{id}/leitura")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void read(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    service.read(students.student(a), id);
  }

  @PostMapping("/api/admin/notificacoes")
  public Map<String, Object> create(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody NotificationDtos.Campaign b) {
    return service.campaign(a, b);
  }

  @PostMapping("/api/admin/notificacoes/processamento")
  public Map<String, Object> process(
      @AuthenticationPrincipal Actor a, @RequestParam(defaultValue = "50") int limite) {
    return service.process(a, limite);
  }

  @PostMapping("/api/admin/notificacoes/ausencias")
  public Map<String, Object> absences(
      @AuthenticationPrincipal Actor a, @RequestParam(defaultValue = "0") int page) {
    return service.absences(a, page);
  }

  @GetMapping("/api/admin/notificacoes")
  public SqlRepository.Page history(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.history(page, size);
  }

  @GetMapping("/api/admin/notificacoes/{id}/entregas")
  public SqlRepository.Page deliveries(
      @PathVariable UUID id,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.deliveries(id, page, size);
  }
}
