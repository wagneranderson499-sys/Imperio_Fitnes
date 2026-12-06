package br.com.imperio.fitness.media;

import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;

/** Reduz imagens grandes antes de gravar no banco, mantendo a proporção. */
public final class ImageLimit {
  private ImageLimit() {}

  /** Devolve a mesma imagem se o lado maior couber em {@code max}; senão, uma cópia reduzida. */
  public static BufferedImage limit(BufferedImage src, int max, boolean alpha) {
    int w = src.getWidth(), h = src.getHeight();
    if (Math.max(w, h) <= max) return src;
    double scale = (double) max / Math.max(w, h);
    int nw = Math.max(1, (int) Math.round(w * scale)), nh = Math.max(1, (int) Math.round(h * scale));
    var out = new BufferedImage(nw, nh, alpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
    var g = out.createGraphics();
    try {
      g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
      g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
      g.drawImage(src, 0, 0, nw, nh, null);
    } finally {
      g.dispose();
    }
    return out;
  }

  /** Grava em JPEG com a qualidade pedida (o padrão do ImageIO é 0,75 e piora fotos já comprimidas). */
  public static byte[] jpeg(BufferedImage image, float quality) throws IOException {
    var writer = ImageIO.getImageWritersByFormatName("jpg").next();
    var output = new ByteArrayOutputStream();
    try (var stream = ImageIO.createImageOutputStream(output)) {
      writer.setOutput(stream);
      var param = writer.getDefaultWriteParam();
      param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
      param.setCompressionQuality(quality);
      writer.write(null, new IIOImage(image, null, null), param);
    } finally {
      writer.dispose();
    }
    return output.toByteArray();
  }
}
