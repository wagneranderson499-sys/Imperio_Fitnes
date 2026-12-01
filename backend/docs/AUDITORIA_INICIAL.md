# Auditoria inicial — frente de Francisco

Data: 17/11/2026. Executada antes da implementação.

## Git e preservação

- Branch inicial `main`, sincronizada com `origin/main`, commit `19c43d2`.
- Único trabalho local não versionado: `docs/referencias/`, contendo os sete novos documentos. Nenhuma modificação em arquivo rastreado.
- Branch criada: `feature/francisco-springboot-postgresql`.
- Backup do histórico: `imperio-pre-spring.bundle`; backup das referências:
  `imperio-referencias-iniciais.tar.gz`, ambos no diretório temporário privado do OpenCode.
- Nenhum código ou dado legado será excluído. Referências serão versionadas sem edição.
- Remoto confirmado: https://github.com/rossiolourenco/imperio-academia.git.

## Inventário lido

README, package.json, todos os arquivos de `server/src`, migration
`database/migrations/001_initial.sql`, documentação Markdown, guia antigo DOCX,
histórico Git (um commit) e os sete arquivos de `docs/referencias/novo-escopo`.
DOCX lidos integralmente por extração do XML de parágrafos e tabelas.
HTMLs lidos como fonte; nas linhas com imagens embutidas, os bytes base64 foram
omitidos da representação textual, preservando o restante do conteúdo e scripts.

| Referência | SHA-256 |
|---|---|
| Requisitos.docx (prefixo Imperio_Fitness_Documento_de_) | c2185b974e6f1a98acdcd41de176fc32999401fd7892825d32fad0e74ac8cbfc |
| Modelo_Entidade_Relacionamento.docx (prefixo Imperio_Fitness_) | 653e0b90fd474b489b1fa0a78716ff8386927a3c65b550043f27665cd8519d07 |
| Imperio_Fitness_Home_V3.html | a32c931c0758f846285b2860684f403c2cf98c24fa854e6f9e4bc88672d41971 |
| admin-home.html | 39e72d5f016e2d0ac2eb2155e014f4a9f9a180f79f166c0829ee9e20e63146a2 |
| admin-portal.html | d61822fad83d14995aab9ce20785435786aadabe0ba03ef949fc38528abf0021 |
| cadastro-login.html | 84830b05ca537db9360f0378ba897ea108b0590aadf97cdf371c7a8af5a7c6d6 |
| portal-aluno.html | 38d459530444cee1196a221ba942e3e2b3804f3b74840020af97d1fe873f3a42 |

## Estado funcional inicial

| Área | Evidência | Situação |
|---|---|---|
| Front-end | `src/main.tsx`, React/Vite; cinco HTMLs independentes | Base/protótipos, não homologados |
| API | `server/src/index.ts`, Fastify | Login admin, JSONB de Home, publicação e upload parciais |
| Banco | Migration antiga | `admins`, `versoes_site`, `site_estado`, `midias` |
| Segurança | scrypt, JWT cookie, consultas parametrizadas | Sem CSRF explícito, sessões revogáveis ou rate limit |
| Alunos/matrículas/financeiro/treinos/rotina/notificações | Ausentes no código e SQL | Não implementados |
| Testes | script Vitest, nenhuma suíte rastreada | Ausentes |
| Java/Spring | nenhum pom.xml ou código Java | Ausente |

Nenhum servidor PostgreSQL respondeu em localhost/socket padrão. Não foram
consultadas credenciais nem acessada VM. Portanto não há evidência sobre dados
existentes na VM. A comparação com o DER é estrutural, baseada na migration:
as quatro tabelas antigas não representam as entidades novas. Não haverá
importação automática de usuários, hashes scrypt ou snapshots sem validação.
O novo schema `fitness` isola o modelo e permite coexistência sem alterar `public`.

## Ambiente e padrões

macOS arm64; JDK Oracle 21.0.11; Maven 3.9.16; Node 22.23.4; psql disponível.
Docker CLI disponível, daemon inicialmente parado; Colima existente e parado.
Pandoc ausente; leitura DOCX realizada com Python/zipfile/XML.
Sem `AGENTS.md` aplicável no repositório.

Framework encontrado em `/Users/rossiolourenco/Framework-Projetos/dev-standards`.
Lidos: AI-GUIDELINES, README, discovery/stack record, princípios gerais e Java,
banco geral/PostgreSQL, REST, segurança, arquitetura, testes, documentação e Git.
Aplicar monólito modular, DTOs, migrations, transações, testes reais e commits
convencionais. A confirmação de stack está no pedido explícito do usuário;
sessões servidor e rotas sugeridas dos requisitos prevalecem sobre sugestões
genéricas de JWT e nomenclatura do framework.

## Divergências e decisões a registrar

- Supabase mencionado nos DOCX é substituído pelo PostgreSQL local, conforme missão.
- Next Fit ainda aparece na Home V3/documentação antiga; não integra a nova API.
- Admin Portal prevê convite de ativação por 48h, senha definida pelo aluno.
- Política de menores, valores comerciais, bloqueio, cancelamento e fornecedores
  permanecem pendentes da equipe. Não assumir confirmações externas.
- Aprovação de treino será configurável; padrão conservador exige revisão.
- Publicação precisa preservar tabelas relacionais do DER, snapshots comerciais,
  mídia referenciada e ponteiro transacional.
- Biometria: somente estado de integração não configurada, sem coleta.
- Telas, navegação, acessibilidade e substituição dos mocks pertencem aos colegas.
