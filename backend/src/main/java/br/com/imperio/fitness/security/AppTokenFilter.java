package br.com.imperio.fitness.security;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import java.util.function.Function;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Pedido do aplicativo: "Authorization: Bearer token". Vale só para este pedido, não cria sessão
 * nem cookie. Token inválido responde 401 na hora, para o app mandar o aluno entrar de novo.
 */
public class AppTokenFilter extends OncePerRequestFilter {
  public static final String PREFIX = "Bearer ";
  private final Function<String, Optional<Actor>> resolver;

  public AppTokenFilter(Function<String, Optional<Actor>> resolver) {
    this.resolver = resolver;
  }

  /** Cabeçalho que o app manda em todo pedido. */
  public static final String APP_HEADER = "X-Imperio-App";

  /**
   * Pedido do app, que não usa cookie e por isso não precisa de token CSRF: tem o Bearer ou o
   * cabeçalho do app. Outro site não consegue mandar nenhum dos dois pelo navegador da vítima
   * (cabeçalho próprio exige liberação de CORS, que só vale para o site da academia).
   */
  public static boolean fromApp(HttpServletRequest request) {
    return hasToken(request) || "1".equals(request.getHeader(APP_HEADER));
  }

  public static boolean hasToken(HttpServletRequest request) {
    String header = request.getHeader("Authorization");
    return header != null && header.startsWith(PREFIX);
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (!hasToken(request)) {
      chain.doFilter(request, response);
      return;
    }
    String token = request.getHeader("Authorization").substring(PREFIX.length()).trim();
    var actor = resolver.apply(token);
    if (actor.isEmpty()) {
      response.setStatus(401);
      response.setContentType("application/problem+json");
      response.setCharacterEncoding("UTF-8");
      response
          .getWriter()
          .write("{\"status\":401,\"detail\":\"Sua sessão no app terminou. Entre de novo.\"}");
      return;
    }
    var a = actor.get();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(
        UsernamePasswordAuthenticationToken.authenticated(
            a, null, List.of(new SimpleGrantedAuthority("ROLE_" + a.role()))));
    SecurityContextHolder.setContext(context);
    try {
      chain.doFilter(request, response);
    } finally {
      SecurityContextHolder.clearContext();
    }
  }
}
