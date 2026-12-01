# Império Academia — Base Francisco (PostgreSQL em VM)

Projeto acadêmico: React + TypeScript + Vite + Tailwind CSS no navegador; API Fastify/Node.js + PostgreSQL **na VM**. **Sem Supabase**.

## Desenvolvimento local
1. Instale Node.js 22 LTS ou superior compatível e PostgreSQL 16+.
2. Crie usuário e banco PostgreSQL, com credenciais próprias (veja `docs/VM_DEPLOY.md`).
3. `npm install`; copie `.env.example` para `.env` e altere DATABASE_URL e JWT_SECRET.
4. `npm run db:migrate`.
5. `npm run admin:create -- "Francisco" "francisco@exemplo.com" "senha-forte-com-12+-caracteres"` (substitua os dados; evite registrar senhas no histórico do shell em produção).
6. Em um terminal: `npm run dev:api`; em outro: `npm run dev`.
7. Teste `http://localhost:5173` e `http://127.0.0.1:3001/api/health`.

## Contratos
`GET /api/site` é público; `POST /api/auth/login`, `POST /api/auth/logout`; `GET /api/auth/me`, `GET/PUT /api/admin/draft`, `POST /api/admin/publish`, `POST /api/admin/media` requerem autenticação, exceto login/logout. Cookie de sessão HttpOnly; frontend envia `credentials: 'include'`.

**Modelo:** a versão do site é um snapshot JSONB em `versoes_site.conteudo`. `site_estado` aponta exclusivamente para a versão publicada; o rascunho fica separado. Entidades do DER original passam a ser seções JSONB para reduzir complexidade acadêmica; consultar `docs/ARQUITETURA.md`.

**Limites:** não homologado em VM real; faltam testes integrados, rate limiting do login, proteção CSRF explícita para cenários cross-site, validação de schema completo dos conteúdos, backup e HTTPS. Antes de produção, aplicar checklist `docs/VM_DEPLOY.md`. Uploads públicos não devem conter dados privados. Não compartilhar `.env` nem credenciais.
