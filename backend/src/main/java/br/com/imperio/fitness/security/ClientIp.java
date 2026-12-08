package br.com.imperio.fitness.security;

import jakarta.servlet.http.HttpServletRequest;
import java.util.regex.Pattern;

/**
 * IP de quem fez a requisição. No Render, o app só enxerga o IP do proxy; o Cloudflare, que fica
 * na frente do Render, manda o IP real em True-Client-IP (o cliente não consegue forjar). O
 * X-Forwarded-For não serve: o proxy do Render só acrescenta, então o cliente pode inventar.
 */
public final class ClientIp {
  private ClientIp() {}

  private static final Pattern IPV4 =
      Pattern.compile("((25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1?\\d?\\d)");
  private static final Pattern IPV6 = Pattern.compile("[0-9a-fA-F:]{2,39}");

  public static String of(HttpServletRequest request) {
    return pick(
        request.getHeader("True-Client-IP"),
        request.getHeader("CF-Connecting-IP"),
        request.getRemoteAddr());
  }

  static boolean valid(String value) {
    if (value == null) return false;
    String v = value.trim();
    return IPV4.matcher(v).matches() || (v.contains(":") && IPV6.matcher(v).matches());
  }

  public static String pick(String trueClientIp, String cfConnectingIp, String remoteAddr) {
    if (valid(trueClientIp)) return trueClientIp.trim();
    if (valid(cfConnectingIp)) return cfConnectingIp.trim();
    return remoteAddr;
  }
}
