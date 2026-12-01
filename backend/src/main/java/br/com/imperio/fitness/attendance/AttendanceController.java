package br.com.imperio.fitness.attendance;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.BusinessClock;
import br.com.imperio.fitness.student.StudentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class AttendanceController {
  public record Adjustment(
      @NotNull UUID alunoId,
      @NotNull Instant ocorridoEm,
      boolean permitido,
      @NotBlank @Size(max = 160) String eventoExternoId,
      @NotBlank @Size(max = 500) String motivo) {}

  private final AttendanceService service;
  private final StudentService students;
  private final BusinessClock clock;

  public AttendanceController(
      AttendanceService service, StudentService students, BusinessClock clock) {
    this.service = service;
    this.students = students;
    this.clock = clock;
  }

  @GetMapping("/api/me/frequencia")
  public Map<String, Object> history(
      @AuthenticationPrincipal Actor a,
      @RequestParam(required = false) LocalDate inicio,
      @RequestParam(required = false) LocalDate fim,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.history(
        students.student(a),
        inicio == null ? clock.today().withDayOfMonth(1) : inicio,
        fim == null ? clock.today() : fim,
        page,
        size);
  }

  @PostMapping("/api/admin/frequencia/ajustes")
  public Map<String, UUID> adjustment(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody Adjustment b) {
    return Map.of("id", service.adjustment(a, b));
  }
}
