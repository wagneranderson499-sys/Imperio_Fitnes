# Arquitetura corrigida — sem Supabase

> **Referência legada Fastify.** A arquitetura vigente da frente de Francisco
> está em [BACKEND_ARQUITETURA.md](BACKEND_ARQUITETURA.md). Conteúdo original preservado abaixo.

Navegador React/Vite → HTTPS Nginx → `/api` Fastify Node.js → PostgreSQL (localhost da VM). `/uploads` é servido pela API; imagens persistidas no disco da VM com backup. PostgreSQL não é exposto à internet.

O DER inicial continha entidades banner, apresentação, diferenciais, planos, benefícios, galeria, contato, configuração visual, mídias, admins e versões. **Decisão técnica para esta entrega:** manter `admins`, `midias`, `versoes_site` e `site_estado` relacionais; armazenar as seções do conteúdo como JSONB versionado em `versoes_site.conteudo`. Isso substitui as tabelas individuais do DER; atualizar o diagrama acadêmico antes da entrega.

Autenticação própria via senha scrypt com salt, JWT em cookie HttpOnly, autorização por consulta ao PostgreSQL em cada rota privada. Não há RLS nem Supabase Auth. Publicação ocorre em transação com bloqueio do ponteiro de versão. O sistema deve permitir múltiplos históricos publicados; somente um rascunho global. O frontend público nunca consulta rascunhos.

Next Fit: somente URLs externas configuradas, sem sincronização de alunos ou pagamentos.
