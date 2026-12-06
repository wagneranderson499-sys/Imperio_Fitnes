# Fotos e vídeos no cadastro de exercício: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cadastrar exercício no painel com foto enviada do computador ou celular (ajustada no navegador e guardada no banco) e vídeo do YouTube escolhido numa lista pronta ou por link, com trecho de começo e fim que o portal do aluno repete.

**Architecture:** O navegador abre a foto num canvas 1280x800, aplica orientação, zoom, giro e inclinação, e envia o JPEG para `POST /api/admin/uploads`, que agora grava os bytes em `arquivo_midia.conteudo`. O exercício guarda `midia_id`/`midia_fim_id` e `video_inicio`/`video_fim`. Um módulo compartilhado de YouTube faz a leitura de links e o player de trecho (IFrame API) usado no painel e no portal.

**Tech Stack:** Spring Boot 3.5 / Java 21, Flyway, PostgreSQL (Neon), JavaScript sem framework (Vite), Playwright para os testes de navegador.

**Spec:** `docs/superpowers/specs/2026-12-05-fotos-e-videos-de-exercicio-design.md`

## Global Constraints

- Textos da interface em português, sem travessão.
- Nenhuma dependência nova (npm ou Maven).
- Foto gerada pelo painel: JPEG 1280x800, qualidade 0,85, quadro 16:10.
- Servidor aceita PNG/JPEG até 5 MiB e reduz o lado maior para no máximo 2048 px antes de gravar.
- Trecho do vídeo em segundos inteiros: 0 ≤ início < fim ≤ 36000; fim vazio = até o fim do vídeo.
- Link do YouTube salvo como `https://www.youtube.com/watch?v=ID`.
- O build local não tem Maven: Java é conferido com `javac -proc:none` (só o erro antigo de `findById` pode aparecer) e o SQL numa transação do Neon que termina em `RAISE EXCEPTION` (rollback).

## Review Focus

- Foto de celular salva "deitada" (orientação EXIF 6): aparece em pé na prévia e no JPEG final. Teste na Task 4.
- Arquivo que o navegador não abre (HEIC no computador, PDF renomeado para .jpg): mensagem clara e o formulário continua utilizável. Teste na Task 4.
- Foto grande (4000x3000): sai 1280x800 com menos de 600 KB, longe do limite de 5 MiB. Teste na Task 4.
- Links variados do YouTube (shorts, youtu.be com `?si=`, m.youtube.com, `t=1m5s`, `t=65`): id e começo corretos. Teste na Task 3.
- Ativar/desativar exercício não apaga fotos, vídeo nem trecho. Teste na Task 5.

---

### Task 1: Banco e servidor

**Files:**
- Create: `backend/src/main/resources/db/migration/V20__fotos_no_banco_e_trecho_do_video.sql`
- Modify: `backend/src/main/java/br/com/imperio/fitness/media/MediaService.java`
- Modify: `backend/src/main/java/br/com/imperio/fitness/media/MediaController.java`
- Modify: `backend/src/main/java/br/com/imperio/fitness/training/TrainingDtos.java` (record `Exercise`)
- Modify: `backend/src/main/java/br/com/imperio/fitness/training/TrainingService.java` (`exercise`, consultas de modelo e ficha)

**Interfaces:**
- Produces (SQL): `arquivo_midia.conteudo bytea`; `exercicio.midia_fim_id uuid` (FK), `exercicio.video_inicio integer`, `exercicio.video_fim integer`, constraint `exercicio_trecho_video` (fim > coalesce(início,0)).
- Produces (JSON de exercício, chaves camelCase): `midiaId`, `midiaFimId`, `imagemUrl`, `imagemFimUrl`, `videoUrl`, `videoInicio`, `videoFim`, `instrucoes` em `GET /api/{me,admin}/exercicios`, nos itens de `GET /api/{me,admin}/modelos/{id}` e nas fichas.
- Produces (DTO): `TrainingDtos.Exercise(nome, grupoMuscular, instrucoes, midiaId, ativo, videoUrl, midiaFimId, imagemUrl, imagemFimUrl, videoInicio, videoFim)`; PUT grava todos os campos.
- Produces (mídia): `GET /api/me/midias/{id}` vale para `midia_id` ou `midia_fim_id` de exercício ativo; respostas com `Cache-Control: private, max-age=2592000` (público no endpoint público).

