-- A dona da academia: só a conta marcada como dona vê os valores em dinheiro (página Vendas e
-- totais do mês). Contas de admin criadas depois, como a da recepção, nascem sem essa marca.
ALTER TABLE usuario ADD COLUMN dono boolean NOT NULL DEFAULT false;
UPDATE usuario SET dono = true WHERE papel = 'ADMIN' AND excluido_em IS NULL;
