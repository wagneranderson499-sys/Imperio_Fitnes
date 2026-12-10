package br.com.imperio.fitness.student;

import br.com.imperio.fitness.media.ImageLimit;
import br.com.imperio.fitness.media.MediaService;
import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.ApiException;
import br.com.imperio.fitness.shared.SqlRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Optional;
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

  public void save(Actor actor, MultipartFile file) {
    var valid = MediaService.validate(file);
    byte[] bytes;
    try {
      BufferedImage image = ImageIO.read(new ByteArrayInputStream(valid.bytes()));
      if (image == null) throw new ApiException(415, "Imagem inválida.");
      bytes = ImageLimit.jpeg(square(image), 0.85f);
    } catch (IOException e) {
      throw new ApiException(415, "Imagem inválida.");
    }
    sql.update(
        "INSERT INTO usuario_foto(usuario_id,dados,atualizada_em) VALUES(?,?,now())"
            + " ON CONFLICT (usuario_id) DO UPDATE SET dados=EXCLUDED.dados,atualizada_em=now()",
        actor.id(),
        bytes);
  }

  public Optional<byte[]> get(Actor actor) {
    return sql.optional("SELECT dados FROM usuario_foto WHERE usuario_id=?", actor.id())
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
