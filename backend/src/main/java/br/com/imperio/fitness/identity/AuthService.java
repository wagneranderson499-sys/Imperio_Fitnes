package br.com.imperio.fitness.identity;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.commercial.PlanVisibility;
import br.com.imperio.fitness.security.*;
import br.com.imperio.fitness.shared.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;

@Service
public class AuthService {
  private final SqlRepository sql;
  private final UserRepository users;
  private final PasswordEncoder passwords;
  private final SecurityDelivery delivery;
  private final AuditService audit;
  private final boolean activation;
  private final String terms;
  private final String dummyHash;
  private final SecurityDeliveryRecorder deliveryRecorder;

  public AuthService(
      SqlRepository sql,
      UserRepository users,
      PasswordEncoder passwords,
      SecurityDelivery delivery,
      AuditService audit,
      SecurityDeliveryRecorder deliveryRecorder,
      @Value("${app.require-activation}") boolean activation,
      @Value("${app.terms-version}") String terms) {
    this.sql = sql;
    this.users = users;
    this.passwords = passwords;
    this.delivery = delivery;
    this.audit = audit;
    this.activation = activation;
    this.terms = terms;
    this.deliveryRecorder = deliveryRecorder;
    dummyHash = passwords.encode(randomToken());
  }

  public UserEntity authenticate(AuthDtos.Login input, boolean admin) {
    var user = users.findByEmail(normalizeEmail(input.email()));
    boolean matches =
        passwords.matches(input.senha(), user.map(UserEntity::getPasswordHash).orElse(dummyHash));
    if (user.isEmpty()
        || !matches
        || !user.get().isActive()
        || (admin && !user.get().getRole().equals("ADMIN")))
      throw new ApiException(401, "Credenciais inválidas.");
    return user.get();
  }

  @Transactional
  public void register(AuthDtos.Register input) {
    checkPassword(input.senha(), input.confirmacaoSenha());
    require(
        input.aceite() && terms.equals(input.versaoTermos()),
        "Aceite a versão vigente dos termos.");
    UUID user =
        create(
            input.nome(),
            input.email(),
            input.celular(),
            input.dataNascimento(),
            input.planoId(),
            passwords.encode(input.senha()),
            !activation,
            "PUBLICO");
    if (user == null) return; // same public response for duplicate email
    sql.update(
        "INSERT INTO consentimento(usuario_id,finalidade,versao,aceito) VALUES(?,'TERMOS',?,true)",
        user,
        terms);
    // A pessoa já escolheu a senha no cadastro: o e-mail só confirma a conta.
    if (activation) issue(user, normalizeEmail(input.email()), "CONFIRMACAO");
  }

  @Transactional
  public UUID invite(AuthDtos.Invite input, UUID actor) {
    UUID user =
        create(
            input.nome(),
            input.email(),
            input.celular(),
            input.dataNascimento(),
            input.planoId(),
            passwords.encode(randomToken()),
            false,
            "ADMIN");
    if (user == null) throw ApiException.conflict("Cadastro não disponível para estes dados.");
    issue(user, normalizeEmail(input.email()), "ATIVACAO");
    UUID student = sql.id("SELECT id FROM aluno WHERE usuario_id=?", user);
    audit.record(actor, "aluno", student, "CONVIDAR", null, Map.of("origem", "ADMIN"));
    return student;
  }

  private UUID create(
      String name,
      String email,
      String phone,
      LocalDate birth,
      UUID plan,
      String hash,
      boolean active,
      String origin) {
    require(
        name.trim().length() >= 3 && !birth.isAfter(LocalDate.now()),
        "Dados cadastrais inválidos.");
    if (plan != null) {
      // Plano "só no administrador" entra só no cadastro feito pela academia; pelo site responde
      // como plano inexistente.
      var row = sql.one("SELECT ativo,publico FROM plano WHERE id=? FOR SHARE", plan);
      if (!PlanVisibility.canEnroll(
          Boolean.TRUE.equals(row.get("ativo")),
          Boolean.TRUE.equals(row.get("publico")),
          "ADMIN".equals(origin))) throw new ApiException(404, "Recurso não encontrado.");
    }
    String normalized = normalizeEmail(email);
    String mobile = phone.replaceAll("[^0-9+]", "");
    require(mobile.matches("\\+?[0-9]{10,15}"), "Celular inválido.");
    var inserted =
        sql.optional(
            """
      INSERT INTO usuario(email,senha_hash,nome,papel,ativo) VALUES(?,?,?,'ALUNO',?)
      ON CONFLICT(email) DO NOTHING RETURNING id
      """,
            normalized,
            hash,
            name.trim(),
            active);
    if (inserted.isEmpty()) return null;
    UUID user = (UUID) inserted.get().get("id");
    UUID student =
        sql.id(
            "INSERT INTO aluno(usuario_id,celular,data_nascimento) VALUES(?,?,?) RETURNING id",
            user,
            mobile,
            birth);
    if (plan != null)
      sql.update(
          "INSERT INTO matricula(aluno_id,plano_id,origem) VALUES(?,?,?)", student, plan, origin);
    return user;
  }

