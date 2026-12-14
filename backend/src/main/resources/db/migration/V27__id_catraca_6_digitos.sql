-- ID do aluno no leitor facial: sempre 6 dígitos (100000 a 999999), gerado pelo sistema de forma
-- aleatória. O leitor aceita até 12 dígitos; tamanho fixo é mais simples para a recepção, e número
-- aleatório evita que um aluno adivinhe a senha de outro no teclado do leitor.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT con.conname FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    WHERE rel.relname = 'aluno' AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%id_catraca%'
  LOOP
    EXECUTE format('ALTER TABLE aluno DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION novo_id_catraca() RETURNS varchar AS $$
DECLARE candidato varchar;
BEGIN
  LOOP
    candidato := (100000 + floor(random() * 900000))::int::text;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM aluno WHERE id_catraca = candidato);
  END LOOP;
  RETURN candidato;
END $$ LANGUAGE plpgsql;

-- Quem já existe (e quem tinha um ID fora do padrão) recebe um ID novo.
UPDATE aluno SET id_catraca = NULL WHERE id_catraca IS NOT NULL AND id_catraca !~ '^[1-9][0-9]{5}$';
DO $$
DECLARE a record;
BEGIN
  FOR a IN SELECT id FROM aluno WHERE id_catraca IS NULL LOOP
    UPDATE aluno SET id_catraca = novo_id_catraca() WHERE id = a.id;
  END LOOP;
END $$;

-- Todo aluno novo ganha o ID na hora do cadastro, por qualquer caminho (site, app ou admin).
CREATE OR REPLACE FUNCTION aluno_gerar_id_catraca() RETURNS trigger AS $$
BEGIN
  IF NEW.id_catraca IS NULL THEN
    NEW.id_catraca := novo_id_catraca();
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER aluno_id_catraca_automatico
  BEFORE INSERT ON aluno FOR EACH ROW EXECUTE FUNCTION aluno_gerar_id_catraca();

ALTER TABLE aluno ADD CONSTRAINT aluno_id_catraca_formato CHECK (id_catraca ~ '^[1-9][0-9]{5}$');
