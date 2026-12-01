# Execução integrada local
Backend oficial: backend/backend (Spring Boot). Os demais backends são legados e não devem ser iniciados.
Node 22.12+; na raiz execute npm run setup, npm run dev.
Acesse http://localhost:5173. Rotas: /, /cadastro.html, /portal.html, /admin/home, /admin/portal.
O servidor local encaminha /api e /actuator/health para 127.0.0.1:8080. Configure PUBLIC_ORIGIN=http://localhost:5173 e perfil dev no Spring.
As interfaces originais permanecem em suas pastas. Os painéis são compilados separadamente para evitar colisão de CSS e assets.
Esta etapa organiza a execução e não substitui a integração dos formulários ou a configuração do PostgreSQL. Não usar em produção. Os protótipos ainda podem apresentar dados simulados.
