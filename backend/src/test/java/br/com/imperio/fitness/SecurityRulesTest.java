package br.com.imperio.fitness;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.imperio.fitness.identity.CommonPasswords;
import br.com.imperio.fitness.security.ClientIp;
import org.junit.jupiter.api.Test;

class SecurityRulesTest {
  @Test
  void clientIpComesFromCloudflareAndIgnoresJunk() {
    assertThat(ClientIp.pick("200.150.10.20", "1.1.1.1", "10.0.0.5")).isEqualTo("200.150.10.20");
    assertThat(ClientIp.pick(null, "2804:14c::1", "10.0.0.5")).isEqualTo("2804:14c::1");
    assertThat(ClientIp.pick("1.2.3.4, 5.6.7.8", "<script>", "10.0.0.5")).isEqualTo("10.0.0.5");
  }

  @Test
  void easyPasswordsAreBlocked() {
    assertThat(CommonPasswords.isCommon("123456")).isTrue();
    assertThat(CommonPasswords.isCommon("Senha123")).isTrue();
    assertThat(CommonPasswords.isCommon("aaaaaa")).isTrue();
    assertThat(CommonPasswords.isCommon("treino#forte9")).isFalse();
  }
}
