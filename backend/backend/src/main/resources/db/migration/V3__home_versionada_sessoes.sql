CREATE TABLE versao_home (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), numero_versao integer GENERATED ALWAYS AS IDENTITY UNIQUE,
 status varchar(20) NOT NULL DEFAULT 'RASCUNHO' CHECK(status IN ('RASCUNHO','PUBLICADA','ARQUIVADA')),
 criada_por uuid NOT NULL REFERENCES usuario(id), publicada_por uuid REFERENCES usuario(id),
 publicada_em timestamptz, criada_em timestamptz NOT NULL DEFAULT now(), revisao bigint NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX home_rascunho ON versao_home(status) WHERE status='RASCUNHO';
CREATE UNIQUE INDEX home_publicada ON versao_home(status) WHERE status='PUBLICADA';
CREATE TABLE home_estado (
 id smallint PRIMARY KEY CHECK(id=1), versao_publicada uuid REFERENCES versao_home(id)
);
INSERT INTO home_estado(id) VALUES(1);
CREATE TABLE banner_home (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), versao_id uuid NOT NULL REFERENCES versao_home(id),
 imagem_id uuid REFERENCES arquivo_midia(id), titulo varchar(200) NOT NULL, descricao varchar(2000) NOT NULL,
 texto_botao varchar(80) NOT NULL, destino_botao varchar(300) NOT NULL, ativo boolean NOT NULL,
 UNIQUE(versao_id)
);
CREATE TABLE secao_home (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), versao_id uuid NOT NULL REFERENCES versao_home(id),
 tipo varchar(40) NOT NULL CHECK(tipo IN ('APRESENTACAO','CONTATO','IDENTIDADE')),
 titulo varchar(200), conteudo_json jsonb NOT NULL CHECK(jsonb_typeof(conteudo_json)='object'),
 imagem_id uuid REFERENCES arquivo_midia(id), UNIQUE(versao_id,tipo)
);
CREATE TABLE galeria_item (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), versao_id uuid NOT NULL REFERENCES versao_home(id),
 arquivo_id uuid NOT NULL REFERENCES arquivo_midia(id), ordem smallint NOT NULL CHECK(ordem>=0),
 ativo boolean NOT NULL, legenda varchar(200) NOT NULL, UNIQUE(versao_id,ordem)
);
CREATE INDEX galeria_arquivo ON galeria_item(arquivo_id);
CREATE TABLE plano_publicado (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), versao_id uuid NOT NULL REFERENCES versao_home(id),
 plano_id uuid NOT NULL REFERENCES plano(id), nome_exibicao varchar(120) NOT NULL,
 preco_exibicao numeric(12,2) NOT NULL CHECK(preco_exibicao>=0),
 beneficios_json jsonb NOT NULL CHECK(jsonb_typeof(beneficios_json)='array'),
 descricao varchar(2000) NOT NULL, periodicidade varchar(20) NOT NULL,
 ordem smallint NOT NULL CHECK(ordem>=0), destaque boolean NOT NULL DEFAULT false,
 UNIQUE(versao_id,plano_id), UNIQUE(versao_id,ordem)
);
CREATE INDEX plano_publicado_catalogo ON plano_publicado(plano_id);
CREATE TABLE historico_publicacao (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), versao_id uuid NOT NULL REFERENCES versao_home(id),
 usuario_id uuid NOT NULL REFERENCES usuario(id), acao varchar(30) NOT NULL,
 ocorrido_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX publicacao_versao ON historico_publicacao(versao_id);

-- Official Spring Session JDBC layout; all DDL is managed by Flyway.
CREATE TABLE spring_session (
 primary_id char(36) PRIMARY KEY, session_id char(36) NOT NULL,
 creation_time bigint NOT NULL, last_access_time bigint NOT NULL,
 max_inactive_interval integer NOT NULL, expiry_time bigint NOT NULL, principal_name varchar(100)
);
CREATE UNIQUE INDEX spring_session_ix1 ON spring_session(session_id);
CREATE INDEX spring_session_ix2 ON spring_session(expiry_time);
CREATE INDEX spring_session_ix3 ON spring_session(principal_name);
CREATE TABLE spring_session_attributes (
 session_primary_id char(36) NOT NULL REFERENCES spring_session(primary_id) ON DELETE CASCADE,
 attribute_name varchar(200) NOT NULL, attribute_bytes bytea NOT NULL,
 PRIMARY KEY(session_primary_id,attribute_name)
);
