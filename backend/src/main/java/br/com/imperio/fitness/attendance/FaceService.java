package br.com.imperio.fitness.attendance;

import br.com.imperio.fitness.media.ImageLimit;
import br.com.imperio.fitness.shared.ApiException;
import br.com.imperio.fitness.shared.SqlRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.text.Normalizer;
import java.util.*;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rosto do aluno para o leitor facial. O aluno tira a foto no portal ou no app, o servidor guarda
 * em JPEG no padrão do leitor (até 800 px e 150 KB) e a ponte da recepção leva até o leitor.
 */
@Service
public class FaceService {
  /** O leitor recomenda fotos de até 150 KB. */
  static final int MAX_BYTES = 150 * 1024;

  static final int MAX_SIDE = 800;
  static final int MIN_WIDTH = 240;
  static final int MIN_HEIGHT = 300;

  private final SqlRepository sql;

  public FaceService(SqlRepository sql) {
    this.sql = sql;
  }

  /** Situação do cadastro do rosto, para o portal e o app. */
  public Map<String, Object> status(UUID student) {
    var row =
        sql.optional(
            "SELECT status,erro,atualizado_em,enviado_em FROM rosto_catraca WHERE aluno_id=?",
            student);
    var out = new LinkedHashMap<String, Object>();
    out.put("cadastrado", row.isPresent());
    out.put("status", row.map(r -> r.get("status")).orElse(null));
    out.put("erro", row.map(r -> r.get("erro")).orElse(null));
    out.put("atualizadoEm", row.map(r -> r.get("atualizadoEm")).orElse(null));
    out.put("enviadoEm", row.map(r -> r.get("enviadoEm")).orElse(null));
    return out;
  }

  /** Grava (ou troca) a foto do rosto. Volta para a fila da ponte. */
  @Transactional
  public Map<String, Object> save(UUID student, String base64, boolean consent) {
    if (!consent)
      throw new ApiException(400, "Para cadastrar o rosto, confirme que concorda com o uso da foto na catraca.");
    byte[] jpeg = normalize(decode(base64));
    var id = sql.one("SELECT id_catraca FROM aluno WHERE id=?", student).get("idCatraca");
    if (id == null) sql.update("UPDATE aluno SET id_catraca=novo_id_catraca() WHERE id=?", student);
    sql.update(
        "INSERT INTO rosto_catraca(aluno_id,foto,status,versao,erro,consentimento_em,atualizado_em,enviado_em)"
            + " VALUES(?,?,'PENDENTE',1,NULL,now(),now(),NULL)"
            + " ON CONFLICT (aluno_id) DO UPDATE SET foto=EXCLUDED.foto,status='PENDENTE',"
            + " versao=rosto_catraca.versao+1,erro=NULL,consentimento_em=now(),atualizado_em=now()",
        student,
        jpeg);
    return status(student);
  }

  /** Rostos esperando ir para o leitor, em ordem de chegada. */
  public List<Map<String, Object>> pending(int limit) {
    var out = new ArrayList<Map<String, Object>>();
    for (var r :
        sql.list(
            "SELECT r.aluno_id,r.versao,r.foto,a.id_catraca,u.nome FROM rosto_catraca r"
                + " JOIN aluno a ON a.id=r.aluno_id JOIN usuario u ON u.id=a.usuario_id"
                + " WHERE r.status='PENDENTE' AND a.id_catraca IS NOT NULL AND u.excluido_em IS NULL"
                + " ORDER BY r.atualizado_em LIMIT ?",
            Math.max(1, Math.min(limit, 10)))) {
      var m = new LinkedHashMap<String, Object>();
      m.put("alunoId", r.get("alunoId"));
      m.put("versao", r.get("versao"));
      m.put("idCatraca", r.get("idCatraca"));
      m.put("nome", readerName((String) r.get("nome")));
      m.put("foto", Base64.getEncoder().encodeToString((byte[]) r.get("foto")));
      out.add(m);
    }
    return out;
  }

  /**
   * O aluno pede para apagar a foto do rosto. Some do sistema na hora e, se já tinha ido para o
   * leitor, entra na fila para a ponte apagar de lá também.
   */
  @Transactional
  public boolean remove(UUID student) {
    sql.update(
        "INSERT INTO rosto_remover(id_catraca) SELECT a.id_catraca FROM aluno a JOIN rosto_catraca r ON r.aluno_id=a.id"
            + " WHERE a.id=? AND a.id_catraca IS NOT NULL ON CONFLICT DO NOTHING",
        student);
    return sql.update("DELETE FROM rosto_catraca WHERE aluno_id=?", student) > 0;
  }

