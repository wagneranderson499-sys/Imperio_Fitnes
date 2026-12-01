CREATE TABLE arquivo_midia (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chave_storage varchar(300) NOT NULL UNIQUE,
 tipo_mime varchar(100) NOT NULL CHECK(tipo_mime IN ('image/png','image/jpeg')),
 tamanho_bytes bigint NOT NULL CHECK(tamanho_bytes BETWEEN 1 AND 5242880),
 largura integer NOT NULL CHECK(largura BETWEEN 1 AND 6000),
 altura integer NOT NULL CHECK(altura BETWEEN 1 AND 6000),
 alt_text varchar(200) NOT NULL, enviado_por uuid NOT NULL REFERENCES usuario(id),
 criado_em timestamptz NOT NULL DEFAULT now(), ativo boolean NOT NULL DEFAULT true
);
CREATE TABLE exercicio (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome varchar(160) NOT NULL,
 grupo_muscular varchar(80) NOT NULL, instrucoes varchar(2000) NOT NULL DEFAULT '',
 midia_id uuid REFERENCES arquivo_midia(id), ativo boolean NOT NULL DEFAULT true
);
CREATE TABLE modelo_treino (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome varchar(160) NOT NULL,
 divisao varchar(20) NOT NULL, descricao varchar(2000) NOT NULL DEFAULT '',
 status varchar(25) NOT NULL CHECK(status IN ('RASCUNHO','APROVADO','ARQUIVADO')),
 criado_por uuid NOT NULL REFERENCES usuario(id), revisao bigint NOT NULL DEFAULT 0
);
CREATE TABLE modelo_exercicio (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), modelo_id uuid NOT NULL REFERENCES modelo_treino(id),
 exercicio_id uuid NOT NULL REFERENCES exercicio(id), dia_treino varchar(10) NOT NULL,
 ordem smallint NOT NULL CHECK(ordem>=0), series smallint NOT NULL CHECK(series BETWEEN 1 AND 30),
 repeticoes varchar(40) NOT NULL, UNIQUE(modelo_id,dia_treino,ordem)
);
CREATE INDEX modelo_exercicio_catalogo ON modelo_exercicio(exercicio_id);
CREATE TABLE ficha_treino (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aluno_id uuid NOT NULL REFERENCES aluno(id),
 modelo_id uuid REFERENCES modelo_treino(id), nome varchar(160) NOT NULL,
 origem varchar(25) NOT NULL CHECK(origem IN ('ALUNO','ADMIN','MODELO')),
 status varchar(25) NOT NULL CHECK(status IN ('RASCUNHO','PENDENTE','APROVADO','REJEITADO')),
 vigencia_inicio date NOT NULL DEFAULT current_date, vigencia_fim date,
 revisao bigint NOT NULL DEFAULT 0, observacao_revisao varchar(500),
 revisada_por uuid REFERENCES usuario(id),
 CHECK(vigencia_fim IS NULL OR vigencia_fim>=vigencia_inicio), UNIQUE(id,aluno_id)
);
CREATE INDEX ficha_aluno ON ficha_treino(aluno_id,vigencia_inicio);
CREATE INDEX ficha_modelo ON ficha_treino(modelo_id);
CREATE TABLE ficha_exercicio (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ficha_id uuid NOT NULL,
 aluno_id uuid NOT NULL, exercicio_id uuid NOT NULL REFERENCES exercicio(id),
 dia_treino varchar(10) NOT NULL, ordem smallint NOT NULL CHECK(ordem>=0),
 series smallint NOT NULL CHECK(series BETWEEN 1 AND 30), repeticoes varchar(40) NOT NULL,
 carga_inicial_kg numeric(7,2) NOT NULL DEFAULT 0 CHECK(carga_inicial_kg>=0),
 FOREIGN KEY(ficha_id,aluno_id) REFERENCES ficha_treino(id,aluno_id),
 UNIQUE(ficha_id,dia_treino,ordem), UNIQUE(id,aluno_id)
);
CREATE INDEX ficha_exercicio_catalogo ON ficha_exercicio(exercicio_id);
CREATE TABLE evolucao_carga (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ficha_exercicio_id uuid NOT NULL,
 aluno_id uuid NOT NULL, carga_kg numeric(7,2) NOT NULL CHECK(carga_kg>=0),
 registrado_em timestamptz NOT NULL DEFAULT now(), observacao varchar(300),
 FOREIGN KEY(ficha_exercicio_id,aluno_id) REFERENCES ficha_exercicio(id,aluno_id)
);
CREATE INDEX evolucao_historico ON evolucao_carga(aluno_id,ficha_exercicio_id,registrado_em DESC);
CREATE TABLE rotina_semanal (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aluno_id uuid NOT NULL REFERENCES aluno(id),
 vigente_desde date NOT NULL, vigente_ate date, ativa boolean NOT NULL DEFAULT true,
 CHECK(vigente_ate IS NULL OR vigente_ate>=vigente_desde),
 UNIQUE(aluno_id,vigente_desde)
);
CREATE UNIQUE INDEX rotina_ativa ON rotina_semanal(aluno_id) WHERE ativa;
CREATE TABLE rotina_dia (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), rotina_id uuid NOT NULL REFERENCES rotina_semanal(id),
 dia_semana smallint NOT NULL CHECK(dia_semana BETWEEN 0 AND 6), UNIQUE(rotina_id,dia_semana)
);
CREATE FUNCTION dias_validos(dias smallint[]) RETURNS boolean LANGUAGE sql IMMUTABLE AS
 $$ SELECT cardinality(dias) BETWEEN 1 AND 7 AND NOT EXISTS(SELECT 1 FROM unnest(dias) d WHERE d IS NULL OR d<0 OR d>6)
 AND cardinality(dias)=(SELECT count(DISTINCT d) FROM unnest(dias) d) $$;
