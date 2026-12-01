# Banco de dados — PostgreSQL local

## Isolamento e migrations

Banco sugerido: `imperio_fitness`; schema: `fitness`. Nenhuma migration do
Spring altera `public.admins`, `public.versoes_site`, `public.site_estado` ou
`public.midias`. A extensão `btree_gist` é instalada pelo DBA em `public`.
Migrations antigas não devem ser executadas como substitutas das novas.

| Migration | Conteúdo |
|---|---|
| V1 | Identidade, alunos, planos, matrícula, contratos, financeiro, consentimentos, auditoria, tokens |
| V2 | Mídia, treino, rotina, frequência e notificações |
| V3 | Home relacional e tabelas oficiais de sessão JDBC |
| V4 | `btree_gist`, vigências sem sobreposição e cardinalidade diferida da rotina |
| V5 | Hash de payload da campanha para idempotência |
| V6 | Troca de e-mail, FK composta contrato–matrícula e nascimento válido |
| V7 | Coerência transacional do ponteiro público e índices de consulta |

São **38 tabelas de aplicação/infraestrutura**, além de `flyway_schema_history`.
DDL completo e dicionário normativo de campos/tipos/defaults:
[`backend/src/main/resources/db/migration`](../backend/src/main/resources/db/migration).
Nunca editar uma migration depois de aplicada em ambiente compartilhado:
criar V8 ou posterior. `clean` é desabilitado e Hibernate usa `ddl-auto=validate`.

## Entidades e cardinalidades

| Entidades | Relações e restrições relevantes |
|---|---|
| `usuario`, `aluno` | UUID; e-mail normalizado único; usuário 1–0..1 aluno; papel ALUNO/ADMIN; `auth_version`; aluno tem revisão |
| `plano`, `matricula` | Plano 1–N matrículas; aluno 1–N matrículas; no máximo uma PENDENTE por aluno |
| `contrato` | Aluno/plano 1–N; no máximo um ATIVO/AGUARDANDO/SUSPENSO por aluno; matrícula opcional única e coerente com aluno/plano |
| `cobranca`, `pagamento` | Contrato 1–N cobranças; competência única por contrato; cobrança 1–N pagamentos; referência externa única |
| `solicitacao_contrato` | Contrato 1–N; uma PENDENTE por contrato; destino obrigatório apenas para TROCA |
| `consentimento`, `auditoria` | Usuário 1–N; data e finalidade/ação; sem senha/token em conteúdo |
| `token_seguranca` | Usuário 1–N; SHA-256 único, expiração, uso único; destino só para EMAIL_CHANGE |
| `tentativa_autenticacao`, `envio_seguranca` | Limitação persistida por hash de chave; resultado de entrega de código |
| `arquivo_midia`, `exercicio` | Storage UUID único; MIME/tamanho/dimensões; mídia opcional de exercício |
| `modelo_treino`, `modelo_exercicio` | Modelo 1–N prescrições; dia/ordem únicos; catálogo referenciado |
| `ficha_treino`, `ficha_exercicio` | Aluno 1–N fichas; ficha 1–N prescrições; FK composta com aluno |
| `evolucao_carga` | Prescrição 1–N; FK composta garante titularidade; carga não negativa |
| `rotina_semanal`, `rotina_dia` | Aluno 1–N vigências sem sobreposição; uma ativa; dias 0..6 únicos; quantidade exigida no commit |
| `excecao_rotina` | Aluno/segunda-feira únicos; array de dias válidos e sem repetição |
| `acesso_catraca` | Aluno 1–N eventos; identificador externo único; resultado PERMITIDO/NEGADO |
| `preferencia_notificacao` | Aluno/categoria/canal únicos; ausência de preferência equivale a opt-out |
| `notificacao`, `entrega_notificacao` | Campanha 1–N entregas; campanha/aluno/canal únicos; chave de deduplicação e hash de payload |
| `tentativa_entrega`, `processamento_notificacao` | Histórico de tentativas e lotes; no máximo três tentativas no serviço |
| `versao_home`, `home_estado` | Uma RASCUNHO, uma PUBLICADA; singleton aponta apenas à publicada, validado no commit |
| `banner_home`, `secao_home` | Um banner por versão; uma seção por tipo APRESENTACAO/CONTATO/IDENTIDADE |
| `galeria_item`, `plano_publicado` | Ordem por versão; referências à mídia/plano; snapshot comercial histórico |
| `historico_publicacao` | Versão 1–N eventos de publicação/restauração |
| `spring_session`, `spring_session_attributes` | Sessões revogáveis; atributos removidos em cascata só com a sessão |

