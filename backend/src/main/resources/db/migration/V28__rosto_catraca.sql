-- Rosto que o aluno cadastra pelo portal ou app para o leitor facial da catraca.
-- A ponte da recepção busca os pendentes, manda para o leitor e devolve o resultado.
CREATE TABLE rosto_catraca (
  aluno_id uuid PRIMARY KEY REFERENCES aluno(id) ON DELETE CASCADE,
  foto bytea NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'ENVIADO', 'ERRO')),
  versao bigint NOT NULL DEFAULT 1,
  erro varchar(300),
  consentimento_em timestamptz NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  enviado_em timestamptz
);

CREATE INDEX rosto_catraca_pendente ON rosto_catraca (atualizado_em) WHERE status = 'PENDENTE';
