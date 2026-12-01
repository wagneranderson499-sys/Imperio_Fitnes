# ADR 0001 — Spring Boot e PostgreSQL isolados

Status: aceito pela missão de Francisco. Data: 17/11/2026.

## Decisão

Java 21, Spring Boot 3.5.16 (release 3.x estável confirmada no Maven Central),
Maven Wrapper, PostgreSQL 17 nos testes, Flyway e schema `fitness`.
Monólito modular em `backend/`, API JSON sob `/api` (contrato inicial 1.0).
Spring Security, sessões persistidas e CSRF; BCrypt. Sem Supabase/Next Fit.
Spring Data JPA/Hibernate para identidade; repositórios SQL parametrizados
para projeções e transações relacionais complexas, no mesmo DataSource e
gerenciador transacional. Entidades nunca são respostas HTTP.

## Alternativas

Manter Fastify contraria os requisitos atuais. Microserviços agregariam custo
sem demanda. Reaproveitar tabelas públicas modificando seu histórico arriscaria
dados desconhecidos; schema separado permite migração futura revisada.

## Consequências

Legado preservado e novas credenciais independentes. Não há migração automática
de dados da VM. São necessários revisão de dados, homologação e plano de corte.
Os protótipos não são modificados. A API fornece dados; renderização pertence
aos responsáveis pelas interfaces.
