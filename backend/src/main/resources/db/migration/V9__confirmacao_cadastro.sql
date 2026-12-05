-- Cadastro feito pelo próprio aluno: ele já escolheu a senha, então o e-mail só confirma a conta
-- (tipo CONFIRMACAO). ATIVACAO continua para o convite do admin, em que o aluno cria a senha.
ALTER TABLE token_seguranca DROP CONSTRAINT token_seguranca_tipo_check;
ALTER TABLE token_seguranca ADD CONSTRAINT token_seguranca_tipo_check
 CHECK(tipo IN ('ATIVACAO','RECUPERACAO','EMAIL_CHANGE','CONFIRMACAO'));
