# Contrato de integração — Spring Boot

Este é o contrato novo. As rotas Fastify antigas continuam como referência,
mas **não são aliases** das rotas abaixo. Base `/api`, JSON UTF-8, datas
`YYYY-MM-DD`, instantes ISO-8601 UTC, UUIDs e dinheiro decimal em reais.
Consultar [inventário gerado](ENDPOINTS.md) e [OpenAPI](openapi.json).

## Sessão e CSRF

1. `GET /api/auth/csrf`, com `credentials: "include"`, retorna
   `{ "headerName": "X-CSRF-TOKEN", "token": "..." }` e estabelece sessão.
2. Toda mutação exige esse cabeçalho, inclusive cadastro, login,
   recuperação e ativação. Content-Type JSON, exceto upload.
3. `POST /api/auth/login` recebe `{email, senha}` e retorna
   `{id, nome, papel}`. Para a entrada administrativa usar `/api/auth/admin/login`.
   O ID da sessão é rotacionado. Buscar um **novo CSRF após o login**.
4. Consultar `/api/auth/me` para identidade. `/api/me` é perfil de aluno:
   o `id` desse perfil é **alunoId**, diferente do `usuarioId`.
5. Logout, troca de senha e confirmação de e-mail invalidam sessões.
   Buscar novo CSRF antes de novo login. Não guardar cookie/token em localStorage.

Exemplo independente de framework, a integrar pelos donos das telas:

```javascript
let csrf;
async function renovarCsrf() {
  const r = await fetch("/api/auth/csrf", { credentials: "include" });
  if (!r.ok) throw new Error("Não foi possível iniciar a sessão.");
  csrf = await r.json();
}
async function api(path, method = "GET", body) {
  const mutacao = !["GET", "HEAD"].includes(method);
  if (mutacao && !csrf) await renovarCsrf();
  const headers = {};
  if (mutacao) headers[csrf.headerName] = csrf.token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const r = await fetch("/api" + path, {
    method, credentials: "include", headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = r.status === 204 ? null : await r.json();
  if (!r.ok) throw Object.assign(new Error(data.detail || "Falha na solicitação"), { status: r.status });
  return data;
}
await renovarCsrf();
// Dados coletados do formulário; nunca fixar credenciais no código.
// await api("/auth/login", "POST", { email, senha });
// await renovarCsrf();
```

Usar o mesmo hostname no frontend/API em desenvolvimento (`localhost` em
ambos, por exemplo); `localhost` e `127.0.0.1` não são o mesmo site para
cookies. CORS permite uma origem explícita, com credenciais.
Produção deve servir frontend e API na mesma origem HTTPS.

## Respostas, paginação e erros

- Listas paginadas: `{items: [...], page: 0, size: 20, total: 123}`.
  `page` 0..10000; `size` 1..100. Ordenações são estáveis por ID.
- Preferências são array simples. Detalhes de ficha/modelo contêm `exercicios`.
- Alterações sem resposta usam 204. Criações tipadas usam 201 quando
  indicado no inventário; ações/idempotência usam 200.
- `revisao` é obrigatório nas edições que o recebem. Em 409, recarregar e
  reconciliar com o usuário; não repetir automaticamente um snapshot antigo.
- `application/problem+json`: ao menos `{status, detail}`; erros de serviço
  também possuem `type`, `title`, `instance`. Sem SQL/stacktrace no cliente.

| HTTP | Interpretação |
|---|---|
| 400 | DTO, campo desconhecido, período ou regra inválida |
| 401 | Sessão ausente/inválida ou credencial/reautenticação inválida |
| 403 | Papel indevido, CSRF ou origem proibida |
| 404 | Não encontrado ou recurso de outro aluno |
| 409 | Concorrência, unicidade, integridade ou chave reutilizada com outro payload |
| 413 / 415 | Tamanho/formato de mídia inválido |
| 429 | Limitação de tentativas; aguardar janela de 15 minutos |
| 500 / 503 | Falha interna com referência / armazenamento indisponível |

## Identidade e cadastro

