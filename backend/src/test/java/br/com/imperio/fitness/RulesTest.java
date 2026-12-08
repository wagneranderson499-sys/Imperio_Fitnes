package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.*;

import br.com.imperio.fitness.identity.AuthService;
import br.com.imperio.fitness.media.MediaService;
import br.com.imperio.fitness.shared.ApiException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class RulesTest {
  @Test
  void passwordRejectsShortAndMismatched() {
    assertThatThrownBy(() -> AuthService.checkPassword("short", "short"))
        .isInstanceOf(ApiException.class);
    assertThatThrownBy(() -> AuthService.checkPassword("long-enough-password", "different"))
        .isInstanceOf(ApiException.class);
  }

  @Test
  void passwordAcceptsSixToSixtyFourCharacters() {
    AuthService.checkPassword("tr3ino", "tr3ino");
    AuthService.checkPassword("ab1".repeat(21) + "x", "ab1".repeat(21) + "x");
    assertThatThrownBy(() -> AuthService.checkPassword("abc12", "abc12"))
        .isInstanceOf(ApiException.class);
    assertThatThrownBy(() -> AuthService.checkPassword("x".repeat(65), "x".repeat(65)))
        .isInstanceOf(ApiException.class);
  }

  @Test
  void passwordRejectsEasyToGuess() {
    assertThatThrownBy(() -> AuthService.checkPassword("123456", "123456"))
        .isInstanceOf(ApiException.class);
    assertThatThrownBy(() -> AuthService.checkPassword("Imperio123", "Imperio123"))
        .isInstanceOf(ApiException.class);
  }

  @Test
  void passwordRejectsBcryptTruncation() {
    String multibyte = "界".repeat(30);
    assertThatThrownBy(() -> AuthService.checkPassword(multibyte, multibyte))
        .isInstanceOf(ApiException.class);
  }

  @Test
  void emailUsesLocaleIndependentNormalization() {
    assertThat(AuthService.normalizeEmail("  STUDENT@EXAMPLE.TEST "))
        .isEqualTo("student@example.test");
  }

  @Test
  void uploadRejectsSpoofedMime() {
    var file =
        new MockMultipartFile(
            "file", "image.png", "image/png", "<script>alert(1)</script>".getBytes());
    assertThatThrownBy(() -> MediaService.validate(file)).isInstanceOf(ApiException.class);
  }

  @Test
  void uploadRejectsWrongExtension() throws Exception {
    var out = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(20, 20, BufferedImage.TYPE_INT_RGB), "png", out);
    var file = new MockMultipartFile("file", "evil.html", "image/png", out.toByteArray());
    assertThatThrownBy(() -> MediaService.validate(file)).isInstanceOf(ApiException.class);
  }

  @Test
  void uploadReencodesImageAndPreservesDimensions() throws Exception {
    var out = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(60, 30, BufferedImage.TYPE_INT_RGB), "png", out);
    var image =
        MediaService.validate(
            new MockMultipartFile("file", "image.png", "image/png", out.toByteArray()));
    assertThat(image.width()).isEqualTo(60);
    assertThat(image.height()).isEqualTo(30);
    assertThat(image.mime()).isEqualTo("image/png");
  }
}
