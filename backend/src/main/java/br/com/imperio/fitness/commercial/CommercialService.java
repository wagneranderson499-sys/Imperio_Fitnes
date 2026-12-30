package br.com.imperio.fitness.commercial;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CommercialService {
  private static final Logger log = LoggerFactory.getLogger(CommercialService.class);
  private final SqlRepository sql;
  private final AuditService audit;
  private final BusinessClock clock;
  private final PlanAccess access;

  public CommercialService(
      SqlRepository sql, AuditService audit, BusinessClock clock, PlanAccess access) {
    this.sql = sql;
    this.audit = audit;
    this.clock = clock;
    this.access = access;
  }

  /**
   * Troca de plano feita pelo aluno. Só é liberada quando o plano atual acabou, isto é, quando a
   * mensalidade em aberto já venceu (ou vence hoje) e ainda não foi paga. A troca vale na hora:
   * essa mensalidade passa a ser do plano novo, com o mesmo vencimento e o prazo de pagamento de
   * sempre, e o aluno já paga o valor novo.
   */
  @Transactional
  @SuppressWarnings("unchecked")
  public void swap(Actor actor, UUID student, UUID planId) {
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    var status = access.summary(student);
    var current = (Map<String, Object>) status.get("contrato");
    if (current == null) throw ApiException.conflict("Você ainda não tem um plano.");
    if (!Boolean.TRUE.equals(status.get("trocaLiberada"))) {
      Object from = status.get("trocaLiberadaEm");
      throw ApiException.conflict(
          from instanceof LocalDate d
              ? "A troca de plano fica liberada nos "
                  + BillingCycle.SWAP_DAYS
                  + " dias depois de pagar ou quando o seu mês de treino acabar, em "
                  + d.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                  + ". Antes disso, fale com a recepção."
              : "Agora não dá para trocar de plano. Fale com a recepção.");
    }
    require(!planId.equals(current.get("planoId")), "Você já está nesse plano.");
    var plan = sql.one("SELECT * FROM plano WHERE id=? AND ativo AND publico FOR SHARE", planId);
    var contract = sql.one("SELECT * FROM contrato WHERE id=? FOR UPDATE", current.get("id"));
    LocalDate due =
        (LocalDate) ((Map<String, Object>) status.get("mensalidade")).get("vencimento");
    int dueDay = ((Number) contract.get("diaVencimento")).intValue();
    cancelOpenCharges(contract.get("id"));
    sql.update(
        "UPDATE contrato SET status='ENCERRADO',fim_em=? WHERE id=?",
        clock.today(),
        contract.get("id"));
    UUID created =
        newContract(
            student, planId, null, plan, clock.today(), dueDay, (String) contract.get("status"), due);
    switchDefaultTraining(actor, student, planId);
    audit.record(
        actor.id(),
        "contrato",
        created,
        "TROCAR_PLANO",
        Map.of("planoId", contract.get("planoId")),
        Map.of("planoId", planId));
  }

  /**
   * Plano do aluno definido pela academia (no cadastro e no botão Plano do painel).
   *
   * <p>Sem plano vigente: aprova a matrícula pendente do mesmo plano (ou cria uma) e abre o
   * contrato aguardando pagamento, com a primeira mensalidade na data escolhida (hoje, se não
   * vier). Com plano vigente: troca de plano a qualquer momento (a mensalidade em aberto ainda sem
   * pagamento passa a ser do plano novo, com o mesmo vencimento), muda o vencimento da mensalidade
   * em aberto, suspende, reativa ou cancela. Ativar um plano aguardando pagamento continua sendo
   * só pelo pagamento.
   */
  @Transactional
  public void adminPlan(Actor actor, UUID student, CommercialDtos.AdminPlan input) {
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    LocalDate today = clock.today();
    var live =
        sql.optional(
            "SELECT * FROM contrato WHERE aluno_id=? AND status IN ('ATIVO','AGUARDANDO','SUSPENSO') FOR UPDATE",
            student);
    if ("CANCELADO".equals(input.situacao())) {
      var contract =
          live.orElseThrow(() -> ApiException.conflict("Este aluno não tem plano para cancelar."));
      cancelOpenCharges(contract.get("id"));
      sql.update(
          "UPDATE contrato SET status='CANCELADO',fim_em=? WHERE id=?",
          endDate(contract, today),
          contract.get("id"));
      audit.record(
          actor.id(),
          "contrato",
          (UUID) contract.get("id"),
          "CANCELAR",
          Map.of("status", contract.get("status")),
          Map.of("status", "CANCELADO", "origem", "ADMIN"));
      return;
    }
    var plan = sql.one("SELECT * FROM plano WHERE id=? AND ativo FOR SHARE", input.planoId());
    if (live.isEmpty()) {
      var pending =
          sql.optional(
              "SELECT id,plano_id FROM matricula WHERE aluno_id=? AND status='PENDENTE' FOR UPDATE",
              student);
      UUID enrollment;
      if (pending.isPresent() && input.planoId().equals(pending.get().get("planoId"))) {
        enrollment = (UUID) pending.get().get("id");
        sql.update(
            "UPDATE matricula SET status='APROVADA',decidida_em=now(),decidida_por=?,motivo='Plano definido pela academia' WHERE id=?",
            actor.id(),
            enrollment);
      } else {
        sql.update(
            "UPDATE matricula SET status='REJEITADA',decidida_em=now(),decidida_por=?,motivo='Substituída pelo plano definido pela academia' WHERE aluno_id=? AND status='PENDENTE'",
            actor.id(),
            student);
        enrollment =
            sql.id(
                "INSERT INTO matricula(aluno_id,plano_id,origem,status,decidida_em,decidida_por,motivo) VALUES(?,?,'ADMIN','APROVADA',now(),?,'Plano definido pela academia') RETURNING id",
                student,
                input.planoId(),
                actor.id());
      }
      LocalDate due = input.vencimento() != null ? input.vencimento() : today;
      UUID created =
          newContract(
              student, input.planoId(), enrollment, plan, today, due.getDayOfMonth(), null, due);
      audit.record(
          actor.id(),
          "contrato",
          created,
          "DEFINIR_PLANO",
          null,
          Map.of("planoId", input.planoId(), "vencimento", due.toString()));
      return;
    }
    var contract = live.get();
    UUID contractId = (UUID) contract.get("id");
    var open =
        sql.optional(
            """
            SELECT b.id,b.valor,b.vencimento,
            b.valor-coalesce((SELECT sum(p.valor) FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO'),0) AS saldo
            FROM cobranca b WHERE b.contrato_id=? AND b.status='ABERTA' ORDER BY b.vencimento,b.id LIMIT 1
            """,
            contractId);
    if (!input.planoId().equals(contract.get("planoId"))) {
      require(
          open.isEmpty()
              || ((BigDecimal) open.get().get("saldo"))
                      .compareTo((BigDecimal) open.get().get("valor"))
                  == 0,
          "A próxima mensalidade tem um pagamento parcial registrado. Registre o restante ou estorne esse pagamento em Pagamentos e mensalidades antes de trocar o plano.");
      LocalDate due =
          input.vencimento() != null
              ? input.vencimento()
              : open.isPresent()
                  ? (LocalDate) open.get().get("vencimento")
                  : nextDue(((Number) contract.get("diaVencimento")).intValue());
      cancelOpenCharges(contractId);
      sql.update(
          "UPDATE contrato SET status='ENCERRADO',fim_em=? WHERE id=?",
          endDate(contract, today),
          contractId);
      contractId =
          newContract(
              student,
              input.planoId(),
              null,
              plan,
              today,
              due.getDayOfMonth(),
              (String) contract.get("status"),
              due);
      switchDefaultTraining(actor, student, input.planoId());
      audit.record(
          actor.id(),
          "contrato",
          contractId,
          "TROCAR_PLANO",
          Map.of("planoId", contract.get("planoId")),
          Map.of("planoId", input.planoId(), "origem", "ADMIN"));
    } else if (input.vencimento() != null) {
      LocalDate due = input.vencimento();
      boolean moved =
          open.isPresent() && !due.equals(open.get().get("vencimento"));
      if (moved)
        sql.update("UPDATE cobranca SET vencimento=? WHERE id=?", due, open.get().get("id"));
      if (moved || ((Number) contract.get("diaVencimento")).intValue() != due.getDayOfMonth()) {
        sql.update(
            "UPDATE contrato SET dia_vencimento=? WHERE id=?", due.getDayOfMonth(), contractId);
        audit.record(
            actor.id(),
            "contrato",
            contractId,
            "ALTERAR_VENCIMENTO",
            open.isPresent() ? Map.of("vencimento", open.get().get("vencimento").toString()) : null,
            Map.of("vencimento", due.toString()));
      }
    }
    if (input.situacao() != null) {
      String now = (String) sql.one("SELECT status FROM contrato WHERE id=?", contractId).get("status");
      if (!input.situacao().equals(now)) {
        require(
            !"AGUARDANDO".equals(now),
            "O plano fica ativo quando a mensalidade é paga. Registre o pagamento logo abaixo.");
        sql.update("UPDATE contrato SET status=? WHERE id=?", input.situacao(), contractId);
        audit.record(
            actor.id(),
            "contrato",
            contractId,
            "ALTERAR_STATUS",
            Map.of("status", now),
            Map.of("status", input.situacao(), "origem", "ADMIN"));
      }
    }
  }

  /** Data de fim de um contrato encerrado hoje (nunca antes do início). */
  private static LocalDate endDate(Map<String, Object> contract, LocalDate today) {
    LocalDate start = (LocalDate) contract.get("inicioEm");
    return today.isBefore(start) ? start : today;
  }

  /**
   * Na troca para um plano com limite de dias (ex.: FLEX, 3 por semana), se o treino atual pede
   * mais dias do que o plano libera, o treino padrão do novo plano passa a ser o treino atual.
   */
  private void switchDefaultTraining(Actor actor, UUID student, UUID planId) {
    var target =
        sql.optional(
            "SELECT p.limite_acessos_semana AS limite,m.id AS modelo_id,m.nome AS modelo_nome FROM plano p JOIN modelo_treino m ON m.id=p.modelo_padrao_id AND m.status='APROVADO' WHERE p.id=?",
            planId);
    if (target.isEmpty() || target.get().get("limite") == null) return;
    int limit = ((Number) target.get().get("limite")).intValue();
    LocalDate today = clock.today();
    var currentSheet =
        sql.optional(
            "SELECT f.id,m.frequencia_semanal FROM ficha_treino f LEFT JOIN modelo_treino m ON m.id=f.modelo_id WHERE f.aluno_id=? AND f.status='APROVADO' AND f.origem<>'ALUNO' AND (f.vigencia_fim IS NULL OR f.vigencia_fim>=?) ORDER BY f.criada_em DESC,f.id LIMIT 1",
            student,
            today);
    if (currentSheet.isPresent()) {
      Object freq = currentSheet.get().get("frequenciaSemanal");
      if (freq == null || ((Number) freq).intValue() <= limit) return;
    }
    UUID model = (UUID) target.get().get("modeloId");
    var existing =
        sql.optional(
            "SELECT id FROM ficha_treino WHERE aluno_id=? AND modelo_id=? AND status='APROVADO' AND (vigencia_fim IS NULL OR vigencia_fim>=?) ORDER BY criada_em DESC LIMIT 1",
            student,
            model,
            today);
    if (existing.isPresent()) {
      sql.update("UPDATE ficha_treino SET criada_em=now() WHERE id=?", existing.get().get("id"));
      return;
    }
    UUID sheet =
        sql.id(
            "INSERT INTO ficha_treino(aluno_id,modelo_id,nome,origem,status,vigencia_inicio,revisada_por) VALUES(?,?,?,'MODELO','APROVADO',?,?) RETURNING id",
            student,
            model,
            target.get().get("modeloNome"),
            today,
            actor.id());
    sql.update(
        "INSERT INTO ficha_exercicio(ficha_id,aluno_id,exercicio_id,dia_treino,ordem,series,repeticoes,descanso_seg) SELECT ?,?,exercicio_id,dia_treino,ordem,series,repeticoes,descanso_seg FROM modelo_exercicio WHERE modelo_id=?",
        sheet,
        student,
        model);
  }

  public SqlRepository.Page plans(boolean publicOnly, int page, int size) {
    return sql.page(
        "SELECT * FROM plano WHERE arquivado_em IS NULL"
            + (publicOnly ? " AND ativo AND publico" : "")
            + " ORDER BY nome,id",
        page,
        size);
  }

  @Transactional
  public Map<String, Object> savePlan(Actor actor, UUID id, CommercialDtos.Plan p) {
    if (id == null) {
      id =
          sql.id(
              """
          INSERT INTO plano(nome,descricao,preco_atual,periodicidade,limite_acessos_semana,ativo,publico,beneficios_json)
          VALUES(?,?,?,?,?,?,?,?::jsonb) RETURNING id
          """,
              p.nome().trim(),
              p.descricao(),
              p.precoAtual(),
              p.periodicidade(),
              p.limiteAcessosSemana(),
              p.ativo(),
              p.publico(),
              sql.json(p.beneficios()));
    } else {
      int changed =
          sql.update(
              """
          UPDATE plano SET nome=?,descricao=?,preco_atual=?,periodicidade=?,limite_acessos_semana=?,ativo=?,publico=?,beneficios_json=?::jsonb,revisao=revisao+1
          WHERE id=? AND revisao=?
          """,
              p.nome().trim(),
              p.descricao(),
              p.precoAtual(),
              p.periodicidade(),
              p.limiteAcessosSemana(),
              p.ativo(),
              p.publico(),
              sql.json(p.beneficios()),
              id,
              p.revisao());
      if (changed != 1) throw ApiException.conflict("Plano alterado por outra operação.");
    }
    audit.record(
        actor.id(),
        "plano",
        id,
        "SALVAR",
        null,
        Map.of("preco", p.precoAtual(), "ativo", p.ativo()));
    return sql.one("SELECT * FROM plano WHERE id=?", id);
  }

  /**
   * Exclui o plano da vista da academia: some das listas, da Home e do portal, mas fica no banco
   * para o histórico. Não deixa excluir enquanto houver aluno no plano ou matrícula esperando.
   */
  @Transactional
  public void archivePlan(Actor actor, UUID id) {
    sql.one("SELECT id FROM plano WHERE id=? AND arquivado_em IS NULL FOR UPDATE", id);
    long students =
        sql.count(
            """
            SELECT count(DISTINCT aluno_id) FROM (
              SELECT aluno_id FROM contrato WHERE plano_id=? AND status IN ('ATIVO','AGUARDANDO','SUSPENSO')
              UNION SELECT aluno_id FROM matricula WHERE plano_id=? AND status='PENDENTE') x
            """,
            id,
            id);
    if (students > 0) throw ApiException.conflict(PlanVisibility.archiveBlocked(students));
    sql.update(
        "UPDATE plano SET ativo=false,publico=false,arquivado_em=now(),revisao=revisao+1 WHERE id=?",
        id);
    audit.record(actor.id(), "plano", id, "ARQUIVAR", null, Map.of("ativo", false));
  }

  /**
   * O aluno escolhe o plano no portal e ele já vale: o contrato fica aguardando pagamento e a
   * primeira mensalidade vence no dia; o aluno tem {@link PlanAccess#PRAZO_DIAS} dias para pagar
   * antes do bloqueio. As próximas vencem sempre no mesmo dia do mês.
   */
  @Transactional
  public UUID enroll(UUID student, UUID plan) {
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    var planRow = sql.one("SELECT * FROM plano WHERE id=? AND ativo AND publico FOR SHARE", plan);
    if (sql.count(
            "SELECT count(*) FROM contrato WHERE aluno_id=? AND status IN ('ATIVO','AGUARDANDO','SUSPENSO')",
            student)
        > 0) throw ApiException.conflict("Você já tem um plano. Use a opção de trocar de plano.");
    sql.update(
        "UPDATE matricula SET status='REJEITADA',decidida_em=now(),motivo='Substituída pela escolha de plano no portal' WHERE aluno_id=? AND status='PENDENTE'",
        student);
    UUID enrollment =
        sql.id(
            "INSERT INTO matricula(aluno_id,plano_id,origem,status,decidida_em,motivo) VALUES(?,?,'PUBLICO','APROVADA',now(),'Plano escolhido pelo aluno no portal') RETURNING id",
            student,
            plan);
    LocalDate today = clock.today();
    newContract(student, plan, enrollment, planRow, today, today.getDayOfMonth(), null, null);
    return enrollment;
  }

  public SqlRepository.Page enrollments(UUID student, String status, int page, int size) {
    require(
        Set.of("TODOS", "PENDENTE", "APROVADA", "REJEITADA").contains(status), "Status inválido.");
    return sql.page(
        "SELECT * FROM matricula WHERE (?::uuid IS NULL OR aluno_id=?) AND (?='TODOS' OR status=?) ORDER BY solicitada_em DESC,id",
        page,
        size,
        student,
        student,
        status,
        status);
  }

  @Transactional
  public Map<String, Object> decideEnrollment(Actor actor, UUID id, CommercialDtos.Decision input) {
    var enrollment = sql.one("SELECT * FROM matricula WHERE id=? FOR UPDATE", id);
    if (!enrollment.get("status").equals("PENDENTE"))
      throw ApiException.conflict("Matrícula já decidida.");
    UUID student = (UUID) enrollment.get("alunoId");
    sql.one("SELECT id FROM aluno WHERE id=? FOR UPDATE", student);
    UUID contract = null;
    if (input.aprovar()) {
      require(
          !input.inicioEm().isAfter(clock.today()), "Início futuro não é permitido neste fluxo.");
      var plan =
          sql.one("SELECT * FROM plano WHERE id=? AND ativo FOR SHARE", enrollment.get("planoId"));
      contract =
          newContract(
              student,
              (UUID) plan.get("id"),
              id,
              plan,
              input.inicioEm(),
              input.diaVencimento(),
              null,
              null);
    }
    sql.update(
        "UPDATE matricula SET status=?,decidida_em=now(),decidida_por=?,motivo=? WHERE id=?",
        input.aprovar() ? "APROVADA" : "REJEITADA",
        actor.id(),
        input.motivo(),
        id);
    audit.record(
        actor.id(),
        "matricula",
        id,
        "DECIDIR",
        Map.of("status", "PENDENTE"),
        Map.of("aprovada", input.aprovar(), "motivo", input.motivo()));
    Map<String, Object> result = new LinkedHashMap<>();
    result.put("id", id);
    result.put("contratoId", contract);
    return result;
  }

  private UUID newContract(
      UUID student,
      UUID planId,
      UUID enrollment,
      Map<String, Object> plan,
      LocalDate start,
      int dueDay,
      String status,
      LocalDate firstDue) {
    var price = (BigDecimal) plan.get("precoAtual");
    UUID id =
        sql.id(
            """
        INSERT INTO contrato(aluno_id,plano_id,matricula_id,preco_contratado,periodicidade,limite_acessos_semana,status,inicio_em,dia_vencimento)
        VALUES(?,?,?,?,?,?,?,?,?) RETURNING id
        """,
            student,
            planId,
            enrollment,
            price,
            plan.get("periodicidade"),
            plan.get("limiteAcessosSemana"),
            status != null ? status : price.signum() == 0 ? "ATIVO" : "AGUARDANDO",
            start,
            dueDay);
    if (price.signum() > 0) {
      LocalDate due = firstDue;
      if (due == null) {
        due = start.withDayOfMonth(Math.min(dueDay, start.lengthOfMonth()));
        if (due.isBefore(start))
          due =
              due.plusMonths(1).withDayOfMonth(Math.min(dueDay, due.plusMonths(1).lengthOfMonth()));
      }
      sql.update(
          "INSERT INTO cobranca(contrato_id,competencia,valor,vencimento) VALUES(?,?,?,?)",
          id,
          due.withDayOfMonth(1),
          price,
          due);
    }
    return id;
  }

  /** Próxima data (depois de hoje) no dia de vencimento do contrato. */
  private LocalDate nextDue(int dueDay) {
    LocalDate today = clock.today();
    LocalDate due = today.withDayOfMonth(Math.min(dueDay, today.lengthOfMonth()));
    if (!due.isAfter(today)) {
      LocalDate next = today.plusMonths(1);
      due = next.withDayOfMonth(Math.min(dueDay, next.lengthOfMonth()));
    }
    return due;
  }

  /** Cancela as mensalidades em aberto que ainda não receberam nenhum pagamento. */
  private void cancelOpenCharges(Object contractId) {
    sql.update(
        "UPDATE cobranca b SET status='CANCELADA' WHERE b.contrato_id=? AND b.status='ABERTA' AND NOT EXISTS(SELECT 1 FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO')",
        contractId);
  }

  /**
   * Depois de quitar uma mensalidade, já deixa gerada a próxima: a duração do plano depois do
   * início do mês pago, no dia de vencimento do contrato (veja {@link BillingCycle}).
   */
  private void nextCharge(UUID contractId, LocalDate start) {
    var c =
        sql.one(
            "SELECT status,preco_contratado,periodicidade,dia_vencimento FROM contrato WHERE id=?",
            contractId);
    if (!Set.of("ATIVO", "AGUARDANDO", "SUSPENSO").contains(c.get("status"))) return;
    BigDecimal price = (BigDecimal) c.get("precoContratado");
    if (price.signum() <= 0) return;
    int months =
        switch ((String) c.get("periodicidade")) {
          case "TRIMESTRAL" -> 3;
          case "ANUAL" -> 12;
          default -> 1;
        };
    int day = ((Number) c.get("diaVencimento")).intValue();
    LocalDate due = BillingCycle.nextDue(start, day, months);
    LocalDate competencia = due.withDayOfMonth(1);
    if (sql.count(
            "SELECT count(*) FROM cobranca WHERE contrato_id=? AND competencia>=?",
            contractId,
            competencia)
        > 0) return;
    sql.update(
        "INSERT INTO cobranca(contrato_id,competencia,valor,vencimento) VALUES(?,?,?,?) ON CONFLICT (contrato_id,competencia) DO NOTHING",
        contractId,
        competencia,
        price,
        due);
  }

  public SqlRepository.Page contracts(UUID student, int page, int size) {
    return sql.page(
        "SELECT c.*,p.nome AS plano_nome FROM contrato c JOIN plano p ON p.id=c.plano_id WHERE (?::uuid IS NULL OR c.aluno_id=?) ORDER BY c.criado_em DESC,c.id",
        page,
        size,
        student,
        student);
  }

  public SqlRepository.Page charges(
      UUID student, int page, int size, LocalDate from, LocalDate until, String status) {
    validatePeriod(from, until);
    require(
        Set.of("TODOS", "ABERTA", "PAGA", "CANCELADA", "VENCIDA").contains(status),
        "Status inválido.");
    return sql.page(
        """
        SELECT b.*,c.aluno_id,CASE WHEN b.status='ABERTA' AND b.vencimento<? THEN 'VENCIDA' ELSE b.status END AS situacao,
        b.valor-coalesce((SELECT sum(p.valor) FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO'),0) AS saldo
        FROM cobranca b JOIN contrato c ON c.id=b.contrato_id
        WHERE (?::uuid IS NULL OR c.aluno_id=?)
        AND (?::date IS NULL OR b.vencimento>=?) AND (?::date IS NULL OR b.vencimento<=?)
        AND (?='TODOS' OR CASE WHEN b.status='ABERTA' AND b.vencimento<? THEN 'VENCIDA' ELSE b.status END=?)
        ORDER BY b.vencimento DESC,b.id
        """,
        page,
        size,
        clock.today(),
        student,
        student,
        from,
        from,
        until,
        until,
        status,
        clock.today(),
        status);
  }

  public SqlRepository.Page payments(
      UUID student, int page, int size, LocalDate from, LocalDate until, String status) {
    validatePeriod(from, until);
    require(
        Set.of("TODOS", "PENDENTE", "CONFIRMADO", "ESTORNADO").contains(status),
        "Status inválido.");
    return sql.page(
        """
        SELECT p.*,c.aluno_id FROM pagamento p JOIN cobranca b ON b.id=p.cobranca_id JOIN contrato c ON c.id=b.contrato_id
        WHERE (?::uuid IS NULL OR c.aluno_id=?)
        AND (?::date IS NULL OR (p.pago_em AT TIME ZONE ?)::date>=?)
        AND (?::date IS NULL OR (p.pago_em AT TIME ZONE ?)::date<=?)
        AND (?='TODOS' OR p.status=?) ORDER BY p.pago_em DESC,p.id
        """,
        page,
        size,
        student,
        student,
        from,
        clock.zone().getId(),
        from,
        until,
        clock.zone().getId(),
        until,
        status,
        status);
  }

  private void validatePeriod(LocalDate from, LocalDate until) {
    if (from != null && until != null)
      require(
          !until.isBefore(from) && !until.isAfter(from.plusYears(5)),
          "Período inválido ou superior a cinco anos.");
  }

  /**
   * Desconto dado pela recepção numa mensalidade em aberto. A mensalidade passa a valer o valor
   * com desconto, e o desconto fica guardado nela e na auditoria. O desconto não pode quitar a
   * mensalidade inteira nem ficar maior do que o que falta pagar.
   */
  @Transactional
  public Map<String, Object> discount(Actor actor, UUID chargeId, CommercialDtos.Discount input) {
    UUID contractId =
        (UUID)
            sql.optional("SELECT contrato_id FROM cobranca WHERE id=?", chargeId)
                .orElseThrow(() -> new ApiException(404, "Mensalidade não encontrada."))
                .get("contratoId");
    sql.one("SELECT id FROM contrato WHERE id=? FOR UPDATE", contractId);
    var bill = sql.one("SELECT * FROM cobranca WHERE id=? FOR UPDATE", chargeId);
    require("ABERTA".equals(bill.get("status")), "Só dá para dar desconto numa mensalidade em aberto.");
    BigDecimal paid =
        (BigDecimal)
            sql.one(
                    "SELECT coalesce(sum(valor),0) AS total FROM pagamento WHERE cobranca_id=? AND status='CONFIRMADO'",
                    chargeId)
                .get("total");
    BigDecimal value = (BigDecimal) bill.get("valor");
    BigDecimal balance = value.subtract(paid);
    require(
        input.valor().compareTo(balance) < 0,
        "O desconto precisa ser menor do que o que falta pagar (" + balance.toPlainString() + ").");
    BigDecimal before = (BigDecimal) bill.get("desconto");
    sql.update(
        "UPDATE cobranca SET valor=valor-?,desconto=desconto+?,desconto_motivo=?,desconto_por=?,desconto_em=now() WHERE id=?",
        input.valor(),
        input.valor(),
        input.motivo().trim(),
        actor.id(),
        chargeId);
    audit.record(
        actor.id(),
        "cobranca",
        chargeId,
        "DESCONTO",
        Map.of("valor", value, "desconto", before),
        Map.of(
            "valor", value.subtract(input.valor()),
            "desconto", before.add(input.valor()),
            "motivo", input.motivo().trim()));
    return sql.one("SELECT * FROM cobranca WHERE id=?", chargeId);
  }

  @Transactional
  public UUID charge(Actor actor, CommercialDtos.Charge input) {
    var contract = sql.one("SELECT * FROM contrato WHERE id=? FOR UPDATE", input.contratoId());
    require(
        Set.of("ATIVO", "AGUARDANDO", "SUSPENSO").contains(contract.get("status")),
        "Contrato encerrado.");
    require(
        input.competencia().getDayOfMonth() == 1, "Competência deve ser o primeiro dia do mês.");
    UUID id =
        sql.id(
            "INSERT INTO cobranca(contrato_id,competencia,valor,vencimento) VALUES(?,?,?,?) RETURNING id",
            input.contratoId(),
            input.competencia(),
            input.valor(),
            input.vencimento());
    audit.record(
        actor.id(),
        "cobranca",
        id,
        "CRIAR",
        null,
        Map.of("valor", input.valor(), "vencimento", input.vencimento()));
    return id;
  }

  @Transactional
  public Map<String, Object> pay(Actor actor, CommercialDtos.Payment input) {
    sql.list(
        "SELECT pg_advisory_xact_lock(hashtextextended(?,0))",
        "pagamento:" + input.referenciaExterna());
    var prior =
        sql.optional(
            "SELECT * FROM pagamento WHERE referencia_externa=?", input.referenciaExterna());
    if (prior.isPresent()) {
      var p = prior.get();
      if (!p.get("cobrancaId").equals(input.cobrancaId())
          || ((BigDecimal) p.get("valor")).compareTo(input.valor()) != 0
          || !p.get("forma").equals(input.forma()))
        throw ApiException.conflict("Referência já utilizada com dados diferentes.");
      return p;
    }
    UUID id =
        applyPayment(
            actor,
            input.cobrancaId(),
            input.valor(),
            input.forma(),
            input.referenciaExterna(),
            "REGISTRO_ADMIN");
    return sql.one("SELECT * FROM pagamento WHERE id=?", id);
  }

  /**
   * Pagamento confirmado pelo Mercado Pago (PIX ou cartão). Registra na mensalidade do mesmo jeito
   * que a recepção registra, uma única vez por pagamento. Se a mensalidade não estiver mais em
   * aberto (por exemplo, já paga na recepção), só deixa o aviso no log para a academia conferir.
   */
  /**
   * Estorno de um pagamento registrado na recepção por engano: o pagamento fica no histórico como
   * ESTORNADO e deixa de contar. Se ele tinha quitado a mensalidade, ela volta a ficar para pagar e a
   * próxima, gerada por esse pagamento e ainda sem pagamento, é cancelada. Pagamento online se
   * devolve pelo Mercado Pago.
   */
  @Transactional
  public void reversePayment(Actor actor, UUID paymentId) {
    var payment = sql.one("SELECT * FROM pagamento WHERE id=? FOR UPDATE", paymentId);
    if (!"CONFIRMADO".equals(payment.get("status")))
      throw ApiException.conflict("Esse pagamento já foi estornado.");
    if ("MERCADO_PAGO".equals(payment.get("origem")))
      throw ApiException.conflict(
          "Pagamento feito pelo portal: devolva pelo Mercado Pago. Aqui só dá para estornar o que foi registrado na recepção.");
    UUID chargeId = (UUID) payment.get("cobrancaId");
    var bill = sql.one("SELECT * FROM cobranca WHERE id=? FOR UPDATE", chargeId);
    sql.update("UPDATE pagamento SET status='ESTORNADO' WHERE id=?", paymentId);
    if ("PAGA".equals(bill.get("status"))) {
      sql.update("UPDATE cobranca SET status='ABERTA' WHERE id=?", chargeId);
      sql.update(
          """
          UPDATE cobranca b SET status='CANCELADA' WHERE b.contrato_id=? AND b.status='ABERTA' AND b.id<>?
          AND b.vencimento>? AND NOT EXISTS(SELECT 1 FROM pagamento x WHERE x.cobranca_id=b.id AND x.status='CONFIRMADO')
          """,
          bill.get("contratoId"),
          chargeId,
          bill.get("vencimento"));
    }
    audit.record(
        actor.id(),
        "pagamento",
        paymentId,
        "ESTORNAR",
        Map.of("status", "CONFIRMADO"),
        Map.of("status", "ESTORNADO", "valor", payment.get("valor")));
  }

  @Transactional
  public void registerOnline(UUID chargeId, BigDecimal amount, String forma, String reference) {
    sql.list("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", "pagamento:" + reference);
    if (sql.count("SELECT count(*) FROM pagamento WHERE referencia_externa=?", reference) > 0)
      return;
    var bill =
        sql.optional(
            "SELECT b.status,u.id AS usuario_id FROM cobranca b JOIN contrato c ON c.id=b.contrato_id JOIN aluno a ON a.id=c.aluno_id JOIN usuario u ON u.id=a.usuario_id WHERE b.id=?",
            chargeId);
    if (bill.isEmpty()) return;
    if (!"ABERTA".equals(bill.get().get("status"))) {
      log.warn(
          "event=pagamento_online_sem_mensalidade_aberta cobranca={} referencia={}",
          chargeId,
          reference);
      return;
    }
    var payer = new Actor((UUID) bill.get().get("usuarioId"), "ALUNO", 0, 0);
    try {
      applyPayment(payer, chargeId, amount, forma, reference, "MERCADO_PAGO");
    } catch (ApiException e) {
      log.warn(
          "event=pagamento_online_nao_aplicado cobranca={} referencia={} motivo={}",
          chargeId,
          reference,
          e.getMessage());
    }
  }

  private UUID applyPayment(
      Actor actor,
      UUID cobrancaId,
      BigDecimal valor,
      String forma,
      String referencia,
      String origem) {
    UUID contractId =
        (UUID) sql.one("SELECT contrato_id FROM cobranca WHERE id=?", cobrancaId).get("contratoId");
    sql.one("SELECT id FROM contrato WHERE id=? FOR UPDATE", contractId);
    var bill = sql.one("SELECT * FROM cobranca WHERE id=? FOR UPDATE", cobrancaId);
    require(bill.get("status").equals("ABERTA"), "Cobrança não está aberta.");
    BigDecimal paid =
        (BigDecimal)
            sql.one(
                    "SELECT coalesce(sum(valor),0) AS total FROM pagamento WHERE cobranca_id=? AND status='CONFIRMADO'",
                    cobrancaId)
                .get("total");
    BigDecimal balance = ((BigDecimal) bill.get("valor")).subtract(paid);
    require(valor.compareTo(balance) <= 0, "Pagamento excede o saldo.");
    UUID id =
        sql.id(
            "INSERT INTO pagamento(cobranca_id,valor,forma,referencia_externa,registrado_por,origem) VALUES(?,?,?,?,?,?) RETURNING id",
            cobrancaId,
            valor,
            forma,
            referencia,
            actor.id(),
            origem);
    if (valor.compareTo(balance) == 0) {
      sql.update("UPDATE cobranca SET status='PAGA' WHERE id=?", cobrancaId);
      LocalDate paidOn = clock.today();
      LocalDate due = (LocalDate) bill.get("vencimento");
      LocalDate start = BillingCycle.start(due, paidOn);
      if (!start.equals(due)) {
        // Pagou depois do vencimento: o mês pago começa hoje e hoje vira o dia de vencimento.
        // Não fica dívida; a mensalidade paga passa a contar a partir do dia do pagamento.
        LocalDate month = paidOn.withDayOfMonth(1);
        sql.update(
            """
            UPDATE cobranca b SET vencimento=?,
            competencia=CASE WHEN EXISTS(SELECT 1 FROM cobranca o WHERE o.contrato_id=b.contrato_id AND o.competencia=? AND o.id<>b.id)
              THEN b.competencia ELSE ? END
            WHERE b.id=?
            """,
            paidOn,
            month,
            month,
            cobrancaId);
        sql.update(
            "UPDATE contrato SET dia_vencimento=? WHERE id=?",
            BillingCycle.billingDay(due, paidOn, paidOn.getDayOfMonth()),
            contractId);
      }
      int activated =
          sql.update(
              """
          UPDATE contrato SET status='ATIVO' WHERE id=? AND status='AGUARDANDO'
          AND NOT EXISTS(SELECT 1 FROM cobranca WHERE contrato_id=? AND status='ABERTA' AND vencimento<=?)
          """,
              contractId,
              contractId,
              clock.today());
      if (activated == 1) assignDefaultTraining(actor, contractId);
      nextCharge(contractId, start);
    }
    audit.record(
        actor.id(),
        "pagamento",
        id,
        "REGISTRAR",
        null,
        Map.of("valor", valor, "cobrancaId", cobrancaId, "origem", origem));
    return id;
  }

  @Transactional
  public UUID request(UUID student, CommercialDtos.Request input) {
    require(
        input.tipo().equals("CANCELAMENTO"),
        "Para trocar de plano, use a opção Trocar de plano quando o seu plano atual acabar.");
    sql.one(
        "SELECT id FROM contrato WHERE id=? AND aluno_id=? AND status IN ('ATIVO','AGUARDANDO','SUSPENSO') FOR UPDATE",
        input.contratoId(),
        student);
    if (sql.count(
            "SELECT count(*) FROM solicitacao_contrato WHERE contrato_id=? AND status='PENDENTE'",
            input.contratoId())
        > 0) throw ApiException.conflict("Você já tem um pedido em análise pela academia.");
    var status = access.summary(student);
    if (!Boolean.TRUE.equals(status.get("cancelamentoLiberado"))) {
      Object from = status.get("cancelamentoLiberadoEm");
      throw ApiException.conflict(
          "O cancelamento pelo portal fica liberado nos "
              + BillingCycle.SWAP_DAYS
              + " dias depois de pagar ou quando o seu mês de treino acabar"
              + (from instanceof LocalDate d
                  ? ", em " + d.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                  : "")
              + ". Antes disso, fale com a recepção.");
    }
    require(
        input.tipo().equals("TROCA") == (input.planoDestinoId() != null),
        "Plano de destino obrigatório somente na troca.");
    if (input.planoDestinoId() != null) {
      sql.one("SELECT id FROM plano WHERE id=? AND ativo AND publico", input.planoDestinoId());
      require(
          sql.count(
                  "SELECT count(*) FROM contrato WHERE id=? AND plano_id=?",
                  input.contratoId(),
                  input.planoDestinoId())
              == 0,
          "Você já está nesse plano.");
    }
    return sql.id(
        "INSERT INTO solicitacao_contrato(contrato_id,tipo,plano_destino_id,motivo) VALUES(?,?,?,?) RETURNING id",
        input.contratoId(),
        input.tipo(),
        input.planoDestinoId(),
        input.motivo());
  }

  public SqlRepository.Page requests(UUID student, int page, int size) {
    return sql.page(
        "SELECT s.* FROM solicitacao_contrato s JOIN contrato c ON c.id=s.contrato_id WHERE (?::uuid IS NULL OR c.aluno_id=?) ORDER BY s.criada_em DESC,s.id",
        page,
        size,
        student,
        student);
  }

  @Transactional
  public void decideRequest(Actor actor, UUID id, CommercialDtos.RequestDecision input) {
    var request = sql.one("SELECT * FROM solicitacao_contrato WHERE id=? FOR UPDATE", id);
    if (!request.get("status").equals("PENDENTE"))
      throw ApiException.conflict("Solicitação já decidida.");
    var contract =
        sql.one("SELECT * FROM contrato WHERE id=? FOR UPDATE", request.get("contratoId"));
    if (input.aprovar()) {
      require(
          Set.of("ATIVO", "AGUARDANDO", "SUSPENSO").contains(contract.get("status")),
          "Contrato encerrado.");
      int dueDay = ((Number) contract.get("diaVencimento")).intValue();
      // A mensalidade em aberto mais antiga (a atual não paga ou a próxima) passa para o novo
      // plano, com o mesmo vencimento: troca de plano não gera cobrança em dobro.
      LocalDate moveDue =
          sql.optional(
                  "SELECT vencimento FROM cobranca b WHERE contrato_id=? AND status='ABERTA' AND NOT EXISTS(SELECT 1 FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO') ORDER BY vencimento LIMIT 1",
                  contract.get("id"))
              .map(b -> (LocalDate) b.get("vencimento"))
              .orElse(null);
      cancelOpenCharges(contract.get("id"));
      sql.update(
          "UPDATE contrato SET status=?,fim_em=? WHERE id=?",
          request.get("tipo").equals("TROCA") ? "ENCERRADO" : "CANCELADO",
          clock.today(),
          contract.get("id"));
      if (request.get("tipo").equals("TROCA")) {
        var plan =
            sql.one(
                "SELECT * FROM plano WHERE id=? AND ativo FOR SHARE",
                request.get("planoDestinoId"));
        newContract(
            (UUID) contract.get("alunoId"),
            (UUID) plan.get("id"),
            null,
            plan,
            clock.today(),
            dueDay,
            (String) contract.get("status"),
            moveDue != null ? moveDue : nextDue(dueDay));
      }
    }
    sql.update(
        "UPDATE solicitacao_contrato SET status=?,decidida_por=?,decidida_em=now() WHERE id=?",
        input.aprovar() ? "APROVADA" : "NEGADA",
        actor.id(),
        id);
    audit.record(
        actor.id(),
        "solicitacao_contrato",
        id,
        "DECIDIR",
        null,
        Map.of("aprovar", input.aprovar(), "motivo", input.motivo()));
  }

  @Transactional
  public void status(Actor actor, UUID id, CommercialDtos.ContractStatus input) {
    var contract = sql.one("SELECT status FROM contrato WHERE id=? FOR UPDATE", id);
    require(
        Set.of("ATIVO", "SUSPENSO").contains(contract.get("status")),
        "Transição não permitida; ativação inicial depende de pagamento.");
    sql.update("UPDATE contrato SET status=? WHERE id=?", input.status(), id);
    audit.record(
        actor.id(),
        "contrato",
        id,
        "ALTERAR_STATUS",
        contract,
        Map.of("status", input.status(), "motivo", input.motivo()));
  }

  /**
   * Quando o plano fica ativo, coloca em "Meus treinos" o treino padrão do plano (ex.: FULL =
   * ABCDE, FLEX = ABC), já aprovado. Não faz nada se o plano não tiver treino padrão ou se o aluno
   * já tiver um treino aprovado em vigor (ex.: atribuído pelo personal).
   */
  private void assignDefaultTraining(Actor actor, UUID contractId) {
    var target =
        sql.optional(
            """
            SELECT c.aluno_id, m.id AS modelo_id, m.nome AS modelo_nome
            FROM contrato c JOIN plano p ON p.id=c.plano_id
            JOIN modelo_treino m ON m.id=p.modelo_padrao_id AND m.status='APROVADO'
            WHERE c.id=?
            """,
            contractId);
    if (target.isEmpty()) return;
    UUID student = (UUID) target.get().get("alunoId");
    UUID model = (UUID) target.get().get("modeloId");
    if (sql.count(
            "SELECT count(*) FROM ficha_treino WHERE aluno_id=? AND status='APROVADO' AND (vigencia_fim IS NULL OR vigencia_fim>=?)",
            student,
            clock.today())
        > 0) return;
    UUID sheet =
        sql.id(
            "INSERT INTO ficha_treino(aluno_id,modelo_id,nome,origem,status,vigencia_inicio,revisada_por) VALUES(?,?,?,'MODELO','APROVADO',?,?) RETURNING id",
            student,
            model,
            target.get().get("modeloNome"),
            clock.today(),
            actor.id());
    sql.update(
        "INSERT INTO ficha_exercicio(ficha_id,aluno_id,exercicio_id,dia_treino,ordem,series,repeticoes,descanso_seg) SELECT ?,?,exercicio_id,dia_treino,ordem,series,repeticoes,descanso_seg FROM modelo_exercicio WHERE modelo_id=?",
        sheet,
        student,
        model);
    audit.record(
        actor.id(),
        "ficha_treino",
        sheet,
        "ATRIBUIR_PADRAO",
        null,
        Map.of("modeloId", model, "contratoId", contractId));
  }
}
