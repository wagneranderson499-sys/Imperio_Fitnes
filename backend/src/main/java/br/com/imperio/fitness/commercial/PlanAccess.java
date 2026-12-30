package br.com.imperio.fitness.commercial;

import br.com.imperio.fitness.shared.ApiException;
import br.com.imperio.fitness.shared.BusinessClock;
import br.com.imperio.fitness.shared.SqlRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Component;

/**
 * Situação do plano do aluno. A mensalidade é o mês de treino pago adiantado: o vencimento é o
 * último dia de treino; depois dele o portal fica aberto só para renovar por {@link #PRAZO_DIAS}
 * dias e então fecha até o pagamento (veja {@link BillingCycle}).
 */
@Component
public class PlanAccess {
  /** Dias depois do vencimento em que o portal fica aberto só para renovar. */
  public static final int PRAZO_DIAS = BillingReminders.PRAZO_DIAS;

  private final SqlRepository sql;
  private final BusinessClock clock;

  public PlanAccess(SqlRepository sql, BusinessClock clock) {
    this.sql = sql;
    this.clock = clock;
  }

  public Map<String, Object> summary(UUID student) {
    LocalDate today = clock.today();
    var result = new LinkedHashMap<String, Object>();
    result.put("hoje", today);
    result.put("prazoDias", PRAZO_DIAS);
    var contract =
        sql.optional(
            """
            SELECT c.id,c.plano_id,c.status,c.preco_contratado,c.periodicidade,c.limite_acessos_semana,
            c.inicio_em,c.dia_vencimento,p.nome AS plano_nome
            FROM contrato c JOIN plano p ON p.id=c.plano_id
            WHERE c.aluno_id=? AND c.status IN ('ATIVO','AGUARDANDO','SUSPENSO')
            ORDER BY c.criado_em DESC LIMIT 1
            """,
            student);
    String situacao = "SEM_PLANO";
    boolean blocked = false;
    LocalDate prazo = null;
    Map<String, Object> open = null;
    Map<String, Object> request = null;
    boolean swapOpen = false;
    LocalDate swapFrom = null;
    boolean cancelOpen = false;
    LocalDate cancelFrom = null;
    if (contract.isPresent()) {
      var c = contract.get();
      UUID contractId = (UUID) c.get("id");
      open =
          sql.optional(
                  """
                  SELECT b.id,b.competencia,b.vencimento,b.valor,b.desconto,b.desconto_motivo,
                  b.valor-coalesce((SELECT sum(p.valor) FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO'),0) AS saldo
                  FROM cobranca b WHERE b.contrato_id=? AND b.status='ABERTA' ORDER BY b.vencimento,b.id LIMIT 1
                  """,
                  contractId)
              .orElse(null);
      if ("SUSPENSO".equals(c.get("status"))) {
        situacao = "SUSPENSO";
        blocked = true;
      } else if (open == null) {
        situacao = "EM_DIA";
      } else {
        LocalDate due = (LocalDate) open.get("vencimento");
        prazo = due.plusDays(PRAZO_DIAS);
        if (today.isAfter(prazo)) {
          situacao = "BLOQUEADO";
          blocked = true;
        } else if ("AGUARDANDO".equals(c.get("status"))) situacao = "AGUARDANDO_PAGAMENTO";
        else if (today.isAfter(due)) situacao = "VENCIDA";
        else if (today.equals(due)) situacao = "VENCE_HOJE";
        else situacao = "EM_DIA";
      }
      request =
          sql.optional(
                  """
                  SELECT s.id,s.tipo,s.plano_destino_id,s.motivo,s.criada_em,p.nome AS plano_destino_nome
                  FROM solicitacao_contrato s LEFT JOIN plano p ON p.id=s.plano_destino_id
                  WHERE s.contrato_id=? AND s.status='PENDENTE' LIMIT 1
                  """,
                  contractId)
              .orElse(null);
      // Troca de plano pelo aluno: quando o mês de treino acabou ou nos primeiros dias depois de
      // pagar (mudou de ideia). A próxima mensalidade já sai no plano novo (veja BillingCycle).
      // Troca e cancelamento pelo aluno seguem a mesma janela: nos primeiros dias depois de pagar
      // (mudou de ideia) ou quando o mês de treino acabou.
      if (open == null) {
        cancelOpen = request == null;
      } else {
        LocalDate due = (LocalDate) open.get("vencimento");
        boolean window = BillingCycle.swapAllowed(due, today, lastPaid(contractId));
        cancelOpen = window && request == null;
        if (!window && due.isAfter(today)) cancelFrom = due;
      }
      if (open != null && !"SUSPENSO".equals(c.get("status"))) {
        LocalDate due = (LocalDate) open.get("vencimento");
        boolean partlyPaid =
            ((BigDecimal) open.get("saldo")).compareTo((BigDecimal) open.get("valor")) < 0;
        swapOpen =
            BillingCycle.swapAllowed(due, today, lastPaid(contractId)) && !partlyPaid && request == null;
        if (!swapOpen && due.isAfter(today)) swapFrom = due;
      }
    }
    result.put("trocaLiberada", swapOpen);
    result.put("trocaLiberadaEm", swapFrom);
    result.put("cancelamentoLiberado", cancelOpen);
    result.put("cancelamentoLiberadoEm", cancelFrom);
    result.put("situacao", situacao);
    result.put("bloqueado", blocked);
    result.put("prazo", prazo);
    result.put("contrato", contract.orElse(null));
    result.put("mensalidade", open);
    result.put("solicitacao", request);
    result.put(
        "mensalidades",
        sql.list(
            """
            SELECT b.id,b.competencia,b.vencimento,b.valor,b.status,pl.nome AS plano_nome,
            (SELECT max(p.pago_em) FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO') AS pago_em,
            (SELECT p.forma FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO' ORDER BY p.pago_em DESC LIMIT 1) AS forma
            FROM cobranca b JOIN contrato c ON c.id=b.contrato_id JOIN plano pl ON pl.id=c.plano_id
            WHERE c.aluno_id=? ORDER BY b.vencimento DESC,b.id LIMIT 24
            """,
            student));
    return result;
  }

  /** Dia do último pagamento confirmado do contrato, no fuso da academia. */
  private LocalDate lastPaid(UUID contractId) {
    Object paidAt =
        sql.one(
                "SELECT max((p.pago_em AT TIME ZONE ?)::date) AS d FROM pagamento p JOIN cobranca b ON b.id=p.cobranca_id WHERE b.contrato_id=? AND p.status='CONFIRMADO'",
                clock.zone().getId(),
                contractId)
            .get("d");
    return paidAt instanceof LocalDate d
        ? d
        : paidAt instanceof java.sql.Date d ? d.toLocalDate() : null;
  }

  public boolean blocked(UUID student) {
    return Boolean.TRUE.equals(summary(student).get("bloqueado"));
  }

  /** Impede ações do aluno (treino, cargas, dias) enquanto o acesso estiver bloqueado. */
  public void requireAccess(UUID student) {
    if (blocked(student))
      throw new ApiException(
          402,
          "Seu mês de treino acabou. Pague a mensalidade em Meu plano para voltar a usar o portal.");
  }
}
