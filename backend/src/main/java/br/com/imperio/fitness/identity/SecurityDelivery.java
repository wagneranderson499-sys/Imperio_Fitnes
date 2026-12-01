package br.com.imperio.fitness.identity;

/** The raw token exists only in transit to a configured provider, never in a log or database. */
public interface SecurityDelivery {
  String deliver(String email, String type, String token);
}
