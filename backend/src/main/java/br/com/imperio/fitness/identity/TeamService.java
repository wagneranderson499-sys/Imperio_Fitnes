package br.com.imperio.fitness.identity;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.shared.*;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Contas da equipe (recepção). Só a dona cria e desativa. Conta da equipe entra no painel como
 * administrador, mas sem a marca de dona: não vê a página Vendas nem os totais em dinheiro.
 */
@Service
public class TeamService {
  private final SqlRepository sql;
  private final PasswordEncoder passwords;
  private final AuditService audit;

  public TeamService(SqlRepository sql, PasswordEncoder passwords, AuditService audit) {
    this.sql = sql;
    this.passwords = passwords;
    this.audit = audit;
  }

  private void requireOwner(UUID actor) {
    if (sql.count("SELECT count(*) FROM usuario WHERE id=? AND dono AND excluido_em IS NULL", actor) != 1)
      throw new ApiException(403, "Só a dona da academia mexe nas contas da equipe.");
  }

  public List<Map<String, Object>> list(UUID actor) {
    requireOwner(actor);
    return sql.list(
        "SELECT id,nome,email,ativo,dono,criado_em FROM usuario WHERE papel='ADMIN' AND excluido_em IS NULL ORDER BY dono DESC,nome");
  }

  @Transactional
  public UUID create(UUID actor, String name, String email, String password) {
    requireOwner(actor);
    String n = name == null ? "" : name.trim();
    String e = AuthService.normalizeEmail(email == null ? "" : email);
    require(n.length() >= 3 && n.length() <= 160, "Informe o nome completo.");
    require(e.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"), "E-mail inválido.");
    AuthService.checkPassword(password, password);
    if (sql.count("SELECT count(*) FROM usuario WHERE email=?", e) > 0)
      throw ApiException.conflict("Já existe uma conta com esse e-mail. Use outro e-mail para a equipe.");
    UUID id =
        sql.id(
            "INSERT INTO usuario(email,senha_hash,nome,papel,ativo,email_verificado_em) VALUES(?,?,?,'ADMIN',true,now()) RETURNING id",
            e,
            passwords.encode(password),
            n);
    audit.record(actor, "usuario", id, "CRIAR_EQUIPE", null, Map.of("nome", n, "email", e));
    return id;
  }

  /** Desativa ou reativa uma conta da equipe. A conta desativada sai do painel na hora. */
  @Transactional
  public void setActive(UUID actor, UUID user, boolean active) {
    requireOwner(actor);
    require(!actor.equals(user), "Você não pode desativar a sua própria conta.");
    var row =
        sql.optional("SELECT ativo,dono FROM usuario WHERE id=? AND papel='ADMIN' AND excluido_em IS NULL", user)
            .orElseThrow(() -> new ApiException(404, "Conta não encontrada."));
    require(!Boolean.TRUE.equals(row.get("dono")), "A conta da dona não pode ser desativada por aqui.");
    sql.update(
        "UPDATE usuario SET ativo=?,auth_version=auth_version+1,atualizado_em=now() WHERE id=?", active, user);
    if (!active) sql.update("DELETE FROM spring_session WHERE principal_name=CAST(? AS text)", user);
    audit.record(
        actor, "usuario", user, active ? "REATIVAR_EQUIPE" : "DESATIVAR_EQUIPE",
        Map.of("ativo", row.get("ativo")), Map.of("ativo", active));
  }
}
