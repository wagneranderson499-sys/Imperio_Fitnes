-- Desconto dado pela recepção numa mensalidade em aberto (ex.: aniversário do aluno).
-- O valor da mensalidade passa a ser o valor já com desconto; aqui fica o quanto foi
-- descontado, por quê, por quem e quando.
ALTER TABLE cobranca
  ADD COLUMN desconto numeric(12,2) NOT NULL DEFAULT 0 CHECK (desconto >= 0),
  ADD COLUMN desconto_motivo varchar(160),
  ADD COLUMN desconto_por uuid REFERENCES usuario(id),
  ADD COLUMN desconto_em timestamptz;
