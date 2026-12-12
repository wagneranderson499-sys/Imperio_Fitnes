package br.com.imperio.fitness.security;

import br.com.imperio.fitness.identity.UserRepository;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.*;
import org.springframework.security.web.csrf.*;
import org.springframework.web.cors.*;

@Configuration
public class SecurityConfig {
  @Bean
  PasswordEncoder passwords() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  public SecurityContextRepository contexts() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  public CsrfTokenRepository csrfTokens() {
    return new HttpSessionCsrfTokenRepository();
  }

  @Bean
  SecurityFilterChain filterChain(
      HttpSecurity http,
      UserRepository users,
      SecurityContextRepository contexts,
      CsrfTokenRepository csrfTokens,
      SecurityEvents events,
      br.com.imperio.fitness.identity.AppTokens appTokens,
      @Value("${app.origin}") String origin,
      @Value("${springdoc.api-docs.enabled}") boolean docs)
      throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of(origin));
    cors.setAllowCredentials(true);
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    cors.setAllowedHeaders(
        List.of("Content-Type", "X-CSRF-TOKEN", "Idempotency-Key", "X-Request-Id"));
    var source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", cors);
    http.cors(c -> c.configurationSource(source))
        .csrf(
            c ->
                c.csrfTokenRepository(csrfTokens)
                    .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                    // Aviso do Mercado Pago: chamada de servidor para servidor, sem sessão.
                    .ignoringRequestMatchers("/api/public/mercadopago/webhook")
                    // App (Bearer ou X-Imperio-App): não usa cookie e o navegador não manda esses
                    // cabeçalhos de outro site sozinho, então não existe ataque CSRF nesse caminho.
                    .ignoringRequestMatchers(AppTokenFilter::fromApp)
                    // Ponte da catraca: programa da recepção com token próprio, sem cookie.
                    .ignoringRequestMatchers("/api/ponte/**"))
        .securityContext(c -> c.securityContextRepository(contexts))
        .requestCache(c -> c.disable())
        .formLogin(c -> c.disable())
        .httpBasic(c -> c.disable())
        .logout(c -> c.disable())
        .exceptionHandling(
            c ->
                c.authenticationEntryPoint(
                        (req, res, ex) -> error(res, 401, "Autenticação necessária."))
                    .accessDeniedHandler(
                        (req, res, ex) -> {
                          // Painel sem permissão, rota bloqueada ou escrita sem o token CSRF certo.
                          events.record(
                              "ACESSO_NEGADO",
                              req.getMethod() + " " + req.getRequestURI(),
                              ClientIp.of(req),
                              null);
                          error(res, 403, "Acesso negado ou token CSRF inválido.");
                        }))
        .headers(
            h ->
                h.contentSecurityPolicy(
                    c ->
                        c.policyDirectives(
                            "default-src 'self'; frame-ancestors 'none'; object-src 'none'")))
        .authorizeHttpRequests(
            a -> {
              a.requestMatchers(
                      "/api/auth/csrf",
                      "/api/auth/login",
                      "/api/auth/app/login",
                      "/api/auth/admin/login",
                      "/api/auth/register",
                      "/api/auth/forgot-password",
                      "/api/auth/reset-password",
                      "/api/auth/activate",
                      "/api/auth/confirm-email",
                      "/api/auth/confirm-account",
                      "/api/public/**",
                      // A ponte da catraca prova quem é pelo token, conferido no GateService.
                      "/api/ponte/**",
                      "/actuator/health")
                  .permitAll();
              if (docs)
                a.requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
                    .permitAll();
              a.requestMatchers("/api/admin/**").hasRole("ADMIN");
              a.requestMatchers("/api/me/**", "/api/me").hasRole("ALUNO");
              a.requestMatchers(
                      "/api/auth/me",
                      "/api/auth/logout",
                      "/api/auth/password",
                      "/api/auth/delete-account",
                      "/api/auth/app/logout",
                      "/api/auth/email-change")
                  .authenticated();
              a.anyRequest().denyAll();
            })
        .addFilterAfter(new AppTokenFilter(appTokens::resolve), SecurityContextHolderFilter.class)
        .addFilterAfter(new ActiveAccountFilter(users), AppTokenFilter.class);
    return http.build();
  }

  private static void error(
      jakarta.servlet.http.HttpServletResponse response, int status, String detail)
      throws java.io.IOException {
    response.setStatus(status);
    response.setContentType("application/problem+json");
    response.setCharacterEncoding("UTF-8");
    response.getWriter().write("{\"status\":" + status + ",\"detail\":\"" + detail + "\"}");
  }
}
