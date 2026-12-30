package br.com.imperio.fitness.attendance;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.commercial.PlanAccess;
import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Catraca: decide quem entra, guarda cada passagem e cuida da ponte (o programa da recepção que
 * conversa com a placa da catraca). A ponte se identifica com um token gerado no admin.
 */
@Service
public class GateService {
  /** Sem contato da ponte por mais que isso, o admin mostra a ponte como desligada. */
  public static final Duration ONLINE_WINDOW = Duration.ofMinutes(2);

  private static final SecureRandom RANDOM = new SecureRandom();
  private final SqlRepository sql;
  private final PlanAccess plans;
  private final AuditService audit;
  private final BusinessClock clock;

  public GateService(
      SqlRepository sql, PlanAccess plans, AuditService audit, BusinessClock clock) {
    this.sql = sql;
    this.plans = plans;
    this.audit = audit;
    this.clock = clock;
  }

  // ---------------------------------------------------------------- ponte

  /** Confere o token da ponte e marca o contato. 401 se não vale. */
  public void authenticateBridge(String token, String version) {
    if (token == null || token.length() < 20 || token.length() > 200)
      throw new ApiException(401, "Ponte não autorizada.");
    int n =
        sql.update(
            "UPDATE ponte_catraca SET ultimo_contato_em=now(),versao=coalesce(?,versao) WHERE token_hash=? AND revogada_em IS NULL",
            version == null ? null : version.substring(0, Math.min(40, version.length())),
            hash(token));
    if (n == 0) throw new ApiException(401, "Ponte não autorizada.");
  }

  /** Decisão em tempo real. Mesmo eventoId devolve a mesma decisão (a ponte pode repetir). */
  @Transactional
  public Map<String, Object> validate(String idCatraca, String eventId) {
    require(eventId != null && eventId.matches("[A-Za-z0-9-]{8,80}"), "Evento inválido.");
    String externalId = "ponte:" + eventId;
    sql.list("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", "catraca:" + externalId);
    var existing =
        sql.optional(
            "SELECT resultado,motivo FROM acesso_catraca WHERE evento_externo_id=?", externalId);
    var legacy = findLegacy(idCatraca);
    var student = legacy.isPresent() ? linkedStudent(legacy.get()) : findStudent(idCatraca);
    GateRules.Decision decision;
    if (existing.isPresent()) {
      boolean allow = "PERMITIDO".equals(existing.get().get("resultado"));
      String reason = (String) existing.get().get("motivo");
      decision = new GateRules.Decision(allow, reason, allow ? "Bom treino" : "Procure a recepcao");
    } else {
      decision = legacy.isPresent() && student.isEmpty() ? decideLegacy(legacy.get()) : decide(student, idCatraca);
      sql.update(
          "INSERT INTO acesso_catraca(aluno_id,id_catraca,ocorrido_em,origem,evento_externo_id,resultado,motivo) VALUES(?,?,now(),'CATRACA',?,?,?)",
          student.map(s -> s.get("id")).orElse(null),
          trimId(idCatraca),
          externalId,
          decision.allow() ? "PERMITIDO" : "NEGADO",
          decision.reason());
    }
    var out = new LinkedHashMap<String, Object>();
    out.put("liberar", decision.allow());
    out.put("motivo", decision.reason());
    out.put("mensagem", decision.message());
    out.put(
        "nome",
        student
            .map(s -> (String) s.get("nome"))
            .or(() -> legacy.map(l -> (String) l.get("nome")))
            .map(GateRules::firstName)
            .orElse(null));
    return out;
  }

