# Reorganização de planos, mensalidades e pagamentos no painel

Data: 2026-12-06. Combinado com Anderson no chat ("de resto tá de boa, mas não quero essa opção de trancar").

## Por quê

A aba Planos e mensalidades junta coisas de lugares diferentes: pedidos de cancelamento, matrículas, situação dos alunos (repetida de Gerenciar alunos) e histórico de pagamentos. A lista de mensalidades em aberto não explica o que cada linha significa.

## O que muda

- Gerenciar alunos: quadro "Pedidos dos alunos" no topo, só com pendências (matrícula nova, troca de plano, cancelamento), cada uma com Aprovar e Recusar. Some quando não há pedidos. A lista de matrículas antigas sai.
- Planos e mensalidades: fica com "Planos disponíveis" e "A receber". Saem pedidos, matrículas, situação dos alunos e histórico.
- A receber: filtro por mês da mensalidade (padrão: todos), total a receber do filtro, colunas Aluno, Mês, Vencimento, Valor, Situação ("Vence em N dias", "Vence hoje", "Atrasada há N dias", "Bloqueado, atrasada há N dias" depois de 5 dias) e o botão Registrar recebimento.
- Aba nova Pagamentos: filtro por mês do pagamento (padrão: mês atual), total do mês, total por forma (PIX, cartão, dinheiro, transferência) e por origem (online, recepção), lista do mais novo para o mais antigo.
- Portal do aluno: a janela de cancelamento avisa que não há reembolso das mensalidades já pagas.

## Fora do escopo

- Trancar plano (Anderson não quer).
- Cancelamento automático por falta de pagamento: continua só o bloqueio depois de 5 dias.
- Mudança no servidor: tudo usa as rotas que já existem.

## Decisões minhas

- Recusar matrícula usa a mesma rota de decisão com `aprovar:false`.
- Os meses do filtro saem das próprias mensalidades e pagamentos carregados.
