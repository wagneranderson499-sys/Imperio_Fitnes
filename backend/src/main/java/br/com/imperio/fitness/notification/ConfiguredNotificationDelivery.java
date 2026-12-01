package br.com.imperio.fitness.notification;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
public class ConfiguredNotificationDelivery implements NotificationDelivery {
  private final ObjectProvider<JavaMailSender> senders;
  private final String from;

  public ConfiguredNotificationDelivery(
      ObjectProvider<JavaMailSender> senders, @Value("${app.mail-from}") String from) {
    this.senders = senders;
    this.from = from;
  }

  public Result send(NotificationDtos.Channel channel, String email, String title, String text) {
    if (channel == NotificationDtos.Channel.PORTAL) return new Result(true, "PERSISTIDA_PORTAL");
    var sender = senders.getIfAvailable();
    if (channel != NotificationDtos.Channel.EMAIL || sender == null || from.isBlank())
      return new Result(false, "PROVEDOR_NAO_CONFIGURADO");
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
}