  /**
   * Lista para a ponte decidir sozinha se a internet cair. Leva só o necessário: ID, primeiro
   * nome e se pode entrar hoje.
   */
  public List<Map<String, Object>> offlineList() {
    var rows =
        sql.list(
            "SELECT a.id,a.id_catraca,u.nome,u.ativo FROM aluno a JOIN usuario u ON u.id=a.usuario_id"
                + " WHERE a.id_catraca IS NOT NULL AND u.excluido_em IS NULL ORDER BY a.id_catraca");
    var out = new ArrayList<Map<String, Object>>();
    for (var r : rows) {
      var d = decide(Optional.of(r), (String) r.get("idCatraca"));
      var item = new LinkedHashMap<String, Object>();
      item.put("idCatraca", r.get("idCatraca"));
      item.put("nome", GateRules.firstName((String) r.get("nome")));
      item.put("liberado", d.allow());
      item.put("mensagem", d.message());
      out.add(item);
    }
    for (var l : sql.list("SELECT * FROM aluno_antigo ORDER BY id_catraca")) {
      var linked = linkedStudent(l);
      var d = linked.isPresent() ? decide(linked, (String) l.get("idCatraca")) : decideLegacy(l);
      var item = new LinkedHashMap<String, Object>();
      item.put("idCatraca", l.get("idCatraca"));
      item.put("nome", GateRules.firstName((String) linked.orElse(l).get("nome")));
      item.put("liberado", d.allow());
      item.put("mensagem", d.message());
      out.add(item);
    }
    return out;
  }

  public record OfflineEvent(
      String eventoId, String idCatraca, Instant ocorridoEm, boolean liberado, String motivo) {}

  /** Passagens que a ponte decidiu sozinha enquanto estava sem internet. */
  @Transactional
  public int recordOffline(List<OfflineEvent> events) {
    require(events != null && events.size() <= 500, "Envie até 500 eventos por vez.");
    int saved = 0;
    for (var e : events) {
      if (e.eventoId() == null || !e.eventoId().matches("[A-Za-z0-9-]{8,80}")) continue;
      if (e.ocorridoEm() == null || e.ocorridoEm().isAfter(Instant.now().plusSeconds(300)))
        continue;
      var legacy = findLegacy(e.idCatraca());
      var student = legacy.isPresent() ? linkedStudent(legacy.get()) : findStudent(e.idCatraca());
      saved +=
          sql.update(
              "INSERT INTO acesso_catraca(aluno_id,id_catraca,ocorrido_em,origem,evento_externo_id,resultado,motivo)"
                  + " VALUES(?,?,?,'CATRACA_OFFLINE',?,?,?) ON CONFLICT (evento_externo_id) DO NOTHING",
              student.map(s -> s.get("id")).orElse(null),
              trimId(e.idCatraca()),
              Timestamp.from(e.ocorridoEm()),
              "ponte:" + e.eventoId(),
              e.liberado() ? "PERMITIDO" : "NEGADO",
              e.motivo() == null
                  ? null
                  : e.motivo().substring(0, Math.min(120, e.motivo().length())));
    }
    return saved;
  }

  // ---------------------------------------------------------------- admin

  public Map<String, Object> overview(LocalDate day) {
    var out = new LinkedHashMap<String, Object>();
    var bridge =
        sql.optional(
                "SELECT criada_em,ultimo_contato_em,versao FROM ponte_catraca WHERE revogada_em IS NULL")
            .orElse(null);
    if (bridge != null) {
      Object last = bridge.get("ultimoContatoEm");
      Instant lastAt =
          last instanceof Timestamp t ? t.toInstant() : last instanceof Instant i ? i : null;
      bridge.put(
          "online", lastAt != null && lastAt.isAfter(Instant.now().minus(ONLINE_WINDOW)));
    }
    out.put("ponte", bridge);
    out.put(
        "alunosSemId",
        sql.count(
            "SELECT count(*) FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE a.id_catraca IS NULL AND u.ativo AND u.excluido_em IS NULL"));
    Timestamp start = Timestamp.from(day.atStartOfDay(clock.zone()).toInstant());
    Timestamp end = Timestamp.from(day.plusDays(1).atStartOfDay(clock.zone()).toInstant());
    out.put("dia", day);
    out.put(
        "acessos",
        sql.list(
            "SELECT c.id,c.ocorrido_em,c.resultado,c.motivo,c.origem,c.id_catraca,c.aluno_id,u.nome"
                + " FROM acesso_catraca c LEFT JOIN aluno a ON a.id=c.aluno_id LEFT JOIN usuario u ON u.id=a.usuario_id"
                + " WHERE c.ocorrido_em>=? AND c.ocorrido_em<? ORDER BY c.ocorrido_em DESC LIMIT 300",
            start,
            end));
    out.put(
        "resumo",
        sql.one(
            "SELECT count(*) FILTER(WHERE resultado='PERMITIDO') AS liberados,count(*) FILTER(WHERE resultado='NEGADO') AS negados,"
                + "count(DISTINCT aluno_id) FILTER(WHERE resultado='PERMITIDO') AS alunos FROM acesso_catraca WHERE ocorrido_em>=? AND ocorrido_em<?",
            start,
            end));
    return out;
  }