```mermaid
erDiagram
  usuario ||--o| aluno : possui
  aluno ||--o{ matricula : solicita
  plano ||--o{ matricula : escolhido
  aluno ||--o{ contrato : contrata
  plano ||--o{ contrato : referencia
  contrato ||--o{ cobranca : gera
  cobranca ||--o{ pagamento : recebe
  aluno ||--o{ ficha_treino : possui
  modelo_treino ||--o{ ficha_treino : origina
  ficha_treino ||--o{ ficha_exercicio : prescreve
  exercicio ||--o{ ficha_exercicio : referencia
  ficha_exercicio ||--o{ evolucao_carga : registra
  aluno ||--o{ rotina_semanal : configura
  rotina_semanal ||--|{ rotina_dia : define
  aluno ||--o{ excecao_rotina : ajusta
  aluno ||--o{ acesso_catraca : registra
  notificacao ||--o{ entrega_notificacao : distribui
  aluno ||--o{ entrega_notificacao : recebe
  versao_home ||--o{ secao_home : versiona
  versao_home ||--o{ galeria_item : ordena
  versao_home ||--o{ plano_publicado : congela
```

## Estados e regras

- Matrícula: PENDENTE → APROVADA/REJEITADA. Aprovação não significa pagamento.
- Contrato: AGUARDANDO → ATIVO após quitação; ATIVO ↔ SUSPENSO por admin
  com motivo. Troca encerra anterior e cria novo; cancelamento depende de decisão.
- Cobrança armazena ABERTA/PAGA/CANCELADA. `situacao=VENCIDA` é calculada
  para aberta cujo vencimento é anterior à data de negócio.
- Pagamento: API atual cria apenas CONFIRMADO, origem REGISTRO_ADMIN.
  PENDENTE/ESTORNADO no schema não implicam integração/endpoint de estorno.
- Ficha: RASCUNHO → PENDENTE → APROVADO/REJEITADO.
  Modelo aprovado pode originar ficha aprovada. Exercícios copiados permanecem.
- Campanha: ENFILEIRADA → PROCESSADA; entrega PENDENTE/ENVIADA/FALHOU/IGNORADA.
  PROCESSADA significa lote concluído, não sucesso de todos os destinatários.
- Home: RASCUNHO → PUBLICADA; publicação seguinte arquiva anterior.
  Histórico permanece consultável; restauração copia para rascunho.

UUIDs são identificadores públicos; dinheiro usa `numeric(12,2)`, cargas
`numeric(7,2)`, instantes `timestamptz`, datas comerciais `date`.
Fuso de negócio padrão `America/Belem`; instantes JSON em UTC.
FKs preservam históricos, sem cascatas de exclusão comercial.

## Privilégios, dados iniciais e evolução

`fitness_owner` NOLOGIN possui objetos; `fitness_migrator` NOINHERIT
assume owner somente na execução das migrations; `fitness_app` não tem DDL.
Após cada migration aplicar grants e revogar UPDATE/DELETE em auditoria,
pagamentos, frequência, histórico de publicação e tentativas de entrega.
Consentimentos devem ser mantidos como registros históricos pela aplicação.

Não há alunos, planos, preços ou contas padrão em seeds de produção.
O primeiro admin é criado por bootstrap explícito com senha em arquivo 0600.
Dados sintéticos existem só na suíte efêmera. Migração de dados legados exige
inventário da VM, backup, mapeamento revisado e ensaio separado.
