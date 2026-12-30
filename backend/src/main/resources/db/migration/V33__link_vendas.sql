-- Link da página Vendas para o celular da dona: abre sem login, só com a chave do link.
-- Guardamos só o resumo (sha256) da chave. Para trocar o link, revoga o antigo e cria outro.
CREATE TABLE link_vendas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chave_hash varchar(64) NOT NULL UNIQUE,
  criado_em timestamptz NOT NULL DEFAULT now(),
  ultimo_uso_em timestamptz,
  revogado_em timestamptz
);
