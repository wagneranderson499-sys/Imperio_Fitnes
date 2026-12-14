-- O leitor facial Topdata aceita ID de 1 a 999.999.999.999 (12 dígitos). A V26 permitia 18.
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

ALTER TABLE aluno ADD CONSTRAINT aluno_id_catraca_formato
  CHECK (id_catraca ~ '^[1-9][0-9]{0,11}$');
