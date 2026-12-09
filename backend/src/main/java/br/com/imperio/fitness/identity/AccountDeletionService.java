package br.com.imperio.fitness.identity;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * O aluno exclui a própria conta (portal e app). Confirma com a senha; cancela o plano e apaga os
 * dados pessoais numa transação só (veja {@link AccountErasure}).
 */
@Service
public class AccountDeletionService {
  private final SqlRepository sql;
  private final PasswordEncoder passwords;
  private final BusinessClock clock;
  private final AuditService audit;

  public AccountDeletionService(
      SqlRepository sql, PasswordEncoder passwords, BusinessClock clock, AuditService audit) {
    this.sql = sql;
    this.passwords = passwords;
    this.clock = clock;
    this.audit = audit;
  }

  @Transactional
  public void delete(Actor actor, String password) {
    if (!"ALUNO".equals(actor.role()))
      throw new ApiException(403, "Só a conta de aluno pode ser excluída por aqui.");
    var user =
        sql.one(
            "SELECT senha_hash FROM usuario WHERE id=? AND excluido_em IS NULL FOR UPDATE",
            actor.id());
    if (password == null || !passwords.matches(password, (String) user.get("senhaHash")))
      throw new ApiException(401, "Senha incorreta.");
    sql.update(AccountErasure.CANCEL_CONTRACTS, clock.today(), actor.id());
    for (String step : AccountErasure.STEPS) {
      Object[] args = new Object[AccountErasure.parameters(step)];
      Arrays.fill(args, actor.id());
      sql.update(step, args);
    }
    audit.record(
        actor.id(), "usuario", actor.id(), "EXCLUIR_CONTA", null, Map.of("dadosApagados", true));
  }
}