CREATE TABLE excecao_rotina (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aluno_id uuid NOT NULL REFERENCES aluno(id),
 semana_inicio date NOT NULL CHECK(extract(isodow FROM semana_inicio)=1),
 dias_semana smallint[] NOT NULL CHECK(dias_validos(dias_semana)),
 motivo varchar(200), UNIQUE(aluno_id,semana_inicio)
);
CREATE TABLE acesso_catraca (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aluno_id uuid NOT NULL REFERENCES aluno(id),
 ocorrido_em timestamptz NOT NULL, origem varchar(50) NOT NULL,
 evento_externo_id varchar(160) NOT NULL UNIQUE,
 resultado varchar(25) NOT NULL CHECK(resultado IN ('PERMITIDO','NEGADO'))
);
CREATE INDEX acesso_aluno_data ON acesso_catraca(aluno_id,ocorrido_em DESC);
CREATE TABLE preferencia_notificacao (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aluno_id uuid NOT NULL REFERENCES aluno(id),
 categoria varchar(35) NOT NULL CHECK(categoria IN ('GERAL','TREINO','COBRANCA','PROMOCOES','FREQUENCIA','ANIVERSARIO')),
 canal varchar(20) NOT NULL CHECK(canal IN ('PORTAL','EMAIL','PUSH','WHATSAPP')),
 habilitada boolean NOT NULL, atualizada_em timestamptz NOT NULL DEFAULT now(),
 UNIQUE(aluno_id,categoria,canal)
);
CREATE TABLE notificacao (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), titulo varchar(160) NOT NULL,
 categoria varchar(35) NOT NULL CHECK(categoria IN ('GERAL','TREINO','COBRANCA','PROMOCOES','FREQUENCIA','ANIVERSARIO')),
 mensagem varchar(2000) NOT NULL, criada_por uuid NOT NULL REFERENCES usuario(id),
 criada_em timestamptz NOT NULL DEFAULT now(),
 status varchar(25) NOT NULL DEFAULT 'ENFILEIRADA' CHECK(status IN ('RASCUNHO','ENFILEIRADA','PROCESSADA')),
 chave_deduplicacao varchar(160) NOT NULL UNIQUE, publico_alvo varchar(20) NOT NULL,
 canal varchar(20) NOT NULL CHECK(canal IN ('PORTAL','EMAIL','PUSH','WHATSAPP'))
);
CREATE TABLE entrega_notificacao (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), notificacao_id uuid NOT NULL REFERENCES notificacao(id),
 aluno_id uuid NOT NULL REFERENCES aluno(id), canal varchar(20) NOT NULL,
 status varchar(25) NOT NULL DEFAULT 'PENDENTE' CHECK(status IN ('PENDENTE','ENVIADA','FALHOU','IGNORADA')),
 enviada_em timestamptz, lida_em timestamptz, erro_resumido varchar(300),
 tentativas integer NOT NULL DEFAULT 0 CHECK(tentativas>=0),
 UNIQUE(notificacao_id,aluno_id,canal)
);
CREATE INDEX entrega_aluno ON entrega_notificacao(aluno_id,lida_em);
CREATE TABLE tentativa_entrega (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entrega_id uuid NOT NULL REFERENCES entrega_notificacao(id),
 ocorrido_em timestamptz NOT NULL DEFAULT now(), resultado varchar(30) NOT NULL, detalhe varchar(300)
);
CREATE INDEX tentativa_entrega_destino ON tentativa_entrega(entrega_id,ocorrido_em);
CREATE TABLE processamento_notificacao (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), iniciado_em timestamptz NOT NULL DEFAULT now(),
 finalizado_em timestamptz, quantidade integer NOT NULL DEFAULT 0, tipo varchar(30) NOT NULL,
 usuario_id uuid NOT NULL REFERENCES usuario(id)
);
