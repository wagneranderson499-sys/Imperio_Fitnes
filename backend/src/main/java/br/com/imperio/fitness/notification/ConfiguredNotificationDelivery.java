package br.com.imperio.fitness.notification;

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
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Entrega dos avisos. No portal, o aviso fica gravado e o aluno vê ao entrar. Por e-mail, usa o
 * EmailJS (o Render grátis bloqueia SMTP) com o modelo próprio de avisos; sem ele, tenta SMTP.
 */
@Component
public class ConfiguredNotificationDelivery implements NotificationDelivery {
  private static final Logger log = LoggerFactory.getLogger(ConfiguredNotificationDelivery.class);
  private static final URI EMAILJS = URI.create("https://api.emailjs.com/api/v1.0/email/send");

  private final ObjectProvider<JavaMailSender> senders;
  private final String from;
  private final ObjectMapper json;
  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
  private final String serviceId;
  private final String templateId;
  private final String publicKey;
  private final String privateKey;
  private final String siteUrl;

  public ConfiguredNotificationDelivery(
      ObjectProvider<JavaMailSender> senders,
      @Value("${app.mail-from}") String from,
      ObjectMapper json,
      @Value("${app.emailjs.service-id:}") String serviceId,
      @Value("${app.emailjs.notice-template-id:}") String templateId,
      @Value("${app.emailjs.public-key:}") String publicKey,
      @Value("${app.emailjs.private-key:}") String privateKey,
      @Value("${app.public-url:https://imperio-fitnes.onrender.com}") String siteUrl) {
    this.senders = senders;
    this.from = from;
    this.json = json;
    this.serviceId = serviceId.trim();
    this.templateId = templateId.trim();
    this.publicKey = publicKey.trim();
    this.privateKey = privateKey.trim();
    this.siteUrl = siteUrl.trim().replaceAll("/+$", "");
  }

  /** Se dá para mandar aviso por e-mail. */
  public boolean emailReady() {
    return emailJsReady() || (senders.getIfAvailable() != null && !from.isBlank());
  }

  private boolean emailJsReady() {
    return !serviceId.isEmpty() && !templateId.isEmpty() && !publicKey.isEmpty();
  }

  public Result send(NotificationDtos.Channel channel, String email, String title, String text) {
    if (channel == NotificationDtos.Channel.PORTAL) return new Result(true, "PERSISTIDA_PORTAL");
    if (channel != NotificationDtos.Channel.EMAIL) return new Result(false, "PROVEDOR_NAO_CONFIGURADO");
    if (emailJsReady()) return emailJs(email, title, text);
    var sender = senders.getIfAvailable();
    if (sender == null || from.isBlank()) return new Result(false, "PROVEDOR_NAO_CONFIGURADO");
    try {
      var mail = new SimpleMailMessage();
      mail.setFrom(from);
      mail.setTo(email);
      mail.setSubject(title);
      mail.setText(text);
      sender.send(mail);
      return new Result(true, "ACEITA_SMTP");
    } catch (MailException e) {
      return new Result(false, "FALHA_PROVEDOR");
    }
  }

  private Result emailJs(String email, String title, String text) {
    Map<String, Object> params = new LinkedHashMap<>();
    params.put("to_email", email);
    params.put("subject", title + " · Império Fitness");
    params.put("title", title);
    params.put("message", text);
    params.put("action_label", "Abrir meu plano");
    params.put("action_url", siteUrl + "/portal.html");
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("service_id", serviceId);
    body.put("template_id", templateId);
    body.put("user_id", publicKey);
    if (!privateKey.isEmpty()) body.put("accessToken", privateKey);
    body.put("template_params", params);
    try {
      var request =
          HttpRequest.newBuilder(EMAILJS)
              .timeout(Duration.ofSeconds(10))
              .header("Content-Type", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
              .build();
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() == 200) return new Result(true, "ACEITA_EMAILJS");
      String detail = response.body() == null ? "" : response.body();
      log.warn(
          "EmailJS recusou o aviso: status {} {}",
          response.statusCode(),
          detail.length() > 200 ? detail.substring(0, 200) : detail);
      return new Result(false, "FALHA_PROVEDOR");
    } catch (IOException ex) {
      log.warn("EmailJS indisponível para aviso: {}", ex.getClass().getSimpleName());
      return new Result(false, "FALHA_PROVEDOR");
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      return new Result(false, "FALHA_PROVEDOR");
    }
  }
}