- [ ] **Step 1: Teste da migração no Neon (deve falhar antes de escrever o SQL)**

Transação com `SET LOCAL search_path TO fitness, public`, o conteúdo da V20 e estas checagens, terminando em `RAISE EXCEPTION 'TESTE OK: %'`:
`INSERT` de mídia com `conteudo='\xffd8'::bytea` aceito; `UPDATE exercicio SET video_inicio=10, video_fim=5` rejeitado por `exercicio_trecho_video`; `video_inicio=NULL, video_fim=20` aceito; `midia_fim_id` com uuid inexistente rejeitado pela FK.
Esperado antes da V20: erro "column conteudo does not exist".

- [ ] **Step 2: Escrever a V20 e repetir o teste**

Esperado: `TESTE OK` com as quatro checagens no resultado.

- [ ] **Step 3: Teste da redução de imagem (Java puro, sem Spring)**

`MediaService.limit(BufferedImage src, int max, boolean alpha): BufferedImage` estático. Programa em `/tmp/jt/LimitTest.java` compilado só com o JDK: 4000x3000 → 2048x1536; 800x600 → mesma instância; 3000x6000 PNG com alpha → 1024x2048 com alpha preservado. Esperado antes: não compila.

- [ ] **Step 4: Implementar no servidor**

`MediaService.validate` passa a reduzir com `limit(img, 2048, png)` antes de gerar os bytes canônicos (JPEG continua sem alpha). `upload` grava `conteudo` e não escreve mais no disco. `FileData(byte[] bytes, Path path, String mime, long size)`: `file()` lê `conteudo`; só sem conteúdo usa o caminho antigo no disco. `MediaController.response(FileData, boolean publico)` devolve `ByteArrayResource` quando há bytes. `TrainingService.exercise` valida `midiaId`/`midiaFimId` ativos, zera o trecho quando não há vídeo, exige `fim > início` com a mensagem "O fim do trecho precisa ser depois do começo.", e o `UPDATE` grava todos os campos sem `coalesce`. As duas consultas `SELECT m.*/f.*, e.nome, ...` ganham `e.midia_fim_id,e.video_inicio,e.video_fim`.

- [ ] **Step 5: Verificar**

Rodar o teste do Step 3 (3 OK), o teste da migração (TESTE OK) e `javac -Xmaxerrs 100000 -proc:none -d /tmp/jout $(find src/main/java -name '*.java')` filtrando por `symbol: method|variable` e erros fora de dependências: só o `findById` antigo.

- [ ] **Step 6: Commit** `feat(exercicios): fotos guardadas no banco e trecho do vídeo`

### Task 2: Lista de vídeos curtos

**Files:**
- Create: `frontend/src/pages/videos-curtos.js`

**Interfaces:**
- Produces: `export const VIDEOS_CURTOS: {id: string, titulo: string}[]` (528 itens, na ordem do canal).

- [ ] **Step 1:** Escrever o módulo com uma linha `id|título` por vídeo, títulos normalizados por `N(t)`: tira `\s*-\s*4personal\b.*$` (sem diferença de maiúsculas), junta espaços, e título todo em maiúsculas vira só a primeira letra maiúscula. Ficam de fora `QbdBHYvs-q4`, `GCmFKUC2XUA`, `JyRKN9SG8PM`, `a5Nrz9pYmZw`, `aw8280g80sg`, `CIVxnforAx8`.
- [ ] **Step 2: Conferir contra a fonte:** SHA-256 (NFC) do texto `id|N(título)` unido por `\n` calculado na aba do YouTube (`window.__curtos`) igual ao SHA-256 do texto do arquivo. Se diferir, comparar hash por linha e corrigir.
- [ ] **Step 3: Commit** junto com a Task 5.