  /** Gera o token da ponte. O anterior para de valer na hora. */
  @Transactional
  public String newBridgeToken(Actor actor) {
    sql.update("UPDATE ponte_catraca SET revogada_em=now() WHERE revogada_em IS NULL");
    byte[] raw = new byte[32];
    RANDOM.nextBytes(raw);
    String token = "ponte_" + Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    UUID id =
        sql.id(
            "INSERT INTO ponte_catraca(token_hash,criada_por) VALUES(?,?) RETURNING id",
            hash(token),
            actor.id());
    audit.record(actor.id(), "ponte_catraca", id, "GERAR_TOKEN", null, Map.of());
    return token;
  }

  @Transactional
  public void revokeBridge(Actor actor) {
    for (var r :
        sql.list(
            "UPDATE ponte_catraca SET revogada_em=now() WHERE revogada_em IS NULL RETURNING id"))
      audit.record(actor.id(), "ponte_catraca", (UUID) r.get("id"), "DESLIGAR", null, Map.of());
  }

  /** Define o ID do aluno no leitor. Em branco, o sistema gera outro número aleatório. */
  @Transactional
  public String setStudentId(Actor actor, UUID student, String idCatraca) {
    String id = idCatraca == null || idCatraca.isBlank() ? null : idCatraca.trim();
    require(
        id == null || GateRules.validId(id),
        "ID da catraca: 6 números, sem começar com 0.");
    var current = sql.one("SELECT id_catraca FROM aluno WHERE id=?", student);
    if (id != null) {
      var other =
          sql.optional(
              "SELECT u.nome FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE a.id_catraca=? AND a.id<>?",
              id,
              student);
      if (other.isPresent())
        throw ApiException.conflict(
            "Esse ID da catraca já é de " + other.get().get("nome") + ".");
    }
    // Em branco = gerar outro número aleatório (o aluno nunca fica sem ID).
    if (id == null) {
      sql.update("UPDATE aluno SET id_catraca=novo_id_catraca() WHERE id=?", student);
      id = (String) sql.one("SELECT id_catraca FROM aluno WHERE id=?", student).get("idCatraca");
    } else sql.update("UPDATE aluno SET id_catraca=? WHERE id=?", id, student);
    audit.record(
        actor.id(),
        "aluno",
        student,
        "ID_CATRACA",
        Collections.singletonMap("idCatraca", current.get("idCatraca")),
        Collections.singletonMap("idCatraca", id));
    return id;
  }

