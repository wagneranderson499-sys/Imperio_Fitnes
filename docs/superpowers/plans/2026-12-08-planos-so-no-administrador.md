# Planos "só no administrador" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada plano pode ser "Visível para todos" ou "Só no administrador"; os do segundo tipo só a academia atribui, inclusive no cadastro de aluno novo.

**Architecture:** Reaproveita `plano.publico` (false = só no administrador). Regra pura no backend para a criação de conta; textos e listas no admin da Home (React) e no admin do Portal (JS puro).

**Tech Stack:** Spring Boot 3.5 / Java 21, React 19 + Vite, JS puro, Playwright para os testes de tela.

**Spec:** `docs/superpowers/specs/2026-12-08-planos-so-no-administrador-design.md`

## Global Constraints

- Sem migração de banco.
- Cadastro pelo site, escolha e troca de plano no portal continuam recusando plano não público.
- Plano não público recusado no cadastro pelo site responde igual a plano inexistente (404 "Recurso não encontrado.").
- Textos em português, sem travessão: "Visível para todos", "Só no administrador", "(só no administrador)".

## Review Focus

- Reativar um plano "só no administrador" não pode torná-lo visível na Home.
- Plano inativo nunca aparece nas listas de atribuição.
- Aluno cadastrado pelo admin num plano oculto recebe contrato e mensalidade normalmente (o `adminPlan` já aceita plano só ativo).
- Plano oculto não entra na lista "Ordem e destaque na Home" nem na prévia.

---

### Task 1: Regra no servidor

**Files:**
- Create: `backend/src/main/java/br/com/imperio/fitness/commercial/PlanVisibility.java`
- Modify: `backend/src/main/java/br/com/imperio/fitness/identity/AuthService.java` (`create`)
- Test: `backend/src/test/java/br/com/imperio/fitness/SecurityRulesTest.java` → novo `PlanVisibilityTest.java`

**Interfaces:**
- Produces: `public static boolean PlanVisibility.canEnroll(boolean ativo, boolean publico, boolean byAcademy)`

- [ ] Teste: `canEnroll(true,true,false)` true; `(true,false,false)` false; `(true,false,true)` true; `(false,true,true)` false; `(false,false,true)` false.
- [ ] Rodar (JDK puro em /tmp/plan): falha por classe inexistente.
- [ ] Implementar `ativo && (publico || byAcademy)`.
- [ ] Em `create`: buscar `ativo,publico` do plano (`FOR SHARE`), e se `!canEnroll(..., "ADMIN".equals(origin))` lançar `new ApiException(404, "Recurso não encontrado.")`.
- [ ] Rodar teste: passa; `javac -proc:none` sem erros novos.

### Task 2: Admin da Home > Planos

**Files:** Modify `frontend/src/features/admin-home/sections/Lists.tsx`. Test: `/tmp/ahtest/planos.test.js` (Playwright, `Plans` isolado com API simulada).

- [ ] Teste: linha mostra "Só no administrador"/"Visível para todos"; formulário tem a escolha com as duas opções; salvar envia `publico=false` para "Só no administrador"; "Ativar" de plano inativo oculto envia `publico=false`; plano oculto fora de "Ordem e destaque na Home".
- [ ] Rodar: falha.
- [ ] Implementar (escolha em rádio, rótulos, Ativar mantendo `publico`, avisos e texto do card da Home).
- [ ] Rodar: passa.

### Task 3: Admin do Portal

**Files:** Modify `frontend/src/pages/admin-portal.js`. Test: `/tmp/ahtest/portal-planos.test.js` (Playwright, API simulada).

- [ ] Teste: cadastro de aluno novo lista plano ativo oculto com "(só no administrador)" e não lista inativo; botão Plano idem; Planos cadastrados mostra "Visível para todos", "Só no administrador", "Inativo".
- [ ] Rodar: falha.
- [ ] Implementar.
- [ ] Rodar: passa, e os testes antigos do admin (visao, adm3, adm4, xss) continuam passando.
- [ ] Commit, push, deploy do backend e do site.
