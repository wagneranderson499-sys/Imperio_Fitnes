-- Rostos que precisam sair do leitor facial: o aluno pediu para apagar a foto ou excluiu a conta.
-- A ponte da recepção busca esta lista, apaga o cadastro no leitor e confirma.
CREATE TABLE rosto_remover (
  id_catraca varchar(18) PRIMARY KEY,
  pedido_em timestamptz NOT NULL DEFAULT now()
);
