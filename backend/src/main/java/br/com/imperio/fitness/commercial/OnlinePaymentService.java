package br.com.imperio.fitness.commercial;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.shared.ApiException;
import br.com.imperio.fitness.shared.SqlRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Pagamento da mensalidade pelo aluno no Mercado Pago. O PIX aparece dentro do portal (QR code e
 * copia e cola); o cartão abre a página segura do Mercado Pago. Em qualquer caso o pagamento só é
 * registrado depois que o próprio Mercado Pago confirma, consultado com o access token da academia.
 */
@Service
public class OnlinePaymentService {
  private static final Logger log = LoggerFactory.getLogger(OnlinePaymentService.class);
  /**
   * Com as credenciais de teste da conta real, o Mercado Pago exige um e-mail de pagador diferente
   * do e-mail da conta que recebe e que não seja de usuário de teste (@testuser.com); senão responde
   * "Invalid users involved". No modo de teste o pagador é sempre este e-mail genérico.
   */
  private static final String SANDBOX_PAYER = "test@test.com";

  private static final String[] MESES = {
    "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro",
    "outubro", "novembro", "dezembro"
  };

  private final SqlRepository sql;
  private final MercadoPagoClient mp;
  private final CommercialService commercial;
  private final String siteUrl;
  private final String notificationUrl;
  private final String webhookSecret;

  public OnlinePaymentService(
      SqlRepository sql,
      MercadoPagoClient mp,
      CommercialService commercial,
      @Value("${app.public-url}") String siteUrl,
      @Value("${app.mercadopago.notification-url}") String notificationUrl,
      @Value("${app.mercadopago.webhook-secret:}") String webhookSecret) {
    this.sql = sql;
    this.mp = mp;
    this.commercial = commercial;
    this.siteUrl = siteUrl.replaceAll("/+$", "");
    this.notificationUrl = notificationUrl;
    this.webhookSecret = webhookSecret == null ? "" : webhookSecret.trim();
  }

  public boolean enabled() {
    return mp.enabled();
  }

  /** Mensalidade em aberto do aluno, com o saldo que falta pagar. */
  private Map<String, Object> openCharge(UUID student, UUID chargeId) {
    var bill =
        sql.optional(
                """
                SELECT b.id,b.competencia,b.vencimento,b.valor,b.status,p.nome AS plano_nome,u.email,u.nome AS aluno_nome,
                b.valor-coalesce((SELECT sum(pg.valor) FROM pagamento pg WHERE pg.cobranca_id=b.id AND pg.status='CONFIRMADO'),0) AS saldo
                FROM cobranca b JOIN contrato c ON c.id=b.contrato_id JOIN plano p ON p.id=c.plano_id
                JOIN aluno a ON a.id=c.aluno_id JOIN usuario u ON u.id=a.usuario_id
                WHERE b.id=? AND c.aluno_id=?
                """,
                chargeId,
                student)
            .orElseThrow(() -> new ApiException(404, "Mensalidade não encontrada."));
    require("ABERTA".equals(bill.get("status")), "Essa mensalidade não está em aberto.");
    require(((BigDecimal) bill.get("saldo")).signum() > 0, "Essa mensalidade já está paga.");
    return bill;
  }

  private static String description(Map<String, Object> bill) {
    LocalDate month = (LocalDate) bill.get("competencia");
    String plan = String.valueOf(bill.get("planoNome")).replaceFirst("(?i)^plano\\s+mensal\\s+", "");
    return "Mensalidade de "
        + MESES[month.getMonthValue() - 1]
        + "/"
        + month.getYear()
        + " - Plano "
        + plan
        + " - Império Fitness";
  }

  private static Map<String, Object> pixView(Map<String, Object> row) {
    var view = new LinkedHashMap<String, Object>();
    view.put("id", row.get("id"));
    view.put("metodo", "PIX");
    view.put("valor", row.get("valor"));
    view.put("status", row.get("status"));
    view.put("qrCode", row.get("qrCode"));
    view.put("qrCodeBase64", row.get("qrCodeBase64"));
    view.put("link", row.get("link"));
    view.put("expiraEm", row.get("expiraEm"));
    return view;
  }

