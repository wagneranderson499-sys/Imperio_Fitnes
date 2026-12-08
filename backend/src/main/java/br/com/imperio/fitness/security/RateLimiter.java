package br.com.imperio.fitness.security;

import br.com.imperio.fitness.shared.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class RateLimiter {
  private final SqlRepository sql;
  private final int limit;

  public RateLimiter(SqlRepository sql, @Value("${app.auth-rate-limit:20}") int limit) {
    this.sql = sql;
    this.limit = limit;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = ApiException.class)
  public void check(String key) {
    count(key, limit, 15);
  }

  /**
   * No máximo {@code max} tentativas por {@code minutes} minutos para a mesma chave. O valor de
   * app.auth-rate-limit escala todos os limites (20 = normal; os testes usam um valor alto).
   */
  @Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = ApiException.class)
  public void check(String key, int max, int minutes) {
    count(key, Math.max(1, (long) max * limit / 20), minutes);
  }

  private void count(String key, long max, int minutes) {
    var row =
        sql.one(
            """
      INSERT INTO tentativa_autenticacao(chave,janela,quantidade) VALUES(?,now(),1)
      ON CONFLICT(chave) DO UPDATE SET
      quantidade=CASE WHEN tentativa_autenticacao.janela < now()-(? * interval '1 minute') THEN 1 ELSE tentativa_autenticacao.quantidade+1 END,
      janela=CASE WHEN tentativa_autenticacao.janela < now()-(? * interval '1 minute') THEN now() ELSE tentativa_autenticacao.janela END
      RETURNING quantidade
      """,
            hash(key),
            minutes,
            minutes);
    if (((Number) row.get("quantidade")).intValue() > max)
      throw new ApiException(429, "Muitas tentativas. Tente novamente mais tarde.");
  }

  public static String hash(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
