CREATE TABLE usuario (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email varchar(254) NOT NULL UNIQUE CHECK(email=lower(trim(email))),
 senha_hash varchar(255) NOT NULL,
 nome varchar(160) NOT NULL CHECK(length(trim(nome)) BETWEEN 3 AND 160),
 papel varchar(30) NOT NULL CHECK(papel IN ('ALUNO','ADMIN')),
 ativo boolean NOT NULL DEFAULT true,
 email_verificado_em timestamptz,
 auth_version bigint NOT NULL DEFAULT 0,
 criado_em timestamptz NOT NULL DEFAULT now(),
 atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE aluno (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 usuario_id uuid NOT NULL UNIQUE REFERENCES usuario(id),
 celular varchar(20) NOT NULL CHECK(celular ~ '^\+?[0-9]{10,15}$'),
 data_nascimento date NOT NULL,
 objetivo varchar(120),
 meta_mensal smallint NOT NULL DEFAULT 0 CHECK(meta_mensal BETWEEN 0 AND 62),
 status_biometria varchar(30) NOT NULL DEFAULT 'NAO_CONFIGURADA'
   CHECK(status_biometria IN ('NAO_CONFIGURADA','PENDENTE','INTEGRADA','ERRO')),
 revisao bigint NOT NULL DEFAULT 0,
 criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE plano (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nome varchar(120) NOT NULL,
 descricao varchar(2000) NOT NULL DEFAULT '',
 preco_atual numeric(12,2) NOT NULL CHECK(preco_atual>=0),
 periodicidade varchar(20) NOT NULL CHECK(periodicidade IN ('MENSAL','TRIMESTRAL','ANUAL')),
 limite_acessos_semana smallint CHECK(limite_acessos_semana BETWEEN 1 AND 7),
 beneficios_json jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(beneficios_json)='array'),
 ativo boolean NOT NULL DEFAULT true, publico boolean NOT NULL DEFAULT false,
 revisao bigint NOT NULL DEFAULT 0,
 criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE matricula (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 aluno_id uuid NOT NULL REFERENCES aluno(id), plano_id uuid NOT NULL REFERENCES plano(id),
 origem varchar(30) NOT NULL CHECK(origem IN ('PUBLICO','ADMIN')),
 status varchar(30) NOT NULL DEFAULT 'PENDENTE' CHECK(status IN ('PENDENTE','APROVADA','REJEITADA')),
 solicitada_em timestamptz NOT NULL DEFAULT now(), decidida_em timestamptz,
 decidida_por uuid REFERENCES usuario(id), motivo varchar(500),
 CHECK((status='PENDENTE')=(decidida_em IS NULL))
);
CREATE UNIQUE INDEX matricula_pendente ON matricula(aluno_id) WHERE status='PENDENTE';
CREATE INDEX matricula_plano ON matricula(plano_id);
CREATE INDEX matricula_status ON matricula(status,solicitada_em);
CREATE TABLE contrato (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 aluno_id uuid NOT NULL REFERENCES aluno(id), plano_id uuid NOT NULL REFERENCES plano(id),
 matricula_id uuid UNIQUE REFERENCES matricula(id),
 preco_contratado numeric(12,2) NOT NULL CHECK(preco_contratado>=0),
 periodicidade varchar(20) NOT NULL CHECK(periodicidade IN ('MENSAL','TRIMESTRAL','ANUAL')),
 limite_acessos_semana smallint CHECK(limite_acessos_semana BETWEEN 1 AND 7),
 status varchar(30) NOT NULL CHECK(status IN ('AGUARDANDO','ATIVO','SUSPENSO','CANCELADO','ENCERRADO')),
 inicio_em date NOT NULL, fim_em date, dia_vencimento smallint NOT NULL CHECK(dia_vencimento BETWEEN 1 AND 31),
 criado_em timestamptz NOT NULL DEFAULT now(),
 CHECK(fim_em IS NULL OR fim_em>=inicio_em),
 UNIQUE(id,aluno_id)
);
CREATE UNIQUE INDEX contrato_vigente ON contrato(aluno_id) WHERE status IN ('ATIVO','AGUARDANDO','SUSPENSO');
CREATE INDEX contrato_plano ON contrato(plano_id);
CREATE TABLE cobranca (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contrato_id uuid NOT NULL REFERENCES contrato(id),
 competencia date NOT NULL, valor numeric(12,2) NOT NULL CHECK(valor>0), vencimento date NOT NULL,
 status varchar(25) NOT NULL DEFAULT 'ABERTA' CHECK(status IN ('ABERTA','PAGA','CANCELADA')),
 identificador_externo varchar(160) UNIQUE,
 criado_em timestamptz NOT NULL DEFAULT now(),
 UNIQUE(contrato_id,competencia)
);
CREATE INDEX cobranca_vencimento ON cobranca(vencimento) WHERE status='ABERTA';
CREATE TABLE pagamento (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cobranca_id uuid NOT NULL REFERENCES cobranca(id),
 valor numeric(12,2) NOT NULL CHECK(valor>0),
 forma varchar(25) NOT NULL CHECK(forma IN ('PIX','CARTAO','DINHEIRO','TRANSFERENCIA')),
 status varchar(25) NOT NULL DEFAULT 'CONFIRMADO' CHECK(status IN ('PENDENTE','CONFIRMADO','ESTORNADO')),
 pago_em timestamptz NOT NULL DEFAULT now(), referencia_externa varchar(160) NOT NULL UNIQUE,
 registrado_por uuid NOT NULL REFERENCES usuario(id),
 origem varchar(30) NOT NULL DEFAULT 'REGISTRO_ADMIN' CHECK(origem='REGISTRO_ADMIN')
);
CREATE INDEX pagamento_cobranca ON pagamento(cobranca_id);
CREATE TABLE solicitacao_contrato (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), contrato_id uuid NOT NULL REFERENCES contrato(id),
 tipo varchar(20) NOT NULL CHECK(tipo IN ('TROCA','CANCELAMENTO')),
 plano_destino_id uuid REFERENCES plano(id),
 status varchar(25) NOT NULL DEFAULT 'PENDENTE' CHECK(status IN ('PENDENTE','APROVADA','NEGADA')),
 motivo varchar(500) NOT NULL, criada_em timestamptz NOT NULL DEFAULT now(),
 decidida_por uuid REFERENCES usuario(id), decidida_em timestamptz,
 CHECK((tipo='TROCA')=(plano_destino_id IS NOT NULL))
);
CREATE UNIQUE INDEX solicitacao_pendente ON solicitacao_contrato(contrato_id) WHERE status='PENDENTE';
CREATE TABLE consentimento (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), usuario_id uuid NOT NULL REFERENCES usuario(id),
 finalidade varchar(50) NOT NULL, versao varchar(40) NOT NULL, aceito boolean NOT NULL,
 registrado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consentimento_usuario ON consentimento(usuario_id,registrado_em);
CREATE TABLE auditoria (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), usuario_id uuid NOT NULL REFERENCES usuario(id),
 entidade varchar(80) NOT NULL, entidade_id uuid NOT NULL, acao varchar(30) NOT NULL,
 antes_json jsonb, depois_json jsonb, ocorrido_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_entidade ON auditoria(entidade,entidade_id,ocorrido_em);
CREATE INDEX auditoria_usuario ON auditoria(usuario_id,ocorrido_em);
CREATE TABLE token_seguranca (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), usuario_id uuid NOT NULL REFERENCES usuario(id),
 tipo varchar(30) NOT NULL CHECK(tipo IN ('ATIVACAO','RECUPERACAO')),
 token_hash varchar(64) NOT NULL UNIQUE, expira_em timestamptz NOT NULL, usado_em timestamptz,
 criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX token_usuario ON token_seguranca(usuario_id,tipo);
CREATE TABLE tentativa_autenticacao (
 chave varchar(64) PRIMARY KEY, janela timestamptz NOT NULL, quantidade integer NOT NULL CHECK(quantidade>0)
);
CREATE TABLE envio_seguranca (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), usuario_id uuid NOT NULL REFERENCES usuario(id),
 tipo varchar(30) NOT NULL, status varchar(30) NOT NULL CHECK(status IN ('ENVIADA','NAO_CONFIGURADO','FALHOU')),
 criado_em timestamptz NOT NULL DEFAULT now()
);
