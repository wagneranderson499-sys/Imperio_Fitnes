# Executar a API local

Pré-requisitos: JDK 21, PostgreSQL 17 e cliente psql. Para testes, Docker ativo.
O Maven Wrapper baixa Maven 3.9.16 e confere checksum.

## 1. Testes sem banco persistente

Na raiz do repositório: `./scripts/test-backend.sh clean`.
O PostgreSQL de Testcontainers é descartável. Não há usuário/senha de
produção pré-cadastrado.

## 2. Banco persistente

Preparar banco novo, roles, senhas próprias e migrations seguindo as seções
2–3 de [DEPLOY_DEBIAN13.md](../docs/DEPLOY_DEBIAN13.md). O mesmo procedimento
funciona para um servidor PostgreSQL de desenvolvimento.

Depois, em `backend/`:

```bash
cp .env.example .env
chmod 600 .env
```

Editar `.env` privado: `DB_URL/DB_USER/DB_PASSWORD` da role `fitness_app`,
`FLYWAY_ENABLED=false`, `SPRING_PROFILES_ACTIVE=dev`,
`MEDIA_DIR` com diretório absoluto gravável no computador,
`PUBLIC_ORIGIN=http://localhost:5173` (ou origem real do frontend).
Não manter `/var/lib/...` se o usuário local não tem permissão.

Spring não lê `.env` automaticamente. No Bash, carregar explicitamente:

```bash
set -a
source .env
set +a
./mvnw -B -ntp spring-boot:run
```

Ao usar `source`, valores com espaços/metacaracteres devem ser cotados.
Não usar `set -x` com segredos. Preferir gerenciador de ambiente privado.
Em produção, o systemd usa EnvironmentFile; não precisa executar `source`.

API: `http://localhost:8080`; health `/actuator/health`;
OpenAPI `/v3/api-docs` somente em dev. Swagger é auxiliar: cookie e CSRF
continuam obrigatórios. O contrato exportado fica em `docs/contratos/`.

Criar primeiro admin pelo bootstrap documentado no runbook, com arquivo de
senha 0600, e remover as variáveis após a primeira execução.
Cadastrar planos pelo admin antes do cadastro de alunos. Não existem preços
ou dados demonstrativos no banco de produção.

Ativação é obrigatória por padrão; configure SMTP real para ensaiar o fluxo.
Em ambiente local sintético, `REQUIRE_ACTIVATION=false` libera apenas
autocadastro; convites administrativos continuam exigindo código.
Não usar essa opção para contornar homologação de e-mail em produção.

Frontend deve usar a mesma origem via proxy ou CORS explicitamente configurado,
com `credentials: "include"` e CSRF. Use `localhost` nos dois lados:
misturar `localhost`/`127.0.0.1` interfere no SameSite.
