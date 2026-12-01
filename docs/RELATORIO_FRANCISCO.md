# Relatório de entrega — Francisco

Data: 17/11/2026. Evidências locais vinculadas aos hashes de fonte em
`docs/evidencias/test-summary.json`.

## A. Resumo

Implementada a nova frente de banco/API em `backend/`, com identidade,
alunos, matrícula/contratos, financeiro, treino/carga, rotina/frequência,
notificações, conteúdo Home versionado e mídia. Preservados histórico,
React/Fastify, tabelas legadas e os sete documentos originais. Nenhuma tela
dos colegas foi modificada. A entrega técnica não equivale à homologação
de produção ou de fornecedores externos.

## B. Arquitetura

Java 21, Spring Boot 3.5.16, Maven Wrapper 3.9.16, Spring Security,
Session JDBC, JPA para identidade e projeções SQL parametrizadas para
demais módulos. Monólito modular, controllers/DTOs/serviços transacionais.
Nginx/HTTPS → API loopback → PostgreSQL local e disco privado.
Detalhes em [arquitetura](BACKEND_ARQUITETURA.md).

## C. Banco

38 tabelas no schema `fitness`, mais histórico Flyway; sete migrations
validadas em PostgreSQL 17.7 real. Constraints, FKs compostas, índices,
cardinalidade/vigência de rotina, um contrato vigente e ponteiro público
coerente. Roles owner/migrator/app separadas. Nenhuma alteração às quatro
tabelas legadas. [Dicionário e DER](BANCO_DADOS.md).

## D. API

96 operações documentadas em [OpenAPI](contratos/openapi.json) e
[inventário](contratos/ENDPOINTS.md). Sessões/CSRF, paginação, revisões,
DTOs, erros Problem Detail, filtros e idempotência. Mapeados os 94 IDs
dos requisitos em [matriz](MATRIZ_REQUISITOS.md), com estados parciais
e dependências externas explícitos.

## E. Testes

Build limpo final: **54 testes = 6 unitários + 48 de integração; zero
falhas, erros ou skips**. JaCoCo: **1478/1673 linhas (88,34%)**.
Integração usa HTTP, sessões e PostgreSQL reais; somente entrega de códigos
de segurança é mockada. Concorrência de pagamentos/publicação, rollback,
isolamento, CSRF, integridade e uploads exercitados.

Ensaio operacional local aprovado: migrations como migrator/owner,
runtime com app restrito, bootstrap auditado, cookie Secure/HttpOnly,
dump/uploads/checksums e restauração em banco novo.
Primeiro ensaio encontrou uma corrida no próprio teste entre health e
ApplicationRunner; o smoke passou a aguardar conclusão do bootstrap e foi
reexecutado com sucesso. [Evidências](TESTES_BACKEND.md).

## F. Segurança

BCrypt 12; tokens SHA-256 de uso único; cookies protegidos; revogação;
controle de papel/titularidade; CSRF; origem CORS restrita; rate limit;
auditoria; SQL parametrizado; limites de upload e reencodificação.
Nenhuma biometria armazenada.

Consulta OSV em 97 componentes de runtime. Corrigidas versões transitivas
de Tomcat, Jackson, Log4j, JDBC PostgreSQL e Commons Lang. Permanecem
dois avisos do Spring MVC analisados como não aplicáveis por ausência de
XSLT/SSE no código atual; registrados sem ocultar os achados. Reavaliação
necessária se esses recursos forem introduzidos. [Segurança](SEGURANCA_BACKEND.md).

## G. GitHub

Repositório: `rossiolourenco/imperio-academia`.
Branch de entrega: `feature/francisco-springboot-postgresql`.
Base preservada: `19c43d2`. Sem PR, merge ou force push.

Commits técnicos:
- `94189a7`: auditoria inicial, preservação e ADR.
- `f2096cc`: API, segurança, migrations e build.
- `821528e`: implantação, grants, backup e restauração.
- `3e83b3d`: testes, CI, SBOM/auditoria e ensaio operacional.

Documentação e evidências estão em commit próprio posterior.
CI: workflow `Backend Francisco`, com relatórios anexados ao run.
O status efetivo remoto deve ser consultado no GitHub; evidências locais
acima não são apresentadas como execução remota.

## H. Integração da equipe

[Handoff](HANDOFF_EQUIPE.md), [contrato detalhado](contratos/API_SPRING_BOOT.md)
e [matriz dos cliques](MATRIZ_PROTOTIPOS_API.md) orientam os colegas.
Há exemplo de cliente fetch com cookies/CSRF e formatos de entrada/saída.
A nova distribuição das quatro interfaces deve ser acordada pela equipe.

## I. Pendências

VM Debian/Proxmox, DNS/HTTPS, SMTP real, gateway/comprovantes/estorno,
catraca/facial, decisões comerciais/jurídicas, direitos/retencão LGPD,
recorrência/agendamento, reenvio de convite expirado, E2E visual,
acessibilidade e capacidade/SLA. Bloqueio por inadimplência é manual;
frequência armazenada não comprova execução de treino. Lista detalhada
no handoff e nos estados parciais da matriz.

## J. Comandos

```bash
# Raiz do repositório; JDK 21 e Docker
./scripts/test-backend.sh clean

# Operação isolada; também requer cliente PostgreSQL
python3 scripts/smoke-operations.py

# SBOM / OSV / evidências
cd backend
./mvnw -B -ntp org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom
cd ..
python3 scripts/audit-backend-dependencies.py
python3 scripts/export-backend-evidence.py
```

No Colima, para o smoke:
`export DOCKER_HOST=unix://$HOME/.colima/default/docker.sock`.
Execução persistente em [backend/README.md](../backend/README.md);
implantação, backup e rollback em [DEPLOY_DEBIAN13.md](DEPLOY_DEBIAN13.md).
