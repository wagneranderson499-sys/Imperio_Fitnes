package br.com.imperio.fitness.notification;

public interface NotificationDelivery {
  record Result(boolean sent, String code) {}

  Result send(NotificationDtos.Channel channel, String email, String title, String message);
}
