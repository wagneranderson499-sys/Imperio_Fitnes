package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import br.com.imperio.fitness.identity.SecurityDelivery;
import br.com.imperio.fitness.security.RateLimiter;
import br.com.imperio.fitness.shared.*;
import com.fasterxml.jackson.databind.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.*;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "app.require-activation=false", "server.servlet.session.cookie.secure=false",
          "app.auth-rate-limit=10000",
      "springdoc.api-docs.enabled=true", "springdoc.swagger-ui.enabled=true",
          "app.absence-enabled=true", "app.billing-reminders=false",
      "logging.level.br.com.imperio.fitness.config.RequestLoggingFilter=WARN"
    })
@Testcontainers
class ApiIT {
  @Container
  static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17.7-alpine");

  static final Path media = createMedia();

  private static Path createMedia() {
    try {
      return Files.createTempDirectory("fitness-it-media-");
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry p) {
    p.add("spring.datasource.url", postgres::getJdbcUrl);
    p.add("spring.datasource.username", postgres::getUsername);
    p.add("spring.datasource.password", postgres::getPassword);
    p.add("app.media-dir", media::toString);
  }

  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  @Autowired SqlRepository sql;
  @Autowired JdbcTemplate jdbc;
  @Autowired PasswordEncoder passwords;
  @Autowired BusinessClock clock;
  @MockitoBean SecurityDelivery mail;
  Client admin;
  UUID plan;
  static final String PASSWORD = "Synthetic-password-2026!";

  @BeforeEach
  void setup() throws Exception {
    var tables =
        jdbc.queryForList(
            "SELECT tablename FROM pg_tables WHERE schemaname='fitness' AND tablename<>'flyway_schema_history'",
            String.class);
    jdbc.execute(
        "TRUNCATE "
            + String.join(",", tables.stream().map(t -> "fitness." + t).toList())
            + " CASCADE");
    sql.update("INSERT INTO home_estado(id) VALUES(1)");
    sql.update(
        "INSERT INTO usuario(email,senha_hash,nome,papel,ativo,email_verificado_em,dono) VALUES(?,?,?,'ADMIN',true,now(),true)",
        "admin@example.test",
        passwords.encode(PASSWORD),
        "Admin Teste");
    reset(mail);
    when(mail.deliver(anyString(), anyString(), anyString())).thenReturn("NAO_CONFIGURADO");
    admin = new Client();
    admin.login("admin@example.test", true);
    plan =
        UUID.fromString(
            admin
                .call("POST", "/api/admin/planos", planBody("Plano Teste", 100, 3, 0), 201)
                .path("id")
                .asText());
  }

  Map<String, Object> planBody(String name, int price, int limit, long revision) {
    return Map.of(
        "nome",
        name,
        "descricao",
        "Plano sintético",
        "precoAtual",
        price,
        "periodicidade",
        "MENSAL",
        "limiteAcessosSemana",
        limit,
        "ativo",
        true,
        "publico",
        true,
        "beneficios",
        List.of("Estrutura"),
        "revisao",
        revision);
  }

  Map<String, Object> registration(String email) {
    return Map.of(
        "nome",
        "Aluno Sintético",
        "email",
        email,
        "celular",
        "+5591999990000",
        "dataNascimento",
        "2000-01-01",
        "planoId",
        plan,
        "senha",
        PASSWORD,
        "confirmacaoSenha",
        PASSWORD,
        "aceite",
        true,
        "versaoTermos",
        "2026-11");
  }

  Client student(String email) throws Exception {
    Client c = new Client();
    c.call("POST", "/api/auth/register", registration(email), 202);
    c.login(email, false);
    return c;
  }

  UUID studentId(Client c) throws Exception {
    return UUID.fromString(c.call("GET", "/api/me", null, 200).path("id").asText());
  }

  JsonNode approve(Client c) throws Exception {
    var enrollment = c.call("GET", "/api/me/matriculas", null, 200).path("items").get(0);
    return admin.call(
        "POST",
        "/api/admin/matriculas/" + enrollment.path("id").asText() + "/decisao",
        Map.of(
            "aprovar",
            true,
            "motivo",
            "Condições revisadas",
            "inicioEm",
            clock.today().toString(),
            "diaVencimento",
            clock.today().getDayOfMonth()),
        200);
  }

  JsonNode payment(String bill, String ref, int amount) throws Exception {
    return admin.call(
        "POST",
        "/api/admin/pagamentos",
        Map.of("cobrancaId", bill, "valor", amount, "forma", "PIX", "referenciaExterna", ref),
        200);
  }

  String bill(Client c) throws Exception {
    return c.call("GET", "/api/me/cobrancas", null, 200).path("items").get(0).path("id").asText();
  }

  UUID exercise() throws Exception {
    return UUID.fromString(
        admin
            .call(
                "POST",
                "/api/admin/exercicios",
                Map.of(
                    "nome",
                    "Agachamento",
                    "grupoMuscular",
                    "Pernas",
                    "instrucoes",
                    "Orientação sintética",
                    "ativo",
                    true),
                201)
            .path("id")
            .asText());
  }

  Map<String, Object> prescription(UUID exercise) {
    return Map.of(
        "exercicioId", exercise, "diaTreino", "A", "ordem", 0, "series", 3, "repeticoes", "12");
  }

  JsonNode template(UUID exercise) throws Exception {
    return admin.call(
        "POST",
        "/api/admin/modelos",
        Map.of(
            "nome",
            "Modelo ABC",
            "divisao",
            "ABC",
            "descricao",
            "Teste",
            "status",
            "APROVADO",
            "exercicios",
            List.of(prescription(exercise)),
            "revisao",
            0),
        201);
  }

  JsonNode assigned(Client c) throws Exception {
    var model = template(exercise());
    return admin.call(
        "POST",
        "/api/admin/treinos/atribuicoes",
        Map.of(
            "alunoId", studentId(c), "modeloId", model.path("id").asText(), "nome", "Ficha Teste"),
        201);
  }

  Map<String, Object> home(String title, List<Map<String, Object>> gallery) {
    return Map.of(
        "banner",
        Map.of(
            "titulo",
            title,
            "descricao",
            "Descrição",
            "textoBotao",
            "Matricule-se",
            "destinoBotao",
            "#planos",
            "ativo",
            true),
        "apresentacao",
        Map.of("titulo", "Academia", "descricao", "Sobre", "diferenciais", List.of()),
        "contato",
        Map.of(
            "whatsapp",
            "",
            "waLink",
            "",
            "instagram",
            "",
            "igLink",
            "",
            "endereco",
            "",
            "horarios",
            "",
            "outros",
            ""),
        "identidade",
        Map.of(
            "bg", "#08090b", "panel", "#151517", "panel2", "#1d1d20", "gold", "#ffc21a", "gold2",
            "#f5d26b", "text", "#f7f5ef", "muted", "#a5a5aa", "border", "#333337"),
        "galeria",
        gallery,
        "planos",
        List.of(Map.of("planoId", plan, "destaque", false)));
  }

  JsonNode draft(String title, long revision) throws Exception {
    return admin.call(
        "PUT",
        "/api/admin/home/rascunho",
        Map.of("revisao", revision, "conteudo", home(title, List.of())),
        200);
  }

  void publish(JsonNode draft) throws Exception {
    admin.call(
        "POST",
        "/api/admin/home/publicar",
        Map.of("id", draft.path("id").asText(), "revisao", draft.path("revisao").asLong()),
        200);
  }

  /** Quantos arquivos de migração existem: todos precisam ter rodado. */
  static long migrationFiles() throws Exception {
    try (var files = java.nio.file.Files.list(java.nio.file.Path.of("src/main/resources/db/migration"))) {
      return files.filter(f -> f.getFileName().toString().matches("V\\d+__.*\\.sql")).count();
    }
  }

  @Test
  void bootsWithPostgresAndAllMigrations() throws Exception {
    new Client().call("GET", "/actuator/health", null, 200);
    assertThat(
            sql.count(
                "SELECT count(*) FROM flyway_schema_history WHERE success AND version IS NOT NULL"))
        .isEqualTo(migrationFiles());
    assertThat(
            sql.count(
                "SELECT count(*) FROM information_schema.tables WHERE table_schema='fitness'"
                    + " AND table_name IN ('rosto_catraca','aluno_antigo','rosto_remover','acesso_catraca')"))
        .isEqualTo(4);
  }

  @Test
  void registrationCreatesAccountStudentEnrollmentAndConsentAtomically() throws Exception {
    var c = student("one@example.test");
    assertThat(
            c.call("GET", "/api/me/matriculas", null, 200)
                .path("items")
                .get(0)
                .path("status")
                .asText())
        .isEqualTo("PENDENTE");
    assertThat(sql.count("SELECT count(*) FROM consentimento")).isEqualTo(1);
    assertThat(sql.count("SELECT count(*) FROM contrato")).isZero();
    String hash =
        (String)
            sql.one("SELECT senha_hash FROM usuario WHERE email='one@example.test'")
                .get("senhaHash");
    assertThat(hash).startsWith("$2");
    assertThat(hash).isNotEqualTo(PASSWORD);
  }

  @Test
  void duplicateEmailIsGenericAndDoesNotDuplicateRows() throws Exception {
    Client c = new Client();
    var first = c.call("POST", "/api/auth/register", registration("same@example.test"), 202);
    var second = c.call("POST", "/api/auth/register", registration("SAME@example.test"), 202);
    assertThat(second).isEqualTo(first);
    assertThat(sql.count("SELECT count(*) FROM aluno")).isEqualTo(1);
  }

  @Test
  void unavailablePlanRollsBackWholeRegistration() throws Exception {
    var body = new HashMap<>(registration("invalid@example.test"));
    body.put("planoId", UUID.randomUUID());
    new Client().call("POST", "/api/auth/register", body, 404);
    assertThat(sql.count("SELECT count(*) FROM usuario WHERE email='invalid@example.test'"))
        .isZero();
  }

  @Test
  void invalidLoginAndAdminLoginAreGeneric() throws Exception {
    var c = student("student@example.test");
    c.call("POST", "/api/auth/logout", Map.of(), 204);
    var wrong =
        new Client()
            .call(
                "POST",
                "/api/auth/login",
                Map.of("email", "absent@example.test", "senha", PASSWORD),
                401);
    assertThat(wrong.path("detail").asText()).isEqualTo("Credenciais inválidas.");
    new Client()
        .call(
            "POST",
            "/api/auth/admin/login",
            Map.of("email", "student@example.test", "senha", PASSWORD),
            401);
  }

  @Test
  void sessionIsPersistedLogoutInvalidatesCapturedCookie() throws Exception {
    var c = student("session@example.test");
    String cookie = c.cookie();
    assertThat(sql.count("SELECT count(*) FROM spring_session WHERE principal_name IS NOT NULL"))
        .isEqualTo(2);
    c.call("POST", "/api/auth/logout", Map.of(), 204);
    var response =
        HttpClient.newHttpClient()
            .send(
                HttpRequest.newBuilder(URI.create(base() + "/api/auth/me"))
                    .header("Cookie", cookie)
                    .GET()
                    .build(),
                HttpResponse.BodyHandlers.ofString());
    assertThat(response.statusCode()).isEqualTo(401);
  }

  @Test
  void anonymousAndStudentCannotAccessAdministrativeEndpoints() throws Exception {
    new Client().call("GET", "/api/admin/alunos", null, 401);
    student("role@example.test").call("GET", "/api/admin/alunos", null, 403);
    new Client().call("GET", "/api/me", null, 401);
  }

  @Test
  void csrfRejectsAuthenticatedMutationWithoutHeader() throws Exception {
    var response = admin.raw("POST", "/api/admin/notificacoes/processamento", "{}", false);
    assertThat(response.statusCode()).isEqualTo(403);
  }

  @Test
  void studentsCannotReadOrModifyOthersSheetsLoadsAndNotifications() throws Exception {
    var a = student("a@example.test");
    var b = student("b@example.test");
    var sheet = assigned(a);
    b.call("GET", "/api/me/treinos/" + sheet.path("id").asText(), null, 404);
    b.call(
        "POST",
        "/api/me/cargas",
        Map.of(
            "fichaExercicioId", sheet.path("exercicios").get(0).path("id").asText(), "cargaKg", 10),
        404);
    b.call(
        "PATCH",
        "/api/me/treinos/" + sheet.path("id").asText(),
        Map.of("nome", "Invasão", "revisao", 0),
        404);
  }

  @Test
  void recoveryUsesHashedSingleUseTokenAndRevokesOldSessions() throws Exception {
    var c = student("recover@example.test");
    String oldCookie = c.cookie();
    new Client()
        .call("POST", "/api/auth/forgot-password", Map.of("email", "recover@example.test"), 202);
    var captor = ArgumentCaptor.forClass(String.class);
    verify(mail).deliver(eq("recover@example.test"), eq("RECUPERACAO"), captor.capture());
    String token = captor.getValue();
    assertThat(sql.one("SELECT token_hash FROM token_seguranca").get("tokenHash"))
        .isEqualTo(RateLimiter.hash(token))
        .isNotEqualTo(token);
    var reset =
        Map.of(
            "token",
            token,
            "senha",
            "New-synthetic-password!",
            "confirmacaoSenha",
            "New-synthetic-password!");
    var anonymous = new Client();
    anonymous.call("POST", "/api/auth/reset-password", reset, 204);
    anonymous.call("POST", "/api/auth/reset-password", reset, 400);
    var response =
        HttpClient.newHttpClient()
            .send(
                HttpRequest.newBuilder(URI.create(base() + "/api/auth/me"))
                    .header("Cookie", oldCookie)
                    .GET()
                    .build(),
                HttpResponse.BodyHandlers.ofString());
    assertThat(response.statusCode()).isEqualTo(401);
    anonymous.call(
        "POST",
        "/api/auth/login",
        Map.of("email", "recover@example.test", "senha", "New-synthetic-password!"),
        200);
  }

  @Test
  void expiredRecoveryTokenIsRejected() throws Exception {
    student("expired@example.test");
    new Client()
        .call("POST", "/api/auth/forgot-password", Map.of("email", "expired@example.test"), 202);
    var captor = ArgumentCaptor.forClass(String.class);
    verify(mail).deliver(eq("expired@example.test"), eq("RECUPERACAO"), captor.capture());
    sql.update("UPDATE token_seguranca SET expira_em=now()-interval '1 minute'");
    new Client()
        .call(
            "POST",
            "/api/auth/reset-password",
            Map.of("token", captor.getValue(), "senha", PASSWORD, "confirmacaoSenha", PASSWORD),
            400);
  }

  @Test
  void administrativeInvitationRequiresActivation() throws Exception {
    admin.call(
        "POST",
        "/api/admin/alunos",
        Map.of(
            "nome",
            "Convidado Teste",
            "email",
            "invited@example.test",
            "celular",
            "+5591999990000",
            "dataNascimento",
            "2000-01-01",
            "planoId",
            plan),
        201);
    new Client()
        .call(
            "POST",
            "/api/auth/login",
            Map.of("email", "invited@example.test", "senha", PASSWORD),
            401);
    var captor = ArgumentCaptor.forClass(String.class);
    verify(mail).deliver(eq("invited@example.test"), eq("ATIVACAO"), captor.capture());
    new Client()
        .call(
            "POST",
            "/api/auth/activate",
            Map.of("token", captor.getValue(), "senha", PASSWORD, "confirmacaoSenha", PASSWORD),
            204);
    new Client().login("invited@example.test", false);
  }

  @Test
  void approvalSnapshotsPriceAndWaitsForPayment() throws Exception {
    var c = student("approve@example.test");
    approve(c);
    admin.call("PUT", "/api/admin/planos/" + plan, planBody("Preço novo", 200, 2, 0), 200);
    var contract = c.call("GET", "/api/me/contratos", null, 200).path("items").get(0);
    assertThat(contract.path("precoContratado").asInt()).isEqualTo(100);
    assertThat(contract.path("limiteAcessosSemana").asInt()).isEqualTo(3);
    assertThat(contract.path("status").asText()).isEqualTo("AGUARDANDO");
  }

  @Test
  void paymentsAreIdempotentAndActivateOnlyAfterSettlement() throws Exception {
    var c = student("pay@example.test");
    approve(c);
    String bill = bill(c);
    var first = payment(bill, "unique-payment", 40);
    var repeat = payment(bill, "unique-payment", 40);
    assertThat(first.path("id")).isEqualTo(repeat.path("id"));
    assertThat(
            c.call("GET", "/api/me/contratos", null, 200)
                .path("items")
                .get(0)
                .path("status")
                .asText())
        .isEqualTo("AGUARDANDO");
    admin.call(
        "POST",
        "/api/admin/pagamentos",
        Map.of(
            "cobrancaId", bill, "valor", 41, "forma", "PIX", "referenciaExterna", "unique-payment"),
        409);
    payment(bill, "remaining", 60);
    assertThat(
            c.call("GET", "/api/me/contratos", null, 200)
                .path("items")
                .get(0)
                .path("status")
                .asText())
        .isEqualTo("ATIVO");
    assertThat(sql.count("SELECT count(*) FROM pagamento")).isEqualTo(2);
  }

  @Test
  void concurrentDuplicatePaymentCreatesOneReceipt() throws Exception {
    var c = student("concurrent@example.test");
    approve(c);
    String bill = bill(c);
    String body =
        json.writeValueAsString(
            Map.of(
                "cobrancaId",
                bill,
                "valor",
                100,
                "forma",
                "PIX",
                "referenciaExterna",
                "concurrent"));
    try (var executor = Executors.newFixedThreadPool(2)) {
      var tasks =
          List.<Callable<Integer>>of(
              () -> admin.raw("POST", "/api/admin/pagamentos", body, true).statusCode(),
              () -> admin.raw("POST", "/api/admin/pagamentos", body, true).statusCode());
      for (var future : executor.invokeAll(tasks)) assertThat(future.get()).isEqualTo(200);
    }
    assertThat(sql.count("SELECT count(*) FROM pagamento")).isEqualTo(1);
  }

  @Test
  void overpaymentAndDuplicateCompetenceAreRejected() throws Exception {
    var c = student("charge@example.test");
    var approval = approve(c);
    admin.call(
        "POST",
        "/api/admin/pagamentos",
        Map.of("cobrancaId", bill(c), "valor", 101, "forma", "PIX", "referenciaExterna", "over"),
        400);
    admin.call(
        "POST",
        "/api/admin/cobrancas",
        Map.of(
            "contratoId",
            approval.path("contratoId").asText(),
            "competencia",
            clock.today().withDayOfMonth(1).toString(),
            "valor",
            100,
            "vencimento",
            clock.today().toString()),
        409);
    assertThat(sql.count("SELECT count(*) FROM pagamento")).isZero();
  }

  @Test
  void cancellationRequiresDecisionAndKeepsFinancialHistory() throws Exception {
    var c = student("cancel@example.test");
    var approval = approve(c);
    var request =
        c.call(
            "POST",
            "/api/me/solicitacoes",
            Map.of(
                "contratoId",
                approval.path("contratoId").asText(),
                "tipo",
                "CANCELAMENTO",
                "motivo",
                "Solicitação teste"),
            201);
    assertThat(
            c.call("GET", "/api/me/contratos", null, 200)
                .path("items")
                .get(0)
                .path("status")
                .asText())
        .isEqualTo("AGUARDANDO");
    admin.call(
        "POST",
        "/api/admin/solicitacoes/" + request.path("id").asText() + "/decisao",
        Map.of("aprovar", true, "motivo", "Condições aprovadas"),
        204);
    assertThat(
            c.call("GET", "/api/me/contratos", null, 200)
                .path("items")
                .get(0)
                .path("status")
                .asText())
        .isEqualTo("CANCELADO");
    assertThat(sql.count("SELECT count(*) FROM cobranca")).isEqualTo(1);
  }

  @Test
  void cancellationOnlyInSevenDaysAfterPayingOrWhenPlanEnds() throws Exception {
    var c = student("cancel7@example.test");
    var approval = approve(c);
    payment(bill(c), "cancel7", 100);
    var body =
        Map.<String, Object>of(
            "contratoId", approval.path("contratoId").asText(), "tipo", "CANCELAMENTO", "motivo", "teste");
    sql.update("UPDATE pagamento SET pago_em=now()-interval '10 days'");
    var plan = c.call("GET", "/api/me/plano", null, 200);
    assertThat(plan.path("cancelamentoLiberado").asBoolean()).isFalse();
    assertThat(plan.path("cancelamentoLiberadoEm").asText()).isNotBlank();
    c.call("POST", "/api/me/solicitacoes", body, 409);
    sql.update("UPDATE pagamento SET pago_em=now()-interval '3 days'");
    assertThat(c.call("GET", "/api/me/plano", null, 200).path("cancelamentoLiberado").asBoolean())
        .isTrue();
    c.call("POST", "/api/me/solicitacoes", body, 201);
    assertThat(c.call("GET", "/api/me/plano", null, 200).path("cancelamentoLiberado").asBoolean())
        .isFalse();
  }

  @Test
  void templateAssignmentAndLoadPersist() throws Exception {
    var c = student("training@example.test");
    var sheet = assigned(c);
    String exercise = sheet.path("exercicios").get(0).path("id").asText();
    c.call("POST", "/api/me/cargas", Map.of("fichaExercicioId", exercise, "cargaKg", 35.5), 201);
    assertThat(
            c.call("GET", "/api/me/cargas?fichaExercicioId=" + exercise, null, 200)
                .path("items")
                .get(0)
                .path("cargaKg")
                .asDouble())
        .isEqualTo(35.5);
    c.call("POST", "/api/me/cargas", Map.of("fichaExercicioId", exercise, "cargaKg", -1), 400);
    sql.update(
        "UPDATE ficha_treino SET vigencia_inicio=current_date-30,vigencia_fim=current_date-1 WHERE id=?",
        UUID.fromString(sheet.path("id").asText()));
    c.call("POST", "/api/me/cargas", Map.of("fichaExercicioId", exercise, "cargaKg", 40), 404);
  }

  @Test
  void planChangeClosesOldContractAndSnapshotsNewConditions() throws Exception {
    var c = student("change-plan@example.test");
    String oldContract = approve(c).path("contratoId").asText();
    String oldBill = bill(c);
    payment(oldBill, "old-contract-paid", 100);
    String destination =
        admin
            .call("POST", "/api/admin/planos", planBody("Novo plano", 150, 4, 0), 201)
            .path("id")
            .asText();
    // A troca de plano pela academia: o contrato antigo é encerrado e o novo guarda o preço novo.
    UUID studentId =
        (UUID)
            sql.one(
                    "SELECT a.id FROM aluno a JOIN usuario u ON u.id=a.usuario_id WHERE u.email=?",
                    "change-plan@example.test")
                .get("id");
    admin.call(
        "POST", "/api/admin/alunos/" + studentId + "/plano", Map.of("planoId", destination), 204);
    assertThat(
            sql.one("SELECT status FROM contrato WHERE id=?", UUID.fromString(oldContract))
                .get("status"))
        .isEqualTo("ENCERRADO");
    var current =
        sql.one(
            "SELECT * FROM contrato WHERE status IN ('ATIVO','AGUARDANDO') AND id<>?",
            UUID.fromString(oldContract));
    assertThat(current.get("planoId")).isEqualTo(UUID.fromString(destination));
    assertThat(current.get("precoContratado").toString()).isEqualTo("150.00");
    assertThat(
            sql.count(
                "SELECT count(*) FROM pagamento WHERE cobranca_id=?", UUID.fromString(oldBill)))
        .isEqualTo(1);
    admin.call("DELETE", "/api/admin/planos/" + destination, null, 409);
  }

  @Test
  void suspensionCannotBypassInitialPaymentAndPreservesFinancialAccess() throws Exception {
    var c = student("suspension@example.test");
    String contract = approve(c).path("contratoId").asText();
    String path = "/api/admin/contratos/" + contract + "/status";
    admin.call("PATCH", path, Map.of("status", "ATIVO", "motivo", "Sem pagamento"), 400);
    payment(bill(c), "activation-payment", 100);
    admin.call(
        "PATCH", path, Map.of("status", "SUSPENSO", "motivo", "Revisão administrativa"), 204);
    assertThat(
            c.call("GET", "/api/me/contratos", null, 200)
                .path("items")
                .get(0)
                .path("status")
                .asText())
        .isEqualTo("SUSPENSO");
    assertThat(c.call("GET", "/api/me/pagamentos", null, 200).path("total").asInt()).isEqualTo(1);
    admin.call("PATCH", path, Map.of("status", "ATIVO", "motivo", "Retomada aprovada"), 204);
    assertThat(sql.count("SELECT count(*) FROM auditoria WHERE acao='ALTERAR_STATUS'"))
        .isEqualTo(2);
  }

  @Test
  void studentCannotCreateOrSwapOwnSheet() throws Exception {
    var c = student("own@example.test");
    var r =
        c.call(
            "POST",
            "/api/me/treinos",
            Map.of("nome", "Própria", "exercicios", List.of(prescription(exercise()))),
            403);
    assertThat(r.path("detail").asText()).contains("definido pela academia");
    assertThat(sql.count("SELECT count(*) FROM ficha_treino")).isZero();
  }

  @Test
  void weeklyRoutineValidatesCardinalityAndExceptionIsIndependent() throws Exception {
    var c = student("routine@example.test");
    // Sem plano com limite de dias, o aluno marca quantos dias quiser, mas sem repetir.
    c.call("PUT", "/api/me/rotina", Map.of("dias", List.of(1, 1, 3)), 400);
    c.call("PUT", "/api/me/rotina", Map.of("dias", List.of(1, 3, 5)), 204);
    LocalDate monday =
        clock.today().with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    c.call(
        "POST",
        "/api/me/rotina/excecoes",
        Map.of(
            "semanaInicio",
            monday.toString(),
            "dias",
            List.of(2, 4, 6),
            "motivo",
            "Troca temporária"),
        204);
    var result = c.call("GET", "/api/me/rotina", null, 200);
    assertThat(result.path("diasPadrao").toString()).isEqualTo("[1,3,5]");
    assertThat(result.path("diasEfetivos").toString()).isEqualTo("[2,4,6]");
  }

  @Test
  void frequencyOnlyUsesStoredIdempotentEvents() throws Exception {
    var c = student("attendance@example.test");
    UUID id = studentId(c);
    assertThat(
            c.call("GET", "/api/me/frequencia", null, 200)
                .path("estatisticas")
                .path("entradas")
                .asInt())
        .isZero();
    var body =
        Map.of(
            "alunoId",
            id,
            "ocorridoEm",
            Instant.now()
                .minusSeconds(60)
                .truncatedTo(java.time.temporal.ChronoUnit.SECONDS)
                .toString(),
            "permitido",
            true,
            "eventoExternoId",
            "attendance-1",
            "motivo",
            "Correção conferida");
    var first = admin.call("POST", "/api/admin/frequencia/ajustes", body, 200);
    assertThat(admin.call("POST", "/api/admin/frequencia/ajustes", body, 200).path("id"))
        .isEqualTo(first.path("id"));
    assertThat(
            c.call("GET", "/api/me/frequencia", null, 200)
                .path("estatisticas")
                .path("entradas")
                .asInt())
        .isEqualTo(1);
    c.call("POST", "/api/admin/frequencia/ajustes", body, 403);
  }

  HttpResponse<String> bridge(String token, String method, String path, Object body)
      throws Exception {
    var b = HttpRequest.newBuilder(URI.create(base() + path)).timeout(Duration.ofSeconds(30));
    if (token != null) b.header("X-Ponte-Token", token);
    b.header("Content-Type", "application/json");
    return HttpClient.newHttpClient()
        .send(
            b.method(
                    method,
                    body == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                .build(),
            HttpResponse.BodyHandlers.ofString());
  }

  @Test
  void gateLetsInOnlyPaidStudentsThroughTheBridge() throws Exception {
    var c = student("gate@example.test");
    UUID id = studentId(c);
    admin.call("PUT", "/api/admin/alunos/" + id + "/catraca", Map.of("idCatraca", "012345"), 400);
    var generated =
        admin
            .call("PUT", "/api/admin/alunos/" + id + "/catraca", Collections.singletonMap("idCatraca", null), 200)
            .path("idCatraca")
            .asText();
    assertThat(generated).matches("[1-9][0-9]{5}");
    admin.call("PUT", "/api/admin/alunos/" + id + "/catraca", Map.of("idCatraca", "1234"), 400);

    admin.call("PUT", "/api/admin/alunos/" + id + "/catraca", Map.of("idCatraca", "432100"), 200);
    var other = student("gate2@example.test");
    admin.call(
        "PUT", "/api/admin/alunos/" + studentId(other) + "/catraca", Map.of("idCatraca", "432100"), 409);
    c.call("POST", "/api/admin/catraca/ponte", null, 403);

    assertThat(
            bridge(null, "POST", "/api/ponte/validar", Map.of("idCatraca", "432100", "eventoId", "evento-0001"))
                .statusCode())
        .isEqualTo(401);
    String old = admin.call("POST", "/api/admin/catraca/ponte", null, 200).path("token").asText();
    String token = admin.call("POST", "/api/admin/catraca/ponte", null, 200).path("token").asText();
    assertThat(bridge(old, "GET", "/api/ponte/lista", null).statusCode()).isEqualTo(401);

    var unpaid =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "432100", "eventoId", "evento-0001"))
                .body());
    assertThat(unpaid.path("liberar").asBoolean()).isFalse();

