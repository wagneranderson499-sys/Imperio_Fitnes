package br.com.imperio.fitness.config;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class RequestLoggingFilter extends OncePerRequestFilter {
  private static final Logger LOG = LoggerFactory.getLogger(RequestLoggingFilter.class);

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    String id = UUID.randomUUID().toString();
    long start = System.nanoTime();
    res.setHeader("X-Request-Id", id);
    try {
      chain.doFilter(req, res);
    } finally {
      // Matched route pattern avoids tokens, user-controlled paths and query parameters in logs.
      Object route =
          req.getAttribute(
              org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
      LOG.info(
          "event=http requestId={} method={} route={} status={} durationMs={}",
          id,
          req.getMethod(),
          route == null ? "unmatched" : route,
          res.getStatus(),
          (System.nanoTime() - start) / 1_000_000);
    }
  }
}
