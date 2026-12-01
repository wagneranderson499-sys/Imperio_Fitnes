package br.com.imperio.fitness.config;

import io.swagger.v3.oas.models.*;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.security.*;
import java.util.List;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.*;

@Configuration
public class OpenApiConfig {
  @Bean
  OpenApiCustomizer accessContracts() {
    Set<String> anonymous =
        Set.of(
            "/api/auth/csrf",
            "/api/auth/login",
            "/api/auth/admin/login",
            "/api/auth/register",
            "/api/auth/forgot-password",
            "/api/auth/reset-password",
            "/api/auth/activate",
            "/api/auth/confirm-email");
    return api ->
        api.getPaths()
            .forEach(
                (path, item) ->
                    item.readOperationsMap()
                        .forEach(
                            (method, operation) -> {
                              if (path.startsWith("/api/public/") || anonymous.contains(path))
                                operation.setSecurity(List.of());
                              if (Set.of(
                                      PathItem.HttpMethod.POST,
                                      PathItem.HttpMethod.PUT,
                                      PathItem.HttpMethod.PATCH,
                                      PathItem.HttpMethod.DELETE)
                                  .contains(method)) {
                                operation.addParametersItem(
                                    new Parameter()
                                        .in("header")
                                        .name("X-CSRF-TOKEN")
                                        .required(true)
                                        .description(
                                            "Token obtido em /api/auth/csrf na mesma sessão; renovar após login.")
                                        .schema(new StringSchema()));
                              }
                            }));
  }

  @Bean
  OpenAPI api() {
    return new OpenAPI()
        .info(
            new Info()
                .title("Império Fitness — API de Francisco")
                .version("1.0")
                .description(
                    "Sessão por cookie HttpOnly. Obtenha /api/auth/csrf e envie X-CSRF-TOKEN em POST/PUT/PATCH/DELETE; renove após login. Paginação page=0,size=20, máximo 100."))
        .components(
            new Components()
                .addSecuritySchemes(
                    "session",
                    new SecurityScheme()
                        .type(SecurityScheme.Type.APIKEY)
                        .in(SecurityScheme.In.COOKIE)
                        .name("FITNESS_SESSION")))
        .addSecurityItem(new SecurityRequirement().addList("session"));
  }
}