    approve(c);
    payment(bill(c), "gate-payment", 100);
    var paid =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "432100", "eventoId", "evento-0002"))
                .body());
    assertThat(paid.path("liberar").asBoolean()).as(paid.toString()).isTrue();
    assertThat(paid.path("motivo").asText()).isEqualTo("LIBERADO");
    var again =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "432100", "eventoId", "evento-0002"))
                .body());
    assertThat(again.path("liberar").asBoolean()).isTrue();
    var unknown =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "777", "eventoId", "evento-0003"))
                .body());
    assertThat(unknown.path("motivo").asText()).isEqualTo("NAO_CADASTRADO");

    var list = json.readTree(bridge(token, "GET", "/api/ponte/lista", null).body()).path("alunos");
    assertThat(list.toString()).contains("\"idCatraca\":\"432100\"").contains("\"liberado\":true");

    var offline =
        Map.of(
            "eventos",
            List.of(
                Map.of(
                    "eventoId", "offline-0001",
                    "idCatraca", "432100",
                    "ocorridoEm", Instant.now().minusSeconds(120).toString(),
                    "liberado", true,
                    "motivo", "LIBERADO")));
    assertThat(json.readTree(bridge(token, "POST", "/api/ponte/eventos", offline).body()).path("gravados").asInt())
        .isEqualTo(1);
    assertThat(json.readTree(bridge(token, "POST", "/api/ponte/eventos", offline).body()).path("gravados").asInt())
        .isZero();

    var overview = admin.call("GET", "/api/admin/catraca", null, 200);
    assertThat(overview.path("ponte").path("online").asBoolean()).isTrue();
    assertThat(overview.path("acessos").size()).isEqualTo(4);
    assertThat(
            c.call("GET", "/api/me/frequencia", null, 200)
                .path("estatisticas")
                .path("entradas")
                .asInt())
        .isEqualTo(2);

    var preview =
        admin.call(
            "POST",
            "/api/admin/catraca/importar",
            Map.of("linhas", "Gate Teste;555\nNinguem;556\nx;0", "aplicar", false),
            200);
    assertThat(preview.path("problemas").size()).isGreaterThanOrEqualTo(2);
    admin.call("DELETE", "/api/admin/catraca/ponte", null, 200);
    assertThat(bridge(token, "GET", "/api/ponte/lista", null).statusCode()).isEqualTo(401);
  }

  @Test
  void legacyStudentsEnterUntilTheirOldPlanEnds() throws Exception {
    String token = admin.call("POST", "/api/admin/catraca/ponte", null, 200).path("token").asText();
    String today = clock.today().toString();
    String yesterday = clock.today().minusDays(1).toString();
    var preview =
        admin.call(
            "POST",
            "/api/admin/catraca/antigos/importar",
            Map.of("linhas", "8871;Ana Antiga;" + today + "\n2317;Bia Vencida;" + yesterday + "\n0;x;hoje", "aplicar", false),
            200);
    assertThat(preview.path("validos").size()).isEqualTo(2);
    assertThat(preview.path("problemas").size()).isEqualTo(1);
    admin.call(
        "POST",
        "/api/admin/catraca/antigos/importar",
        Map.of("linhas", "8871;Ana Antiga;" + today + "\n2317;Bia Vencida;" + yesterday, "aplicar", true),
        200);
    var ok =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "8871", "eventoId", "legado-0001")).body());
    assertThat(ok.path("liberar").asBoolean()).as(ok.toString()).isTrue();
    var expired =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "2317", "eventoId", "legado-0002")).body());
    assertThat(expired.path("liberar").asBoolean()).isFalse();
    assertThat(expired.path("motivo").asText()).isEqualTo("PLANO_ANTIGO_VENCIDO");
    var list = json.readTree(bridge(token, "GET", "/api/ponte/lista", null).body()).path("alunos");
    assertThat(list.toString()).contains("\"idCatraca\":\"8871\"");

    // Ligado à conta nova, o número antigo segue o plano da conta (aqui sem plano: barra).
    var c = student("legado@example.test");
    UUID id = studentId(c);
    admin.call("PUT", "/api/admin/catraca/antigos/8871", Map.of("validoAte", today, "alunoId", id.toString()), 200);
    var linked =
        json.readTree(
            bridge(token, "POST", "/api/ponte/validar", Map.of("idCatraca", "8871", "eventoId", "legado-0003")).body());
    assertThat(linked.path("liberar").asBoolean()).isFalse();
    assertThat(admin.call("GET", "/api/admin/catraca/antigos", null, 200).path("itens").size()).isEqualTo(2);
    admin.call("DELETE", "/api/admin/catraca/antigos/2317", null, 200);
    admin.call("DELETE", "/api/admin/catraca/antigos/2317", null, 404);
  }

  @Test
  void discountReportsSalesAndTeam() throws Exception {
    var c = student("desconto@example.test");
    approve(c);
    String bill = bill(c);
    admin.call("POST", "/api/admin/cobrancas/" + bill + "/desconto", Map.of("valor", 100, "motivo", "Tudo"), 400);
    admin.call("POST", "/api/admin/cobrancas/" + bill + "/desconto", Map.of("valor", 10, "motivo", "Aniversário (10%)"), 200);
    var plan = c.call("GET", "/api/me/plano", null, 200).path("mensalidade");
    assertThat(plan.path("valor").decimalValue()).isEqualByComparingTo("90");
    assertThat(plan.path("desconto").decimalValue()).isEqualByComparingTo("10");
    assertThat(plan.path("descontoMotivo").asText()).isEqualTo("Aniversário (10%)");

    var summary = admin.call("GET", "/api/admin/relatorios/resumo?meses=3", null, 200);
    assertThat(summary.path("meses").size()).isEqualTo(3);
    assertThat(summary.path("meses").get(0).has("receita")).isFalse();
    assertThat(admin.call("GET", "/api/admin/eu", null, 200).path("dono").asBoolean()).isTrue();
    var sales = admin.call("GET", "/api/admin/vendas/resumo?meses=2", null, 200);
    assertThat(sales.path("meses").size()).isEqualTo(2);
    assertThat(sales.path("descontosRecentes").get(0).path("desconto").decimalValue()).isEqualByComparingTo("10");
    c.call("GET", "/api/admin/vendas/resumo", null, 403);

    admin.call("POST", "/api/admin/equipe", Map.of("nome", "Recepção Teste", "email", "recepcao@example.test", "senha", "senha curta 1"), 201);
    admin.call("POST", "/api/admin/equipe", Map.of("nome", "Recepção Teste", "email", "recepcao@example.test", "senha", "senha curta 1"), 409);
    var staff = new Client();
    staff.call("POST", "/api/auth/admin/login", Map.of("email", "recepcao@example.test", "senha", "senha curta 1"), 200);
    staff.refresh();
    assertThat(staff.call("GET", "/api/admin/eu", null, 200).path("dono").asBoolean()).isFalse();
    staff.call("GET", "/api/admin/vendas/resumo", null, 403);
    staff.call("GET", "/api/admin/equipe", null, 403);
    staff.call("GET", "/api/admin/relatorios/resumo", null, 200);

    // Link do celular da dona: abre sem login com a chave, sem nome de aluno.
    String key = "chave-de-teste-com-mais-de-32-caracteres-123";
    String hash =
        java.util.HexFormat.of()
            .formatHex(
                java.security.MessageDigest.getInstance("SHA-256")
                    .digest(key.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    sql.update("INSERT INTO link_vendas(chave_hash) VALUES(?)", hash);
    var byLink = salesLink(key);
    assertThat(byLink.statusCode()).isEqualTo(200);
    assertThat(byLink.body()).contains("descontosRecentes").doesNotContain("desconto@example.test").doesNotContain("\"nome\"");
    assertThat(salesLink("chave-errada-com-mais-de-32-caracteres-xyz").statusCode()).isEqualTo(401);
    assertThat(salesLink(null).statusCode()).isEqualTo(401);
    sql.update("UPDATE link_vendas SET revogado_em=now()");
    assertThat(salesLink(key).statusCode()).isEqualTo(401);
  }

  HttpResponse<String> salesLink(String key) throws Exception {
    var b = HttpRequest.newBuilder(URI.create(base() + "/api/public/vendas")).timeout(Duration.ofSeconds(30));
    if (key != null) b.header("X-Vendas-Chave", key);
    return HttpClient.newHttpClient().send(b.GET().build(), HttpResponse.BodyHandlers.ofString());
  }

  @Test
  void notificationsRespectPreferencesTrackReadsAndDeduplicate() throws Exception {
    var c = student("notice@example.test");
    UUID id = studentId(c);
    c.call(
        "PUT",
        "/api/me/preferencias",
        Map.of(
            "preferencias",
            List.of(Map.of("categoria", "GERAL", "canal", "PORTAL", "habilitada", true))),
        204);
    var body =
        Map.of(
            "titulo",
            "Aviso",
            "categoria",
            "GERAL",
            "mensagem",
            "Mensagem teste",
            "destinatarios",
            "ALUNO",
            "alunoId",
            id,
            "canal",
            "PORTAL",
            "chaveDeduplicacao",
            "notice-1");
    var first = admin.call("POST", "/api/admin/notificacoes", body, 200);
    assertThat(admin.call("POST", "/api/admin/notificacoes", body, 200).path("id"))
        .isEqualTo(first.path("id"));
    admin.call("POST", "/api/admin/notificacoes/processamento", Map.of(), 200);
    var notice = c.call("GET", "/api/me/notificacoes", null, 200).path("items").get(0);
    c.call(
        "POST", "/api/me/notificacoes/" + notice.path("id").asText() + "/leitura", Map.of(), 204);
    assertThat(
            c.call("GET", "/api/me/notificacoes", null, 200)
                .path("items")
                .get(0)
                .path("lidaEm")
                .isNull())
        .isFalse();
    assertThat(sql.count("SELECT count(*) FROM tentativa_entrega")).isEqualTo(1);
  }

  @Test
  void missingProviderIsFailureNotSuccessfulDelivery() throws Exception {
    var c = student("external@example.test");
    UUID id = studentId(c);
    c.call(
        "PUT",
        "/api/me/preferencias",
        Map.of(
            "preferencias",
            List.of(Map.of("categoria", "GERAL", "canal", "WHATSAPP", "habilitada", true))),
        204);
    admin.call(
        "POST",
        "/api/admin/notificacoes",
        Map.of(
            "titulo",
            "Aviso",
            "categoria",
            "GERAL",
            "mensagem",
            "Teste",
            "destinatarios",
            "ALUNO",
            "alunoId",
            id,
            "canal",
            "WHATSAPP",
            "chaveDeduplicacao",
            "external"),
        200);
    admin.call("POST", "/api/admin/notificacoes/processamento", Map.of(), 200);
    assertThat(sql.one("SELECT status,erro_resumido FROM entrega_notificacao").get("status"))
        .isEqualTo("FALHOU");
  }

  @Test
  void notificationOptOutIsRecordedAsIgnored() throws Exception {
    var c = student("optout@example.test");
    c.call(
        "PUT",
        "/api/me/preferencias",
        Map.of(
            "preferencias",
            List.of(Map.of("categoria", "PROMOCOES", "canal", "PORTAL", "habilitada", false))),
        204);
    assertThat(
            sql.one("SELECT aceito FROM consentimento WHERE finalidade='NOTIF:PROMOCOES:PORTAL'")
                .get("aceito"))
        .isEqualTo(false);
    admin.call(
        "POST",
        "/api/admin/notificacoes",
        Map.of(
            "titulo",
            "Promoção",
            "categoria",
            "PROMOCOES",
            "mensagem",
            "Teste",
            "destinatarios",
            "ALUNO",
            "alunoId",
            studentId(c),
            "canal",
            "PORTAL",
            "chaveDeduplicacao",
            "optout"),
        200);
    admin.call("POST", "/api/admin/notificacoes/processamento", Map.of(), 200);
    assertThat(sql.one("SELECT status FROM entrega_notificacao").get("status"))
        .isEqualTo("IGNORADA");
    assertThat(c.call("GET", "/api/me/notificacoes", null, 200).path("total").asInt()).isZero();
  }

  @Test
  void homeDraftIsPrivateAndPublishingPreservesHistory() throws Exception {
    var first = draft("Primeira", 0);
    assertThat(
            new Client().call("GET", "/api/public/home", null, 200).path("publicada").asBoolean())
        .isFalse();
    new Client().call("GET", "/api/admin/home/previa", null, 401);
    publish(first);
    draft("Segunda", 0);
    assertThat(
            new Client()
                .call("GET", "/api/public/home", null, 200)
                .path("conteudo")
                .path("banner")
                .path("titulo")
                .asText())
        .isEqualTo("Primeira");
    var second = admin.call("GET", "/api/admin/home/rascunho", null, 200);
    publish(second);
    var restored =
        admin.call(
            "POST",
            "/api/admin/home/versoes/" + first.path("id").asText() + "/restaurar",
            Map.of("revisaoRascunho", 0),
            200);
    assertThat(restored.path("conteudo").path("banner").path("titulo").asText())
        .isEqualTo("Primeira");
    assertThat(new Client().call("GET", "/api/public/home", null, 200).path("id"))
        .isEqualTo(second.path("id"));
  }

  @Test
  void staleDraftCannotOverwriteOrPublish() throws Exception {
    var first = draft("Primeira", 0);
    draft("Atualizada", 0);
    admin.call(
        "PUT",
        "/api/admin/home/rascunho",
        Map.of("revisao", 0, "conteudo", home("Obsoleta", List.of())),
        409);
    admin.call(
        "POST",
        "/api/admin/home/publicar",
        Map.of("id", first.path("id").asText(), "revisao", 0),
        409);
    assertThat(
            new Client().call("GET", "/api/public/home", null, 200).path("publicada").asBoolean())
        .isFalse();
  }

  @Test
  void concurrentPublicationHasOneWinnerAndOnePublicVersion() throws Exception {
    var d = draft("Concorrente", 0);
    String body = json.writeValueAsString(Map.of("id", d.path("id").asText(), "revisao", 0));
    try (var executor = Executors.newFixedThreadPool(2)) {
      var tasks =
          List.<Callable<Integer>>of(
              () -> admin.raw("POST", "/api/admin/home/publicar", body, true).statusCode(),
              () -> admin.raw("POST", "/api/admin/home/publicar", body, true).statusCode());
      var statuses = new ArrayList<Integer>();
      for (var f : executor.invokeAll(tasks)) statuses.add(f.get());
      assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    }
    assertThat(sql.count("SELECT count(*) FROM versao_home WHERE status='PUBLICADA'")).isEqualTo(1);
  }

  @Test
  void uploadIsPrivateUntilReferencedByPublishedVersion() throws Exception {
    var out = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(80, 40, BufferedImage.TYPE_INT_RGB), "png", out);
    var uploaded = admin.multipart("photo.png", "image/png", out.toByteArray(), 201);
    String id = uploaded.path("id").asText();
    new Client().call("GET", "/api/public/midias/" + id, null, 404);
    var d =
        admin.call(
            "PUT",
            "/api/admin/home/rascunho",
            Map.of(
                "revisao",
                0,
                "conteudo",
                home(
                    "Foto",
                    List.of(Map.of("arquivoId", id, "legenda", "Academia", "ativo", true)))),
            200);
    publish(d);
    assertThat(new Client().raw("GET", "/api/public/midias/" + id, null, false).statusCode())
        .isEqualTo(200);
    assertThat(sql.count("SELECT count(*) FROM arquivo_midia")).isEqualTo(1);
  }

  @Test
  void uploadRejectsActiveContentAndNonAdmin() throws Exception {
    admin.multipart("fake.png", "image/png", "<script>bad</script>".getBytes(), 415);
    student("upload@example.test").multipart("fake.png", "image/png", "bad".getBytes(), 403);
    assertThat(sql.count("SELECT count(*) FROM arquivo_midia")).isZero();
  }

  @Test
  void relationalConstraintsRejectOrphansNegativeValuesAndSecondContract() throws Exception {
    assertThatThrownBy(
            () ->
                sql.update(
                    "INSERT INTO aluno(usuario_id,celular,data_nascimento) VALUES(?,'5591999990000','2000-01-01')",
                    UUID.randomUUID()))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    assertThatThrownBy(() -> sql.update("UPDATE plano SET preco_atual=-1 WHERE id=?", plan))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
    var c = student("integrity@example.test");
    approve(c);
    assertThatThrownBy(
            () ->
                sql.update(
                    "INSERT INTO contrato(aluno_id,plano_id,preco_contratado,periodicidade,status,inicio_em,dia_vencimento) SELECT aluno_id,plano_id,preco_contratado,periodicidade,status,inicio_em,dia_vencimento FROM contrato"))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }

  @Test
  void administrativeEditsHaveOptimisticLockAndAudit() throws Exception {
    var c = student("edit@example.test");
    UUID id = studentId(c);
    var body =
        Map.of(
            "nome",
            "Nome Atualizado",
            "celular",
            "+5591999991111",
            "dataNascimento",
            "2000-01-01",
            "ativo",
            false,
            "revisao",
            0,
            "motivo",
            "Pedido de desativação");
    admin.call("PATCH", "/api/admin/alunos/" + id, body, 200);
    admin.call("PATCH", "/api/admin/alunos/" + id, body, 409);
    c.call("GET", "/api/me", null, 401);
    assertThat(admin.call("GET", "/api/admin/auditoria", null, 200).path("total").asInt())
        .isGreaterThanOrEqualTo(2);
    assertThat(sql.count("SELECT count(*) FROM auditoria WHERE acao='EDITAR_ADMIN'")).isEqualTo(1);
  }

  @Test
  void paginationAndSortRejectUnboundedOrInjectedValues() throws Exception {
    admin.call("GET", "/api/admin/alunos?size=10000", null, 400);
    admin.call("GET", "/api/admin/alunos?sort=senha_hash", null, 400);
    admin.call("GET", "/api/admin/alunos?page=-1", null, 400);
  }

  @Test
  void loginRateLimitIsPersistentAndBounded() {
    var limiter = new RateLimiter(sql, 2);
    limiter.check("synthetic-rate");
    limiter.check("synthetic-rate");
    assertThatThrownBy(() -> limiter.check("synthetic-rate"))
        .isInstanceOf(ApiException.class)
        .hasMessageContaining("Muitas tentativas");
    assertThat(
            sql.count(
                "SELECT quantidade FROM tentativa_autenticacao WHERE chave=?",
                RateLimiter.hash("synthetic-rate")))
        .isEqualTo(3);
  }

  @Test
  void publicContractsExposeNoCredentialsAndOpenApiIsGenerated() throws Exception {
    var publicPlans = new Client().call("GET", "/api/public/planos", null, 200);
    assertThat(publicPlans.has("items")).isTrue();
    assertThat(publicPlans.has("total")).isTrue();
    assertThat(publicPlans.toString()).doesNotContain("senhaHash", "authVersion");
    var spec = new Client().call("GET", "/v3/api-docs", null, 200);
    assertThat(spec.path("paths").has("/api/auth/login")).isTrue();
    assertThat(spec.path("paths").has("/api/admin/home/publicar")).isTrue();
    assertThat(
            spec.path("paths").path("/api/admin/alunos").path("post").path("responses").has("201"))
        .isTrue();
    assertThat(spec.path("paths").path("/api/public/home").path("get").path("security").isEmpty())
        .isTrue();
    assertThat(
            spec.path("paths").path("/api/auth/login").path("post").path("parameters").toString())
        .contains("X-CSRF-TOKEN");
    Files.createDirectories(Path.of("target/evidence"));
    json.writerWithDefaultPrettyPrinter()
        .writeValue(Path.of("target/evidence/openapi.json").toFile(), spec);
  }

  @Test
  void passwordChangeRequiresCurrentSecretAndInvalidatesSession() throws Exception {
    var c = student("password@example.test");
    c.call(
        "POST",
        "/api/auth/password",
        Map.of(
            "senhaAtual",
            "wrong",
            "senha",
            "Changed-synthetic-pass!",
            "confirmacaoSenha",
            "Changed-synthetic-pass!"),
        401);
    c.call(
        "POST",
        "/api/auth/password",
        Map.of(
            "senhaAtual",
            PASSWORD,
            "senha",
            "Changed-synthetic-pass!",
            "confirmacaoSenha",
            "Changed-synthetic-pass!"),
        204);
    c.call("GET", "/api/auth/me", null, 401);
    new Client()
        .call(
            "POST",
            "/api/auth/login",
            Map.of("email", "password@example.test", "senha", "Changed-synthetic-pass!"),
            200);
  }

  @Test
  void emailChangeRequiresReauthenticationAndProofOfNewAddress() throws Exception {
    var c = student("old@example.test");
    c.call(
        "POST",
        "/api/auth/email-change",
        Map.of("email", "new@example.test", "senhaAtual", "wrong"),
        401);
    c.call(
        "POST",
        "/api/auth/email-change",
        Map.of("email", "new@example.test", "senhaAtual", PASSWORD),
        202);
    assertThat(c.call("GET", "/api/me", null, 200).path("email").asText())
        .isEqualTo("old@example.test");
    var token = ArgumentCaptor.forClass(String.class);
    verify(mail).deliver(eq("new@example.test"), eq("EMAIL_CHANGE"), token.capture());
    new Client().call("POST", "/api/auth/confirm-email", Map.of("token", token.getValue()), 204);
    c.call("GET", "/api/me", null, 401);
    new Client().login("new@example.test", false);
  }

  @Test
  void profileDashboardAndConsentsUsePersistedData() throws Exception {
    var c = student("profile@example.test");
    c.call(
        "PATCH",
        "/api/me",
        Map.of(
            "nome",
            "Perfil Atualizado",
            "celular",
            "+5591999992222",
            "objetivo",
            "Força",
            "metaMensal",
            12,
            "revisao",
            0),
        200);
    c.call("PUT", "/api/me/rotina", Map.of("dias", List.of(1, 3, 5)), 204);
    var sheet = assigned(c);
    var dashboard = c.call("GET", "/api/me/dashboard", null, 200);
    assertThat(dashboard.path("metaMensal").asInt()).isEqualTo(12);
    assertThat(dashboard.path("presencasNoMes").asInt()).isZero();
    assertThat(dashboard.path("proximoTreino").path("fichasDisponiveis").get(0).path("id"))
        .isEqualTo(sheet.path("id"));
    assertThat(c.call("GET", "/api/me/consentimentos", null, 200).path("total").asInt())
        .isEqualTo(1);
    c.call(
        "PATCH",
        "/api/me",
        Map.of(
            "nome",
            "Perfil Atualizado",
            "celular",
            "+5591999992222",
            "metaMensal",
            12,
            "revisao",
            0),
        409);
  }

  @Test
  void absencesCreateDeduplicatedCampaignsWithoutInventingAttendance() throws Exception {
    var c = student("absence@example.test");
    var enrollment = c.call("GET", "/api/me/matriculas", null, 200).path("items").get(0);
    admin.call(
        "POST",
        "/api/admin/matriculas/" + enrollment.path("id").asText() + "/decisao",
        Map.of(
            "aprovar",
            true,
            "motivo",
            "Teste histórico",
            "inicioEm",
            clock.today().minusDays(15).toString(),
            "diaVencimento",
            10),
        200);
    payment(bill(c), "absence-pay", 100);
    var first = admin.call("POST", "/api/admin/notificacoes/ausencias", Map.of(), 200);
    assertThat(first.path("criadas").asInt()).isEqualTo(1);
    assertThat(
            admin
                .call("POST", "/api/admin/notificacoes/ausencias", Map.of(), 200)
                .path("criadas")
                .asInt())
        .isZero();
    assertThat(sql.count("SELECT count(*) FROM acesso_catraca")).isZero();
    admin.call("POST", "/api/admin/notificacoes/processamento", Map.of(), 200);
    assertThat(sql.one("SELECT status FROM entrega_notificacao").get("status"))
        .isEqualTo("IGNORADA");
  }

  @Test
  void templateEditsDoNotRewriteAssignedSheets() throws Exception {
    var c = student("template-edit@example.test");
    UUID exercise = exercise();
    var model = template(exercise);
    var sheet =
        admin.call(
            "POST",
            "/api/admin/treinos/atribuicoes",
            Map.of(
                "alunoId", studentId(c), "modeloId", model.path("id").asText(), "nome", "Original"),
            201);
    admin.call(
        "PUT",
        "/api/admin/modelos/" + model.path("id").asText(),
        Map.of(
            "nome",
            "Atualizado",
            "divisao",
            "AB",
            "descricao",
            "",
            "status",
            "APROVADO",
            "exercicios",
            List.of(
                Map.of(
                    "exercicioId",
                    exercise,
                    "diaTreino",
                    "B",
                    "ordem",
                    0,
                    "series",
                    5,
                    "repeticoes",
                    "8")),
            "revisao",
            0),
        200);
    assertThat(
            c.call("GET", "/api/me/treinos/" + sheet.path("id").asText(), null, 200)
                .path("exercicios")
                .get(0)
                .path("series")
                .asInt())
        .isEqualTo(3);
    admin.call("DELETE", "/api/admin/modelos/" + model.path("id").asText(), null, 204);
    c.call("GET", "/api/me/modelos/" + model.path("id").asText(), null, 404);
  }

  @Test
  void financialHistoryFiltersByDateAndStatus() throws Exception {
    var c = student("filter@example.test");
    approve(c);
    payment(bill(c), "filter-payment", 100);
    var records =
        c.call(
            "GET",
            "/api/me/pagamentos?inicio="
                + clock.today()
                + "&fim="
                + clock.today()
                + "&status=CONFIRMADO",
            null,
            200);
    assertThat(records.path("total").asInt()).isEqualTo(1);
    assertThat(c.call("GET", "/api/me/cobrancas?status=PAGA", null, 200).path("total").asInt())
        .isEqualTo(1);
    assertThat(c.call("GET", "/api/me/pagamentos?status=PENDENTE", null, 200).path("total").asInt())
        .isZero();
    c.call("GET", "/api/me/pagamentos?status=INVALIDO", null, 400);
  }

  @Test
  void publicationFailureRollsBackPointerAndAllStatuses() throws Exception {
    var old = draft("Publicada", 0);
    publish(old);
    var fresh = draft("Não deve publicar", 0);
    jdbc.execute(
        "CREATE FUNCTION fitness.test_fail_publish() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic failure'; END $$");
    jdbc.execute(
        "CREATE TRIGGER test_fail_publish BEFORE INSERT ON fitness.historico_publicacao FOR EACH ROW EXECUTE FUNCTION fitness.test_fail_publish()");
    try {
      admin.call(
          "POST",
          "/api/admin/home/publicar",
          Map.of("id", fresh.path("id").asText(), "revisao", 0),
          500);
      assertThat(new Client().call("GET", "/api/public/home", null, 200).path("id"))
          .isEqualTo(old.path("id"));
      assertThat(admin.call("GET", "/api/admin/home/rascunho", null, 200).path("id"))
          .isEqualTo(fresh.path("id"));
    } finally {
      jdbc.execute("DROP TRIGGER test_fail_publish ON fitness.historico_publicacao");
      jdbc.execute("DROP FUNCTION fitness.test_fail_publish()");
    }
  }

  @Test
  void databaseRejectsDraftPublicPointer() throws Exception {
    var d = draft("Privado", 0);
    assertThatThrownBy(
            () ->
                sql.update(
                    "UPDATE home_estado SET versao_publicada=? WHERE id=1",
                    UUID.fromString(d.path("id").asText())))
        .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
  }

  @Test
  void leastPrivilegeRoleCannotChangeSchemaOrAudit() throws Exception {
    jdbc.execute(
        "DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='fitness_app') THEN CREATE ROLE fitness_app NOLOGIN; END IF; END $$");
    jdbc.execute("GRANT USAGE ON SCHEMA fitness TO fitness_app");
    jdbc.execute(Files.readString(Path.of("../scripts/deploy/database-grants.sql")));
    try (var connection = jdbc.getDataSource().getConnection();
        var statement = connection.createStatement()) {
      statement.execute("SET ROLE fitness_app");
      try {
        assertThat(statement.executeQuery("SELECT count(*) FROM fitness.plano").next()).isTrue();
        assertThatThrownBy(() -> statement.execute("DELETE FROM fitness.auditoria"))
            .isInstanceOf(java.sql.SQLException.class);
        assertThatThrownBy(() -> statement.execute("CREATE TABLE fitness.forbidden(id integer)"))
            .isInstanceOf(java.sql.SQLException.class);
      } finally {
        statement.execute("RESET ROLE");
      }
    }
  }

  @Test
  void corsRejectsUnapprovedOriginsAndCookiesAreHttpOnly() throws Exception {
    var response =
        HttpClient.newHttpClient()
            .send(
                HttpRequest.newBuilder(URI.create(base() + "/api/auth/csrf"))
                    .header("Origin", "https://attacker.example.test")
                    .header("Access-Control-Request-Method", "POST")
                    .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                    .build(),
                HttpResponse.BodyHandlers.ofString());
    assertThat(response.statusCode()).isEqualTo(403);
    var csrf =
        HttpClient.newHttpClient()
            .send(
                HttpRequest.newBuilder(URI.create(base() + "/api/auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
    assertThat(csrf.headers().firstValue("set-cookie").orElseThrow())
        .contains("HttpOnly", "SameSite=Lax");
  }

  @Test
  void registrationCannotEscalateRoleAndInvalidBirthIsRejected() throws Exception {
    var input = new HashMap<>(registration("escalate@example.test"));
    input.put("papel", "ADMIN");
    new Client().call("POST", "/api/auth/register", input, 400);
    input.remove("papel");
    input.put("dataNascimento", clock.today().plusDays(1).toString());
    new Client().call("POST", "/api/auth/register", input, 400);
    assertThat(sql.count("SELECT count(*) FROM usuario WHERE papel='ADMIN'")).isEqualTo(1);
  }

  String base() {
    return "http://127.0.0.1:" + port;
  }

  class Client {
    final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
    final HttpClient client =
        HttpClient.newBuilder()
            .cookieHandler(cookies)
            .connectTimeout(Duration.ofSeconds(10))
            .build();
    String csrf;

    Client() throws Exception {
      refresh();
    }

    void refresh() throws Exception {
      var response = raw("GET", "/api/auth/csrf", null, false);
      assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
      csrf = json.readTree(response.body()).path("token").asText();
    }

    void login(String email, boolean isAdmin) throws Exception {
      call(
          "POST",
          isAdmin ? "/api/auth/admin/login" : "/api/auth/login",
          Map.of("email", email, "senha", PASSWORD),
          200);
      refresh();
    }

    String cookie() {
      return String.join(
          "; ",
          cookies.getCookieStore().getCookies().stream()
              .map(c -> c.getName() + "=" + c.getValue())
              .toList());
    }

    HttpResponse<String> raw(String method, String path, String body, boolean token)
        throws Exception {
      var builder =
          HttpRequest.newBuilder(URI.create(base() + path)).timeout(Duration.ofSeconds(30));
      if (token) builder.header("X-CSRF-TOKEN", csrf);
      if (body != null) builder.header("Content-Type", "application/json");
      return client.send(
          builder
              .method(
                  method,
                  body == null
                      ? HttpRequest.BodyPublishers.noBody()
                      : HttpRequest.BodyPublishers.ofString(body))
              .build(),
          HttpResponse.BodyHandlers.ofString());
    }

    JsonNode call(String method, String path, Object body, int expected) throws Exception {
      var response =
          raw(
              method,
              path,
              body == null ? null : json.writeValueAsString(body),
              !method.equals("GET"));
      assertThat(response.statusCode())
          .as(method + " " + path + " => " + response.body())
          .isEqualTo(expected);
      return response.body().isBlank() ? json.nullNode() : json.readTree(response.body());
    }

    JsonNode multipart(String filename, String mime, byte[] bytes, int expected) throws Exception {
      String boundary = "FitnessBoundary" + UUID.randomUUID();
      var output = new ByteArrayOutputStream();
      output.write(
          ("--"
                  + boundary
                  + "\r\nContent-Disposition: form-data; name=\"alt\"\r\n\r\nImagem teste\r\n--"
                  + boundary
                  + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\""
                  + filename
                  + "\"\r\nContent-Type: "
                  + mime
                  + "\r\n\r\n")
              .getBytes());
      output.write(bytes);
      output.write(("\r\n--" + boundary + "--\r\n").getBytes());
      var response =
          client.send(
              HttpRequest.newBuilder(URI.create(base() + "/api/admin/uploads"))
                  .header("X-CSRF-TOKEN", csrf)
                  .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                  .POST(HttpRequest.BodyPublishers.ofByteArray(output.toByteArray()))
                  .build(),
              HttpResponse.BodyHandlers.ofString());
      assertThat(response.statusCode()).as(response.body()).isEqualTo(expected);
      return json.readTree(response.body());
    }
  }
}
