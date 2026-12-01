# Instalação na VM — guia inicial (Debian 13)

> **Referência legada Fastify.** Para Spring Boot, usar
> [DEPLOY_DEBIAN13.md](DEPLOY_DEBIAN13.md). Conteúdo original preservado abaixo.

**Mínimo acadêmico:** 2 vCPU, 4 GB RAM, 40 GB SSD. **Recomendado:** 4 vCPU, 8 GB RAM, 80 GB SSD; backups externos. Ajustar conforme acessos e mídia.

1. Atualize Debian, instale PostgreSQL, Node.js LTS compatível, Nginx e certbot.
2. No PostgreSQL: `CREATE ROLE imperio LOGIN PASSWORD 'SENHA_FORTE';` e `CREATE DATABASE imperio_academia OWNER imperio;`. Execute via `sudo -u postgres psql` (troque a senha).
3. Mantenha PostgreSQL em `127.0.0.1:5432`, sem liberar 5432 no firewall.
4. Configure `.env` privado, `DATABASE_URL`, `JWT_SECRET` forte, `NODE_ENV=production`, `PUBLIC_ORIGIN=https://SEU_DOMINIO`, `HOST=127.0.0.1`, `MEDIA_DIR=/var/lib/imperio/uploads`.
5. `npm ci` (após gerar e versionar package-lock), `npm run db:migrate`, `npm run build`; configure serviço systemd da API com usuário não-root e diretório de upload gravável.
6. Nginx: servir `dist/`, encaminhar `/api/` e `/uploads/` para `http://127.0.0.1:3001`, SPA fallback `try_files $uri /index.html`; habilitar HTTPS com Certbot.
7. Firewall: liberar somente 22 (restrito), 80 e 443; validar backups de PostgreSQL (`pg_dump`) e diretório de mídias, com teste de restauração.
8. Antes de expor na internet: adicionar rate limiting ao login, política de bloqueio por tentativas, testes de autorização, validação forte de payloads, logs e monitoramento. Verificar proteção CSRF e headers de segurança.

**Não há deploy automatizado nem testes de produção nesta entrega.**
