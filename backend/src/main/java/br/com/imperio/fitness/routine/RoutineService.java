package br.com.imperio.fitness.routine;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RoutineService {
  private final SqlRepository sql;
  private final AuditService audit;
  private final BusinessClock clock;

  private final br.com.imperio.fitness.commercial.PlanAccess access;

  public RoutineService(
      SqlRepository sql,
      AuditService audit,
      BusinessClock clock,
      br.com.imperio.fitness.commercial.PlanAccess access) {
    this.sql = sql;
    this.audit = audit;
    this.clock = clock;
    this.access = access;
  }

  public Map<String, Object> get(UUID student, LocalDate date) {
    LocalDate week = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    var routine =
        sql.optional(
            "SELECT * FROM rotina_semanal WHERE aluno_id=? AND vigente_desde<=? AND (vigente_ate IS NULL OR vigente_ate>=?) ORDER BY vigente_desde DESC LIMIT 1",
            student,
            date,
            date);
    List<Object> days =
        routine
            .map(
                r ->
                    sql
                        .list(
                            "SELECT dia_semana FROM rotina_dia WHERE rotina_id=? ORDER BY dia_semana",
                            r.get("id"))
                        .stream()
                        .map(d -> d.get("diaSemana"))
                        .toList())
            .orElse(List.of());
    var exception =
        sql.optional(
            "SELECT * FROM excecao_rotina WHERE aluno_id=? AND semana_inicio=?", student, week);
    var result = new LinkedHashMap<String, Object>();
    result.put("rotina", routine.orElse(null));
    result.put("diasPadrao", days);
    result.put("excecao", exception.orElse(null));
    result.put("semanaInicio", week);
    result.put("diasEfetivos", exception.map(e -> e.get("diasSemana")).orElse(days));
    return result;
  }

  @Transactional
  public void save(Actor actor, UUID student, RoutineDtos.Days input) {
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    access.requireAccess(student);
    int required = validate(student, input.dias());
    var current =
        sql.optional("SELECT * FROM rotina_semanal WHERE aluno_id=? AND ativa FOR UPDATE", student);
    UUID id;
    if (current.isPresent() && current.get().get("vigenteDesde").equals(clock.today())) {
      id = (UUID) current.get().get("id");
      sql.update("DELETE FROM rotina_dia WHERE rotina_id=?", id);
      sql.update("UPDATE rotina_semanal SET dias_exigidos=? WHERE id=?", required, id);
    } else {
      sql.update(
          "UPDATE rotina_semanal SET ativa=false,vigente_ate=? WHERE aluno_id=? AND ativa",
          clock.today().minusDays(1),
          student);
      id =
          sql.id(
              "INSERT INTO rotina_semanal(aluno_id,vigente_desde,dias_exigidos) VALUES(?,?,?) RETURNING id",
              student,
              clock.today(),
              required);
    }
    for (int day : input.dias())
      sql.update("INSERT INTO rotina_dia(rotina_id,dia_semana) VALUES(?,?)", id, day);
    audit.record(
        actor.id(), "rotina_semanal", id, "CONFIGURAR", null, Map.of("dias", input.dias()));
  }

  @Transactional
  public void exception(Actor actor, UUID student, RoutineDtos.ExceptionDays input) {
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    validate(student, input.dias());
    require(
        input.semanaInicio().getDayOfWeek() == DayOfWeek.MONDAY,
        "Semana deve começar na segunda-feira.");
    var thisWeek = clock.today().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    require(
        !input.semanaInicio().isBefore(thisWeek)
            && !input.semanaInicio().isAfter(thisWeek.plusWeeks(12)),
        "Exceção permitida da semana atual até 12 semanas à frente.");
    String days = "{" + String.join(",", input.dias().stream().map(String::valueOf).toList()) + "}";
    UUID id =
        sql.id(
            """
        INSERT INTO excecao_rotina(aluno_id,semana_inicio,dias_semana,motivo) VALUES(?,?,?::smallint[],?)
        ON CONFLICT(aluno_id,semana_inicio) DO UPDATE SET dias_semana=excluded.dias_semana,motivo=excluded.motivo RETURNING id
        """,
            student,
            input.semanaInicio(),
            days,
            input.motivo());
    audit.record(
        actor.id(),
        "excecao_rotina",
        id,
        "CONFIGURAR",
        null,
        Map.of("semana", input.semanaInicio(), "dias", input.dias()));
  }

  private int validate(UUID student, List<Integer> days) {
    require(
        days.stream().distinct().count() == days.size()
            && days.stream().allMatch(d -> d >= 0 && d <= 6),
        "Dias inválidos ou duplicados.");
    var contract =
        sql.optional(
            "SELECT limite_acessos_semana FROM contrato WHERE aluno_id=? AND status IN ('ATIVO','AGUARDANDO','SUSPENSO')",
            student);
    Object limit = contract.map(c -> c.get("limiteAcessosSemana")).orElse(null);
    // Plano livre (sem limite) pode marcar quantos dias quiser; plano com limite marca exatamente N.
    int required = limit == null ? days.size() : ((Number) limit).intValue();
    require(days.size() == required, "Selecione exatamente " + required + " dias.");
    return required;
  }
}
