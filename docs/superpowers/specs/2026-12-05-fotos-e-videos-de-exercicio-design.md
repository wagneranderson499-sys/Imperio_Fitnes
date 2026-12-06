# Fotos e vídeos no cadastro de exercício

Data: 2026-12-05. Aprovado por Anderson no chat, que pediu a atualização "pra gente poder colocar foto de dentro da máquina ou celular" depois de ver a proposta.

## Por quê

Hoje o formulário de exercício do painel pede links de imagem que nem são salvos e um link de vídeo inteiro. Anderson quer enviar a foto direto do computador ou do celular, com o sistema ajeitando o enquadramento, e usar vídeos do YouTube mostrando só a parte técnica do exercício.

## Objetivos

- Até duas fotos por exercício (início e fim do movimento), escolhidas do computador ou do celular.
- O navegador corrige a orientação da foto do celular, encaixa a imagem inteira num quadro 16:10 sem esticar (as sobras ganham um fundo desfocado da própria foto) e gera um JPEG de 1280x800. Prévia com zoom, arrastar para enquadrar, girar 90° e endireitar (até 15° para cada lado).
- As fotos ficam no banco de dados, porque o disco do Render no plano grátis é apagado a cada deploy e a cada reinício.
- Vídeo: escolher numa lista pronta de vídeos curtos de execução (canal 4Nutrition Oficial) digitando o nome, ou colar qualquer link do YouTube (watch, shorts, youtu.be, embed). Um botão abre a busca do YouTube com o nome do exercício.
- Trecho do vídeo: campos "começa em" e "termina em" (m:ss), com prévia e botões que marcam o ponto atual do vídeo. O portal do aluno repete só esse trecho.
- Campo "Como executar" no formulário (hoje exercício criado pelo painel aparece para o aluno como "Peça orientação ao instrutor").
- Busca e miniatura na lista da biblioteca do painel.

## Fora do escopo

- Descobrir sozinho qual é a parte técnica do vídeo.
- Endireitar a foto automaticamente (só pelo controle manual).
- Envio de vídeo próprio.

## Abordagens consideradas

1. Processar a foto no navegador (canvas) e guardar no banco. Escolhida: não precisa de biblioteca nova no servidor, o navegador já aplica a orientação da foto do celular, e a prévia mostra exatamente o que será salvo.
2. Processar a foto no servidor (Java). Descartada: ler a orientação da foto exige biblioteca nova, e a prévia no navegador não bateria com o resultado.
3. Guardar a foto em serviço externo (S3, Cloudinary). Descartada: exige conta e chave nova para poucas imagens; o banco aguenta com folga.

## Como

- Banco (V20): `arquivo_midia.conteudo bytea`; `exercicio.midia_fim_id` (referência a `arquivo_midia`), `video_inicio` e `video_fim` em segundos, com fim maior que o início.
- Servidor: o envio grava os bytes no banco; a leitura usa o banco e só cai no disco para registros antigos (não existe nenhum). O aluno pode abrir fotos de `midia_id` e `midia_fim_id` de exercícios ativos. Resposta com cache privado de 30 dias, porque o conteúdo de um id nunca muda. Imagens com lado maior que 2048 px são reduzidas no servidor.
- O cadastro de exercício recebe também `midiaFimId`, `imagemUrl`, `imagemFimUrl`, `videoInicio` e `videoFim`, e o PUT grava todos os campos. O painel manda o exercício completo, inclusive no ativar e desativar.
- As consultas de treino e de ficha devolvem os campos novos.
- Painel: formulário novo com editor de foto em canvas, envio por `POST /api/admin/uploads` (multipart), lista de vídeos num módulo carregado só quando o formulário abre, e player do YouTube (IFrame API) para prévia e marcação do trecho.
- Portal do aluno: a foto enviada (`/api/me/midias/{id}`) tem prioridade sobre o link antigo; o crédito "Free Exercise DB" aparece só para fotos de `/img/exercicios`; vídeo com trecho usa o IFrame API e volta ao começo do trecho quando chega no fim.

## Decisões minhas

- Quadro 16:10, o mesmo da área de mídia do portal. Saída 1280x800 em JPEG com qualidade 0,85.
- Ao trocar a foto de uma posição, o link antigo daquela posição é apagado. Remover a foto limpa as duas origens.
- Títulos da lista de vídeos sem o sufixo "- 4personal" e sem caixa alta. Ficaram de fora seis itens que não são exercícios (contagens de visualização e propagandas).
- Link do YouTube salvo sempre no formato `https://www.youtube.com/watch?v=ID`. Um `t=` no link colado vira o "começa em".