  /** Gera (ou reaproveita, se ainda valer) o PIX da mensalidade. */
  @Transactional
  public Map<String, Object> pix(UUID student, UUID chargeId) {
    sql.one("SELECT id FROM cobranca WHERE id=? FOR UPDATE", chargeId);
    var bill = openCharge(student, chargeId);
    BigDecimal amount = (BigDecimal) bill.get("saldo");
    // Só reaproveita PIX gerado com as mesmas credenciais: um QR de teste, ou de outra conta
    // que recebia antes, não pode ser pago na conta atual.
    var reuse =
        sql.optional(
            "SELECT * FROM pagamento_online WHERE cobranca_id=? AND metodo='PIX' AND status='pending' AND valor=? AND conta=? AND expira_em>now()+interval '5 minutes' ORDER BY criado_em DESC LIMIT 1",
            chargeId,
            amount,
            mp.account());
    if (reuse.isPresent()) return pixView(reuse.get());
    String firstName = String.valueOf(bill.get("alunoNome")).trim().split("\\s+")[0];
    JsonNode payment =
        mp.createPix(
            amount,
            description(bill),
            chargeId.toString(),
            mp.sandbox() ? SANDBOX_PAYER : String.valueOf(bill.get("email")),
            firstName,
            notificationUrl);
    JsonNode data = payment.path("point_of_interaction").path("transaction_data");
    String code = data.path("qr_code").asText("");
    require(!code.isBlank(), "O Mercado Pago não devolveu o código do PIX. Tente de novo.");
    OffsetDateTime expires = OffsetDateTime.now().plusHours(24);
    String rawExpiration = payment.path("date_of_expiration").asText("");
    if (!rawExpiration.isBlank()) {
      try {
        expires = OffsetDateTime.parse(rawExpiration);
      } catch (RuntimeException e) {
        log.warn("event=pix_validade_invalida valor={}", rawExpiration);
      }
    }
    UUID id =
        sql.id(
            "INSERT INTO pagamento_online(cobranca_id,metodo,externo_id,valor,status,qr_code,qr_code_base64,link,expira_em,conta) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id",
            chargeId,
            "PIX",
            payment.path("id").asText(),
            amount,
            payment.path("status").asText("pending"),
            code,
            data.path("qr_code_base64").asText(null),
            data.path("ticket_url").asText(null),
            expires,
            mp.account());
    return pixView(sql.one("SELECT * FROM pagamento_online WHERE id=?", id));
  }

  /** Cria a página de pagamento com cartão do Mercado Pago e devolve o link para abrir. */
  @Transactional
  public Map<String, Object> card(UUID student, UUID chargeId) {
    var bill = openCharge(student, chargeId);
    BigDecimal amount = (BigDecimal) bill.get("saldo");
    String back = siteUrl + "/portal.html?pagamento=cartao&cobranca=" + chargeId;
    JsonNode preference =
        mp.createCardPreference(
            amount,
            description(bill),
            chargeId.toString(),
            mp.sandbox() ? SANDBOX_PAYER : String.valueOf(bill.get("email")),
            back,
            notificationUrl);
    String url = preference.path("init_point").asText("");
    if (mp.sandbox() || url.isBlank())
      url = preference.path("sandbox_init_point").asText(url);
    require(!url.isBlank(), "O Mercado Pago não devolveu o link de pagamento. Tente de novo.");
    sql.update(
        "INSERT INTO pagamento_online(cobranca_id,metodo,externo_id,valor,status,link) VALUES(?,?,?,?,?,?) ON CONFLICT (metodo,externo_id) DO NOTHING",
        chargeId,
        "CARTAO",
        preference.path("id").asText(UUID.randomUUID().toString()),
        amount,
        "pending",
        url);
    return Map.of("url", url);
  }

