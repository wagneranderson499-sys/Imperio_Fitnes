package br.com.imperio.fitness.identity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "usuario", schema = "fitness")
public class UserEntity {
  @Id private UUID id;
  private String email;

  @Column(name = "senha_hash")
  private String passwordHash;

  @Column(name = "nome")
  private String name;

  @Column(name = "papel")
  private String role;

  @Column(name = "ativo")
  private boolean active;

  @Column(name = "auth_version")
  private long authVersion;

  @Column(name = "email_verificado_em")
  private Instant verifiedAt;

  protected UserEntity() {}

  public UUID getId() {
    return id;
  }

  public String getEmail() {
    return email;
  }

  public String getPasswordHash() {
    return passwordHash;
  }

  public String getName() {
    return name;
  }

  public String getRole() {
    return role;
  }

  public boolean isActive() {
    return active;
  }

  public long getAuthVersion() {
    return authVersion;
  }
}
