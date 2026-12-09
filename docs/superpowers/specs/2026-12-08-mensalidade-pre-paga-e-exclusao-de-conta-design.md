# Mensalidade pré-paga e exclusão de conta

## Por quê

A academia vende o mês de treino pago adiantado: quem paga treina até o mesmo dia do mês seguinte; se não renovar, simplesmente para de treinar, sem dívida. O sistema tratava a mensalidade como dívida (cobrança "atrasada", e quem voltava meses depois pagava o mês antigo e já ficava vencido). Além disso, o app que vem a seguir precisa de exclusão de conta pelo próprio aluno (exigência da Apple), e ela já fica no portal.

## Regras decididas com a academia

**Mensalidade**

- Pagou: o mês de treino vai até o mesmo dia do mês seguinte (pagou 10/01, vale até 10/02).
- Pagou adiantado: não perde dias; o vencimento continua o mesmo (vence 08, pagou 05, próximo vence 08).
- Pagou depois do vencimento (nos 5 dias extras ou meses depois): o mês novo começa no dia do pagamento, e esse dia vira o novo dia de vencimento. Nada fica pendurado como dívida.
- O dia do vencimento é o último dia de treino. A partir do dia seguinte o aluno aparece como "Plano vencido" no admin (a recepção não deixa entrar).
- O portal continua aberto por mais 5 dias depois do vencimento, só para a pessoa conseguir pagar; depois fecha tudo, menos Meu plano, com o aviso para pagar.
- Avisos (portal e e-mail): de 1 a 3 dias antes ("Seu mês de treino acaba em X dias"), no dia ("Seu mês de treino termina hoje") e nos dias 4 e 5 depois ("Seu acesso ao portal fecha em X dias").
- A palavra "atrasada" sai do sistema; no admin, "Mensalidades atrasadas" vira "Planos vencidos".

**Exclusão de conta**

- Fica no Perfil do portal (e depois no app). O aluno pode excluir quando quiser, sem trava de mensalidade.
- Confirma com a senha. O aviso diz que os dias que faltam do mês pago se perdem e que devolução de dinheiro é com a recepção.
- Efeito: cancela o plano, as mensalidades em aberto, a matrícula e os pedidos pendentes; apaga treinos, cargas, rotina, acessos, notificações, preferências, links e sessões; troca nome, e-mail, celular e nascimento por valores neutros ("Aluno excluído"). Pagamentos já feitos ficam guardados, sem nome, para a contabilidade. O e-mail fica livre para um cadastro novo.
- Conta de administrador não se exclui por aqui.

## Abordagem

Uma só faz sentido: o modelo de dados já tem o que precisa (cobrança com vencimento = fim do mês pago, prazo de 5 dias, bloqueio). Muda a data da próxima cobrança quando o pagamento vem depois do vencimento, os textos e o rótulo do admin. Para a exclusão, uma coluna `usuario.excluido_em` marca a conta apagada (não dá para reaproveitar `usuario.ativo`, que já significa "cadastro não confirmado" ou "desativado pelo admin"), e o admin deixa de listar contas excluídas.

## Desenho

- `BillingCycle` (regra pura): início do mês pago = maior entre vencimento e dia do pagamento; dia de vencimento novo = dia do pagamento quando pagou depois; próximo vencimento = início + duração do plano, no dia de vencimento.
- Pagamento quitado depois do vencimento: a cobrança paga passa a ter vencimento (e mês de referência, se livre) no dia do pagamento, o contrato ganha o dia novo, e a próxima cobrança sai a partir dele.
- `BillingReminders`: textos novos.
- `AccountErasure` (SQL puro, testado contra PostgreSQL local com todas as migrações) e `AccountDeletionService`; rota `POST /api/auth/delete-account` com a senha, limite de tentativas e encerramento da sessão.
- Portal: textos da situação do plano e seção "Excluir minha conta" no Perfil. Admin: "Planos vencidos" e situação de cada cobrança sem "atrasada".