### Task 3: Módulo compartilhado do YouTube

**Files:**
- Create: `frontend/src/shared/youtube.js`
- Test: `/tmp/ytest/youtube.test.mjs` (node, `assert`)

**Interfaces:**
- Produces: `ytId(url): string` ('' se não for YouTube); `ytStart(url): number|null` (`t=`/`start=`, aceita `65`, `65s`, `1m5s`, `1h2m3s`); `toSeconds(text): number|null` (`''`→null, `'1:05'`→65, `'65'`→65, `'1:02:03'`→3723, inválido→NaN); `fmtTime(sec): string` (65→`'1:05'`, 3723→`'1:02:03'`, null→`''`); `watchUrl(id): string`; `loadYouTubeApi(): Promise<YT>`; `playSegment(el, {id, start=0, end=null, autoplay=true}): Promise<YT.Player>` que volta para `start` ao chegar em `end` ou no fim do vídeo e para de vigiar quando o player sai da página.

- [ ] **Step 1: Teste que falha** com as entradas: `https://www.youtube.com/watch?v=ZicjCLDpZ7Q&t=1m5s` → id e 65; `https://youtube.com/shorts/JjuoWqCkEIY?si=abc` → id; `https://youtu.be/EardYMUT8cE?si=x&t=12` → id e 12; `https://m.youtube.com/watch?v=68KIR4_k1TA` → id; `https://www.youtube.com/embed/o-IfLPAF-sA?start=30` → id e 30; `https://vimeo.com/1` → ''; e os casos de `toSeconds`/`fmtTime` acima.
- [ ] **Step 2:** Implementar as funções puras; `loadYouTubeApi` injeta `https://www.youtube.com/iframe_api` uma vez e encadeia `onYouTubeIframeAPIReady` anterior; `playSegment` usa `host: 'https://www.youtube-nocookie.com'`, `playerVars {start, end, autoplay, rel:0, playsinline:1}`, verificação a cada 250 ms e `ENDED` → `seekTo(start,true)` + `playVideo()`.
- [ ] **Step 3:** `node /tmp/ytest/youtube.test.mjs` sem falhas.
- [ ] **Step 4: Commit** junto com a Task 5.

### Task 4: Editor de foto

**Files:**
- Create: `frontend/src/pages/exercise-photo.js`
- Test: `/tmp/exf/run.js` (Playwright, página de teste que importa o módulo)

**Interfaces:**
- Produces: `editPhoto(container: HTMLElement, file: File): Promise<Blob|null>`: mostra o editor dentro de `container`, resolve com JPEG 1280x800 em "Usar esta foto", `null` em "Cancelar", rejeita com `Error('Não consegui abrir essa foto. Use JPG, PNG ou WEBP. No iPhone, escolha a foto pelo navegador do próprio celular.')` se o navegador não decodificar.
- Controles: zoom 1 a 4 (1 = foto inteira no quadro), arrastar para enquadrar, "Girar" (90°), "Endireitar" (−15° a 15°), "Recomeçar". Fundo das sobras: a própria foto em tamanho de cobertura, reduzida a 32x20 e ampliada (desfoque), com véu escuro de 35%.

- [ ] **Step 1: Testes que falham:** (a) JPEG 300x200 com EXIF orientação 6 gera blob 1280x800 cujo pixel central é da cor da metade esperada da foto em pé; (b) arquivo de texto com nome `foto.jpg` rejeita com a mensagem acima; (c) PNG 4000x3000 gera blob 1280x800 com menos de 600 KB; (d) "Cancelar" resolve `null`.
- [ ] **Step 2:** Implementar com `<img>` + `decode()` (o navegador aplica a orientação EXIF) e um canvas 1280x800 exibido em largura 100%.
- [ ] **Step 3:** `node /tmp/exf/run.js` com 4 OK.
- [ ] **Step 4: Commit** junto com a Task 5.

