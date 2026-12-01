package br.com.imperio.fitness.security;

import br.com.imperio.fitness.identity.UserRepository;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

public class ActiveAccountFilter extends OncePerRequestFilter {
  private final UserRepository users;

  public ActiveAccountFilter(UserRepository users) {
    this.users = users;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var authentication = SecurityContextHolder.getContext().getAuthentication();
    if (authentication != null && authentication.getPrincipal() instanceof Actor actor) {
      boolean valid =
          java.time.Instant.now().getEpochSecond() - actor.authenticatedAt() < 8 * 3600
              && users
                  .findById(actor.id())
                  .filter(
                      u ->
                          u.isActive()
                              && u.getRole().equals(actor.role())
                              && u.getAuthVersion() == actor.authVersion())
                  .isPresent();
      if (!valid) {
        if (request.getSession(false) != null) request.getSession(false).invalidate();
        SecurityContextHolder.clearContext();
      }
    }
    chain.doFilter(request, response);
  }
}
