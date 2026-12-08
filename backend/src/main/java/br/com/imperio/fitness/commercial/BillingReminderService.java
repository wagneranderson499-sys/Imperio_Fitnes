package br.com.imperio.fitness.commercial;

import br.com.imperio.fitness.notification.ConfiguredNotificationDelivery;
import br.com.imperio.fitness.notification.NotificationDtos;
import br.com.imperio.fitness.notification.NotificationService;
import br.com.imperio.fitness.shared.BusinessClock;
import br.com.imperio.fitness.shared.SqlRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Lembretes automáticos de mensalidade: antes de vencer, no dia e perto do bloqueio. Roda quando o
 * servidor acorda e de hora em hora enquanto está acordado, só entre 8h e 20h. Cada aviso tem uma
 * chave por mensalidade e etapa, então rodar várias vezes no mesmo dia não repete nada.
 */
@Service
public class BillingReminderService {
  private static final Logger log = LoggerFactory.getLogger(BillingReminderService.class);
  private static final LocalTime FROM = LocalTime.of(8, 0);
  private static final LocalTime UNTIL = LocalTime.of(20, 0);

  private final SqlRepository sql;
  private final NotificationService notifications;
  private final ConfiguredNotificationDelivery delivery;
  private final BusinessClock clock;
  private final boolean enabled;

  public BillingReminderService(
      SqlRepository sql,
      NotificationService notifications,
      ConfiguredNotificationDelivery delivery,
      BusinessClock clock,
      @Value("${app.billing-reminders:true}") boolean enabled) {
    this.sql = sql;
    this.notifications = notifications;
    this.delivery = delivery;
    this.clock = clock;
    this.enabled = enabled;
  }

  @EventListener(ApplicationReadyEvent.class)
  public void onStart() {
    runIfDaytime();
  }

  @Scheduled(cron = "0 7 * * * *", zone = "${app.zone}")
  public void hourly() {
    runIfDaytime();
  }

  private void runIfDaytime() {
    if (!enabled) return;
    LocalTime now = LocalTime.now(clock.zone());
    if (now.isBefore(FROM) || !now.isBefore(UNTIL)) return;
    try {
      var result = run(clock.today());
      if (((Number) result.get("criados")).intValue() > 0)
        log.info("event=lembretes_mensalidade {}", result);
    } catch (RuntimeException e) {
      // Um erro aqui nunca derruba o servidor; a próxima hora tenta de novo.
      log.warn("event=lembretes_mensalidade_falhou motivo={}", e.getMessage());
    }
  }

  /** Cria os avisos do dia e entrega. Devolve quantos foram criados. */
  public synchronized Map<String, Object> run(LocalDate today) {
    var actor = notifications.systemActor().orElse(null);
    if (actor == null) return Map.of("criados", 0, "motivo", "sem admin");
    boolean email = delivery.emailReady();
    var bills =
        sql.list(
            """
            SELECT b.id,b.competencia,b.vencimento,c.aluno_id,
            b.valor-coalesce((SELECT sum(pg.valor) FROM pagamento pg WHERE pg.cobranca_id=b.id AND pg.status='CONFIRMADO'),0) AS saldo
            FROM cobranca b JOIN contrato c ON c.id=b.contrato_id
            JOIN aluno a ON a.id=c.aluno_id JOIN usuario u ON u.id=a.usuario_id
            WHERE b.status='ABERTA' AND c.status IN ('ATIVO','AGUARDANDO') AND u.ativo
            AND b.vencimento BETWEEN ? AND ?
            ORDER BY b.vencimento,b.id
            """,
            today.minusDays(BillingReminders.PRAZO_DIAS),
            today.plusDays(3));
    int created = 0;
    for (var b : bills) {
      BigDecimal saldo = (BigDecimal) b.get("saldo");
      if (saldo.signum() <= 0) continue;
      LocalDate due = (LocalDate) b.get("vencimento");
      var stage = BillingReminders.stage(due, today);
      if (stage.isEmpty()) continue;
      var text =
          BillingReminders.text(
              stage.get(), (LocalDate) b.get("competencia"), due, saldo, today);
      UUID student = (UUID) b.get("alunoId");
      String key = "lembrete:" + b.get("id") + ":" + stage.get();
      created += notice(actor, student, text, NotificationDtos.Channel.PORTAL, key);
      if (email) created += notice(actor, student, text, NotificationDtos.Channel.EMAIL, key);
    }
    // Entrega o que ficou na fila, em lotes de 100.
    for (int i = 0; i < 20; i++)
      if (((Number) notifications.process(actor, 100).get("processadas")).intValue() == 0) break;
    var result = new LinkedHashMap<String, Object>();
    result.put("criados", created);
    result.put("mensalidadesAnalisadas", bills.size());
    result.put("email", email);
    return result;
  }

  private int notice(
      br.com.imperio.fitness.security.Actor actor,
      UUID student,
      BillingReminders.Text text,
      NotificationDtos.Channel channel,
      String key) {
    // O texto do aviso de atraso muda no último dia; a chave já usada basta para não repetir.
    String fullKey = key + ":" + channel;
    if (sql.count("SELECT count(*) FROM notificacao WHERE chave_deduplicacao=?", fullKey) > 0)
      return 0;
    var campaign =
        new NotificationDtos.Campaign(
            text.title(),
            NotificationDtos.Category.COBRANCA,
            text.message(),
            NotificationDtos.Audience.ALUNO,
            student,
            channel,
            fullKey);
    return Boolean.FALSE.equals(notifications.campaign(actor, campaign).get("repetida")) ? 1 : 0;
  }
}
