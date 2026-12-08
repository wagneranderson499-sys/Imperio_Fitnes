# Lembretes automáticos de mensalidade

**Por quê:** o aluno atrasado costuma ser o que não abre o portal. Avisar antes e perto do bloqueio reduz atraso e evita bloqueio surpresa.

**O que faz:** para cada mensalidade em aberto (contrato ATIVO ou AGUARDANDO, aluno ativo), três avisos, cada um uma vez só:
- de 1 a 3 dias antes do vencimento;
- no dia do vencimento;
- com 4 ou 5 dias de atraso, com a data limite (vencimento + 5). Depois disso o portal bloqueia.

Vai no portal (sino) e por e-mail (EmailJS, modelo próprio `docs/emailjs-template-aviso.html`, variável `EMAILJS_NOTICE_TEMPLATE_ID`). Sem esse modelo, vai só no portal.

**Quando roda:** ao o servidor acordar e de hora em hora, no horário da academia (6h às 22h). Um GitHub Actions no `main` acorda o servidor às 6h. Chave por mensalidade e etapa evita repetição.

**Correção junto:** o servidor só entregava aviso para quem tivesse ligado a preferência, e o portal nunca gravava preferência; nenhum aviso chegava. Agora, sem escolha do aluno, vale o padrão: avisos do portal chegam; e-mail só de mensalidade; frequência e aniversário só ligando. O botão do perfil grava de verdade (geral, treino, promoção). Mensalidade não pode ser desligada.

**Fora:** WhatsApp/push; aviso depois do bloqueio (a própria tela bloqueada avisa).
