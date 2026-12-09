package br.com.imperio.fitness.identity;

import br.com.imperio.fitness.security.*;
import br.com.imperio.fitness.shared.ApiException;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService service;
  private final UserRepository users;
  private final RateLimiter limiter;
  private final SecurityContextRepository contexts;
  private final CsrfTokenRepository tokens;
  private final SecurityEvents events;
  private final AccountDeletionService deletion;
  private final AppTokens appTokens;

  public AuthController(
      AuthService service,
      UserRepository users,
      RateLimiter limiter,
      SecurityContextRepository contexts,
      CsrfTokenRepository tokens,
      SecurityEvents events,
      AccountDeletionService deletion,
      AppTokens appTokens) {
    this.service = service;
    this.users = users;
    this.limiter = limiter;
    this.contexts = contexts;
    this.tokens = tokens;
    this.events = events;
    this.deletion = deletion;
    this.appTokens = appTokens;
  }

  @GetMapping("/csrf")
  public Map<String, String> csrf(CsrfToken token) {
    return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
  }

  @PostMapping("/email-change")
  @ResponseStatus(HttpStatus.ACCEPTED)
  public Map<String, String> emailChange(
      @AuthenticationPrincipal Actor actor,
      @Valid @RequestBody AuthDtos.EmailChange input,
      HttpServletRequest request) {
    limit(request, "email", actor.id().toString());
    service.requestEmailChange(actor, input);
    return generic();
  }

  @PostMapping("/confirm-account")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void confirmAccount(@Valid @RequestBody AuthDtos.Token input, HttpServletRequest request) {
    limit(request, "token", "");
    service.confirmAccount(input);
  }

  @PostMapping("/confirm-email")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void confirmEmail(@Valid @RequestBody AuthDtos.Token input, HttpServletRequest request) {
    limit(request, "token", "");
    service.confirmEmail(input);
  }

  @PostMapping({"/login", "/admin/login"})
  public AuthDtos.Session login(
      @Valid @RequestBody AuthDtos.Login body,
      HttpServletRequest request,
      HttpServletResponse response) {
    limit(request, "login", body.email());
    UserEntity user;
    try {
      user = service.authenticate(body, request.getRequestURI().endsWith("/admin/login"));
    } catch (ApiException e) {
      if (e.status() == 401)
        events.record("LOGIN_FALHOU", request.getRequestURI().endsWith("/admin/login") ? "admin" : "login", ClientIp.of(request), body.email());
      throw e;
    }
    request.getSession();
    request.changeSessionId();
    var actor =
        new Actor(
            user.getId(),
            user.getRole(),
            user.getAuthVersion(),
            java.time.Instant.now().getEpochSecond());
    var auth =
        UsernamePasswordAuthenticationToken.authenticated(
            actor, null, List.of(new SimpleGrantedAuthority("ROLE_" + actor.role())));
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(auth);
    SecurityContextHolder.setContext(context);
    contexts.saveContext(context, request, response);
    request
        .getSession()
        .setAttribute(
            org.springframework.session.FindByIndexNameSessionRepository.PRINCIPAL_NAME_INDEX_NAME,
            actor.id().toString());
    tokens.saveToken(null, request, response);
    return new AuthDtos.Session(actor.id(), user.getName(), actor.role());
  }

  /**
   * Login do aplicativo. Só aluno: devolve um token para o app guardar no cofre do celular e mandar
   * em "Authorization: Bearer". Não cria sessão nem cookie.
   */
  @PostMapping("/app/login")
  public AuthDtos.AppSession appLogin(
      @Valid @RequestBody AuthDtos.AppLogin body, HttpServletRequest request) {
    limit(request, "login", body.email());
    UserEntity user;
    try {
      user = service.authenticate(new AuthDtos.Login(body.email(), body.senha()), false);
    } catch (ApiException e) {
      if (e.status() == 401) events.record("LOGIN_FALHOU", "app", ClientIp.of(request), body.email());
      throw e;
    }
    if (!"ALUNO".equals(user.getRole()))
      throw new ApiException(403, "O app é só para alunos. A equipe usa o painel no site.");
    String token = appTokens.issue(user, body.dispositivo());
    return new AuthDtos.AppSession(
        token, user.getId(), user.getName(), user.getRole(), AppTokens.DAYS);
  }

  /** Sair do app: o token deste aparelho deixa de valer. */
  @PostMapping("/app/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void appLogout(HttpServletRequest request) {
    String header = request.getHeader("Authorization");
    if (header != null && header.startsWith(AppTokenFilter.PREFIX))
      appTokens.revoke(header.substring(AppTokenFilter.PREFIX.length()).trim());
    SecurityContextHolder.clearContext();
  }

  @PostMapping("/register")
  @ResponseStatus(HttpStatus.ACCEPTED)
  public Map<String, String> register(
      @Valid @RequestBody AuthDtos.Register body, HttpServletRequest request) {
    limit(request, "register", body.email());
    service.register(body);
    return generic();
  }

  @PostMapping("/forgot-password")
  @ResponseStatus(HttpStatus.ACCEPTED)
  public Map<String, String> forgot(
      @Valid @RequestBody AuthDtos.EmailRequest body, HttpServletRequest request) {
    limit(request, "forgot", body.email());
    service.forgot(body.email());
    return generic();
  }

  @PostMapping("/reset-password")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void reset(@Valid @RequestBody AuthDtos.TokenPassword body, HttpServletRequest request) {
    limit(request, "token", "");
    service.consume(body, "RECUPERACAO");
  }

  @PostMapping("/activate")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void activate(
      @Valid @RequestBody AuthDtos.TokenPassword body, HttpServletRequest request) {
    limit(request, "token", "");
    service.consume(body, "ATIVACAO");
  }

  @GetMapping("/me")
  public AuthDtos.Session me(@AuthenticationPrincipal Actor actor) {
    var user = users.findById(actor.id()).orElseThrow();
    return new AuthDtos.Session(actor.id(), user.getName(), actor.role());
  }

  @PostMapping("/password")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void password(
      @AuthenticationPrincipal Actor actor,
      @Valid @RequestBody AuthDtos.PasswordChange body,
      HttpServletRequest request) {
    limit(request, "password", actor.id().toString());
    service.change(actor, body);
    invalidate(request);
  }

  /** O aluno exclui a própria conta (exigido pela Apple para o app); a sessão termina na hora. */
  @PostMapping("/delete-account")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deleteAccount(
      @AuthenticationPrincipal Actor actor,
      @Valid @RequestBody AuthDtos.AccountDeletion body,
      HttpServletRequest request) {
    limit(request, "password", actor.id().toString());
    deletion.delete(actor, body.senha());
    invalidate(request);
  }

  @PostMapping("/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void logout(HttpServletRequest request) {
    invalidate(request);
  }

  private void invalidate(HttpServletRequest request) {
    if (request.getSession(false) != null) request.getSession(false).invalidate();
    SecurityContextHolder.clearContext();
  }

  // Limites por ação, por IP e por conta. Os que mandam e-mail são mais baixos para ninguém gastar
  // a cota mensal do EmailJS (200) pedindo link repetido.
  private record Limit(int perIp, int perAccount, int minutes) {}

  private static final Map<String, Limit> LIMITS =
      Map.of(
          "login", new Limit(20, 10, 15),
          "forgot", new Limit(10, 3, 60),
          "register", new Limit(10, 3, 60),
          "email", new Limit(10, 3, 60),
          "token", new Limit(20, 20, 15),
          "password", new Limit(20, 10, 15));

  private void limit(HttpServletRequest request, String action, String account) {
    Limit l = LIMITS.getOrDefault(action, new Limit(20, 20, 15));
    String ip = ClientIp.of(request);
    try {
      limiter.check(action + ":ip:" + ip, l.perIp(), l.minutes());
      if (!account.isBlank())
        limiter.check(
            action + ":account:" + AuthService.normalizeEmail(account), l.perAccount(), l.minutes());
    } catch (ApiException e) {
      if (e.status() == 429) events.record("LIMITE_EXCEDIDO", action, ip, account);
      throw e;
    }
  }

  private Map<String, String> generic() {
    return Map.of("mensagem", "Se os dados forem elegíveis, a solicitação será processada.");
  }
}
