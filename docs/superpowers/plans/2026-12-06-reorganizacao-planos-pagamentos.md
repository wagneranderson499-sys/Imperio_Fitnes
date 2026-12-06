# Reorganização de planos, mensalidades e pagamentos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mover pedidos para Gerenciar alunos, dar sentido ao "A receber", criar a aba Pagamentos com filtro por mês e avisar "sem reembolso" no cancelamento do portal.

**Architecture:** Só frontend: `admin-portal.js` (render das seções e listeners) e `portal.html` (texto do modal). Dados das rotas atuais.

**Tech Stack:** JavaScript sem framework, Playwright com API simulada.

**Spec:** `docs/superpowers/specs/2026-12-06-reorganizacao-planos-pagamentos-design.md`

## Global Constraints

- Textos em português, sem travessão.
- Sem mudança no servidor.
- Bloqueio = mais de 5 dias depois do vencimento (mesma regra do `PlanAccess.PRAZO_DIAS`).

## Review Focus

- Mês sem nenhum pagamento: mostra total R$ 0,00 e "Nenhum pagamento neste mês". Teste na Task 1.
- Mensalidade de aluno que não está na lista de alunos: nome "Aluno", sem quebrar. Teste na Task 1.
- Recusar pedido de matrícula manda `aprovar:false`. Teste na Task 1.

---

### Task 1: Painel

**Files:** Modify `frontend/src/pages/admin-portal.js`, `frontend/src/pages/admin-portal.css`. Test: `/tmp/adm4/run.js`.

**Interfaces:** `diasAte(iso): number` (dias de hoje até a data; negativo = atraso); `situacaoCobranca(c): string`; seção `pagamentos` em `sections`.

- [ ] Testes que falham: (a) Gerenciar alunos mostra "Pedidos dos alunos" com 1 matrícula, 1 troca e 1 cancelamento, e "Recusar" na matrícula manda `POST /api/admin/matriculas/{id}/decisao` com `aprovar:false`; (b) Planos e mensalidades não tem mais "Situação dos alunos", "Matrículas", "Histórico de pagamentos" nem "Pedidos"; (c) A receber mostra "Atrasada há 3 dias", "Bloqueado, atrasada há 9 dias", "Vence em 4 dias", total e filtro por mês; (d) Pagamentos filtra por mês, mostra total do mês e por forma/origem, e mês vazio mostra R$ 0,00 e a mensagem.
- [ ] Implementar e rodar até passar; rodar `/tmp/adm3/run.js` (regressão).
- [ ] Commit.

### Task 2: Portal

**Files:** Modify `frontend/portal.html` (modal "Cancelar plano"). Test: `/tmp/harness/ex.js` + checagem do texto.

- [ ] Teste que falha: abrir o modal de cancelamento mostra "Não há reembolso das mensalidades já pagas."
- [ ] Implementar, rodar, commit.

### Task 3: Publicar

- [ ] Push, deploy do site estático (sem backend), conferir os bundles novos.