  @Transactional
  public void forgot(String email) {
    sql.optional("SELECT id,email FROM usuario WHERE email=?", normalizeEmail(email))
        .ifPresent(u -> issue((UUID) u.get("id"), (String) u.get("email"), "RECUPERACAO"));
  }

  private void issue(UUID user, String email, String type) {
    issue(user, email, type, null);
  }

  private void issue(UUID user, String email, String type, String destination) {
    sql.one("SELECT id FROM usuario WHERE id=? FOR UPDATE", user);
    sql.update(
        "UPDATE token_seguranca SET usado_em=now() WHERE usuario_id=? AND tipo=? AND usado_em IS NULL",
        user,
        type);
    String token = randomToken();
    sql.update(
        "INSERT INTO token_seguranca(usuario_id,tipo,token_hash,expira_em,destino_email) VALUES(?,?,?,?,?)",
        user,
        type,
        RateLimiter.hash(token),
        java.sql.Timestamp.from(
            Instant.now()
                .plus(
                    type.equals("ATIVACAO") || type.equals("CONFIRMACAO")
                        ? Duration.ofHours(48)
                        : Duration.ofMinutes(30))),
        destination);
    // Delivery after commit: no token can be sent for a rolled-back account.
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCommit() {
            String status = delivery.deliver(email, type, token);
            // JdbcTemplate outside the completed transaction is handled by the separate recorder.
            deliveryRecorder.record(user, type, status);
          }
        });
  }

  @Transactional
  public void consume(AuthDtos.TokenPassword input, String type) {
    checkPassword(input.senha(), input.confirmacaoSenha());
    var token =
        sql.optional(
                "SELECT usuario_id FROM token_seguranca WHERE token_hash=? AND tipo=?",
                RateLimiter.hash(input.token()),
                type)
            .orElseThrow(() -> new ApiException(400, "Código inválido ou expirado."));
    UUID user = (UUID) token.get("usuarioId");
    sql.one("SELECT id FROM usuario WHERE id=? FOR UPDATE", user);
    int consumed =
        sql.update(
            "UPDATE token_seguranca SET usado_em=now() WHERE token_hash=? AND tipo=? AND usado_em IS NULL AND expira_em>now()",
            RateLimiter.hash(input.token()),
            type);
    require(consumed == 1, "Código inválido ou expirado.");
    sql.update(
        """
      UPDATE usuario SET senha_hash=?,auth_version=auth_version+1,atualizado_em=now(),
      ativo=CASE WHEN ?='ATIVACAO' THEN true ELSE ativo END,
      email_verificado_em=CASE WHEN ?='ATIVACAO' THEN now() ELSE email_verificado_em END WHERE id=?
      """,
        passwords.encode(input.senha()),
        type,
        type,
        user);
    revoke(user);
    audit.record(user, "usuario", user, type, null, Map.of("sessoesRevogadas", true));
  }

  @Transactional
  public void change(Actor actor, AuthDtos.PasswordChange input) {
    checkPassword(input.senha(), input.confirmacaoSenha());
    var user = sql.one("SELECT senha_hash FROM usuario WHERE id=? FOR UPDATE", actor.id());
    if (!passwords.matches(input.senhaAtual(), (String) user.get("senhaHash")))
      throw new ApiException(401, "Credenciais inválidas.");
    sql.update(
        "UPDATE usuario SET senha_hash=?,auth_version=auth_version+1,atualizado_em=now() WHERE id=?",
        passwords.encode(input.senha()),
        actor.id());
    revoke(actor.id());
    audit.record(
        actor.id(), "usuario", actor.id(), "ALTERAR_SENHA", null, Map.of("sessoesRevogadas", true));
  }

  @Transactional
  public void requestEmailChange(Actor actor, AuthDtos.EmailChange input) {
    var user = sql.one("SELECT senha_hash,email FROM usuario WHERE id=? FOR UPDATE", actor.id());
    if (!passwords.matches(input.senhaAtual(), (String) user.get("senhaHash")))
      throw new ApiException(401, "Credenciais inválidas.");
    String email = normalizeEmail(input.email());
    if (sql.count("SELECT count(*) FROM usuario WHERE email=?", email) > 0) return;
    issue(actor.id(), email, "EMAIL_CHANGE", email);
  }

  /** Confirma o cadastro feito pelo próprio aluno (sem trocar a senha que ele já escolheu). */
  @Transactional
  public void confirmAccount(AuthDtos.Token input) {
    var token =
        sql.optional(
                "SELECT usuario_id FROM token_seguranca WHERE token_hash=? AND tipo='CONFIRMACAO'",
                RateLimiter.hash(input.token()))
            .orElseThrow(() -> new ApiException(400, "Link inválido ou expirado."));
    UUID user = (UUID) token.get("usuarioId");
    sql.one("SELECT id FROM usuario WHERE id=? FOR UPDATE", user);
    int consumed =
        sql.update(
            "UPDATE token_seguranca SET usado_em=now() WHERE token_hash=? AND tipo='CONFIRMACAO' AND usado_em IS NULL AND expira_em>now()",
            RateLimiter.hash(input.token()));
    require(consumed == 1, "Este link já foi usado ou expirou.");
    sql.update(
        "UPDATE usuario SET ativo=true,email_verificado_em=now(),atualizado_em=now() WHERE id=?",
        user);
    audit.record(user, "usuario", user, "CONFIRMACAO", null, Map.of("emailVerificado", true));
  }

  @Transactional
  public void confirmEmail(AuthDtos.Token input) {
    var token =
        sql.optional(
                "SELECT usuario_id,destino_email FROM token_seguranca WHERE token_hash=? AND tipo='EMAIL_CHANGE'",
                RateLimiter.hash(input.token()))
            .orElseThrow(() -> new ApiException(400, "Código inválido ou expirado."));
    UUID user = (UUID) token.get("usuarioId");
    sql.one("SELECT id FROM usuario WHERE id=? AND ativo FOR UPDATE", user);
    int consumed =
        sql.update(
            "UPDATE token_seguranca SET usado_em=now() WHERE token_hash=? AND tipo='EMAIL_CHANGE' AND usado_em IS NULL AND expira_em>now()",
            RateLimiter.hash(input.token()));
    require(consumed == 1, "Código inválido ou expirado.");
    sql.update(
        "UPDATE usuario SET email=?,email_verificado_em=now(),auth_version=auth_version+1,atualizado_em=now() WHERE id=?",
        token.get("destinoEmail"),
        user);
    revoke(user);
    audit.record(user, "usuario", user, "ALTERAR_EMAIL", null, Map.of("emailVerificado", true));
  }

  private void revoke(UUID user) {
    sql.update(
        "UPDATE token_seguranca SET usado_em=now() WHERE usuario_id=? AND usado_em IS NULL", user);
    // auth_version also invalidates sessions that raced with this deletion.
    sql.update("DELETE FROM spring_session WHERE principal_name=?", user.toString());
  }

  public static String normalizeEmail(String email) {
    return email.trim().toLowerCase(Locale.ROOT);
  }

  public static void checkPassword(String password, String confirmation) {
    require(
        password != null
            && password.length() >= 6
            && password.length() <= 64
            && password.getBytes(StandardCharsets.UTF_8).length <= 72
            && password.equals(confirmation),
        "A senha deve ter de 6 a 64 caracteres e a confirmação precisa ser igual.");
    require(
        !CommonPasswords.isCommon(password),
        "Essa senha é fácil demais de adivinhar. Use outra, por exemplo uma frase curta com um número.");
  }

  private static String randomToken() {
    byte[] bytes = new byte[32];
    new SecureRandom().nextBytes(bytes);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }
}
