package br.com.imperio.fitness.attendance;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.student.StudentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Cadastro do rosto para a catraca: o aluno envia pelo portal/app e a ponte leva ao leitor. */
@RestController
public class FaceController {
  public record Upload(@NotBlank @Size(max = 7_000_000) String foto, boolean consentimento) {}

  public record Result(@NotNull Long versao, boolean ok, @Size(max = 300) String erro) {}

  private final FaceService faces;
  private final GateService gate;
  private final StudentService students;

  public FaceController(FaceService faces, GateService gate, StudentService students) {
    this.faces = faces;
    this.gate = gate;
    this.students = students;
  }

  @GetMapping("/api/me/rosto")
  public Map<String, Object> mine(@AuthenticationPrincipal Actor a) {
    return faces.status(students.student(a));
  }

  @PutMapping("/api/me/rosto")
  public Map<String, Object> save(@AuthenticationPrincipal Actor a, @Valid @RequestBody Upload body) {
    return faces.save(students.student(a), body.foto(), body.consentimento());
  }

  /** O aluno apaga a foto do rosto (direito previsto na LGPD). Sai também do leitor. */
  @DeleteMapping("/api/me/rosto")
  public Map<String, Object> delete(@AuthenticationPrincipal Actor a) {
    faces.remove(students.student(a));
    return faces.status(students.student(a));
  }

  @GetMapping("/api/ponte/rostos/remover")
  public Map<String, Object> removals(
      @RequestHeader(value = GateController.TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = GateController.VERSION_HEADER, required = false) String version) {
    gate.authenticateBridge(token, version);
    return Map.of("ids", faces.removals(10));
  }

  @PostMapping("/api/ponte/rostos/remover/{idCatraca}")
  public Map<String, Object> removed(
      @RequestHeader(value = GateController.TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = GateController.VERSION_HEADER, required = false) String version,
      @PathVariable String idCatraca) {
    gate.authenticateBridge(token, version);
    return Map.of("gravado", faces.removed(idCatraca));
  }

  @GetMapping("/api/ponte/rostos")
  public Map<String, Object> pending(
      @RequestHeader(value = GateController.TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = GateController.VERSION_HEADER, required = false) String version) {
    gate.authenticateBridge(token, version);
    return Map.of("rostos", faces.pending(3));
  }

  @PostMapping("/api/ponte/rostos/{alunoId}")
  public Map<String, Object> result(
      @RequestHeader(value = GateController.TOKEN_HEADER, required = false) String token,
      @RequestHeader(value = GateController.VERSION_HEADER, required = false) String version,
      @PathVariable UUID alunoId,
      @Valid @RequestBody Result body) {
    gate.authenticateBridge(token, version);
    return Map.of("gravado", faces.result(alunoId, body.versao(), body.ok(), body.erro()));
  }
}
