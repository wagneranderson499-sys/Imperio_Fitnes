package br.com.imperio.fitness.shared;

import java.time.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class BusinessClock {
  private final ZoneId zone;

  public BusinessClock(@Value("${app.zone}") String zone) {
    this.zone = ZoneId.of(zone);
  }

  public LocalDate today() {
    return LocalDate.now(zone);
  }

  public ZoneId zone() {
    return zone;
  }
}