`GET /public/config`: versão vigente de termos, ativação obrigatória e política
de senha. `GET /public/planos`: catálogo atual ativo e público.

Cadastro `POST /auth/register`:
```json
{
  "nome": "Pessoa de Exemplo",
  "email": "aluno@example.test",
  "celular": "+5591999999999",
  "dataNascimento": "2000-01-01",
  "planoId": "00000000-0000-0000-0000-000000000001",
  "senha": "substitua-no-formulario",
  "confirmacaoSenha": "substitua-no-formulario",
  "aceite": true,
  "versaoTermos": "2026-11"
}
```
UUID/termos acima são ilustrativos: obter valores reais na API. Sucesso:
202 com mensagem genérica também para e-mail já cadastrado. Matrícula fica
PENDENTE; isso não concede contrato ativo.
Senhas: 12..64 caracteres, até 72 bytes UTF-8. Nome 3..160, telefone
10..15 dígitos com `+` opcional, nascimento não futuro.

`POST /auth/forgot-password`: `{email}` → 202 genérico.
`POST /auth/reset-password` e `/auth/activate`:
`{token, senha, confirmacaoSenha}` → 204. Tokens de recuperação expiram em
30min; ativação, 48h; uso único. Código chega por SMTP quando configurado,
nunca na resposta HTTP ou log. Não há entrega real sem SMTP.

`POST /auth/password`: `{senhaAtual, senha, confirmacaoSenha}`.
`POST /auth/email-change`: `{email, senhaAtual}` → 202; confirmação
`POST /auth/confirm-email`: `{token}` → 204. O endereço só muda após prova
de posse do novo e-mail. Convite admin usa dados cadastrais sem senha.

## Aluno e dashboards

Perfil: `{id, usuarioId, nome, email, ativo, celular, dataNascimento,
objetivo, metaMensal, statusBiometria, revisao, criadoEm}`.
`PATCH /me`: `{nome, celular, objetivo, metaMensal, revisao}`.
E-mail usa fluxo sensível próprio; data de nascimento é editável pelo admin.

Dashboard aluno: `{contrato, proximoVencimento, presencasNoMes,
quantidadeFichas, metaMensal, proximoTreino, avisos}`.
Contrato/vencimento/próximo treino podem ser `null`.
`proximoTreino` contém `dataProgramada` e `fichasDisponiveis` aprovadas.
É planejamento baseado na rotina, não confirmação de execução.
`presencasNoMes` conta dias distintos com entrada PERMITIDO.
Não exibir essa métrica como “treinos concluídos”.

Dashboard admin: `{alunos, planosAtivos, matriculasPendentes,
contratosAtivos, cobrancasVencidas}`.
`GET /admin/alunos?busca=&ativo=true&sort=nome&page=0&size=20`;
`sort` aceita `nome` ou `recentes`. Detalhe cadastral é separado de
`/admin/contratos?alunoId=...`, `/admin/cobrancas?alunoId=...`.
Desativar aluno revoga acesso na próxima requisição. Não há alteração de papel
por DTO nem opção de forçar ativação de convite.

## Comercial e financeiro

Plano: `{id, nome, descricao, precoAtual, periodicidade,
limiteAcessosSemana, ativo, publico, beneficiosJson, revisao, criadoEm}`.
Request de plano usa `beneficios` (array de strings), não `beneficiosJson`.
Periodicidade MENSAL/TRIMESTRAL/ANUAL; preço >=0.
DELETE é arquivamento lógico e recusa plano com contrato; nesse caso editar
`ativo/publico` preservando histórico.

Matrícula: `/me/matriculas` GET/POST `{planoId}`; decisão administrativa:
`POST /admin/matriculas/{id}/decisao`
`{aprovar, motivo, inicioEm, diaVencimento}` → `{id, contratoId}`.
Na rejeição, `contratoId=null`; início não pode ser futuro no fluxo atual.

