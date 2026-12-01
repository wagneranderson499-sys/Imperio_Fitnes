# Arquitetura da frente de Francisco

## Contexto e limites

Nova API em `backend/`: Java 21, Spring Boot 3.5.16, PostgreSQL 17,
Flyway e Maven Wrapper 3.9.16. Destino: VM Debian 13 no Proxmox.
O código React/Fastify, migrations em `database/` e os sete documentos
originais foram preservados. A integração dos protótipos HTML é trabalho
dos responsáveis pelas interfaces; nenhuma tela foi reescrita.

```mermaid
flowchart LR
  Browser[HTML e JavaScript da equipe] -->|HTTPS e cookie| Nginx
  Nginx -->|loopback 8080| API[Spring Boot]
  API --> Security[Security e sessões JDBC]
  API --> Modules[Serviços transacionais]
  Modules --> PG[(PostgreSQL local / fitness)]
  Modules --> Disk[Disco privado / uploads]
  Modules -. configuração externa .-> SMTP[SMTP]
  Gate[GatePort sem fornecedor] -. futura implementação .-> Modules
```

## Organização

| Pacote | Responsabilidade |
|---|---|
| `identity`, `security` | Identidade JPA, BCrypt, sessão, CSRF, recuperação, ativação, e-mail e autorização |
| `student` | Perfil, consultas administrativas, consentimentos e dashboards |
| `commercial` | Planos, matrícula, condições contratuais, cobranças e registros de pagamento |
| `training` | Exercícios, modelos, fichas, revisão e evolução de carga |
| `routine`, `attendance` | Rotina com vigência, exceção semanal e frequência armazenada |
| `notification` | Preferências, campanhas, fila, tentativas e leitura |
| `home`, `media` | Conteúdo relacional versionado e imagens controladas |
| `shared`, `config` | SQL parametrizado, paginação, erros, auditoria, bootstrap e guardas de produção |

Controllers recebem DTOs validados. Serviços contêm regras e limites transacionais.
`UserRepository`/`UserEntity` usam JPA; projeções dos demais módulos usam
`JdbcTemplate` em `SqlRepository`, na mesma datasource e transação Spring.
Entidades JPA e hashes nunca são serializados pela API.
Respostas de consulta são projeções camelCase, documentadas no contrato:
o OpenAPI gerado descreve requests tipados, mas vários responses são mapas.

## Decisões principais

- `fitness` isola a implementação das quatro tabelas legadas em `public`.
  Não há importação automática nem conversão silenciosa de hashes/snapshots.
- Sessão servidor, sem JWT/localStorage. Expiração por inatividade: 30 minutos;
  absoluta: 8 horas. Mudanças sensíveis incrementam `auth_version`.
- Cadastro cria usuário, aluno, matrícula e aceite numa transação.
  Convite administrativo é inativo até consumir token de ativação.
- Aprovação cria contrato com preço, periodicidade e limite semanal congelados.
  Pago: `AGUARDANDO` até quitar; gratuito: `ATIVO` na aprovação.
- Cobrança inicial é automática; cobranças seguintes são criadas pelo admin.
  Não existe motor automático de recorrência, juros, multa ou estorno.
- Pagamentos são registros administrativos de recebimento já conferido,
  com `referenciaExterna` única e lock transacional. Não são transações bancárias.
- Fichas copiam prescrições do modelo; editar modelo não reescreve fichas.
  Fichas livres exigem revisão por padrão.
- Frequência conta eventos reais armazenados; `AJUSTE_ADMIN` é explicitamente
  distinto de evento de fornecedor. Não há catraca conectada nem biometria.
- Home mantém tabelas filhas por versão, snapshots de plano, revisão otimista,
  um rascunho e um ponteiro público. Restaurar produz rascunho; publicar é outra ação.
- Uploads reencodificam PNG/JPEG, descartam metadados, ficam fora do Git e
  só são entregues após autorização/referência pública.
- Fila de notificações é persistida; processamento é acionado explicitamente
  pelo admin. PORTAL é funcional. Outros canais dependem de provedores.

## Consistência e concorrência

`@Transactional` cobre matrícula, decisões, pagamentos, rotina e publicação.
Locks de linhas serializam decisões; advisory locks estabilizam as chaves
de idempotência. Índices únicos e FKs compostas protegem titularidade e
contratos vigentes. Home usa lock do singleton `home_estado`; a validação
de publicação também bloqueia planos referenciados contra mudanças simultâneas.
Triggers diferidos validam cardinalidade da rotina e ponteiro publicado no commit.
Falhas provocam rollback integral, exercitado por testes com PostgreSQL real.

## Observabilidade

Logs JSON, `X-Request-Id`, duração e método HTTP. Não registrar corpos,
cookies, cabeçalhos de autenticação, tokens ou consultas com parâmetros.
`/actuator/health` é o único actuator exposto pela aplicação e fica bloqueado
no Nginx público. Auditoria persiste ator/entidade/ação/data e contexto mínimo.
Não há SLA, teste de carga ou monitoramento externo homologado.

Veja [banco](BANCO_DADOS.md), [API](contratos/API_SPRING_BOOT.md),
[testes](TESTES_BACKEND.md), [segurança](SEGURANCA_BACKEND.md) e
[implantação](DEPLOY_DEBIAN13.md).