  /**
   * Situação do pagamento online de uma mensalidade. Confere no Mercado Pago (o pagamento indicado,
   * o PIX em aberto ou a busca pela mensalidade) e registra se estiver aprovado.
   */
  public Map<String, Object> status(UUID student, UUID chargeId, String paymentId) {
    var bill =
        sql.optional(
                "SELECT b.id,b.status FROM cobranca b JOIN contrato c ON c.id=b.contrato_id WHERE b.id=? AND c.aluno_id=?",
                chargeId,
                student)
            .orElseThrow(() -> new ApiException(404, "Mensalidade não encontrada."));
    String paymentStatus = null;
    if (mp.enabled() && "ABERTA".equals(bill.get("status"))) {
      if (paymentId != null && !paymentId.isBlank()) {
        require(paymentId.matches("\\d{1,30}"), "Pagamento inválido.");
        paymentStatus = apply(mp.findPayment(paymentId), chargeId);
      } else {
        var pendingPix =
            sql.optional(
                "SELECT externo_id FROM pagamento_online WHERE cobranca_id=? AND metodo='PIX' AND status='pending' ORDER BY criado_em DESC LIMIT 1",
                chargeId);
        if (pendingPix.isPresent())
          paymentStatus = apply(mp.findPayment((String) pendingPix.get().get("externoId")), chargeId);
      }
    }
    var result = new LinkedHashMap<String, Object>();
    result.put(
        "cobrancaStatus", sql.one("SELECT status FROM cobranca WHERE id=?", chargeId).get("status"));
    result.put("pagamentoStatus", paymentStatus);
    return result;
  }

  /**
   * Confere pagamentos online ainda pendentes (por exemplo, PIX pago com o portal fechado e aviso
   * perdido enquanto o servidor dormia). Roda ao abrir Meu plano (só o aluno) e ao abrir as
   * mensalidades no painel da academia (student null, todos), no máximo uma vez a cada 30 segundos
   * por mensalidade e 5 mensalidades por vez.
   */
  public void reconcile(UUID student) {
    if (!mp.enabled()) return;
    var charges =
        sql.list(
            """
            SELECT o.cobranca_id FROM pagamento_online o
            JOIN cobranca b ON b.id=o.cobranca_id JOIN contrato c ON c.id=b.contrato_id
            WHERE (?::uuid IS NULL OR c.aluno_id=?) AND b.status='ABERTA' AND o.status='pending'
            AND o.criado_em>now()-interval '3 days'
            GROUP BY o.cobranca_id HAVING max(o.atualizado_em)<now()-interval '30 seconds'
            ORDER BY max(o.atualizado_em) LIMIT 5
            """,
            student,
            student);
    for (var row : charges) {
      UUID chargeId = (UUID) row.get("cobrancaId");
      sql.update(
          "UPDATE pagamento_online SET atualizado_em=now() WHERE cobranca_id=? AND status='pending'",
          chargeId);
      try {
        for (JsonNode payment : mp.searchByReference(chargeId.toString()).path("results"))
          apply(payment, chargeId);
      } catch (RuntimeException e) {
        // A conferência nunca derruba a tela que a chamou; o aviso e a próxima abertura tentam de novo.
        log.warn(
            "event=pagamento_online_conferencia_falhou cobranca={} erro={}",
            chargeId,
            e.getClass().getSimpleName());
      }
    }
  }

