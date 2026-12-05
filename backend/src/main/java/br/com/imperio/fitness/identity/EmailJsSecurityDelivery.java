package br.com.imperio.fitness.identity;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

/**
 * Envia os e-mails de segurança (ativação, recuperação de senha, troca de e-mail) pela API REST
 * do EmailJS, via HTTPS. O plano grátis do Render bloqueia as portas de SMTP, então este é o
 * caminho padrão em produção. Sem as chaves configuradas, usa o envio SMTP original.
 *
 * <p>O token vai apenas no link do e-mail (no fragmento #, que o navegador não envia a
 * servidores); nunca é gravado em log.
 */
@Component
@Primary
public class EmailJsSecurityDelivery implements SecurityDelivery {
  private static final Logger log = LoggerFactory.getLogger(EmailJsSecurityDelivery.class);
  private static final URI ENDPOINT = URI.create("https://api.emailjs.com/api/v1.0/email/send");

  private final SmtpSecurityDelivery fallback;
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
  private final String serviceId;
  private final String templateId;
  private final String publicKey;
  private final String privateKey;
  private final String siteUrl;

  public EmailJsSecurityDelivery(
      SmtpSecurityDelivery fallback,
      ObjectMapper json,
      @Value("${app.emailjs.service-id:}") String serviceId,
      @Value("${app.emailjs.template-id:}") String templateId,
      @Value("${app.emailjs.public-key:}") String publicKey,
      @Value("${app.emailjs.private-key:}") String privateKey,
      @Value("${app.public-url:https://imperio-fitnes.onrender.com}") String siteUrl) {
    this.fallback = fallback;
    this.json = json;
    this.serviceId = serviceId.trim();
    this.templateId = templateId.trim();
    this.publicKey = publicKey.trim();
    this.privateKey = privateKey.trim();
    this.siteUrl = siteUrl.trim().replaceAll("/+$", "");
  }

  private record Text(
      String slug, String subject, String title, String message, String action, String validity) {}

  private static Text text(String type) {
    return switch (type) {
      case "ATIVACAO" ->
          new Text(
              "ativacao",
              "Ative sua conta na Império Fitness",
              "Bem-vindo(a) à Império Fitness!",
              "Seu cadastro foi recebido. Falta só um passo: clique no botão abaixo, crie a sua"
                  + " senha e a sua conta estará ativa.",
              "Ativar minha conta",
              "48 horas");
      case "CONFIRMACAO" ->
          new Text(
              "confirmacao",
              "Confirme seu cadastro na Império Fitness",
              "Bem-vindo(a) à Império Fitness!",
              "Seu cadastro foi recebido. Para ativar a sua conta, é só confirmar o seu e-mail"
                  + " clicando no botão abaixo. Depois, entre com o e-mail e a senha que você criou.",
              "Confirmar meu cadastro",
              "48 horas");
      case "RECUPERACAO" ->
          new Text(
              "recuperacao",
              "Redefinição de senha · Império Fitness",
              "Vamos criar uma nova senha?",
              "Recebemos um pedido para redefinir a senha da sua conta. Clique no botão abaixo"
                  + " para escolher uma nova senha.",
              "Criar nova senha",
              "30 minutos");
      default ->
          new Text(
              "email",
              "Confirme seu novo e-mail · Império Fitness",
              "Confirme seu novo e-mail",
              "Este endereço foi informado como o novo e-mail da sua conta. Clique no botão abaixo"
                  + " para confirmar a troca.",
              "Confirmar e-mail",
              "30 minutos");
    };
  }

  @Override
  public String deliver(String email, String type, String token) {
    if (serviceId.isEmpty() || templateId.isEmpty() || publicKey.isEmpty())
      return fallback.deliver(email, type, token);
    Text t = text(type);
    Map<String, Object> params = new LinkedHashMap<>();
    params.put("to_email", email);
    params.put("subject", t.subject());
    params.put("title", t.title());
    params.put("message", t.message());
    params.put("action_label", t.action());
    params.put("action_url", siteUrl + "/conta.html#tipo=" + t.slug() + "&token=" + token);
    params.put("validity", t.validity());
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("service_id", serviceId);
    body.put("template_id", templateId);
    body.put("user_id", publicKey);
    if (!privateKey.isEmpty()) body.put("accessToken", privateKey);
    body.put("template_params", params);
    try {
      var request =
          HttpRequest.newBuilder(ENDPOINT)
              .timeout(Duration.ofSeconds(10))
              .header("Content-Type", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
              .build();
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() == 200) return "ENVIADA";
      String detail = response.body() == null ? "" : response.body();
      log.warn(
          "EmailJS recusou o envio ({}): status {} {}",
          type,
          response.statusCode(),
          detail.length() > 200 ? detail.substring(0, 200) : detail);
      return "FALHOU";
    } catch (IOException ex) {
      log.warn("EmailJS indisponível ({}): {}", type, ex.getClass().getSimpleName());
      return "FALHOU";
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      return "FALHOU";
    }
  }
}
