package br.com.imperio.fitness.student;

import br.com.imperio.fitness.identity.*;
import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.SqlRepository;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class StudentController {
  private static final org.slf4j.Logger log =
      org.slf4j.LoggerFactory.getLogger(StudentController.class);
  private final StudentService service;
  private final ProfilePhotoService photos;
  private final AuthService auth;
  private final br.com.imperio.fitness.commercial.CommercialService commercial;

  public StudentController(
      StudentService service,
      AuthService auth,
      br.com.imperio.fitness.commercial.CommercialService commercial,
      ProfilePhotoService photos) {
    this.service = service;
    this.photos = photos;
    this.auth = auth;
    this.commercial = commercial;
  }

  @GetMapping("/api/me/consentimentos")
  public SqlRepository.Page consents(
      @AuthenticationPrincipal Actor a,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return service.consents(a, page, size);
  }

  @GetMapping("/api/me")
  public Map<String, Object> me(@AuthenticationPrincipal Actor actor) {
    return service.get(service.student(actor));
  }

  @PatchMapping("/api/me")
  public Map<String, Object> update(
      @AuthenticationPrincipal Actor actor, @Valid @RequestBody StudentDtos.Profile body) {
    return service.update(actor, body);
  }

  /** Foto de perfil: o aluno envia (PNG ou JPEG até 5 MiB), vê e apaga a própria foto. */
  @PutMapping(value = "/api/me/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void savePhoto(
      @AuthenticationPrincipal Actor actor,
      @RequestParam("arquivo") org.springframework.web.multipart.MultipartFile arquivo) {
    photos.save(actor, arquivo);
  }

  public record FotoBase64(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 7500000) String conteudo) {}

  @PutMapping(value = "/api/me/foto", consumes = MediaType.APPLICATION_JSON_VALUE)
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void savePhotoBase64(@AuthenticationPrincipal Actor actor, @Valid @RequestBody FotoBase64 body) {
    photos.saveBase64(actor, body.conteudo());
  }

  @GetMapping("/api/admin/alunos/{id}/foto")
  public ResponseEntity<byte[]> studentPhoto(@PathVariable UUID id) {
    return photos
        .forStudent(id)
        .map(
            b ->
                ResponseEntity.ok()
                    .contentType(MediaType.IMAGE_JPEG)
                    .cacheControl(CacheControl.noCache().cachePrivate())
                    .body(b))
        .orElseGet(() -> ResponseEntity.notFound().build());
  }

  @GetMapping("/api/me/foto")
  public ResponseEntity<byte[]> photo(@AuthenticationPrincipal Actor actor) {
    return photos
        .get(actor)
        .map(
            b ->
                ResponseEntity.ok()
                    .contentType(MediaType.IMAGE_JPEG)
                    .cacheControl(CacheControl.noCache().cachePrivate())
                    .body(b))
        .orElseGet(() -> ResponseEntity.notFound().build());
  }

  @DeleteMapping("/api/me/foto")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deletePhoto(@AuthenticationPrincipal Actor actor) {
    photos.delete(actor);
  }

  @GetMapping("/api/me/dashboard")
  public Map<String, Object> dashboard(@AuthenticationPrincipal Actor actor) {
    return service.dashboard(service.student(actor));
  }

  @PostMapping("/api/me/consentimentos")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void consent(
      @AuthenticationPrincipal Actor actor, @Valid @RequestBody StudentDtos.Consent body) {
    service.consent(actor, body);
  }

  @GetMapping("/api/admin/dashboard")
  public Map<String, Object> adminDashboard() {
    return service.adminDashboard();
  }

  @GetMapping("/api/admin/alunos")
  public SqlRepository.Page list(
      @RequestParam(defaultValue = "") String busca,
      @RequestParam(required = false) Boolean ativo,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size,
      @RequestParam(defaultValue = "nome") String sort) {
    return service.list(busca, ativo, page, size, sort);
  }

  @GetMapping("/api/admin/alunos/{id}")
  public Map<String, Object> details(@PathVariable UUID id) {
    return service.get(id);
  }

  @PostMapping("/api/admin/alunos")
  @ResponseStatus(HttpStatus.CREATED)
  public ResponseEntity<Map<String, UUID>> invite(
      @AuthenticationPrincipal Actor actor, @Valid @RequestBody AuthDtos.Invite body) {
    UUID id = auth.invite(body, actor.id());
    // O plano escolhido no cadastro já vale: contrato aguardando pagamento, mensalidade hoje.
    try {
      commercial.adminPlan(
          actor,
          id,
          new br.com.imperio.fitness.commercial.CommercialDtos.AdminPlan(
              body.planoId(), null, null));
    } catch (br.com.imperio.fitness.shared.ApiException e) {
      // O aluno fica com a matrícula pendente; a academia define o plano pelo botão Plano.
      log.warn("event=cadastro_admin_sem_plano aluno={} motivo={}", id, e.getMessage());
    }
    return ResponseEntity.created(java.net.URI.create("/api/admin/alunos/" + id))
        .body(Map.of("id", id));
  }

  @PatchMapping("/api/admin/alunos/{id}")
  public Map<String, Object> updateAdmin(
      @AuthenticationPrincipal Actor actor,
      @PathVariable UUID id,
      @Valid @RequestBody StudentDtos.AdminProfile body) {
    return service.updateAdmin(actor, id, body);
  }
}
