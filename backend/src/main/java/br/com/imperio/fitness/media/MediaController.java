package br.com.imperio.fitness.media;

import br.com.imperio.fitness.security.Actor;
import java.time.Duration;
import java.util.*;
import org.springframework.core.io.*;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class MediaController {
  private final MediaService service;

  public MediaController(MediaService service) {
    this.service = service;
  }

  @PostMapping(value = "/api/admin/uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Object> upload(
      @AuthenticationPrincipal Actor actor,
      @RequestPart("file") MultipartFile file,
      @RequestParam String alt) {
    return service.upload(actor, file, alt);
  }

  @GetMapping("/api/public/midias/{id}")
  public ResponseEntity<Resource> publicFile(@PathVariable UUID id) {
    return response(service.file(id, false, false), true);
  }

  @GetMapping("/api/admin/midias/{id}")
  public ResponseEntity<Resource> adminFile(@PathVariable UUID id) {
    return response(service.file(id, true, false), false);
  }

  @GetMapping("/api/me/midias/{id}")
  public ResponseEntity<Resource> studentFile(@PathVariable UUID id) {
    return response(service.file(id, false, true), false);
  }

  // O conteúdo de um id nunca muda, então o navegador pode guardar a imagem por 30 dias.
  private ResponseEntity<Resource> response(MediaService.FileData file, boolean publico) {
    var cache = CacheControl.maxAge(Duration.ofDays(30));
    Resource body =
        file.bytes() != null
            ? new ByteArrayResource(file.bytes())
            : new FileSystemResource(file.path());
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(file.mime()))
        .contentLength(file.bytes() != null ? file.bytes().length : file.size())
        .header("X-Content-Type-Options", "nosniff")
        .cacheControl(publico ? cache.cachePublic() : cache.cachePrivate())
        .body(body);
  }
}
