# Mensalidade pré-paga e exclusão de conta Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mensalidade como mês de treino pago adiantado (sem dívida) e exclusão de conta pelo aluno.

**Architecture:** Regras puras (`BillingCycle`, `BillingReminders`, `AccountErasure`) testadas sem Spring; SQL da exclusão testado contra PostgreSQL 16 local com todas as migrações; telas testadas com Playwright e API simulada.

**Tech Stack:** Spring Boot 3.5 / Java 21, PostgreSQL (Neon), JS puro no portal e no admin.

**Spec:** `docs/superpowers/specs/2026-12-08-mensalidade-pre-paga-e-exclusao-de-conta-design.md`

## Global Constraints

- Prazo extra do portal: 5 dias (`PRAZO_DIAS`), sem mudança.
- Sem travessão e sem a palavra "atrasada" nos textos para o aluno e para a recepção.
- Pagamentos confirmados nunca são apagados nem alterados em valor.
- Migração nova: V23 (`usuario.excluido_em`).

## Review Focus

- Pagamento parcial não muda datas (só o pagamento que quita a mensalidade).
- Vencimento no dia 31 e meses curtos.
- Cobrança de referência já ocupada no mês do pagamento (não pode quebrar a unicidade contrato+competência).
- Exclusão de aluno com treino, rotina, notificação, pedido e matrícula pendentes (ordem dos DELETE por causa das chaves).
- Conta excluída não consegue entrar de novo e some da lista do admin, mas os pagamentos continuam nas somas.

---

### Task 1: Regra do ciclo e próxima cobrança

**Files:** Create `commercial/BillingCycle.java`; Modify `CommercialService.applyPayment`/`nextCharge`; Test `BillingCycleTest.java` + runner JDK em /tmp/ciclo.

**Interfaces:** `static LocalDate start(LocalDate due, LocalDate paidOn)`, `static int billingDay(LocalDate due, LocalDate paidOn, int currentDay)`, `static LocalDate nextDue(LocalDate start, int billingDay, int months)`.

- [ ] Testes: 08→pago 05 = 08/02 (dia 8); 08→pago 08 = 08/02; 08→pago 10 = 10/02 (dia 10); 08/01→pago 10/03 = 10/04; 31/01 pago 31/01 = 28/02, depois 31/03; trimestral 08/01 = 08/04.
- [ ] Rodar: falha. Implementar. Rodar: passa.
- [ ] `applyPayment`: quitou depois do vencimento → atualiza vencimento (e competência se livre) da cobrança paga e `dia_vencimento` do contrato; `nextCharge` usa a data nova. SQL conferido no PostgreSQL local.

### Task 2: Textos dos avisos

**Files:** Modify `BillingReminders.java`, `BillingRemindersTest.java`, runner /tmp/lemb.

- [ ] Testes: títulos "Seu mês de treino acaba em 2 dias" / "acaba amanhã" / "termina hoje" / "Seu acesso ao portal fecha em 2 dias" / "fecha amanhã"; mensagens com valor e datas; nenhum texto com "atrasad".
- [ ] Rodar: falha. Implementar. Rodar: passa.

### Task 3: Exclusão de conta no servidor

**Files:** Create V23, `identity/AccountErasure.java`, `identity/AccountDeletionService.java`; Modify `AuthController` (rota), `StudentService` (lista sem excluídos), `PlanAccess.requireAccess` (texto). Test `AccountErasureTest.java` + /tmp/excluir (psql).

- [ ] Teste psql: banco local com V1..V23, aluno com plano, cobrança paga e aberta, matrícula, pedido, ficha, cargas, treino feito, rotina, notificação, token e sessão; rodar os passos; conferir que dados pessoais sumiram, pagamentos continuam, outro aluno intacto, e-mail livre.
- [ ] Rodar: falha (sem V23/passos). Implementar. Rodar: passa.

### Task 4: Telas

**Files:** Modify `portal.html` (situação do plano, Perfil com exclusão), `admin-portal.js` (Planos vencidos, situação). Test Playwright com API simulada.

- [ ] Testes: textos novos por situação; exclusão pede senha, mostra aviso, chama a rota e sai; admin mostra "Planos vencidos" e nenhuma "atrasada".
- [ ] Rodar: falha. Implementar. Rodar: passa, mais os testes antigos.
- [ ] Commit, push, deploy do servidor e do site; conferir V23 aplicada.