Contrato: projeção com `id, alunoId, planoId, matriculaId, precoContratado,
periodicidade, limiteAcessosSemana, status, inicioEm, fimEm, diaVencimento,
criadoEm, planoNome`. Listagem `/me/contratos` retorna histórico;
selecionar vigente pelo estado, não presumir que qualquer item esteja ativo.
Suspensão/retomada: `PATCH /admin/contratos/{id}/status` `{status, motivo}`.
Ativação inicial paga não pode ser forçada por esse endpoint.

Cobrança: `{id, contratoId, competencia, valor, vencimento, status,
identificadorExterno, criadoEm, alunoId, situacao, saldo}`.
Criar: `{contratoId, competencia, valor, vencimento}`. Competência é dia 1;
uma por contrato. `saldo` deduz pagamentos confirmados.
Filtros de cobranças: `inicio/fim` por vencimento, `status`
TODOS/ABERTA/PAGA/CANCELADA/VENCIDA.

Pagamento:
```json
{
  "cobrancaId": "00000000-0000-0000-0000-000000000002",
  "valor": 100.00,
  "forma": "PIX",
  "referenciaExterna": "identificador-unico-do-recebimento-conferido"
}
```
`POST /admin/pagamentos` é **registro administrativo**, não gateway.
Chave de idempotência é `referenciaExterna` no body (não `Idempotency-Key`).
Repetição idêntica retorna o mesmo pagamento; dados divergentes → 409.
Parciais são permitidos; exceder saldo é recusado. Total pago encerra cobrança
e ativa contrato AGUARDANDO quando não há cobrança aberta vencida.
Resposta: `id, cobrancaId, valor, forma, status, pagoEm, referenciaExterna,
registradoPor, origem`. Não há comprovante bancário gerado pelo backend.
Filtros de pagamentos usam data local de `pagoEm` e status
TODOS/PENDENTE/CONFIRMADO/ESTORNADO; gravação atual cria CONFIRMADO.

Solicitação: `POST /me/solicitacoes`
`{contratoId, tipo, planoDestinoId, motivo}`, tipo TROCA/CANCELAMENTO;
destino só na troca. Decisão: `/admin/solicitacoes/{id}/decisao`
`{aprovar, motivo}`. Troca aprovada encerra contrato anterior e cria novo
com condições atuais. Cobranças antigas são preservadas; não há pró-rata,
estorno ou quitação implícita. UI deve mostrar preço atual antes de solicitar.

## Treino, rotina e frequência

`GET /me/modelos` só lista aprovados. Modelos/fichas detalhados trazem array
`exercicios`, com prescrição/dia/ordem e dados de catálogo.
Criar ficha: `{nome, modeloId, exercicios}`; escolher modelo ou lista livre.
O schema de `Item`, edição, revisão e carga está no OpenAPI.
Fichas livres começam RASCUNHO (configuração padrão).
`PUT /me/treinos/{id}` substitui exercícios apenas em rascunho/rejeitada;
`PATCH` renomeia com `{nome,revisao}`. Submeter em `/aprovacao`;
admin decide em `/admin/treinos/{id}/decisao`.
`POST /me/cargas` recebe `{fichaExercicioId,cargaKg,observacao}`;
somente ficha aprovada/vigente própria. Histórico append-only.

Rotina `PUT /me/rotina`: `{dias:[1,3,5]}`, domingo=0, segunda=1.
Quantidade igual ao limite semanal contratual, ou `ROUTINE_DEFAULT_DAYS`
(padrão 3). `POST /me/rotina/excecoes`:
`{semanaInicio:"2026-11-16",dias:[2,4,6],motivo:"..."}`.
Data é segunda-feira da semana atual até 12 semanas à frente.
GET retorna `{rotina,diasPadrao,excecao,semanaInicio,diasEfetivos}`.

Frequência: `/me/frequencia?inicio=...&fim=...` (até um ano).
Resposta `{registros:{items,page,size,total},estatisticas:{
entradas,diasPresentes,sequenciaSemanasNoPeriodo,metaMensal},
integracao:"NAO_CONFIGURADA"}`. Sequência conta semanas consecutivas com
entrada dentro do período, tolerando a última semana sem entrada.
Só admin pode registrar ajuste: `{alunoId,ocorridoEm,permitido,
eventoExternoId,motivo}`. Datas futuras são recusadas. Não existe
`/api/integracoes/catraca/eventos` sem fornecedor/autenticação definidos.