  /** Aviso do Mercado Pago (webhook). Só o tipo "payment" interessa. */
  public void webhook(
      Map<String, String> query, JsonNode body, String signature, String requestId) {
    String type = firstNonBlank(query.get("type"), query.get("topic"), body.path("type").asText(""));
    String dataId =
        firstNonBlank(
            query.get("data.id"),
            body.path("data").path("id").asText(""),
            "payment".equals(query.get("topic")) ? query.get("id") : null);
    if (!"payment".equals(type) || dataId == null || !dataId.matches("\\d{1,30}")) return;
    // A assinatura usa o data.id da URL; o aviso no formato antigo (topic/id) vem sem ele. Em todo
    // caso nada é registrado sem consultar o pagamento na API com o token da academia.
    String urlId = query.get("data.id");
    if (!webhookSecret.isBlank()
        && urlId != null
        && !urlId.isBlank()
        && signature != null
        && !signature.isBlank()) verifySignature(signature, requestId, urlId);
    if (!mp.enabled()) return;
    JsonNode payment = mp.findPayment(dataId);
    if (payment == null) {
      log.info("event=webhook_mercadopago_pagamento_desconhecido id={}", dataId);
      return;
    }
    apply(payment, null);
  }

  /** Atualiza a tentativa local e, se o pagamento estiver aprovado, registra na mensalidade. */
  private String apply(JsonNode payment, UUID expectedCharge) {
    if (payment == null) return null;
    String status = payment.path("status").asText("");
    String id = payment.path("id").asText("");
    UUID chargeId;
    try {
      chargeId = UUID.fromString(payment.path("external_reference").asText(""));
    } catch (IllegalArgumentException e) {
      return status;
    }
    if (expectedCharge != null && !expectedCharge.equals(chargeId)) {
      log.warn("event=pagamento_de_outra_mensalidade pagamento={}", id);
      return status;
    }
    if (sql.count("SELECT count(*) FROM cobranca WHERE id=?", chargeId) == 0) return status;
    String type = payment.path("payment_type_id").asText("");
    boolean pix =
        "pix".equals(payment.path("payment_method_id").asText("")) || "bank_transfer".equals(type);
    String method = pix ? "PIX" : "CARTAO";
    BigDecimal amount = payment.path("transaction_amount").decimalValue();
    if (!id.isBlank() && amount.signum() > 0)
      sql.update(
          "INSERT INTO pagamento_online(cobranca_id,metodo,externo_id,valor,status) VALUES(?,?,?,?,?) ON CONFLICT (metodo,externo_id) DO UPDATE SET status=excluded.status,atualizado_em=now()",
          chargeId,
          method,
          id,
          amount,
          status);
    if ("approved".equals(status) && !id.isBlank() && amount.signum() > 0)
      commercial.registerOnline(
          chargeId,
          amount,
          pix ? "PIX" : "account_money".equals(type) ? "TRANSFERENCIA" : "CARTAO",
          "MP-" + id);
    return status;
  }

  private void verifySignature(String header, String requestId, String dataId) {
    String ts = null;
    String v1 = null;
    for (String part : header.split(",")) {
      String[] kv = part.trim().split("=", 2);
      if (kv.length == 2 && kv[0].equals("ts")) ts = kv[1];
      if (kv.length == 2 && kv[0].equals("v1")) v1 = kv[1];
    }
    if (ts == null || v1 == null) throw new ApiException(401, "Assinatura inválida.");
    var manifest = new StringBuilder();
    if (dataId != null && !dataId.isBlank())
      manifest
          .append("id:")
          .append(dataId.matches(".*[A-Za-z].*") ? dataId.toLowerCase(Locale.ROOT) : dataId)
          .append(';');
    if (requestId != null && !requestId.isBlank())
      manifest.append("request-id:").append(requestId).append(';');
    manifest.append("ts:").append(ts).append(';');
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
      String expected =
          HexFormat.of().formatHex(mac.doFinal(manifest.toString().getBytes(StandardCharsets.UTF_8)));
      if (!MessageDigest.isEqual(
          expected.getBytes(StandardCharsets.UTF_8), v1.getBytes(StandardCharsets.UTF_8))) {
        log.warn("event=webhook_mercadopago_assinatura_invalida");
        throw new ApiException(401, "Assinatura inválida.");
      }
    } catch (java.security.GeneralSecurityException e) {
      throw new ApiException(500, "Não foi possível validar o aviso.");
    }
  }

  private static String firstNonBlank(String... values) {
    for (String v : values) if (v != null && !v.isBlank()) return v;
    return null;
  }
}
