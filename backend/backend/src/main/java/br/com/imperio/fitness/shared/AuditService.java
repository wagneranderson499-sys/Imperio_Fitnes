package br.com.imperio.fitness.shared;

import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
  private final SqlRepository sql;

  public AuditService(SqlRepository sql) {
    this.sql = sql;
  }

  /** Callers pass only explicit non-sensitive summaries, never request objects or entities. */
  public void record(
      UUID actor, String entity, UUID id, String action, Object before, Object after) {
    sql.update(
        "INSERT INTO auditoria(usuario_id,entidade,entidade_id,acao,antes_json,depois_json) VALUES(?,?,?,?,?::jsonb,?::jsonb)",
        actor,
        entity,
        id,
        action,
        sql.json(before),
        sql.json(after));
  }
}
