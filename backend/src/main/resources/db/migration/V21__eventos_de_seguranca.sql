-- Atividade suspeita: senha errada, excesso de tentativas e acesso negado.
-- O e-mail fica só como hash; o IP fica por até 90 dias, para investigar ataques.
CREATE TABLE evento_seguranca (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo varchar(40) NOT NULL CHECK (tipo IN ('LOGIN_FALHOU','LIMITE_EXCEDIDO','ACESSO_NEGADO')),
  acao varchar(40),
  ip varchar(45),
  conta_hash varchar(64),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX evento_seguranca_criado ON evento_seguranca(criado_em DESC);
