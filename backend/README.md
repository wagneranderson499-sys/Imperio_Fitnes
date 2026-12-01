# Império Fitness — backend de Francisco

**Java 21 + Spring Boot 3.5 + PostgreSQL local**, em `backend/`.
Branch: `feature/francisco-springboot-postgresql`.

Identidade/sessões/CSRF, alunos, matrículas, contratos, financeiro idempotente,
treinos/cargas, rotina/frequência, notificações, Home versionada e mídia.
38 tabelas e sete migrations no schema `fitness`. Sem Supabase ou Next Fit.

## Verificar

Com JDK 21 e Docker ativo:

```bash
./scripts/test-backend.sh clean
```

Testes usam PostgreSQL efêmero; não é necessário configurar um banco pessoal.
Resultado documentado: **54 testes (6 unitários + 48 integração), sem falhas,
erros ou skips**. [Evidências](docs/TESTES_BACKEND.md).

Para executar a API com banco persistente, seguir [backend/README.md](backend/README.md).
Para implantação, [runbook Debian 13](docs/DEPLOY_DEBIAN13.md).

## Documentação

- [Relatório de entrega A–J](docs/RELATORIO_FRANCISCO.md)

- [Auditoria inicial e preservação](docs/AUDITORIA_INICIAL.md)
- [Arquitetura](docs/BACKEND_ARQUITETURA.md) · [Banco e migrations](docs/BANCO_DADOS.md)
- [Contrato para os frontends](docs/contratos/API_SPRING_BOOT.md)
- [Endpoints](docs/contratos/ENDPOINTS.md) · [OpenAPI JSON](docs/contratos/openapi.json)
- [Matriz requisito–entidade–endpoint–teste](docs/MATRIZ_REQUISITOS.md)
- [Matriz das ações dos protótipos](docs/MATRIZ_PROTOTIPOS_API.md)
- [Segurança e dependências](docs/SEGURANCA_BACKEND.md)
- [Testes](docs/TESTES_BACKEND.md) · [Deploy, backup e rollback](docs/DEPLOY_DEBIAN13.md)
- [Integração da equipe e pendências](docs/HANDOFF_EQUIPE.md)

## Estado da entrega

API e banco testados localmente. Roles/migrations, bootstrap e backup/restauração
ensaiados em PostgreSQL isolado. **VM Debian/HTTPS ainda não homologados.**
SMTP, gateway e catraca reais dependem de configuração/fornecedor; nenhuma
biometria é armazenada. Pagamentos são registros administrativos; presença
não é apresentada como treino concluído. Políticas comerciais/jurídicas e
integração visual das telas estão listadas no handoff.

## Legado preservado

React/Vite em `src/`, Fastify em `server/`, migrations antigas em `database/`
e fontes originais em `docs/referencias/novo-escopo/` permanecem preservados.
Nenhuma interface de colega foi alterada. O [README anterior](docs/legado/README_FASTIFY.md)
e os guias antigos servem como referência histórica, não como contrato da API nova.
