package br.com.imperio.fitness.notification;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.security.*;
import br.com.imperio.fitness.shared.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {
  private final SqlRepository sql;
  private final AuditService audit;
  private final NotificationDelivery delivery;
  private final BusinessClock clock;
  private final boolean absenceEnabled;
  private final List<Integer> thresholds;

  public NotificationService(
      SqlRepository sql,
      AuditService audit,
      NotificationDelivery delivery,
      BusinessClock clock,
      @Value("${app.absence-enabled}") boolean absenceEnabled,
      @Value("${app.absence-thresholds}") List<Integer> thresholds) {
    this.sql = sql;
    this.audit = audit;
    this.delivery = delivery;
    this.clock = clock;
    this.absenceEnabled = absenceEnabled;
    require(
        !thresholds.isEmpty() && thresholds.stream().allMatch(d -> d > 0 && d <= 365),
        "Limiares de ausência inválidos.");
    this.thresholds = thresholds.stream().distinct().sorted().toList();
  }

  public List<Map<String, Object>> preferences(UUID student) {
    return sql.list(
        "SELECT categoria,canal,habilitada,atualizada_em FROM preferencia_notificacao WHERE aluno_id=? ORDER BY categoria,canal",
        student);
  }

  @Transactional
  public void preferences(Actor actor, UUID student, NotificationDtos.Preferences input) {
    var keys = new HashSet<String>();
    for (var p : input.preferencias()) {
      require(keys.add(p.categoria() + ":" + p.canal()), "Preferência duplicada.");
      sql.update(
          """
          INSERT INTO preferencia_notificacao(aluno_id,categoria,canal,habilitada) VALUES(?,?,?,?)
          ON CONFLICT(aluno_id,categoria,canal) DO UPDATE SET habilitada=excluded.habilitada,atualizada_em=now()
          """,
          student,
          p.categoria().name(),
          p.canal().name(),
          p.habilitada());
      sql.update(
          "INSERT INTO consentimento(usuario_id,finalidade,versao,aceito) VALUES(?,?,'preferencias-v1',?)",
          actor.id(),
          "NOTIF:" + p.categoria().name() + ":" + p.canal().name(),
          p.habilitada());
    }
    audit.record(
        actor.id(),
        "aluno",
        student,
        "PREFERENCIAS",
        null,
        Map.of("preferencias", input.preferencias()));
  }

  @Transactional
  public Map<String, Object> campaign(Actor actor, NotificationDtos.Campaign input) {
    require(
        (input.destinatarios() == NotificationDtos.Audience.ALUNO) == (input.alunoId() != null),
        "Destinatário individual inconsistente.");
    if (input.alunoId() != null) sql.one("SELECT id FROM aluno WHERE id=?", input.alunoId());
    sql.list(
        "SELECT pg_advisory_xact_lock(hashtextextended(?,0))",
        "notificacao:" + input.chaveDeduplicacao());
    String hash = RateLimiter.hash(sql.json(input));
    var existing =
        sql.optional(
            "SELECT id,payload_hash FROM notificacao WHERE chave_deduplicacao=?",
            input.chaveDeduplicacao());
    if (existing.isPresent()) {
      if (!existing.get().get("payloadHash").equals(hash))
        throw ApiException.conflict("Chave utilizada com outra campanha.");
      return Map.of("id", existing.get().get("id"), "repetida", true);
    }
    UUID id =
        sql.id(
            """
        INSERT INTO notificacao(titulo,categoria,mensagem,criada_por,chave_deduplicacao,publico_alvo,canal,payload_hash)
        VALUES(?,?,?,?,?,?,?,?) RETURNING id
        """,
            input.titulo(),
            input.categoria().name(),
            input.mensagem(),
            actor.id(),
            input.chaveDeduplicacao(),
            input.destinatarios().name(),
            input.canal().name(),
            hash);
    int reach =
        sql.update(
            """
        INSERT INTO entrega_notificacao(notificacao_id,aluno_id,canal)
        SELECT ?,a.id,? FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE u.ativo
        AND (?::uuid IS NULL OR a.id=?)
        AND (?<>'ATIVOS' OR EXISTS(SELECT 1 FROM contrato c WHERE c.aluno_id=a.id AND c.status='ATIVO'))
        """,
            id,
            input.canal().name(),
            input.alunoId(),
            input.alunoId(),
            input.destinatarios().name());
    audit.record(
        actor.id(),
        "notificacao",
        id,
        "ENFILEIRAR",
        null,
        Map.of("alcance", reach, "canal", input.canal()));
    return Map.of("id", id, "alcance", reach, "repetida", false);
  }

  @Transactional
  public Map<String, Object> process(Actor actor, int limit) {
    require(limit >= 1 && limit <= 100, "Lote entre 1 e 100.");
    UUID job =
        sql.id(
            "INSERT INTO processamento_notificacao(tipo,usuario_id) VALUES('ENTREGAS',?) RETURNING id",
            actor.id());
    var rows =
        sql.list(
            """
        SELECT e.id,e.aluno_id,e.canal,n.categoria,n.titulo,n.mensagem,u.email,u.ativo
        FROM entrega_notificacao e JOIN notificacao n ON n.id=e.notificacao_id
        JOIN aluno a ON a.id=e.aluno_id JOIN usuario u ON u.id=a.usuario_id
        WHERE e.status IN ('PENDENTE','FALHOU') AND e.tentativas<3
        ORDER BY n.criada_em,e.id LIMIT ? FOR UPDATE OF e SKIP LOCKED
        """,
            limit);
    for (var e : rows) {
      // A escolha do aluno vale; sem escolha, vale o padrão (avisos do portal chegam).
      Boolean choice =
          sql.optional(
                  "SELECT habilitada FROM preferencia_notificacao WHERE aluno_id=? AND categoria=? AND canal=?",
                  e.get("alunoId"),
                  e.get("categoria"),
                  e.get("canal"))
              .map(p -> (Boolean) p.get("habilitada"))
              .orElse(null);
      boolean allowed =
          Boolean.TRUE.equals(e.get("ativo"))
              && (choice != null
                  ? choice
                  : DefaultPreferences.enabled((String) e.get("categoria"), (String) e.get("canal")));
      var result =
          allowed
              ? delivery.send(
                  NotificationDtos.Channel.valueOf((String) e.get("canal")),
                  (String) e.get("email"),
                  (String) e.get("titulo"),
                  (String) e.get("mensagem"))
              : new NotificationDelivery.Result(false, "SEM_CONSENTIMENTO");
      sql.update(
          "UPDATE entrega_notificacao SET status=?,tentativas=tentativas+1,enviada_em=CASE WHEN ? THEN now() ELSE NULL END,erro_resumido=? WHERE id=?",
          !allowed ? "IGNORADA" : result.sent() ? "ENVIADA" : "FALHOU",
          result.sent(),
          result.code(),
          e.get("id"));
      sql.update(
          "INSERT INTO tentativa_entrega(entrega_id,resultado,detalhe) VALUES(?,?,?)",
          e.get("id"),
          result.sent() ? "SUCESSO" : "NAO_ENVIADA",
          result.code());
    }
    sql.update(
        """
        UPDATE notificacao n SET status='PROCESSADA' WHERE status='ENFILEIRADA'
        AND NOT EXISTS(SELECT 1 FROM entrega_notificacao e WHERE e.notificacao_id=n.id AND e.status IN ('PENDENTE','FALHOU') AND e.tentativas<3)
        """);
    sql.update(
        "UPDATE processamento_notificacao SET finalizado_em=now(),quantidade=? WHERE id=?",
        rows.size(),
        job);
    audit.record(
        actor.id(),
        "processamento_notificacao",
        job,
        "PROCESSAR",
        null,
        Map.of("quantidade", rows.size()));
    return Map.of("id", job, "processadas", rows.size());
  }

  /** Conta de admin usada como autora dos avisos que o próprio sistema manda. */
  public Optional<Actor> systemActor() {
    return sql.optional(
            "SELECT id FROM usuario WHERE papel='ADMIN' AND ativo ORDER BY criado_em,id LIMIT 1")
        .map(u -> new Actor((UUID) u.get("id"), "ADMIN", 0, 0));
  }

  public SqlRepository.Page mine(UUID student, int page, int size) {
    return sql.page(
        """
        SELECT e.id,n.titulo,n.categoria,n.mensagem,n.criada_em,e.lida_em,e.enviada_em
        FROM entrega_notificacao e JOIN notificacao n ON n.id=e.notificacao_id
        WHERE e.aluno_id=? AND e.canal='PORTAL' AND e.status='ENVIADA' ORDER BY n.criada_em DESC,e.id
        """,
        page,
        size,
        student);
  }

  public SqlRepository.Page personalHistory(UUID student, int page, int size) {
    return sql.page(
        "SELECT e.id,n.titulo,n.categoria,e.canal,e.status,e.enviada_em,e.lida_em,e.tentativas FROM entrega_notificacao e JOIN notificacao n ON n.id=e.notificacao_id WHERE e.aluno_id=? ORDER BY n.criada_em DESC,e.id",
        page,
        size,
        student);
  }

  @Transactional
  public void read(UUID student, UUID id) {
    int n =
        sql.update(
            "UPDATE entrega_notificacao SET lida_em=coalesce(lida_em,now()) WHERE id=? AND aluno_id=? AND canal='PORTAL' AND status='ENVIADA'",
            id,
            student);
    if (n != 1) throw new ApiException(404, "Notificação não encontrada.");
  }

  public SqlRepository.Page history(int page, int size) {
    return sql.page(
        "SELECT id,titulo,categoria,criada_em,status,publico_alvo,canal FROM notificacao ORDER BY criada_em DESC,id",
        page,
        size);
  }

  public SqlRepository.Page deliveries(UUID campaign, int page, int size) {
    return sql.page(
        "SELECT id,aluno_id,canal,status,enviada_em,lida_em,erro_resumido,tentativas FROM entrega_notificacao WHERE notificacao_id=? ORDER BY id",
        page,
        size,
        campaign);
  }

  @Transactional
  public Map<String, Object> absences(Actor actor, int page) {
    require(
        absenceEnabled,
        "Regra de ausência desabilitada; configure após validar a finalidade e consentimentos.");
    require(page >= 0 && page <= 10000, "Página inválida.");
    UUID job =
        sql.id(
            "INSERT INTO processamento_notificacao(tipo,usuario_id) VALUES('AUSENCIAS',?) RETURNING id",
            actor.id());
    var students =
        sql.list(
            """
        SELECT a.id,coalesce((SELECT max((x.ocorrido_em AT TIME ZONE ?)::date) FROM acesso_catraca x WHERE x.aluno_id=a.id AND x.resultado='PERMITIDO'),c.inicio_em) AS ultima_atividade
        FROM aluno a JOIN usuario u ON u.id=a.usuario_id JOIN contrato c ON c.aluno_id=a.id
        WHERE u.ativo AND c.status='ATIVO' ORDER BY a.id LIMIT 100 OFFSET ?
        """,
            clock.zone().getId(),
            page * 100);
    int created = 0;
    for (var student : students) {
      LocalDate last = (LocalDate) student.get("ultimaAtividade");
      long absent = ChronoUnit.DAYS.between(last, clock.today());
      int threshold =
          thresholds.stream().filter(d -> d <= absent).max(Integer::compareTo).orElse(0);
      if (threshold == 0) continue;
      var campaign =
          new NotificationDtos.Campaign(
              "Sua rotina de treinos",
              NotificationDtos.Category.FREQUENCIA,
              "Você está há pelo menos "
                  + threshold
                  + " dias sem entrada registrada. Consulte sua rotina.",
              NotificationDtos.Audience.ALUNO,
              (UUID) student.get("id"),
              NotificationDtos.Channel.PORTAL,
              "ausencia:" + student.get("id") + ":" + last + ":" + threshold);
      if (Boolean.FALSE.equals(campaign(actor, campaign).get("repetida"))) created++;
    }
    sql.update(
        "UPDATE processamento_notificacao SET finalizado_em=now(),quantidade=? WHERE id=?",
        created,
        job);
    return Map.of("id", job, "criadas", created, "alunosAnalisados", students.size(), "page", page);
  }
}
