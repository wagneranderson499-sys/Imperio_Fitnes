package br.com.imperio.fitness.training;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.commercial.PlanAccess;
import br.com.imperio.fitness.routine.RoutineService;
import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrainingService {
  private final SqlRepository sql;
  private final AuditService audit;
  private final boolean approval;
  private final BusinessClock clock;
  private final RoutineService routines;
  private final PlanAccess access;

  public TrainingService(
      SqlRepository sql,
      AuditService audit,
      BusinessClock clock,
      RoutineService routines,
      PlanAccess access,
      @Value("${app.training-approval}") boolean approval) {
    this.sql = sql;
    this.audit = audit;
    this.approval = approval;
    this.clock = clock;
    this.routines = routines;
    this.access = access;
  }

  private static String blankToNull(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }

  public SqlRepository.Page exercises(int page, int size) {
    return sql.page("SELECT * FROM exercicio WHERE ativo ORDER BY nome,id", page, size);
  }

  @Transactional
  public Map<String, Object> exercise(Actor actor, UUID id, TrainingDtos.Exercise input) {
    for (UUID media : new UUID[] {input.midiaId(), input.midiaFimId()})
      if (media != null) sql.one("SELECT id FROM arquivo_midia WHERE id=? AND ativo", media);
    String video = blankToNull(input.videoUrl());
    // Sem vídeo não existe trecho.
    Integer start = video == null ? null : input.videoInicio();
    Integer end = video == null ? null : input.videoFim();
    require(
        end == null || end > (start == null ? 0 : start),
        "O fim do trecho precisa ser depois do começo.");
    Object[] values = {
      input.nome(),
      input.grupoMuscular(),
      input.instrucoes(),
      input.midiaId(),
      input.midiaFimId(),
      blankToNull(input.imagemUrl()),
      blankToNull(input.imagemFimUrl()),
      input.ativo(),
      video,
      start,
      end
    };
    if (id == null)
      id =
          sql.id(
              "INSERT INTO exercicio(nome,grupo_muscular,instrucoes,midia_id,midia_fim_id,imagem_url,imagem_fim_url,ativo,video_url,video_inicio,video_fim) VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING id",
              values);
    else {
      sql.one("SELECT id FROM exercicio WHERE id=? FOR UPDATE", id);
      Object[] args = Arrays.copyOf(values, values.length + 1);
      args[values.length] = id;
      sql.update(
          "UPDATE exercicio SET nome=?,grupo_muscular=?,instrucoes=?,midia_id=?,midia_fim_id=?,imagem_url=?,imagem_fim_url=?,ativo=?,video_url=?,video_inicio=?,video_fim=? WHERE id=?",
          args);
    }
    audit.record(actor.id(), "exercicio", id, "SALVAR", null, Map.of("ativo", input.ativo()));
    return sql.one("SELECT * FROM exercicio WHERE id=?", id);
  }

  public SqlRepository.Page templates(boolean admin, int page, int size) {
    return sql.page(
        "SELECT * FROM modelo_treino"
            + (admin ? "" : " WHERE status='APROVADO'")
            + " ORDER BY nome,id",
        page,
        size);
  }

  /** Tipos de treino que o aluno pode escolher: só os que cabem nos dias do plano dele. */
  public SqlRepository.Page studentTemplates(UUID student, int page, int size) {
    Integer limit = weeklyLimit(student);
    return sql.page(
        "SELECT * FROM modelo_treino WHERE status='APROVADO' AND (?::int IS NULL OR frequencia_semanal IS NULL OR frequencia_semanal<=?) ORDER BY nome,id",
        page,
        size,
        limit,
        limit);
  }

  /** Dias por semana do plano do aluno; null quando o plano é livre (todos os dias). */
  public Integer weeklyLimit(UUID student) {
    return sql.optional(
            "SELECT limite_acessos_semana FROM contrato WHERE aluno_id=? AND status IN ('ATIVO','AGUARDANDO','SUSPENSO') ORDER BY criado_em DESC LIMIT 1",
            student)
        .map(c -> (Number) c.get("limiteAcessosSemana"))
        .map(Number::intValue)
        .orElse(null);
  }

  /**
   * Situação do treino na semana: dias do plano, treinos já feitos e se o treino de hoje está
   * liberado. Plano com limite (ex.: FLEX, 3 dias) só libera nos dias escolhidos pelo aluno e até o
   * limite da semana; plano livre libera todos os dias.
   */
  public Map<String, Object> week(UUID student) {
    LocalDate today = clock.today();
    LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    Integer limit = weeklyLimit(student);
    List<Integer> days =
        limit == null ? List.of() : ints(routines.get(student, today).get("diasEfetivos"));
    var done =
        sql.list(
            "SELECT data,dia_treino,ficha_id FROM treino_realizado WHERE aluno_id=? AND data BETWEEN ? AND ? ORDER BY data",
            student,
            monday,
            monday.plusDays(6));
    boolean doneToday = done.stream().anyMatch(d -> today.equals(d.get("data")));
    int weekday = today.getDayOfWeek().getValue() % 7;
    String reason = null;
    if (access.blocked(student))
      reason = "Seu acesso está bloqueado até o pagamento da mensalidade. Veja em Meu plano.";
    else if (limit != null && !doneToday) {
      if (days.isEmpty())
        reason = "Escolha os seus " + limit + " dias de treino da semana para liberar o treino.";
      else if (!days.contains(weekday)) reason = "Hoje não é um dos seus dias de treino.";
      else if (done.size() >= limit)
        reason =
            "Você já fez os "
                + limit
                + " treinos desta semana. O próximo libera na segunda-feira.";
    }
    var result = new LinkedHashMap<String, Object>();
    result.put("limiteSemana", limit);
    result.put("diasTreino", days);
    result.put("hoje", today);
    result.put("diaSemanaHoje", weekday);
    result.put("semanaInicio", monday);
    result.put("realizados", done);
    result.put("feitosNaSemana", done.size());
    result.put("feitoHoje", doneToday);
    result.put("liberadoHoje", reason == null);
    result.put("motivo", reason);
    return result;
  }

  /** Registra o treino concluído hoje. Respeita os dias e o limite semanal do plano. */
  @Transactional
  public Map<String, Object> complete(UUID student, TrainingDtos.Done input) {
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    access.requireAccess(student);
    sql.one(
        "SELECT id FROM ficha_treino WHERE id=? AND aluno_id=? AND status='APROVADO'",
        input.fichaId(),
        student);
    var week = week(student);
    if (!Boolean.TRUE.equals(week.get("liberadoHoje")))
      throw new ApiException(409, (String) week.get("motivo"));
    sql.update(
        "INSERT INTO treino_realizado(aluno_id,ficha_id,dia_treino,data) VALUES(?,?,?,?) ON CONFLICT(aluno_id,data) DO UPDATE SET ficha_id=excluded.ficha_id,dia_treino=excluded.dia_treino,realizado_em=now()",
        student,
        input.fichaId(),
        input.diaTreino(),
        clock.today());
    return week(student);
  }

  private static List<Integer> ints(Object value) {
    if (value == null) return List.of();
    List<?> list = value instanceof Object[] array ? Arrays.asList(array) : (List<?>) value;
    return list.stream().map(v -> ((Number) v).intValue()).sorted().toList();
  }

  public Map<String, Object> template(UUID id, boolean admin) {
    var result =
        sql.one(
            "SELECT * FROM modelo_treino WHERE id=?" + (admin ? "" : " AND status='APROVADO'"), id);
    result.put(
        "exercicios",
        sql.list(
            "SELECT m.*,e.nome,e.grupo_muscular,e.instrucoes,e.midia_id,e.video_url,e.imagem_url,e.imagem_fim_url,e.midia_fim_id,e.video_inicio,e.video_fim FROM modelo_exercicio m JOIN exercicio e ON e.id=m.exercicio_id WHERE modelo_id=? ORDER BY dia_treino,ordem",
            id));
    return result;
  }

  @Transactional
  public Map<String, Object> saveTemplate(Actor actor, UUID id, TrainingDtos.Template input) {
    validatePrescriptions(input.exercicios());
    if (id == null)
      id =
          sql.id(
              "INSERT INTO modelo_treino(nome,divisao,frequencia_semanal,descricao,status,criado_por) VALUES(?,?,?,?,?,?) RETURNING id",
              input.nome(),
              input.divisao(),
              input.frequenciaSemanal(),
              input.descricao(),
              input.status(),
              actor.id());
    else {
      int n =
          sql.update(
              "UPDATE modelo_treino SET nome=?,divisao=?,frequencia_semanal=?,descricao=?,status=?,revisao=revisao+1 WHERE id=? AND revisao=?",
              input.nome(),
              input.divisao(),
              input.frequenciaSemanal(),
              input.descricao(),
              input.status(),
              id,
              input.revisao());
      if (n != 1) throw ApiException.conflict("Modelo alterado por outra operação.");
      sql.update("DELETE FROM modelo_exercicio WHERE modelo_id=?", id);
    }
    for (var p : input.exercicios())
      sql.update(
          "INSERT INTO modelo_exercicio(modelo_id,exercicio_id,dia_treino,ordem,series,repeticoes) VALUES(?,?,?,?,?,?)",
          id,
          p.exercicioId(),
          p.diaTreino(),
          p.ordem(),
          p.series(),
          p.repeticoes());
    audit.record(
        actor.id(),
        "modelo_treino",
        id,
        "SALVAR",
        null,
        Map.of("status", input.status(), "exercicios", input.exercicios().size()));
    return template(id, true);
  }

  @Transactional
  public void archive(Actor actor, UUID id) {
    sql.one("SELECT id FROM modelo_treino WHERE id=? FOR UPDATE", id);
    sql.update("UPDATE modelo_treino SET status='ARQUIVADO',revisao=revisao+1 WHERE id=?", id);
    audit.record(actor.id(), "modelo_treino", id, "ARQUIVAR", null, Map.of("status", "ARQUIVADO"));
  }

  public SqlRepository.Page sheets(UUID student, int page, int size) {
    return sql.page(
        "SELECT * FROM ficha_treino WHERE (?::uuid IS NULL OR aluno_id=?) ORDER BY criada_em DESC,id",
        page,
        size,
        student,
        student);
  }

  public Map<String, Object> sheet(UUID student, UUID id) {
    var result =
        sql.one(
            "SELECT * FROM ficha_treino WHERE id=? AND (?::uuid IS NULL OR aluno_id=?)",
            id,
            student,
            student);
    result.put(
        "exercicios",
        sql.list(
            "SELECT f.*,e.nome,e.grupo_muscular,e.instrucoes,e.midia_id,e.video_url,e.imagem_url,e.imagem_fim_url,e.midia_fim_id,e.video_inicio,e.video_fim FROM ficha_exercicio f JOIN exercicio e ON e.id=f.exercicio_id WHERE ficha_id=? ORDER BY dia_treino,ordem",
            id));
    return result;
  }

  @Transactional
  public Map<String, Object> createSheet(
      Actor actor, UUID student, TrainingDtos.Sheet input, boolean admin) {
    sql.one("SELECT id FROM aluno WHERE id=?", student);
    // O aluno escolhe um dos tipos de treino da academia; montar ficha do zero é só para o admin.
    if (!admin) require(input.modeloId() != null, "Escolha um dos tipos de treino da academia.");
    if (!admin) access.requireAccess(student);
    List<TrainingDtos.Prescription> exercises = input.exercicios();
    if (input.modeloId() != null) {
      require(exercises.isEmpty(), "Envie modelo ou exercícios, não ambos.");
      sql.one(
          "SELECT id FROM modelo_treino WHERE id=? AND status='APROVADO' FOR SHARE",
          input.modeloId());
      // O tipo de treino precisa caber nos dias do plano (FLEX = 3 dias por semana).
      if (!admin) {
        Integer limit = weeklyLimit(student);
        Object freq =
            sql.one("SELECT frequencia_semanal FROM modelo_treino WHERE id=?", input.modeloId())
                .get("frequenciaSemanal");
        require(
            limit == null || freq == null || ((Number) freq).intValue() <= limit,
            "Esse treino é de "
                + freq
                + "x por semana e o seu plano libera "
                + limit
                + " dias. Escolha um treino de até "
                + limit
                + "x por semana.");
      }
      // Sem cópias: se o aluno já tem esse tipo de treino, ele volta a ser o treino atual.
      if (!admin) {
        var existing =
            sql.optional(
                "SELECT id FROM ficha_treino WHERE aluno_id=? AND modelo_id=? AND status='APROVADO' AND (vigencia_fim IS NULL OR vigencia_fim>=?) ORDER BY criada_em DESC LIMIT 1",
                student,
                input.modeloId(),
                clock.today());
        if (existing.isPresent()) {
          UUID current = (UUID) existing.get().get("id");
          sql.update("UPDATE ficha_treino SET criada_em=now() WHERE id=?", current);
          audit.record(
              actor.id(), "ficha_treino", current, "ESCOLHER_TIPO", null, Map.of("reativada", true));
          return sheet(student, current);
        }
      }
      exercises =
          sql
              .list(
                  "SELECT * FROM modelo_exercicio WHERE modelo_id=? ORDER BY dia_treino,ordem",
                  input.modeloId())
              .stream()
              .map(
                  e ->
                      new TrainingDtos.Prescription(
                          (UUID) e.get("exercicioId"),
                          (String) e.get("diaTreino"),
                          ((Number) e.get("ordem")).intValue(),
                          ((Number) e.get("series")).intValue(),
                          (String) e.get("repeticoes")))
              .toList();
    }
    require(!exercises.isEmpty(), "Ficha deve conter exercícios.");
    validatePrescriptions(exercises);
    String status = admin || input.modeloId() != null || !approval ? "APROVADO" : "RASCUNHO";
    UUID id =
        sql.id(
            "INSERT INTO ficha_treino(aluno_id,modelo_id,nome,origem,status,vigencia_inicio) VALUES(?,?,?,?,?,?) RETURNING id",
            student,
            input.modeloId(),
            input.nome(),
            admin ? "ADMIN" : input.modeloId() != null ? "MODELO" : "ALUNO",
            status,
            clock.today());
    insertPrescriptions(id, student, exercises);
    if (input.modeloId() != null)
      sql.update(
          "UPDATE ficha_exercicio f SET descanso_seg=m.descanso_seg FROM modelo_exercicio m WHERE f.ficha_id=? AND m.modelo_id=? AND m.dia_treino=f.dia_treino AND m.ordem=f.ordem",
          id,
          input.modeloId());
    audit.record(actor.id(), "ficha_treino", id, "CRIAR", null, Map.of("status", status));
    return sheet(student, id);
  }

  private void insertPrescriptions(
      UUID id, UUID student, List<TrainingDtos.Prescription> exercises) {
    for (var p : exercises)
      sql.update(
          "INSERT INTO ficha_exercicio(ficha_id,aluno_id,exercicio_id,dia_treino,ordem,series,repeticoes) VALUES(?,?,?,?,?,?,?)",
          id,
          student,
          p.exercicioId(),
          p.diaTreino(),
          p.ordem(),
          p.series(),
          p.repeticoes());
  }

  @Transactional
  public void rename(Actor actor, UUID student, UUID id, TrainingDtos.Rename input) {
    sheet(student, id);
    int n =
        sql.update(
            "UPDATE ficha_treino SET nome=?,revisao=revisao+1 WHERE id=? AND aluno_id=? AND revisao=?",
            input.nome(),
            id,
            student,
            input.revisao());
    if (n != 1) throw ApiException.conflict("Ficha alterada por outra operação.");
    audit.record(
        actor.id(), "ficha_treino", id, "RENOMEAR", null, Map.of("revisao", input.revisao() + 1));
  }

  @Transactional
  public void submit(UUID student, UUID id) {
    var sheet =
        sql.one(
            "SELECT status FROM ficha_treino WHERE id=? AND aluno_id=? FOR UPDATE", id, student);
    require(
        Set.of("RASCUNHO", "REJEITADO").contains(sheet.get("status")),
        "Ficha não pode ser enviada.");
    sql.update("UPDATE ficha_treino SET status='PENDENTE',revisao=revisao+1 WHERE id=?", id);
  }

  @Transactional
  public Map<String, Object> editSheet(
      Actor actor, UUID student, UUID id, TrainingDtos.SheetEdit input) {
    var current =
        sql.one(
            "SELECT status,revisao FROM ficha_treino WHERE id=? AND aluno_id=? FOR UPDATE",
            id,
            student);
    require(
        Set.of("RASCUNHO", "REJEITADO").contains(current.get("status")),
        "Edite somente fichas em rascunho ou rejeitadas.");
    if (((Number) current.get("revisao")).longValue() != input.revisao())
      throw ApiException.conflict("Ficha alterada por outra operação.");
    validatePrescriptions(input.exercicios());
    sql.update("DELETE FROM ficha_exercicio WHERE ficha_id=?", id);
    insertPrescriptions(id, student, input.exercicios());
    sql.update(
        "UPDATE ficha_treino SET nome=?,status='RASCUNHO',revisao=revisao+1 WHERE id=?",
        input.nome(),
        id);
    audit.record(
        actor.id(),
        "ficha_treino",
        id,
        "EDITAR",
        null,
        Map.of("revisao", input.revisao() + 1, "exercicios", input.exercicios().size()));
    return sheet(student, id);
  }

  @Transactional
  public void review(Actor actor, UUID id, TrainingDtos.Review input) {
    var sheet = sql.one("SELECT status FROM ficha_treino WHERE id=? FOR UPDATE", id);
    require(sheet.get("status").equals("PENDENTE"), "Ficha não está pendente.");
    sql.update(
        "UPDATE ficha_treino SET status=?,observacao_revisao=?,revisada_por=?,revisao=revisao+1 WHERE id=?",
        input.aprovar() ? "APROVADO" : "REJEITADO",
        input.observacao(),
        actor.id(),
        id);
    audit.record(
        actor.id(),
        "ficha_treino",
        id,
        "REVISAR",
        sheet,
        Map.of("aprovar", input.aprovar(), "observacao", input.observacao()));
  }

  @Transactional
  public UUID load(UUID student, TrainingDtos.Load input) {
    access.requireAccess(student);
    sql.one(
        "SELECT e.id FROM ficha_exercicio e JOIN ficha_treino f ON f.id=e.ficha_id WHERE e.id=? AND e.aluno_id=? AND f.status='APROVADO' AND f.vigencia_inicio<=? AND (f.vigencia_fim IS NULL OR f.vigencia_fim>=?) FOR SHARE OF f",
        input.fichaExercicioId(),
        student,
        clock.today(),
        clock.today());
    return sql.id(
        "INSERT INTO evolucao_carga(ficha_exercicio_id,aluno_id,carga_kg,observacao) VALUES(?,?,?,?) RETURNING id",
        input.fichaExercicioId(),
        student,
        input.cargaKg(),
        input.observacao());
  }

  public SqlRepository.Page loads(UUID student, UUID exercise, int page, int size) {
    if (exercise != null)
      sql.one("SELECT id FROM ficha_exercicio WHERE id=? AND aluno_id=?", exercise, student);
    return sql.page(
        "SELECT * FROM evolucao_carga WHERE aluno_id=? AND (?::uuid IS NULL OR ficha_exercicio_id=?) ORDER BY registrado_em DESC,id",
        page,
        size,
        student,
        exercise,
        exercise);
  }

  private void validatePrescriptions(List<TrainingDtos.Prescription> list) {
    var positions = new HashSet<String>();
    for (var p : list) {
      require(positions.add(p.diaTreino() + ":" + p.ordem()), "Ordem duplicada no mesmo dia.");
      sql.one("SELECT id FROM exercicio WHERE id=? AND ativo", p.exercicioId());
    }
  }
}
