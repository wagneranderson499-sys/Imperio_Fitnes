# Admin Home com Spring Boot

O frontend React/Vite usa a API Spring Boot da branch `feature/francisco-springboot-postgresql`, validada no commit `02582bf`. O backend mantém sessões no PostgreSQL e usa Flyway para o schema `fitness`. O Fastify pode permanecer no repositório para o histórico da base e não é necessário para executar a Admin Home.

## Executar localmente

Pré-requisitos do backend: Java 21, Maven Wrapper ou Maven 3.9.16 e PostgreSQL 17. Docker é usado nos testes oficiais com Testcontainers e permite executar os mecanismos oficiais de bootstrap e mídia em Linux, que exigem permissões POSIX.

Em um checkout separado do backend, siga `backend/README.md` e `docs/DEPLOY_DEBIAN13.md` para preparar banco, roles, Flyway e primeira conta administrativa. Configure `DB_URL`, `DB_USER`, `DB_PASSWORD`, `MEDIA_DIR` e `PUBLIC_ORIGIN` por ambiente privado. Use `SPRING_PROFILES_ACTIVE=dev` apenas localmente e `PUBLIC_ORIGIN=http://localhost:5174` para os comandos abaixo. O bootstrap oficial usa um arquivo de senha owner-only e deve ser desativado após criar a conta.

Neste ambiente, os contêineres existentes podem ser retomados com:

```powershell
docker start imperio-admin-spring-db
docker start imperio-admin-spring-api
npm.cmd run dev -- --host localhost --port 5174 --strictPort
```

A API escuta em `http://127.0.0.1:8080` e fornece health em `/actuator/health`. O proxy Vite encaminha `/api` para a API. Se for necessário usar outra porta, defina `ADMIN_HOME_API_TARGET` no ambiente do Vite ou em arquivo local ignorado. Use o frontend e as rotas de API na mesma origem para cookies e mídia. No deploy, configure o proxy reverso para encaminhar `/api` e servir o HTML da SPA em `/admin/home`.

- Admin Home autenticada em `http://localhost:5174/admin/home`.
- Demonstração local em `http://localhost:5174/admin/home/demo`, disponível somente em desenvolvimento, com dados em memória.
- Home publicada pela API em `http://localhost:5174/api/public/home`.

## Autenticação e contratos

O cliente usa `credentials: include` e o cookie HttpOnly `FITNESS_SESSION`. Cada mutação consulta `GET /api/auth/csrf` e usa o nome e valor de cabeçalho devolvidos no mesmo contexto de sessão. `POST /api/auth/admin/login` recebe `{email, senha}`, rotaciona a sessão e exige CSRF. `GET /api/auth/me` deve devolver papel `ADMIN`. `POST /api/auth/logout` exige CSRF, invalida a sessão e devolve `204`.

| Operação | Contrato |
|---|---|
| Rascunho | `GET /api/admin/home/rascunho`, com `404` quando ausente |
| Salvar | `PUT /api/admin/home/rascunho` com `{revisao, conteudo}`. Use revisão zero na primeira gravação |
| Prévia | `GET /api/admin/home/previa` para o rascunho salvo. Alterações ainda locais usam prévia no navegador |
| Publicar | `POST /api/admin/home/publicar` com `{id, revisao}` |
| Histórico | `GET /api/admin/home/versoes` paginado e `GET /api/admin/home/versoes/{id}` |
| Restaurar | `POST /api/admin/home/versoes/{id}/restaurar` com `{revisaoRascunho}`. Restaura para o rascunho |
| Catálogo | `GET /api/public/planos` para selecionar planos públicos e ativos |
| Upload | `POST /api/admin/uploads` com multipart `file` e `alt`, PNG ou JPEG até 5 MiB. WebP não faz parte do contrato |
| Recuperar mídia | `/api/admin/midias/{id}` para a prévia e `/api/public/midias/{id}` para arquivos de uma publicação |
| Conteúdo público | `GET /api/public/home`, com `{publicada:false}` antes da primeira publicação |

O DTO aceita `banner`, `apresentacao`, `contato`, `identidade`, `galeria` e `planos`. O adaptador envia somente campos aceitos nos DTOs. Imagens são associadas por UUID. A galeria usa a ordem da lista e o indicador `ativo`. A Home envia `{planoId,destaque}` por plano. Nome, preço, periodicidade e benefícios são geridos no catálogo e devolvidos no snapshot de leitura. Em `409`, recarregue a revisão e reconcilie as alterações antes de gravar novamente. A API rejeita a publicação se o preço, periodicidade ou disponibilidade comercial tiver mudado desde a gravação do rascunho.

## Testes e integração pública

`npm run typecheck`, `npm run build` e `npm test` verificam o frontend. `mvn verify` no checkout separado do backend executa os testes oficiais e usa Docker para a integração.

Na validação em Linux com Java 21, os 54 testes oficiais passaram. O `mvn verify` terminou com falha na etapa de formatação porque a exportação feita no Windows continha finais de linha CRLF. O `mvn spotless:check` passou separadamente nos 51 arquivos Java exportados em LF, com `git -c core.autocrlf=false archive`. A opção valeu somente para a exportação. O código do backend e a configuração global do Git permaneceram intactos.

`node --test src/features/admin-home/services/adminHome.e2e.mjs` executa verificações HTTP e JDBC reais pelo Vite na porta 5174. A suíte exige o banco `imperio_admin_home_spring_e2e` em `127.0.0.1:55433` e o arquivo local ignorado `.env.admin-home-spring`, com `SPRING_E2E_DB_URL`, `SPRING_E2E_EMAIL` e `SPRING_E2E_PASSWORD`. Confirma a identidade e a sessão nesse banco antes de gravar. A suíte cria conteúdo, planos e mídia de teste no ambiente isolado.

O endpoint público fornece o snapshot com `id`, `numeroVersao`, `status`, `revisao`, `publicadaEm` e `conteudo`, com cache de até 30 segundos. A Home pública deve ler esse endpoint anonimamente, renderizar os textos, aplicar as oito cores de `identidade`, filtrar componentes inativos, respeitar a ordem de galeria e planos e carregar mídia em `/api/public/midias/{id}`. Na branch atual, `/` ainda é provisória. As telas HTML de cadastro e portal continuam com seus próprios contratos. A exibição do snapshot publicado pela interface pública e a autenticação compartilhada com as demais telas dependem da integração das entregas responsáveis.

O contrato do banner aceita `/cadastro-login.html` como destino, enquanto a tela existente está em `/cadastro.html`. A rota final de cadastro deve ser alinhada antes de homologar esse botão na Home pública.
