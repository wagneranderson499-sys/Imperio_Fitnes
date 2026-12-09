-- Conta excluída pelo próprio aluno: os dados pessoais são apagados e a linha fica só para o
-- histórico de pagamentos. Não dá para usar usuario.ativo, que já quer dizer "cadastro não
-- confirmado" ou "desativado pelo admin".
ALTER TABLE usuario ADD COLUMN excluido_em timestamptz;
