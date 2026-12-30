-- Alunos que ainda estão no sistema antigo da academia (Next Fit), na transição.
-- O rosto deles já está no leitor com o número antigo (até 5 dígitos). Até a data de validade,
-- a catraca libera pelo número antigo. Quando o aluno passa para este sistema, a recepção liga o
-- número antigo à conta nova (aluno_id) e a catraca passa a decidir pelo plano dessa conta.
CREATE TABLE aluno_antigo (
  id_catraca varchar(5) PRIMARY KEY CHECK (id_catraca ~ '^[1-9][0-9]{0,4}$'),
  nome varchar(120) NOT NULL,
  valido_ate date NOT NULL,
  aluno_id uuid REFERENCES aluno(id) ON DELETE SET NULL,
  atualizado_por uuid REFERENCES usuario(id),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX aluno_antigo_aluno ON aluno_antigo (aluno_id) WHERE aluno_id IS NOT NULL;