  /**
   * Importa a lista "nome;ID" que a academia já usa no leitor. Liga pelo nome completo (sem
   * acento e sem diferença de maiúsculas). Com aplicar=false só mostra o que faria.
   */
  @Transactional
  public Map<String, Object> importIds(Actor actor, String lines, boolean apply) {
    require(lines != null && lines.length() <= 200_000, "Lista muito grande.");
    var byName = new HashMap<String, List<Map<String, Object>>>();
    for (var r :
        sql.list(
            "SELECT a.id,a.id_catraca,u.nome FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE u.excluido_em IS NULL"))
      byName.computeIfAbsent(GateRules.matchKey((String) r.get("nome")), k -> new ArrayList<>()).add(r);
    var taken = new HashMap<String, UUID>();
    for (var r : sql.list("SELECT id,id_catraca FROM aluno WHERE id_catraca IS NOT NULL"))
      taken.put((String) r.get("idCatraca"), (UUID) r.get("id"));

    var linked = new ArrayList<Map<String, Object>>();
    var problems = new ArrayList<Map<String, Object>>();
    var seenIds = new HashSet<String>();
    int lineNo = 0;
    for (String raw : lines.split("\\R")) {
      lineNo++;
      String line = raw.trim();
      if (line.isEmpty()) continue;
      String[] parts = line.split("[;\\t,]");
      if (parts.length < 2) {
        problems.add(problem(lineNo, line, "Use o formato nome;ID"));
        continue;
      }
      String name = parts[0].trim();
      String id = parts[parts.length - 1].trim();
      if (!GateRules.validId(id)) {
        problems.add(problem(lineNo, line, "ID inválido"));
        continue;
      }
      if (!seenIds.add(id)) {
        problems.add(problem(lineNo, line, "ID repetido na lista"));
        continue;
      }
      var matches = byName.getOrDefault(GateRules.matchKey(name), List.of());
      if (matches.isEmpty()) {
        problems.add(problem(lineNo, line, "Aluno não encontrado"));
        continue;
      }
      if (matches.size() > 1) {
        problems.add(problem(lineNo, line, "Mais de um aluno com esse nome"));
        continue;
      }
      var student = matches.get(0);
      UUID owner = taken.get(id);
      if (owner != null && !owner.equals(student.get("id"))) {
        problems.add(problem(lineNo, line, "ID já usado por outro aluno"));
        continue;
      }
      var item = new LinkedHashMap<String, Object>();
      item.put("linha", lineNo);
      item.put("alunoId", student.get("id"));
      item.put("nome", student.get("nome"));
      item.put("idCatraca", id);
      item.put("anterior", student.get("idCatraca"));
      linked.add(item);
    }
    if (apply) {
      // Primeiro solta os IDs que vão mudar de dono, para não bater no índice único.
      for (var l : linked)
        sql.update(
            "UPDATE aluno SET id_catraca=NULL WHERE id=? AND id_catraca IS DISTINCT FROM ?",
            l.get("alunoId"),
            l.get("idCatraca"));
      for (var l : linked) {
        if (l.get("idCatraca").equals(l.get("anterior"))) continue;
        sql.update("UPDATE aluno SET id_catraca=? WHERE id=?", l.get("idCatraca"), l.get("alunoId"));
        audit.record(
            actor.id(),
            "aluno",
            (UUID) l.get("alunoId"),
            "ID_CATRACA",
            Collections.singletonMap("idCatraca", l.get("anterior")),
            Map.of("idCatraca", l.get("idCatraca"), "origem", "importacao"));
      }
    }
    return Map.of("aplicado", apply, "associados", linked, "problemas", problems);
  }

  // ---------------------------------------------------------------- sistema antigo

  private static final java.time.format.DateTimeFormatter BR =
      java.time.format.DateTimeFormatter.ofPattern("dd/MM/uuuu");

  public List<Map<String, Object>> legacyList() {
    return sql.list(
        "SELECT l.id_catraca,l.nome,l.valido_ate,l.aluno_id,u.nome AS aluno_nome,l.atualizado_em"
            + " FROM aluno_antigo l LEFT JOIN aluno a ON a.id=l.aluno_id LEFT JOIN usuario u ON u.id=a.usuario_id"
            + " ORDER BY l.nome");
  }

