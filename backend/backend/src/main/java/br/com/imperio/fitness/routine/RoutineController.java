package br.com.imperio.fitness.routine;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.BusinessClock;
import br.com.imperio.fitness.student.StudentService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me/rotina")
public class RoutineController {
  private final RoutineService service;
  private final StudentService students;
  private final BusinessClock clock;

  public RoutineController(RoutineService service, StudentService students, BusinessClock clock) {
    this.service = service;
    this.students = students;
    this.clock = clock;
  }

  @GetMapping
  public Map<String, Object> get(
      @AuthenticationPrincipal Actor a, @RequestParam(required = false) LocalDate data) {
    return service.get(students.student(a), data == null ? clock.today() : data);
  }

  @PutMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void save(@AuthenticationPrincipal Actor a, @Valid @RequestBody RoutineDtos.Days b) {
    service.save(a, students.student(a), b);
  }

  @PostMapping("/excecoes")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void exception(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody RoutineDtos.ExceptionDays b) {
    service.exception(a, students.student(a), b);
  }
}
