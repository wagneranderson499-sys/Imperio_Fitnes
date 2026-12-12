-- Catraca Topdata: o leitor facial reconhece o rosto e passa um número (o ID do aluno no leitor)
-- para a placa da catraca. A ponte, um programa no computador da recepção, pergunta ao servidor
-- se aquele ID pode entrar.

-- Número do aluno no leitor facial. Começa com 1-9 porque a catraca não aceita ID iniciando em 0.
ALTER TABLE aluno ADD COLUMN id_catraca varchar(18)
  CHECK (id_catraca ~ '^[1-9][0-9]{0,17}$');
CREATE UNIQUE INDEX aluno_id_catraca ON aluno(id_catraca) WHERE id_catraca IS NOT NULL;

-- Tentativas de ID que não pertence a nenhum aluno também ficam registradas (aluno_id vazio).
ALTER TABLE acesso_catraca ALTER COLUMN aluno_id DROP NOT NULL;
ALTER TABLE acesso_catraca ADD COLUMN id_catraca varchar(18);
ALTER TABLE acesso_catraca ADD COLUMN motivo varchar(120);
CREATE INDEX acesso_catraca_data ON acesso_catraca(ocorrido_em DESC);

-- Programa da recepção que fala com a catraca. Só existe uma ponte ativa por vez; o token é
-- mostrado uma única vez ao admin e aqui fica só o hash.
CREATE TABLE ponte_catraca (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash varchar(64) NOT NULL UNIQUE,
  criada_em timestamptz NOT NULL DEFAULT now(),
  criada_por uuid REFERENCES usuario(id) ON DELETE SET NULL,
  ultimo_contato_em timestamptz,
  versao varchar(40),
  revogada_em timestamptz
);
CREATE UNIQUE INDEX ponte_catraca_ativa ON ponte_catraca((true)) WHERE revogada_em IS NULL;
