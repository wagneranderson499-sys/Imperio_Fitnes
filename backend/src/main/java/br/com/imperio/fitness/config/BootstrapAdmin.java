package br.com.imperio.fitness.config;

import br.com.imperio.fitness.identity.AuthService;
import br.com.imperio.fitness.shared.*;
import java.nio.file.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@ConditionalOnProperty(name = "app.bootstrap-admin", havingValue = "true")
public class BootstrapAdmin implements ApplicationRunner {
  private final SqlRepository sql;
  private final PasswordEncoder passwords;
  private final TransactionTemplate transactions;
  private final String email;
  private final String name;
  private final String passwordFile;

  public BootstrapAdmin(
      SqlRepository sql,
      PasswordEncoder passwords,
      TransactionTemplate transactions,
      @Value("${BOOTSTRAP_ADMIN_EMAIL}") String email,
      @Value("${BOOTSTRAP_ADMIN_NAME}") String name,
      @Value("${BOOTSTRAP_ADMIN_PASSWORD_FILE}") String passwordFile) {
    this.sql = sql;
    this.passwords = passwords;
    this.transactions = transactions;
    this.email = email;
    this.name = name;
    this.passwordFile = passwordFile;
  }

  @Override
  public void run(ApplicationArguments args) throws Exception {
    Path path = Path.of(passwordFile);
    if (Files.isSymbolicLink(path) || Files.size(path) > 512)
      throw new IllegalStateException("Invalid bootstrap password file");
    if (Files.getFileStore(path).supportsFileAttributeView("posix")) {
      var permissions = Files.getPosixFilePermissions(path);
      if (permissions.stream()
          .anyMatch(p -> p.name().startsWith("GROUP_") || p.name().startsWith("OTHERS_")))
        throw new IllegalStateException("Bootstrap file must be owner-only");
    } else {
      var view = Files.getFileAttributeView(path, java.nio.file.attribute.AclFileAttributeView.class);
      if (view == null) throw new IllegalStateException("Unsupported password file permissions");
      var owner = view.getOwner();
      for (var entry : view.getAcl()) {
        if (entry.type() == java.nio.file.attribute.AclEntryType.ALLOW
            && !entry.principal().equals(owner))
          throw new IllegalStateException("Bootstrap file must be owner-only");
      }
    }
    String password = Files.readString(path).stripTrailing();
    AuthService.checkPassword(password, password);
    if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")
        || name.trim().length() < 3
        || name.length() > 160) throw new IllegalStateException("Invalid bootstrap identity");
    transactions.executeWithoutResult(
        status -> {
          sql.list("SELECT pg_advisory_xact_lock(918273)");
          if (sql.count("SELECT count(*) FROM usuario WHERE papel='ADMIN'") != 0)
            throw new IllegalStateException("Administrator already exists; bootstrap refused");
          UUID id =
              sql.id(
                  "INSERT INTO usuario(email,senha_hash,nome,papel,ativo,email_verificado_em,dono) VALUES(?,?,?,'ADMIN',true,now(),true) RETURNING id",
                  AuthService.normalizeEmail(email),
                  passwords.encode(password),
                  name.trim());
          sql.update(
              "INSERT INTO auditoria(usuario_id,entidade,entidade_id,acao,depois_json) VALUES(?,'usuario',?,'BOOTSTRAP','{\"papel\":\"ADMIN\"}')",
              id,
              id);
        });
  }
}
