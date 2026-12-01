package br.com.imperio.fitness.attendance;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AttendanceService {
  private final SqlRepository sql;
  private final AuditService audit;
  private final BusinessClock clock;

  public AttendanceService(SqlRepository sql, AuditService audit, BusinessClock clock) {
    this.sql = sql;
    this.audit = audit;
    this.clock = clock;
  }

  public Map<String, Object> history(
      UUID student, LocalDate from, LocalDate until, int page, int size) {
    require(
        !until.isBefore(from) && !until.isAfter(from.plusYears(1)), "Período deve ter até um ano.");
    Timestamp start = Timestamp.from(from.atStartOfDay(clock.zone()).toInstant());
    Timestamp end = Timestamp.from(until.plusDays(1).atStartOfDay(clock.zone()).toInstant());
    var records =
        sql.page(
            "SELECT id,ocorrido_em,origem,resultado FROM acesso_catraca WHERE aluno_id=? AND ocorrido_em>=? AND ocorrido_em<? ORDER BY ocorrido_em DESC,id",
            page,
            size,
            student,
            start,
            end);
    var weeks =
        sql
            .list(
                "SELECT DISTINCT date_trunc('week',ocorrido_em AT TIME ZONE ?)::date AS semana FROM acesso_catraca WHERE aluno_id=? AND resultado='PERMITIDO' AND ocorrido_em>=? AND ocorrido_em<?",
                clock.zone().getId(),
                student,
                start,
                end)
            .stream()
            .map(w -> (LocalDate) w.get("semana"))
            .collect(java.util.stream.Collectors.toSet());
    LocalDate lastWeek =
        until.with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    if (!weeks.contains(lastWeek)) lastWeek = lastWeek.minusWeeks(1);
    int streak = 0;
    while (weeks.contains(lastWeek)) {
      streak++;
      lastWeek = lastWeek.minusWeeks(1);
    }
    var stats =
        sql.one(
            "SELECT count(*) FILTER(WHERE resultado='PERMITIDO') AS entradas,count(DISTINCT (ocorrido_em AT TIME ZONE ?)::date) FILTER(WHERE resultado='PERMITIDO') AS dias_presentes FROM acesso_catraca WHERE aluno_id=? AND ocorrido_em>=? AND ocorrido_em<?",
            clock.zone().getId(),
            student,
            start,
            end);
    stats.put("sequenciaSemanasNoPeriodo", streak);
    stats.put(
        "metaMensal",
        sql.one("SELECT meta_mensal FROM aluno WHERE id=?", student).get("metaMensal"));
    return Map.of("registros", records, "estatisticas", stats, "integracao", "NAO_CONFIGURADA");
  }

  @Transactional
  public UUID adjustment(Actor actor, AttendanceController.Adjustment input) {
    require(!input.ocorridoEm().isAfter(Instant.now()), "Evento futuro não permitido.");
    sql.list(
        "SELECT pg_advisory_xact_lock(hashtextextended(?,0))",
        "catraca:" + input.eventoExternoId());
    var existing =
        sql.optional(
            "SELECT * FROM acesso_catraca WHERE evento_externo_id=?", input.eventoExternoId());
    String result = input.permitido() ? "PERMITIDO" : "NEGADO";
    if (existing.isPresent()) {
      var e = existing.get();
      if (!e.get("alunoId").equals(input.alunoId())
          || !e.get("ocorridoEm").equals(input.ocorridoEm())
          || !e.get("resultado").equals(result))
        throw ApiException.conflict("Identificador de evento reutilizado.");
      return (UUID) e.get("id");
    }
    sql.one("SELECT id FROM aluno WHERE id=?", input.alunoId());
    UUID id =
        sql.id(
            "INSERT INTO acesso_catraca(aluno_id,ocorrido_em,origem,evento_externo_id,resultado) VALUES(?,?,'AJUSTE_ADMIN',?,?) RETURNING id",
            input.alunoId(),
            Timestamp.from(input.ocorridoEm()),
            input.eventoExternoId(),
            result);
    audit.record(
        actor.id(),
        "acesso_catraca",
        id,
        "AJUSTAR",
        null,
        Map.of("motivo", input.motivo(), "resultado", result));
    return id;
  }
}
