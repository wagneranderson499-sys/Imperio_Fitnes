package br.com.imperio.fitness.identity;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class SmtpSecurityDelivery implements SecurityDelivery {
  private final ObjectProvider<JavaMailSender> senders;
  private final String from;

  public SmtpSecurityDelivery(
      ObjectProvider<JavaMailSender> senders, @Value("${app.mail-from}") String from) {
    this.senders = senders;
    this.from = from;
  }

  public String deliver(String email, String type, String token) {
    var sender = senders.getIfAvailable();
    if (sender == null || from.isBlank()) return "NAO_CONFIGURADO";
    try {
      var message = new SimpleMailMessage();
      message.setFrom(from);
      message.setTo(email);
      message.setSubject("Império Fitness — " + type);
      message.setText(
          "Use este código somente no formulário oficial da academia: "
              + token
              + "\nValidade: "
              + (type.equals("ATIVACAO") ? "48 horas" : "30 minutos")
              + ". Se não solicitou, ignore.");
      sender.send(message);
      return "ENVIADA";
    } catch (MailException ex) {
      return "FALHOU";
    }
  }
}
