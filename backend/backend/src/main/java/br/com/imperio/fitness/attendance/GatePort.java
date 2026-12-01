package br.com.imperio.fitness.attendance;

import java.time.Instant;
import java.util.UUID;

/**
 * A future adapter must authenticate the vendor message before constructing an event. This port
 * does not authorize physical access or collect biometric data.
 */
public interface GatePort {
  record VerifiedEvent(String externalId, UUID studentId, Instant occurredAt, boolean permitted) {}

  UUID ingest(VerifiedEvent event);
}