  /** Números que a ponte precisa apagar do leitor. */
  public List<String> removals(int limit) {
    return sql
        .list(
            "SELECT id_catraca FROM rosto_remover ORDER BY pedido_em LIMIT ?",
            Math.max(1, Math.min(20, limit)))
        .stream()
        .map(r -> (String) r.get("idCatraca"))
        .toList();
  }

  /** A ponte apagou do leitor (ou o número já não estava lá). */
  public boolean removed(String idCatraca) {
    return sql.update("DELETE FROM rosto_remover WHERE id_catraca=?", idCatraca) > 0;
  }

  /** Resultado do envio ao leitor. Ignora se o aluno trocou a foto enquanto a ponte enviava. */
  public boolean result(UUID student, long version, boolean ok, String error) {
    String msg = error == null ? null : error.substring(0, Math.min(300, error.length()));
    return sql.update(
            ok
                ? "UPDATE rosto_catraca SET status='ENVIADO',erro=NULL,enviado_em=now() WHERE aluno_id=? AND versao=? AND status='PENDENTE'"
                : "UPDATE rosto_catraca SET status='ERRO',erro=? WHERE aluno_id=? AND versao=? AND status='PENDENTE'",
            ok ? new Object[] {student, version} : new Object[] {msg, student, version})
        > 0;
  }

  /** Nome curto e sem acento, como o leitor mostra: primeiro e último nome, até 24 letras. */
  static String readerName(String full) {
    String plain =
        Normalizer.normalize(full == null ? "" : full, Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "")
            .replaceAll("[^A-Za-z ]", " ")
            .trim();
    String[] parts = plain.split("\\s+");
    if (plain.isEmpty()) return "Aluno";
    String name = parts.length == 1 ? parts[0] : parts[0] + " " + parts[parts.length - 1];
    return name.length() > 24 ? name.substring(0, 24).trim() : name;
  }

  static byte[] decode(String base64) {
    String clean =
        base64 == null ? "" : base64.replaceFirst("^data:image/[a-z]+;base64,", "").trim();
    byte[] raw;
    try {
      raw = Base64.getMimeDecoder().decode(clean);
    } catch (IllegalArgumentException e) {
      throw new ApiException(400, "Foto inválida.");
    }
    if (raw.length == 0 || raw.length > 5242880)
      throw new ApiException(413, "Foto vazia ou maior que 5 MiB.");
    boolean jpeg = raw.length > 3 && (raw[0] & 0xff) == 0xff && (raw[1] & 0xff) == 0xd8;
    boolean png = raw.length > 8 && (raw[0] & 0xff) == 0x89 && raw[1] == 'P' && raw[2] == 'N' && raw[3] == 'G';
    if (!jpeg && !png) throw new ApiException(415, "A foto precisa ser JPEG ou PNG.");
    return raw;
  }

  /** Reduz para o padrão do leitor: JPEG colorido, lado maior até 800 px, até 150 KB. */
  static byte[] normalize(byte[] raw) {
    BufferedImage img;
    try (var in = ImageIO.createImageInputStream(new ByteArrayInputStream(raw))) {
      var readers = ImageIO.getImageReaders(in);
      if (!readers.hasNext()) throw new ApiException(415, "Imagem inválida.");
      var reader = readers.next();
      try {
        reader.setInput(in, true, true);
        int w = reader.getWidth(0), h = reader.getHeight(0);
        if (w <= 0 || h <= 0 || w > 6000 || h > 6000 || (long) w * h > 24000000)
          throw new ApiException(400, "A foto passa de 6000 px ou 24 megapixels.");
        if (w < MIN_WIDTH || h < MIN_HEIGHT)
          throw new ApiException(400, "A foto está pequena demais. Use a câmera e chegue mais perto.");
        img = reader.read(0);
      } finally {
        reader.dispose();
      }
    } catch (IOException e) {
      throw new ApiException(415, "Imagem inválida.");
    }
    var rgb = new BufferedImage(img.getWidth(), img.getHeight(), BufferedImage.TYPE_INT_RGB);
    var g = rgb.createGraphics();
    try {
      g.setColor(java.awt.Color.WHITE);
      g.fillRect(0, 0, rgb.getWidth(), rgb.getHeight());
      g.drawImage(img, 0, 0, null);
    } finally {
      g.dispose();
    }
    var sized = ImageLimit.limit(rgb, MAX_SIDE, false);
    try {
      for (float q : new float[] {0.85f, 0.75f, 0.65f, 0.55f, 0.45f}) {
        byte[] out = ImageLimit.jpeg(sized, q);
        if (out.length <= MAX_BYTES) return out;
      }
      return ImageLimit.jpeg(ImageLimit.limit(sized, 480, false), 0.6f);
    } catch (IOException e) {
      throw new ApiException(500, "Não consegui preparar a foto.");
    }
  }
}
