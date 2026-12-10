package br.com.imperio.fitness.student;

import br.com.imperio.fitness.media.ImageLimit;
import br.com.imperio.fitness.media.MediaService;
import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.ApiException;
import br.com.imperio.fitness.shared.SqlRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** Foto de perfil do aluno: recortada no centro em quadrado e reduzida para 512 px. */
@Service
public class ProfilePhotoService {
  public static final int SIZE = 512;
  private final SqlRepository sql;

  public ProfilePhotoService(SqlRepository sql) {
    this.sql = sql;
  }

  /** Envio do site (formulário com arquivo). */
  public void save(Actor actor, MultipartFile file) {
    store(actor.id(), MediaService.validate(file).bytes());
  }

  /** Envio do app: a foto vem em base64 dentro do JSON (o fetch do app não manda arquivo). */
  public void saveBase64(Actor actor, String base64) {
    String clean = base64 == null ? "" : base64.replaceFirst("^data:image/[a-z]+;base64,", "").trim();
    byte[] raw;
    try {
      raw = Base64.getMimeDecoder().decode(clean);
    } catch (IllegalArgumentException e) {
      throw new ApiException(400, "Foto inválida.");
    }
    store(actor.id(), checkRaw(raw));
  }

  /** Só JPEG ou PNG, até 5 MiB e 6000 px de lado (as mesmas regras das fotos de exercício). */
  static byte[] checkRaw(byte[] raw) {
    if (raw.length == 0 || raw.length > 5242880)
      throw new ApiException(413, "Foto vazia ou maior que 5 MiB.");
    boolean jpeg = raw.length > 3 && (raw[0] & 0xff) == 0xff && (raw[1] & 0xff) == 0xd8;
    boolean png = raw.length > 8 && (raw[0] & 0xff) == 0x89 && raw[1] == 'P' && raw[2] == 'N' && raw[3] == 'G';
    if (!jpeg && !png) throw new ApiException(415, "A foto precisa ser JPEG ou PNG.");
    return raw;
  }

  private void store(UUID userId, byte[] imageBytes) {
    byte[] bytes;
    try (var in = ImageIO.createImageInputStream(new ByteArrayInputStream(imageBytes))) {
      var readers = ImageIO.getImageReaders(in);
      if (!readers.hasNext()) throw new ApiException(415, "Imagem inválida.");
      var reader = readers.next();
      try {
        reader.setInput(in, true, true);
        int w = reader.getWidth(0), h = reader.getHeight(0);
        if (w <= 0 || h <= 0 || w > 6000 || h > 6000 || (long) w * h > 24000000)
          throw new ApiException(400, "A foto passa de 6000 px ou 24 megapixels.");
        bytes = ImageLimit.jpeg(square(reader.read(0)), 0.85f);
      } finally {
        reader.dispose();
      }
    } catch (IOException e) {
      throw new ApiException(415, "Imagem inválida.");
    }
    sql.update(
        "INSERT INTO usuario_foto(usuario_id,dados,atualizada_em) VALUES(?,?,now())"
            + " ON CONFLICT (usuario_id) DO UPDATE SET dados=EXCLUDED.dados,atualizada_em=now()",
        userId,
        bytes);
  }

  public Optional<byte[]> get(Actor actor) {
    return sql.optional("SELECT dados FROM usuario_foto WHERE usuario_id=?", actor.id())
        .map(r -> (byte[]) r.get("dados"));
  }

  /** Foto de um aluno para o painel (pelo id do aluno, não do usuário). */
  public Optional<byte[]> forStudent(UUID alunoId) {
    return sql.optional(
            "SELECT f.dados FROM usuario_foto f JOIN aluno a ON a.usuario_id=f.usuario_id WHERE a.id=?",
            alunoId)
        .map(r -> (byte[]) r.get("dados"));
  }

  public void delete(Actor actor) {
    sql.update("DELETE FROM usuario_foto WHERE usuario_id=?", actor.id());
  }

  /** Recorte central quadrado, sem transparência (fundo branco), no máximo SIZE x SIZE. */
  static BufferedImage square(BufferedImage src) {
    int side = Math.min(src.getWidth(), src.getHeight());
    int x = (src.getWidth() - side) / 2, y = (src.getHeight() - side) / 2;
    var out = new BufferedImage(side, side, BufferedImage.TYPE_INT_RGB);
    var g = out.createGraphics();
    try {
      g.setColor(java.awt.Color.WHITE);
      g.fillRect(0, 0, side, side);
      g.drawImage(src.getSubimage(x, y, side, side), 0, 0, null);
    } finally {
      g.dispose();
    }
    return ImageLimit.limit(out, SIZE, false);
  }
}
