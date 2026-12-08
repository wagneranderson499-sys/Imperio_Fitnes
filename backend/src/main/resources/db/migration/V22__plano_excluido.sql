-- Plano excluído pela academia: some de todas as listas, mas continua no banco para o histórico
-- (contratos e pagamentos antigos ainda apontam para ele).
ALTER TABLE plano ADD COLUMN arquivado_em timestamptz;
