# Contratos de integração (obrigatório para todos)

> **Contrato legado Fastify.** A nova API Spring Boot segue
> [API_SPRING_BOOT.md](API_SPRING_BOOT.md); as rotas não são aliases.
> Conteúdo original preservado abaixo.

- API base: `/api`; usar `src/lib/api.ts`, nunca conexão PostgreSQL diretamente no React.
- Público: `GET /api/site` retorna `{id, conteudo}`. Se ainda não publicado: `{id:null,conteudo:{}}`.
- Login: `POST /api/auth/login` body `{email,senha}`; sessão em cookie HttpOnly.
- Sessão: `GET /api/auth/me`; sair: `POST /api/auth/logout`.
- Rascunho: `GET /api/admin/draft`, `PUT /api/admin/draft` body `{conteudo:{...}}`.
- Publicação: `POST /api/admin/publish`; só altera a Home após publicação.
- Upload: `POST /api/admin/media` com multipart campo `file`; retorna `{id,url}`.
- Seções padronizadas em `conteudo`: `banner`, `apresentacao`, `planos` (array), `galeria` (array), `contato`, `config_visual`.
- Plano: `{id,nome,descricao,valor,beneficios:string[],link_nextfit,botao_ativo,ativo,ordem}`.
- Proteger rotas no frontend por UX; a API é a barreira real.
- Conflitos de edição: a base atual tem um rascunho global; combinar edição por seção para evitar sobrescritas entre colegas.
