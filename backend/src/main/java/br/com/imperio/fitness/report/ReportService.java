package br.com.imperio.fitness.report;

import br.com.imperio.fitness.shared.BusinessClock;
import br.com.imperio.fitness.shared.SqlRepository;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Números para o painel da academia: receita e pagamentos por mês, alunos novos, passagens na
 * catraca, mensalidades que vencem nos próximos dias, alunos que pararam de vir e aniversariantes.
 * Só conta o que passou por este sistema.
 */
@Service
public class ReportService {
  static final int DIAS_A_VENCER = 7;
  static final int DIAS_SUMIDO = 10;
  static final int DIAS_ANIVERSARIO = 30;

  private final SqlRepository sql;
  private final BusinessClock clock;

  public ReportService(SqlRepository sql, BusinessClock clock) {
    this.sql = sql;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public Map<String, Object> summary(int months) {
    int n = Math.max(1, Math.min(12, months));
    LocalDate today = clock.today();
    LocalDate last = today.withDayOfMonth(1);
    LocalDate first = last.minusMonths(n - 1);
    String zone = clock.zone().getId();
    var out = new LinkedHashMap<String, Object>();
    out.put("hoje", today.toString());
    out.put(
        "meses",
        sql.list(
            """
            SELECT to_char(m.mes,'YYYY-MM') AS mes,
              coalesce((SELECT sum(p.valor) FROM pagamento p WHERE p.status='CONFIRMADO'
                AND p.pago_em>=(m.mes::timestamp AT TIME ZONE ?) AND p.pago_em<((m.mes+interval '1 month')::timestamp AT TIME ZONE ?)),0) AS receita,
              (SELECT count(*) FROM pagamento p WHERE p.status='CONFIRMADO'
                AND p.pago_em>=(m.mes::timestamp AT TIME ZONE ?) AND p.pago_em<((m.mes+interval '1 month')::timestamp AT TIME ZONE ?)) AS pagamentos,
              coalesce((SELECT sum(b.desconto) FROM cobranca b WHERE b.desconto>0
                AND b.desconto_em>=(m.mes::timestamp AT TIME ZONE ?) AND b.desconto_em<((m.mes+interval '1 month')::timestamp AT TIME ZONE ?)),0) AS descontos,
              (SELECT count(*) FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE u.excluido_em IS NULL
                AND a.criado_em>=(m.mes::timestamp AT TIME ZONE ?) AND a.criado_em<((m.mes+interval '1 month')::timestamp AT TIME ZONE ?)) AS novos_alunos,
              (SELECT count(*) FROM acesso_catraca x WHERE x.resultado='PERMITIDO'
                AND x.ocorrido_em>=(m.mes::timestamp AT TIME ZONE ?) AND x.ocorrido_em<((m.mes+interval '1 month')::timestamp AT TIME ZONE ?)) AS passagens
            FROM (SELECT generate_series(?::date,?::date,interval '1 month')::date AS mes) m
            ORDER BY m.mes
            """,
            zone, zone, zone, zone, zone, zone, zone, zone, zone, zone, first, last));
    out.put(
        "aVencer",
        sql.list(
            """
            SELECT b.id AS cobranca_id,c.aluno_id,u.nome,a.celular,b.vencimento,
              b.valor-coalesce((SELECT sum(p.valor) FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO'),0) AS saldo
            FROM cobranca b JOIN contrato c ON c.id=b.contrato_id JOIN aluno a ON a.id=c.aluno_id JOIN usuario u ON u.id=a.usuario_id
            WHERE b.status='ABERTA' AND b.vencimento BETWEEN ? AND ? AND u.excluido_em IS NULL
            ORDER BY b.vencimento,u.nome LIMIT 50
            """,
            today,
            today.plusDays(DIAS_A_VENCER)));
    out.put(
        "sumidos",
        sql.list(
            """
            SELECT a.id AS aluno_id,u.nome,a.celular,max(x.ocorrido_em) AS ultima_passagem
            FROM aluno a JOIN usuario u ON u.id=a.usuario_id
            JOIN contrato c ON c.aluno_id=a.id AND c.status='ATIVO'
            JOIN acesso_catraca x ON x.aluno_id=a.id AND x.resultado='PERMITIDO'
            WHERE u.excluido_em IS NULL
            GROUP BY a.id,u.nome,a.celular
            HAVING max(x.ocorrido_em) < now()-make_interval(days => ?)
            ORDER BY ultima_passagem LIMIT 50
            """,
            DIAS_SUMIDO));
    out.put("aniversariantes", birthdays(today));
    return out;
  }

  private List<Map<String, Object>> birthdays(LocalDate today) {
    var rows =
        sql.list(
            """
            SELECT a.id AS aluno_id,u.nome,a.celular,a.data_nascimento,
              m.id AS cobranca_id,m.vencimento AS cobranca_vencimento,m.desconto AS cobranca_desconto,m.saldo AS cobranca_saldo
            FROM aluno a JOIN usuario u ON u.id=a.usuario_id
            LEFT JOIN LATERAL (
              SELECT b.id,b.vencimento,b.desconto,
                b.valor-coalesce((SELECT sum(p.valor) FROM pagamento p WHERE p.cobranca_id=b.id AND p.status='CONFIRMADO'),0) AS saldo
              FROM cobranca b JOIN contrato c ON c.id=b.contrato_id
              WHERE c.aluno_id=a.id AND b.status='ABERTA' ORDER BY b.vencimento,b.id LIMIT 1) m ON true
            WHERE u.excluido_em IS NULL AND u.ativo AND a.data_nascimento IS NOT NULL
            """);
    var out = new ArrayList<Map<String, Object>>();
    for (var r : rows) {
      LocalDate birth = (LocalDate) r.get("dataNascimento");
      long days = Birthdays.daysUntil(birth, today);
      if (days > DIAS_ANIVERSARIO) continue;
      var item = new LinkedHashMap<String, Object>(r);
      item.remove("dataNascimento");
      item.put("aniversario", Birthdays.next(birth, today).toString());
      item.put("dias", days);
      item.put("idade", Birthdays.turning(birth, today));
      out.add(item);
    }
    out.sort(Comparator.comparingLong(m -> (Long) m.get("dias")));
    return out;
  }
}
