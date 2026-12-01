# Testes e evidências

## Execução

```bash
./scripts/test-backend.sh clean
```

Requer JDK 21 e Docker ativo. O runner descobre o contexto Docker; com Colima
define também o socket usado pelo Testcontainers. Ausência de Docker falha
a integração; não é convertida em sucesso por testes ignorados.
JUnit/Mockito em `RulesTest`; HTTP real/Spring Boot aleatório/PostgreSQL 17.7
em `ApiIT`. O banco e as sessões são reais. Só `SecurityDelivery` é mockado
para capturar códigos sintéticos, sem enviar e-mail.

Resultado final e nomes dos casos: [test-summary.json](evidencias/test-summary.json).
Contadores JaCoCo são exportados do XML do build limpo, sem acumular execuções
anteriores. Relatório HTML completo em `backend/target/site/jacoco/index.html`.

## Cobertura funcional

- Cadastro atômico, duplicidade genérica, plano indisponível e validação de papel/idade.
- Login inválido/admin, sessão persistida, logout, troca de senha/e-mail e revogação.
- Ativação de convite, token de recuperação com hash/expiração/uso único.
- Isolamento entre alunos, bloqueio admin, CSRF, CORS e cookies.
- Matrícula/contrato com snapshot de preço, cobrança, pagamentos parciais,
  idempotência concorrente, overpayment e unicidade de competência.
- Troca de plano, suspensão/retomada e cancelamento preservando histórico.
- Modelo/ficha/carga, edição de rascunho, aprovação e vigência, sem reescrever cópias.
- Rotina cardinalidade/vigência/exceção; frequência real armazenada e deduplicada.
- Campanhas, preferências, opt-out, leitura, falha explícita de provedor e ausências.
- Home privada/publicada/histórica, concorrência, revisão obsoleta e falha no commit.
- Upload privado até publicação, tipo inválido, conteúdo ativo e reencodificação.
- Constraints, auditoria, paginação/sort, rate limit e role PostgreSQL sem DDL.
- OpenAPI por HTTP com rotas públicas e cabeçalho CSRF documentados.

O teste `publicationFailureRollsBackPointerAndAllStatuses` injeta trigger
temporário de falha: HTTP 500 e uma linha ERROR genérica são **esperados**
nesse cenário. O teste verifica rollback e remove trigger/função em `finally`.

## Operação e dependências

```bash
python3 scripts/smoke-operations.py
cd backend
./mvnw -B -ntp org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom
cd ..
python3 scripts/audit-backend-dependencies.py
python3 scripts/export-backend-evidence.py
```

O smoke cria container próprio e o remove ao terminar; não acessa banco existente.
Precisa de Docker, Java, Maven Wrapper e cliente psql/pg_dump/pg_restore local
compatível (usado 18.6 contra servidor 17.7). Com Colima, exportar
`DOCKER_HOST=unix://$HOME/.colima/default/docker.sock`.
Exercita schema owner, migrator NOINHERIT, app restrito, bootstrap, cookie
Secure, dump, mídia, hashes e restauração isolada.
Resultado: [operations.json](evidencias/operations.json).

SBOM e avaliação OSV em [segurança](SEGURANCA_BACKEND.md). O scanner não
apaga achados analisados; distingue não aplicáveis de pendentes de análise.

## CI e limites de evidência

`.github/workflows/backend.yml` verifica a branch de Francisco e PRs
que alterem backend/scripts. Publica relatórios de testes, cobertura,
OpenAPI e SBOM como artifact. O status remoto só é confirmado consultando
o run efetivo após o push.

Não executados nesta frente: navegação/E2E visual dos cinco HTMLs,
acessibilidade, carga/estresse, SMTP real, gateway, catraca, biometria,
TLS/Nginx/systemd dentro da VM Debian ou recuperação de desastre da VM.
O ensaio local de backup não substitui a homologação do backup de produção.
