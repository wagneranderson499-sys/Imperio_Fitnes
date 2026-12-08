package br.com.imperio.fitness.security;

import br.com.imperio.fitness.shared.SqlRepository;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Registro de atividade suspeita, para a academia ver no painel e para busca nos logs do Render
 * (procure por "event=seguranca"). Grava numa transação própria: o pedido que falhou desfaz a
 * dele, mas o registro fica.
 */
@Service
public class SecurityEvents {
  private static final Logger log = LoggerFactory.getLogger(SecurityEvents.class);
  private final SqlRepository sql;

  public SecurityEvents(SqlRepository sql) {
    this.sql = sql;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void record(String type, String action, String ip, String account) {
    String accountHash =
        account == null || account.isBlank()
            ? null
            : RateLimiter.hash(account.trim().toLowerCase(java.util.Locale.ROOT));
    String safeAction = action == null ? null : action.length() > 40 ? action.substring(0, 40) : action;
    String safeIp = ip == null ? null : ip.length() > 45 ? ip.substring(0, 45) : ip;
    log.warn("event=seguranca tipo={} acao={} ip={}", type, safeAction, safeIp);
    try {
      sql.update(
          "INSERT INTO evento_seguranca(tipo,acao,ip,conta_hash) VALUES(?,?,?,?)",
          type,
          safeAction,
          safeIp,
          accountHash);
      if (ThreadLocalRandom.current().nextInt(100) == 0)
        sql.update("DELETE FROM evento_seguranca WHERE criado_em < now()-interval '90 days'");
    } catch (RuntimeException e) {
      // O registro nunca pode derrubar o pedido.
      log.warn("event=seguranca_nao_gravado motivo={}", e.getClass().getSimpleName());
    }
  }

  /** Resumo e últimos eventos das últimas horas, para o painel. */
  public Map<String, Object> recent(int hours) {
    int h = Math.max(1, Math.min(hours, 24 * 30));
    List<Map<String, Object>> totals =
        sql.list(
            "SELECT tipo,count(*) AS total,count(DISTINCT ip) AS ips FROM evento_seguranca WHERE criado_em > now()-(? * interval '1 hour') GROUP BY tipo",
            h);
    List<Map<String, Object>> items =
        sql.list(
            "SELECT tipo,acao,ip,criado_em FROM evento_seguranca WHERE criado_em > now()-(? * interval '1 hour') ORDER BY criado_em DESC LIMIT 30",
            h);
    return Map.of("horas", h, "totais", totals, "itens", items);
  }
}
