-- Installed by the migration owner/DBA, never by the application role.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;
ALTER TABLE rotina_semanal ADD COLUMN dias_exigidos smallint NOT NULL DEFAULT 3 CHECK(dias_exigidos BETWEEN 1 AND 7);
ALTER TABLE rotina_semanal ADD CONSTRAINT rotina_sem_sobreposicao
 EXCLUDE USING gist (aluno_id WITH =, daterange(vigente_desde,vigente_ate,'[]') WITH &&);

CREATE FUNCTION validar_dias_rotina() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE alvo uuid; exigidos integer; quantidade integer;
BEGIN
 IF TG_TABLE_NAME='rotina_semanal' THEN alvo=NEW.id;
 ELSE alvo=coalesce(NEW.rotina_id,OLD.rotina_id); END IF;
 SELECT dias_exigidos INTO exigidos FROM rotina_semanal WHERE id=alvo;
 IF exigidos IS NOT NULL THEN
  SELECT count(*) INTO quantidade FROM rotina_dia WHERE rotina_id=alvo;
  IF quantidade<>exigidos THEN RAISE EXCEPTION 'Cardinalidade de rotina inválida' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER rotina_cardinalidade AFTER INSERT OR UPDATE ON rotina_semanal
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validar_dias_rotina();
CREATE CONSTRAINT TRIGGER rotina_dias_cardinalidade AFTER INSERT OR UPDATE OR DELETE ON rotina_dia
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validar_dias_rotina();
