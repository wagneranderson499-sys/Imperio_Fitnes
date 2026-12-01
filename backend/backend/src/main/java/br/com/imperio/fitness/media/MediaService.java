package br.com.imperio.fitness.media;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.io.*;
import java.nio.file.*;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import org.springframework.web.multipart.MultipartFile;

@Service
public class MediaService {
  private final SqlRepository sql;
  private final AuditService audit;
  private final Path root;

  public MediaService(
      SqlRepository sql, AuditService audit, @Value("${app.media-dir}") String directory) {
    this.sql = sql;
    this.audit = audit;
    this.root = Path.of(directory).toAbsolutePath().normalize();
  }

  public record ValidImage(byte[] bytes, String mime, String extension, int width, int height) {}

  public record FileData(Path path, String mime, long size) {}

  public static ValidImage validate(MultipartFile file) {
    if (file.isEmpty() || file.getSize() > 5242880)
      throw new ApiException(413, "Imagem vazia ou maior que 5 MiB.");
    String name =
        Optional.ofNullable(file.getOriginalFilename()).orElse("").toLowerCase(Locale.ROOT);
    String declared = file.getContentType();
    try (var stream = ImageIO.createImageInputStream(file.getInputStream())) {
      var readers = ImageIO.getImageReaders(stream);
      if (!readers.hasNext()) throw new ApiException(415, "Imagem inválida.");
      var reader = readers.next();
      try {
        reader.setInput(stream, true, true);
        String format = reader.getFormatName().toLowerCase(Locale.ROOT);
        boolean png = format.equals("png");
        boolean jpeg = format.equals("jpeg") || format.equals("jpg");
        if (!(png && name.endsWith(".png") && "image/png".equals(declared))
            && !(jpeg
                && (name.endsWith(".jpg") || name.endsWith(".jpeg"))
                && "image/jpeg".equals(declared)))
          throw new ApiException(
              415, "Extensão, conteúdo e MIME devem ser PNG ou JPEG correspondentes.");
        int width = reader.getWidth(0), height = reader.getHeight(0);
        require(
            width > 0
                && height > 0
                && width <= 6000
                && height <= 6000
                && (long) width * height <= 24000000,
            "Dimensões excedem 6000px ou 24 megapixels.");
        var image = reader.read(0);
        var output = new ByteArrayOutputStream();
        if (!ImageIO.write(image, png ? "png" : "jpg", output))
          throw new ApiException(415, "Formato não suportado.");
        byte[] canonical = output.toByteArray();
        if (canonical.length > 5242880)
          throw new ApiException(413, "Imagem processada excede 5 MiB.");
        return new ValidImage(
            canonical, png ? "image/png" : "image/jpeg", png ? ".png" : ".jpg", width, height);
      } finally {
        reader.dispose();
      }
    } catch (IOException ex) {
      throw new ApiException(415, "Imagem corrompida.");
    }
  }

  @Transactional
  public Map<String, Object> upload(Actor actor, MultipartFile file, String alt) {
    require(
        alt != null && !alt.isBlank() && alt.length() <= 200,
        "Descrição alternativa obrigatória, até 200 caracteres.");
    var image = validate(file);
    UUID id = UUID.randomUUID();
    String key = id + image.extension();
    Path path = root.resolve(key);
    try {
      Files.createDirectories(root);
      if (Files.isSymbolicLink(root)) throw new IOException("Symlink root");
      Files.write(path, image.bytes(), StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
      Files.setPosixFilePermissions(path, PosixFilePermissions.fromString("rw-------"));
    } catch (IOException ex) {
      throw new ApiException(503, "Armazenamento indisponível.");
    }
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int status) {
            if (status != STATUS_COMMITTED) {
              try {
                Files.deleteIfExists(path);
              } catch (IOException ex) {
                org.slf4j.LoggerFactory.getLogger(MediaService.class)
                    .error("event=media_cleanup_failed id={}", id);
              }
            }
          }
        });
    sql.update(
        "INSERT INTO arquivo_midia(id,chave_storage,tipo_mime,tamanho_bytes,largura,altura,alt_text,enviado_por) VALUES(?,?,?,?,?,?,?,?)",
        id,
        key,
        image.mime(),
        image.bytes().length,
        image.width(),
        image.height(),
        alt,
        actor.id());
    audit.record(
        actor.id(),
        "arquivo_midia",
        id,
        "UPLOAD",
        null,
        Map.of("bytes", image.bytes().length, "mime", image.mime()));
    return Map.of(
        "id",
        id,
        "url",
        "/api/public/midias/" + id,
        "previewUrl",
        "/api/admin/midias/" + id,
        "largura",
        image.width(),
        "altura",
        image.height());
  }

  public FileData file(UUID id, boolean admin, boolean student) {
    if (!admin) {
      long references =
          student ? sql.count("SELECT count(*) FROM exercicio WHERE midia_id=? AND ativo", id) : 0;
      references +=
          sql.count(
              """
          SELECT count(*) FROM versao_home v WHERE v.publicada_em IS NOT NULL AND (
          EXISTS(SELECT 1 FROM banner_home b WHERE b.versao_id=v.id AND b.imagem_id=? AND b.ativo)
          OR EXISTS(SELECT 1 FROM secao_home s WHERE s.versao_id=v.id AND s.imagem_id=?)
          OR EXISTS(SELECT 1 FROM galeria_item g WHERE g.versao_id=v.id AND g.arquivo_id=? AND g.ativo))
          """,
              id,
              id,
              id);
      if (references == 0) throw new ApiException(404, "Arquivo não encontrado.");
    }
    var media =
        sql.one("SELECT chave_storage,tipo_mime,tamanho_bytes FROM arquivo_midia WHERE id=?", id);
    String key = (String) media.get("chaveStorage");
    require(key.matches("[a-f0-9-]{36}\\.(png|jpg)"), "Referência inválida.");
    Path path = root.resolve(key).normalize();
    if (!path.startsWith(root)
        || Files.isSymbolicLink(path)
        || !Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS))
      throw new ApiException(404, "Arquivo não encontrado.");
    return new FileData(
        path, (String) media.get("tipoMime"), ((Number) media.get("tamanhoBytes")).longValue());
  }
}
