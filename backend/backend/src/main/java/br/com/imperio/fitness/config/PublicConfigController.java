package br.com.imperio.fitness.config;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

@RestController
public class PublicConfigController {
  private final String terms;
  private final boolean activation;

  public PublicConfigController(
      @Value("${app.terms-version}") String terms,
      @Value("${app.require-activation}") boolean activation) {
    this.terms = terms;
    this.activation = activation;
  }

  @GetMapping("/api/public/config")
  public Map<String, Object> config() {
    return Map.of(
        "versaoTermos",
        terms,
        "ativacaoObrigatoria",
        activation,
        "senhaMinima",
        12,
        "senhaMaxima",
        64,
        "senhaMaxBytes",
        72);
  }
}
