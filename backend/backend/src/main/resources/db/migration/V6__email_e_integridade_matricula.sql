ALTER TABLE token_seguranca DROP CONSTRAINT token_seguranca_tipo_check;
ALTER TABLE token_seguranca ADD CONSTRAINT token_seguranca_tipo_check
 CHECK(tipo IN ('ATIVACAO','RECUPERACAO','EMAIL_CHANGE'));
ALTER TABLE token_seguranca ADD COLUMN destino_email varchar(254);
ALTER TABLE token_seguranca ADD CONSTRAINT token_destino_email
 CHECK((tipo='EMAIL_CHANGE')=(destino_email IS NOT NULL));
ALTER TABLE matricula ADD CONSTRAINT matricula_titular_plano UNIQUE(id,aluno_id,plano_id);
ALTER TABLE contrato ADD CONSTRAINT contrato_matricula_titular
 FOREIGN KEY(matricula_id,aluno_id,plano_id) REFERENCES matricula(id,aluno_id,plano_id);
ALTER TABLE aluno ADD CONSTRAINT nascimento_nao_futuro CHECK(data_nascimento<=current_date);