  /**
   * Lista colada pela recepção, uma pessoa por linha: número;nome;validade (dd/mm/aaaa). Sem
   * aplicar, só confere. Aplicando, cria ou atualiza cada número (não apaga quem não veio).
   */
  @Transactional
  public Map<String, Object> importLegacy(Actor actor, String lines, boolean apply) {
    require(lines != null && lines.length() <= 200_000, "Lista muito grande.");
    var ok = new ArrayList<Map<String, Object>>();
    var problems = new ArrayList<Map<String, Object>>();
    var seen = new HashSet<String>();
    int lineNo = 0;
    for (String raw : lines.split("\\R")) {
      lineNo++;
      String line = raw.trim();
      if (line.isEmpty()) continue;
      String[] p = line.split("[;\\t]");
      if (p.length < 3) {
        problems.add(problem(lineNo, line, "Use o formato número;nome;validade"));
        continue;
      }
      String id = p[0].trim(), name = p[1].trim(), date = p[2].trim();
      if (!GateRules.validLegacyId(id)) {
        problems.add(problem(lineNo, line, "Número inválido (de 1 a 5 dígitos)"));
        continue;
      }
      if (name.isEmpty() || name.length() > 120) {
        problems.add(problem(lineNo, line, "Nome vazio ou grande demais"));
        continue;
      }
      LocalDate until = parseDate(date);
      if (until == null) {
        problems.add(problem(lineNo, line, "Data inválida (use dd/mm/aaaa)"));
        continue;
      }
      if (!seen.add(id)) {
        problems.add(problem(lineNo, line, "Número repetido na lista"));
        continue;
      }
      var item = new LinkedHashMap<String, Object>();
      item.put("linha", lineNo);
      item.put("idCatraca", id);
      item.put("nome", name);
      item.put("validoAte", until.toString());
      ok.add(item);
    }
    if (apply) {
      for (var i : ok) {
        sql.update(
            "INSERT INTO aluno_antigo(id_catraca,nome,valido_ate,atualizado_por) VALUES(?,?,?,?)"
                + " ON CONFLICT (id_catraca) DO UPDATE SET nome=excluded.nome,valido_ate=excluded.valido_ate,"
                + "atualizado_por=excluded.atualizado_por,atualizado_em=now()",
            i.get("idCatraca"),
            i.get("nome"),
            LocalDate.parse((String) i.get("validoAte")),
            actor.id());
      }
      audit.record(actor.id(), "aluno_antigo", actor.id(), "IMPORTAR", null, Map.of("quantidade", ok.size()));
    }
    return Map.of("aplicado", apply, "validos", ok, "problemas", problems);
  }

  /** Muda a validade ou liga o número antigo à conta do aluno neste sistema (ou desliga). */
  @Transactional
  public Map<String, Object> updateLegacy(Actor actor, String id, LocalDate until, UUID student) {
    var row =
        sql.optional("SELECT * FROM aluno_antigo WHERE id_catraca=? FOR UPDATE", id)
            .orElseThrow(() -> new ApiException(404, "Número não encontrado."));
    require(until != null, "Informe a validade.");
    if (student != null)
      require(
          sql.count("SELECT count(*) FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE a.id=? AND u.excluido_em IS NULL", student) == 1,
          "Aluno não encontrado.");
    sql.update(
        "UPDATE aluno_antigo SET valido_ate=?,aluno_id=?,atualizado_por=?,atualizado_em=now() WHERE id_catraca=?",
        until,
        student,
        actor.id(),
        id);
    var before = new HashMap<String, Object>();
    before.put("validoAte", String.valueOf(row.get("validoAte")));
    before.put("alunoId", row.get("alunoId"));
    var after = new HashMap<String, Object>();
    after.put("idCatraca", id);
    after.put("validoAte", until.toString());
    after.put("alunoId", student);
    audit.record(actor.id(), "aluno_antigo", legacyKey(id), "ALTERAR", before, after);
    return sql.one("SELECT * FROM aluno_antigo WHERE id_catraca=?", id);
  }

  @Transactional
  public void deleteLegacy(Actor actor, String id) {
    int n = sql.update("DELETE FROM aluno_antigo WHERE id_catraca=?", id);
    if (n == 0) throw new ApiException(404, "Número não encontrado.");
    audit.record(actor.id(), "aluno_antigo", legacyKey(id), "EXCLUIR", Map.of("idCatraca", id), null);
  }

