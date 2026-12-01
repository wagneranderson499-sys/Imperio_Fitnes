BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS admins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome text NOT NULL, email text NOT NULL UNIQUE,
 senha_hash text NOT NULL, ativo boolean NOT NULL DEFAULT true, criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS versoes_site (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), status text NOT NULL CHECK(status IN ('rascunho','publicado')),
 conteudo jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(conteudo)='object'),
 criado_por uuid REFERENCES admins(id), publicado_por uuid REFERENCES admins(id),
 criado_em timestamptz NOT NULL DEFAULT now(), publicado_em timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS apenas_um_rascunho ON versoes_site(status) WHERE status='rascunho';
CREATE TABLE IF NOT EXISTS site_estado (
 id integer PRIMARY KEY DEFAULT 1 CHECK(id=1), versao_publicada uuid REFERENCES versoes_site(id)
);
INSERT INTO site_estado(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS midias (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), caminho_storage text NOT NULL UNIQUE,
 nome_arquivo text NOT NULL, tipo text NOT NULL, enviado_por uuid NOT NULL REFERENCES admins(id),
 criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS versoes_status_idx ON versoes_site(status);
COMMIT;
