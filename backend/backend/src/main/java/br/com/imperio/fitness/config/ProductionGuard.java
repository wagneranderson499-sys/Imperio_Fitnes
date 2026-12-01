package br.com.imperio.fitness.config;

import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("prod")
public class ProductionGuard {
  public ProductionGuard(
      @Value("${server.servlet.session.cookie.secure}") boolean secure,
      @Value("${app.origin}") String origin,
      @Value("${app.media-dir}") String media,
      @Value("${springdoc.api-docs.enabled}") boolean docs,
      @Value("${spring.flyway.enabled}") boolean flyway) {
    if (!secure || !origin.startsWith("https://") || !Path.of(media).isAbsolute() || docs || flyway)
      throw new IllegalStateException(
          "Production requires HTTPS cookies/origin, absolute storage, disabled public docs and separate migrations");
  }
}