## Notificações

Preferências: `{preferencias:[{categoria,canal,habilitada}]}`.
Categorias GERAL/TREINO/COBRANCA/PROMOCOES/FREQUENCIA/ANIVERSARIO;
canais PORTAL/EMAIL/PUSH/WHATSAPP. Atualização parcial por pares;
ausência equivale a false. Registro de consentimento preserva inclusive revogação.

Campanha: `{titulo,categoria,mensagem,destinatarios,alunoId,canal,
chaveDeduplicacao}`; destinatários TODOS/ATIVOS/ALUNO (ID só no último).
Retorna `{id,alcance,repetida:false}` ou `{id,repetida:true}`.
Alcance é número de entregas enfileiradas, não mensagens entregues.
Processar `/admin/notificacoes/processamento?limite=50` (1..100).
Cada entrega verifica opt-in na hora; sem opt-in → IGNORADA.
Provedor ausente → FALHOU; máximo três tentativas.
`/me/notificacoes` contém apenas PORTAL entregue, leitura por ID da **entrega**.
`/me/notificacoes/entregas` é histórico de todos os canais.
Ausências exigem configuração habilitada e chamada explícita a
`/admin/notificacoes/ausencias?page=0`; lote de 100, deduplicação por
aluno/última presença/limiar. Nenhum agendamento automático foi instalado.

## Home e mídia

GET pública retorna `{publicada:false}` antes da primeira publicação; depois:
`{id,numeroVersao,status,revisao,publicadaEm,conteudo}`.
Rascunho inexistente → 404; primeiro PUT usa `revisao:0`.
Conteúdo tipado:

| Seção | Campos de escrita |
|---|---|
| banner | imagemId opcional, titulo, descricao, textoBotao, destinoBotao, ativo |
| apresentacao | titulo, descricao, imagemId opcional, diferenciais[{titulo,descricao,ativo}] |
| contato | whatsapp, waLink, instagram, igLink, endereco, horarios, outros |
| identidade | bg, panel, panel2, gold, gold2, text, muted, border: cores `#RRGGBB` |
| galeria | [{arquivoId,legenda,ativo}], posição do array define ordem |
| planos | [{planoId,destaque}], posição do array define ordem |

PUT recebe `{revisao,conteudo}`. GET adiciona aos planos snapshots
`nomeExibicao,precoExibicao,descricao,periodicidade,beneficiosJson`.
**Não reenviar o GET inteiro no PUT**: selecionar somente os campos de escrita.
Publicar: `{id,revisao}`. Restaurar: `/versoes/{id}/restaurar`
`{revisaoRascunho}` (0 se inexistente), depois revisar/salvar/publicar.
O backend recusa plano desatualizado em preço/periodicidade/disponibilidade.
Cache público: 30 segundos.

Links do banner: `#planos`, `#contato`, `#academia`,
`/cadastro-login.html` ou `?plano=UUID`. WhatsApp: `https://wa.me/NUMERO`;
Instagram apenas HTTPS no domínio instagram.com. Texto simples, sem HTML.
Não existe imagem padrão oficial sem arquivo fornecido pela equipe.
“Restaurar cores/foto” é escolha local seguida de salvar rascunho.

Upload multipart: campo `file` + parâmetro `alt`, com CSRF.
Não definir Content-Type manualmente no `fetch` com `FormData`.
Um arquivo por chamada; upload múltiplo é repetição controlada no cliente.
PNG/JPEG até 5MiB, dimensão até 6000px, área até 24MP; banner proporção
entre 1:2 e 4:1. Resposta `{id,url,previewUrl,largura,altura}`.
URL pública só funciona após referência em versão publicada, inclusive
histórica. Prévia admin exige sessão. Mídia de exercício tem rota autenticada
`/me/midias/{id}`. Nunca usar `/uploads` direto ou armazenar base64.
