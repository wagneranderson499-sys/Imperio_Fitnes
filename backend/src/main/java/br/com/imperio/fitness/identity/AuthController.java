package br.com.imperio.fitness.identity;

import br.com.imperio.fitness.security.*;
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

  public AuthController(
      AuthService service,
      UserRepository users,
      RateLimiter limiter,
      SecurityContextRepository contexts,
      CsrfTokenRepository tokens) {
    this.service = service;
    this.users = users;
    this.limiter = limiter;
    this.contexts = contexts;
    this.tokens = tokens;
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
    var user = service.authenticate(body, request.getRequestURI().endsWith("/admin/login"));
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

  @PostMapping("/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void logout(HttpServletRequest request) {
    invalidate(request);
  }

  private void invalidate(HttpServletRequest request) {
    if (request.getSession(false) != null) request.getSession(false).invalidate();
    SecurityContextHolder.clearContext();
  }

  private void limit(HttpServletRequest request, String action, String account) {
    limiter.check(action + ":ip:" + request.getRemoteAddr());
    if (!account.isBlank())
      limiter.check(action + ":account:" + AuthService.normalizeEmail(account));
  }

  private Map<String, String> generic() {
    return Map.of("mensagem", "Se os dados forem elegíveis, a solicitação será processada.");
  }
}
