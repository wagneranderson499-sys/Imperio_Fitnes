package br.com.imperio.fitness.training;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.SqlRepository;
import br.com.imperio.fitness.student.StudentService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class TrainingController {
  private final TrainingService service;
  private final StudentService students;

  public TrainingController(TrainingService service, StudentService students) {
    this.service = service;
    this.students = students;
  }

  @PutMapping("/api/me/treinos/{id}")
  public Map<String, Object> edit(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody TrainingDtos.SheetEdit b) {
    return service.editSheet(a, students.student(a), id, b);
  }

  @GetMapping({"/api/me/exercicios", "/api/admin/exercicios"})
  public SqlRepository.Page exercises(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.exercises(page, size);
  }

  @PostMapping("/api/admin/exercicios")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Object> exercise(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody TrainingDtos.Exercise b) {
    return service.exercise(a, null, b);
  }

  @PutMapping("/api/admin/exercicios/{id}")
  public Map<String, Object> editExercise(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody TrainingDtos.Exercise b) {
    return service.exercise(a, id, b);
  }

  @GetMapping("/api/me/modelos")
  public SqlRepository.Page models(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.studentTemplates(students.student(a), page, size);
  }

  @GetMapping("/api/me/treinos/semana")
  public Map<String, Object> week(@AuthenticationPrincipal Actor a) {
    return service.week(students.student(a));
  }

  @PostMapping("/api/me/treinos/realizados")
  public Map<String, Object> done(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody TrainingDtos.Done b) {
    return service.complete(students.student(a), b);
  }

  @GetMapping("/api/admin/modelos")
  public SqlRepository.Page adminModels(
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
    return service.templates(true, page, size);
  }

  @GetMapping("/api/me/modelos/{id}")
  public Map<String, Object> model(@PathVariable UUID id) {
    return service.template(id, false);
  }

  @GetMapping("/api/admin/modelos/{id}")
  public Map<String, Object> adminModel(@PathVariable UUID id) {
    return service.template(id, true);
  }

  @PostMapping("/api/admin/modelos")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Object> createModel(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody TrainingDtos.Template b) {
    return service.saveTemplate(a, null, b);
  }

  @PutMapping("/api/admin/modelos/{id}")
  public Map<String, Object> updateModel(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody TrainingDtos.Template b) {
    return service.saveTemplate(a, id, b);
  }

  @DeleteMapping("/api/admin/modelos/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void archive(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    service.archive(a, id);
  }

  @GetMapping("/api/me/treinos")
  public SqlRepository.Page sheets(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.sheets(students.student(a), page, size);
  }

  @GetMapping("/api/me/treinos/{id}")
  public Map<String, Object> sheet(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    return service.sheet(students.student(a), id);
  }

  @GetMapping("/api/admin/treinos")
  public SqlRepository.Page adminSheets(
      @RequestParam(required = false) UUID alunoId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.sheets(alunoId, page, size);
  }

  @GetMapping("/api/admin/treinos/{id}")
  public Map<String, Object> adminSheet(@PathVariable UUID id) {
    return service.sheet(null, id);
  }

  /** O treino do aluno é definido pela academia (Gestão de treinos); o aluno não troca sozinho. */
  @PostMapping("/api/me/treinos")
  public Map<String, Object> create(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody TrainingDtos.Sheet b) {
    throw new br.com.imperio.fitness.shared.ApiException(
        403, "O seu treino é definido pela academia. Para mudar, fale com o instrutor ou a recepção.");
  }

  @PostMapping("/api/admin/treinos/atribuicoes")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Object> assign(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody TrainingDtos.Assignment b) {
    return service.createSheet(
        a, b.alunoId(), new TrainingDtos.Sheet(b.nome(), b.modeloId(), List.of()), true);
  }

  @PatchMapping("/api/me/treinos/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void rename(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody TrainingDtos.Rename b) {
    service.rename(a, students.student(a), id, b);
  }

  @PostMapping("/api/me/treinos/{id}/aprovacao")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void submit(@AuthenticationPrincipal Actor a, @PathVariable UUID id) {
    service.submit(students.student(a), id);
  }

  @PostMapping("/api/admin/treinos/{id}/decisao")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void review(
      @AuthenticationPrincipal Actor a,
      @PathVariable UUID id,
      @Valid @RequestBody TrainingDtos.Review b) {
    service.review(a, id, b);
  }

  @PostMapping("/api/me/cargas")
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, UUID> load(
      @AuthenticationPrincipal Actor a, @Valid @RequestBody TrainingDtos.Load b) {
    return Map.of("id", service.load(students.student(a), b));
  }

  @GetMapping("/api/me/cargas")
  public SqlRepository.Page loads(
      @AuthenticationPrincipal Actor a,
      @RequestParam(required = false) UUID fichaExercicioId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.loads(students.student(a), fichaExercicioId, page, size);
  }
}
