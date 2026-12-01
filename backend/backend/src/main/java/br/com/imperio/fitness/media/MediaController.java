package br.com.imperio.fitness.media;

import br.com.imperio.fitness.security.Actor;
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
    return response(service.file(id, false, false));
  }

  @GetMapping("/api/admin/midias/{id}")
  public ResponseEntity<Resource> adminFile(@PathVariable UUID id) {
    return response(service.file(id, true, false));
  }

  @GetMapping("/api/me/midias/{id}")
  public ResponseEntity<Resource> studentFile(@PathVariable UUID id) {
    return response(service.file(id, false, true));
  }

  private ResponseEntity<Resource> response(MediaService.FileData file) {
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(file.mime()))
        .contentLength(file.size())
        .header("X-Content-Type-Options", "nosniff")
        .cacheControl(CacheControl.noStore())
        .body(new FileSystemResource(file.path()));
  }
}
