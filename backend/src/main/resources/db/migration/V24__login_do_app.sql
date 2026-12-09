-- Login do aplicativo: o celular guarda um token longo (no cofre do aparelho) em vez do cookie de
-- sessão do site. Aqui fica só o hash. Trocar a senha ou excluir a conta sobe auth_version e
-- derruba todos os tokens; sair do app revoga só o token daquele aparelho.
CREATE TABLE token_app (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
 token_hash varchar(64) NOT NULL UNIQUE,
 auth_version bigint NOT NULL,
 dispositivo varchar(80),
 criado_em timestamptz NOT NULL DEFAULT now(),
 usado_em timestamptz NOT NULL DEFAULT now(),
 expira_em timestamptz NOT NULL,
 revogado_em timestamptz
);
CREATE INDEX token_app_usuario ON token_app(usuario_id);
