package br.com.imperio.fitness.identity;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.SqlRepository;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import org.springframework.stereotype.Service;

/**
 * Tokens do aplicativo. O aluno entra uma vez e o app fica logado; cada uso empurra a validade
 * para mais {@link #DAYS} dias. Só alunos ativos e não excluídos recebem token, e o token morre
 * quando a senha muda (auth_version) ou quando a conta é desativada.
 */
@Service
public class AppTokens {
  public static final int DAYS = 90;
  private static final SecureRandom RANDOM = new SecureRandom();
  private final SqlRepository sql;

  public AppTokens(SqlRepository sql) {
    this.sql = sql;
  }

  public String issue(UserEntity user, String device) {
    byte[] raw = new byte[32];
    RANDOM.nextBytes(raw);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    sql.update(
        "INSERT INTO token_app(usuario_id,token_hash,auth_version,dispositivo,expira_em)"
            + " VALUES(?,?,?,?,now()+make_interval(days=>?))",
        user.getId(),
        hash(token),
        user.getAuthVersion(),
        device(device),
        DAYS);
    return token;
  }

  /** O aluno dono do token, se o token ainda vale. Renova a validade a cada uso. */
  public Optional<Actor> resolve(String token) {
    if (!wellFormed(token)) return Optional.empty();
    var row =
        sql.optional(
            "SELECT t.id,u.id AS usuario_id,u.papel,u.auth_version FROM token_app t JOIN usuario u ON u.id=t.usuario_id"
                + " WHERE t.token_hash=? AND t.revogado_em IS NULL AND t.expira_em>now()"
                + " AND t.auth_version=u.auth_version AND u.ativo AND u.excluido_em IS NULL AND u.papel='ALUNO'",
            hash(token));
    if (row.isEmpty()) return Optional.empty();
    var r = row.get();
    sql.update(
        "UPDATE token_app SET usado_em=now(),expira_em=now()+make_interval(days=>?) WHERE id=? AND usado_em<now()-interval '1 hour'",
        DAYS,
        r.get("id"));
    return Optional.of(
        new Actor(
            (UUID) r.get("usuarioId"),
            (String) r.get("papel"),
            ((Number) r.get("authVersion")).longValue(),
            Instant.now().getEpochSecond()));
  }

  public void revoke(String token) {
    if (!wellFormed(token)) return;
    sql.update(
        "UPDATE token_app SET revogado_em=now() WHERE token_hash=? AND revogado_em IS NULL",
        hash(token));
  }

  private static boolean wellFormed(String token) {
    return AppTokensRules.wellFormed(token);
  }

  private static String device(String device) {
    return AppTokensRules.device(device);
  }

  private static String hash(String token) {
    return AppTokensRules.hash(token);
  }
}
