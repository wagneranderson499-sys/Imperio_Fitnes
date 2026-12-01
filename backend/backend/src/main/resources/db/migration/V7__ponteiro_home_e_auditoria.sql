CREATE FUNCTION validar_home_publicada() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM home_estado e JOIN versao_home v ON v.id=e.versao_publicada WHERE e.id=1 AND v.status<>'PUBLICADA') THEN
  RAISE EXCEPTION 'Ponteiro público deve referenciar versão publicada' USING ERRCODE='23514';
 END IF;
 IF EXISTS(SELECT 1 FROM versao_home v WHERE v.status='PUBLICADA' AND NOT EXISTS(SELECT 1 FROM home_estado e WHERE e.versao_publicada=v.id)) THEN
  RAISE EXCEPTION 'Versão publicada deve ser a vigente' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER ponteiro_publicado AFTER INSERT OR UPDATE ON home_estado
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validar_home_publicada();
CREATE CONSTRAINT TRIGGER versao_publicada_coerente AFTER INSERT OR UPDATE ON versao_home
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION validar_home_publicada();
CREATE INDEX auditoria_data ON auditoria(ocorrido_em DESC,id);
CREATE INDEX contrato_criacao ON contrato(aluno_id,criado_em DESC);
CREATE INDEX pagamento_data ON pagamento(pago_em DESC,id);
