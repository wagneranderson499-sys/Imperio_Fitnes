-- A troca de plano deixou de ser pedido para a academia aprovar: o aluno troca sozinho em
-- Meu plano quando o plano atual acaba. Pedidos de troca que ficaram pendentes do fluxo antigo
-- travavam a troca no portal e apareciam no painel; ficam encerrados (sem aprovação).
UPDATE solicitacao_contrato
   SET status = 'NEGADA', decidida_em = now()
 WHERE tipo = 'TROCA' AND status = 'PENDENTE';