  /** Chave fixa de um número antigo na auditoria. */
  private static UUID legacyKey(String id) {
    return UUID.nameUUIDFromBytes(("aluno_antigo:" + id).getBytes(StandardCharsets.UTF_8));
  }

  private static LocalDate parseDate(String text) {
    try {
      return text.contains("/") ? LocalDate.parse(text, BR) : LocalDate.parse(text);
    } catch (Exception e) {
      return null;
    }
  }

  private Optional<Map<String, Object>> findLegacy(String idCatraca) {
    String id = trimId(idCatraca);
    if (!GateRules.validLegacyId(id)) return Optional.empty();
    return sql.optional("SELECT * FROM aluno_antigo WHERE id_catraca=?", id);
  }

  /** Conta neste sistema ligada ao número antigo, se a recepção já ligou. */
  private Optional<Map<String, Object>> linkedStudent(Map<String, Object> legacy) {
    Object student = legacy.get("alunoId");
    if (student == null) return Optional.empty();
    return sql.optional(
        "SELECT a.id,a.id_catraca,u.nome,u.ativo FROM aluno a JOIN usuario u ON u.id=a.usuario_id"
            + " WHERE a.id=? AND u.excluido_em IS NULL",
        student);
  }

  private GateRules.Decision decideLegacy(Map<String, Object> legacy) {
    return GateRules.legacy(
        (LocalDate) legacy.get("validoAte"),
        clock.today(),
        GateRules.firstName((String) legacy.get("nome")));
  }

  // ---------------------------------------------------------------- regra

  private Optional<Map<String, Object>> findStudent(String idCatraca) {
    String id = trimId(idCatraca);
    if (id == null || !GateRules.validId(id)) return Optional.empty();
    return sql.optional(
        "SELECT a.id,a.id_catraca,u.nome,u.ativo FROM aluno a JOIN usuario u ON u.id=a.usuario_id"
            + " WHERE a.id_catraca=? AND u.excluido_em IS NULL",
        id);
  }

  private GateRules.Decision decide(Optional<Map<String, Object>> student, String idCatraca) {
    if (student.isEmpty())
      return GateRules.decide(new GateRules.Situation(false, false, null, null, 0, false), "");
    var s = student.get();
    UUID id = (UUID) s.get("id");
    var summary = plans.summary(id);
    @SuppressWarnings("unchecked")
    var contract = (Map<String, Object>) summary.get("contrato");
    Integer limit =
        contract == null || contract.get("limiteAcessosSemana") == null
            ? null
            : ((Number) contract.get("limiteAcessosSemana")).intValue();
    LocalDate today = clock.today();
    LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    String zone = clock.zone().getId();
    var used =
        sql.one(
            "SELECT count(DISTINCT (ocorrido_em AT TIME ZONE ?)::date) FILTER(WHERE (ocorrido_em AT TIME ZONE ?)::date<?) AS antes,"
                + " count(*) FILTER(WHERE (ocorrido_em AT TIME ZONE ?)::date=?) AS hoje"
                + " FROM acesso_catraca WHERE aluno_id=? AND resultado='PERMITIDO' AND ocorrido_em>=?",
            zone,
            zone,
            today,
            zone,
            today,
            id,
            Timestamp.from(monday.atStartOfDay(clock.zone()).toInstant()));
    var situation =
        new GateRules.Situation(
            true,
            Boolean.TRUE.equals(s.get("ativo")),
            (String) summary.get("situacao"),
            limit,
            ((Number) used.get("antes")).intValue(),
            ((Number) used.get("hoje")).intValue() > 0);
    return GateRules.decide(situation, GateRules.firstName((String) s.get("nome")));
  }

  private static Map<String, Object> problem(int line, String text, String reason) {
    return Map.of("linha", line, "texto", text, "motivo", reason);
  }

  private static String trimId(String id) {
    if (id == null) return null;
    String t = id.trim();
    return t.length() > 18 ? t.substring(0, 18) : t;
  }

  static String hash(String token) {
    try {
      byte[] d =
          MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(d);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }
}
