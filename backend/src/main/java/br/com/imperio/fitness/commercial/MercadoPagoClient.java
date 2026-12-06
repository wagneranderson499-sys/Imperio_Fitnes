package br.com.imperio.fitness.commercial;

import br.com.imperio.fitness.shared.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Chamadas à API do Mercado Pago. O access token fica só no servidor, nunca vai para o site. */
@Component
public class MercadoPagoClient {
  private static final Logger log = LoggerFactory.getLogger(MercadoPagoClient.class);
  private static final String API = "https://api.mercadopago.com";

  private final String token;
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

  public MercadoPagoClient(
      @Value("${app.mercadopago.access-token:}") String token, ObjectMapper json) {
    this.token = token == null ? "" : token.trim();
    this.json = json;
  }

  public boolean enabled() {
    return !token.isBlank();
  }

  /** Cria um pagamento PIX; a resposta traz o QR code, o copia e cola e o link do PIX. */
  public JsonNode createPix(
      BigDecimal amount,
      String description,
      String externalReference,
      String email,
      String firstName,
      String notificationUrl) {
    var payer = new LinkedHashMap<String, Object>();
    payer.put("email", email);
    if (firstName != null && !firstName.isBlank()) payer.put("first_name", firstName);
    var body = new LinkedHashMap<String, Object>();
    body.put("transaction_amount", amount);
    body.put("description", description);
    body.put("payment_method_id", "pix");
    body.put("external_reference", externalReference);
    body.put("notification_url", notificationUrl);
    body.put("payer", payer);
    return send("POST", "/v1/payments", body, UUID.randomUUID().toString());
  }

  /**
   * Cria a página de pagamento do Mercado Pago (Checkout Pro) só com cartão, à vista: o PIX tem
   * fluxo próprio dentro do portal.
   */
  public JsonNode createCardPreference(
      BigDecimal amount,
      String title,
      String externalReference,
      String email,
      String backUrl,
      String notificationUrl) {
    var item = new LinkedHashMap<String, Object>();
    item.put("title", title);
    item.put("quantity", 1);
    item.put("unit_price", amount);
    item.put("currency_id", "BRL");
    var methods = new LinkedHashMap<String, Object>();
    methods.put(
        "excluded_payment_types",
        List.of(Map.of("id", "ticket"), Map.of("id", "bank_transfer"), Map.of("id", "atm")));
    methods.put("installments", 1);
    var body = new LinkedHashMap<String, Object>();
    body.put("items", List.of(item));
    if (email != null && !email.isBlank()) body.put("payer", Map.of("email", email));
    body.put("external_reference", externalReference);
    body.put("notification_url", notificationUrl);
    body.put("back_urls", Map.of("success", backUrl, "failure", backUrl, "pending", backUrl));
    body.put("auto_return", "approved");
    body.put("payment_methods", methods);
    return send("POST", "/checkout/preferences", body, null);
  }

  /**
   * Pagamento pelo id, ou null quando o Mercado Pago não conhece esse id (por exemplo, o aviso de
   * teste do botão Simular do painel).
   */
  public JsonNode findPayment(String id) {
    return send("GET", "/v1/payments/" + encode(id), null, null, true);
  }

  /**
   * Identifica as credenciais atuais sem guardar o token: os 12 primeiros hex do SHA-256. Muda
   * quando o token muda (teste para produção, ou a conta que recebe passa a ser outra).
   */
  public String account() {
    try {
      byte[] digest =
          java.security.MessageDigest.getInstance("SHA-256")
              .digest(token.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest, 0, 6);
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Mensagem para o portal conforme o motivo devolvido pelo Mercado Pago. */
  static String refusal(String body) {
    String text = body == null ? "" : body.toLowerCase(Locale.ROOT);
    if (text.contains("without key enabled for qr render"))
      return "A conta do Mercado Pago da academia ainda não tem chave Pix cadastrada. Pague na recepção.";
    if (text.contains("invalid users involved"))
      return "O Mercado Pago recusou o e-mail de quem está pagando. Pague na recepção ou fale com a academia.";
    return "O Mercado Pago não aceitou o pedido agora. Tente de novo em instantes.";
  }

  /** Credenciais de teste antigas (TEST-...) abrem o checkout de teste do Mercado Pago. */
  public boolean sandbox() {
    return token.startsWith("TEST-");
  }

  /** Pagamentos de uma mensalidade (external_reference), do mais recente para o mais antigo. */
  public JsonNode searchByReference(String externalReference) {
    return send(
        "GET",
        "/v1/payments/search?sort=date_created&criteria=desc&external_reference="
            + encode(externalReference),
        null,
        null);
  }

  private static String encode(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }

  private JsonNode send(String method, String path, Object body, String idempotencyKey) {
    return send(method, path, body, idempotencyKey, false);
  }

  private JsonNode send(
      String method, String path, Object body, String idempotencyKey, boolean nullWhenNotFound) {
    if (!enabled())
      throw new ApiException(503, "Pagamento online ainda não configurado. Pague na recepção.");
    String route = path.replaceAll("\\?.*", "").replaceAll("/\\d+$", "/{id}");
    try {
      var request =
          HttpRequest.newBuilder(URI.create(API + path))
              .timeout(Duration.ofSeconds(20))
              .header("Authorization", "Bearer " + token)
              .header("Content-Type", "application/json");
      if (idempotencyKey != null) request.header("X-Idempotency-Key", idempotencyKey);
      request.method(
          method,
          body == null
              ? HttpRequest.BodyPublishers.noBody()
              : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
      var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
      if (nullWhenNotFound && response.statusCode() == 404) return null;
      if (response.statusCode() >= 300) {
        String text = response.body() == null ? "" : response.body();
        log.warn(
            "event=mercadopago_erro status={} route={} detalhe={}",
            response.statusCode(),
            route,
            text.length() > 400 ? text.substring(0, 400) : text);
        throw new ApiException(502, refusal(text));
      }
      return json.readTree(response.body());
    } catch (IOException e) {
      log.warn("event=mercadopago_falha route={} erro={}", route, e.toString());
      throw new ApiException(502, "Não foi possível falar com o Mercado Pago agora. Tente de novo.");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ApiException(502, "Não foi possível falar com o Mercado Pago agora. Tente de novo.");
    }
  }
}