### Task 5: Formulário de exercício e biblioteca no painel

**Files:**
- Modify: `frontend/src/pages/admin-portal.js` (função `exercise`, render da `biblioteca`, ação `toggle-exercise`, submit `exercise`, listeners)
- Modify: `frontend/src/pages/admin-portal.css`
- Test: `/tmp/adm3/run.js` (Playwright com API simulada)

**Interfaces:**
- Consumes: `editPhoto` (Task 4), `VIDEOS_CURTOS` via `import('./videos-curtos.js')` (Task 2), `ytId/ytStart/toSeconds/fmtTime/watchUrl/playSegment` (Task 3), campos do Task 1.
- Produces: `exercisePayload(x, mudancas={}): object` com os 11 campos do DTO, usado pelo submit e pelo `toggle-exercise`.

- [ ] **Step 1: Testes que falham** (API simulada registrando as chamadas): (a) novo exercício com foto 1 → `POST /api/admin/uploads` multipart com arquivo `.jpg` e `alt` "Nome: posição inicial", depois `POST /api/admin/exercicios` com `midiaId` do upload, `imagemUrl:null`, `videoUrl` normalizado, `videoInicio:12`, `videoFim:27`, `instrucoes` digitadas; (b) desativar exercício com `imagemUrl`, `imagemFimUrl`, vídeo e trecho manda todos inalterados com `ativo:false`; (c) trecho com fim 0:05 e começo 0:10 mostra "O fim do trecho precisa ser depois do começo." e não chama a API; (d) digitar "triceps testa" na busca de vídeos mostra opções e escolher uma preenche o link e limpa o trecho; (e) a busca da biblioteca filtra a lista por nome sem acento.
- [ ] **Step 2:** Implementar o formulário (Nome, Grupo com `datalist` dos grupos existentes, duas posições de foto com prévia, "Escolher foto" e "Remover", editor embutido, busca de vídeos curtos, link colado, botão "Procurar no YouTube", prévia do vídeo, "Começa em"/"Termina em" com "Marcar agora" e "Testar trecho", "Como executar"), a busca com miniatura na biblioteca e o `toggle-exercise` com `exercisePayload`.
- [ ] **Step 3:** `node /tmp/adm3/run.js` com 5 OK e `node --check` nos arquivos alterados.
- [ ] **Step 4: Commit** `feat(painel): foto do computador ou celular, vídeos curtos e trecho no cadastro de exercício`

### Task 6: Portal do aluno

**Files:**
- Modify: `frontend/portal.html` (`exInfo`, `viewExercise`, `playVideo`)
- Test: `/tmp/harness` (página do portal com API simulada, como nos testes anteriores)

**Interfaces:**
- Consumes: `playSegment`, `ytId` (Task 3); campos do Task 1.

- [ ] **Step 1: Testes que falham:** exercício com `midiaId` mostra `<img src="/api/me/midias/<id>">` na lista e no detalhe, sem o crédito do Free Exercise DB; exercício com `/img/exercicios/...` mantém o crédito; vídeo com `videoInicio:12, videoFim:27` chama `playSegment` com esses valores e o link "Abrir no YouTube" ganha `&t=12s`; vídeo sem trecho continua com o iframe de repetição atual.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** Rodar os testes do portal.
- [ ] **Step 4: Commit** `feat(portal): foto enviada pela academia e trecho do vídeo`

### Task 7: Publicar e conferir

- [ ] `git push`; deploy do backend no Render e espera ficar `live`; conferir no log `Successfully applied 1 migration` (V20) e `SELECT max(version) FROM fitness.flyway_schema_history` = 20.
- [ ] Deploy do site estático; abrir o painel em produção, abrir "+ Novo exercício" sem salvar e conferir o formulário e o console sem erros.
- [ ] Separar 4 a 5 exercícios que não estão no catálogo, com fotos de domínio público (Free Exercise DB) e vídeo da lista curta, e mandar para o Anderson.
