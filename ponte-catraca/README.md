# Ponte da catraca

Programa que roda no computador da recepção e liga a catraca Topdata ao sistema da Império Fitness.

## Como vai funcionar

Orientação da Topdata para a Fit 4 Facial: a placa da catraca (Inner) fica em **modo offline, sem validação de lista**, e quem decide é o **leitor facial**. Com "Servidor valida" ligado, o leitor pergunta a esta ponte a cada rosto reconhecido, e a ponte responde liberando ou negando, com a mensagem que aparece na tela do leitor.

Regra da academia, aplicada pelo sistema:

- entra quem está com o mês pago (em dia ou vencendo hoje);
- no plano com limite de dias, o primeiro acesso do dia conta um dia, e voltar no mesmo dia não gasta outro;
- vencido, sem plano, conta desativada ou rosto não cadastrado: barrado, com o motivo na tela;
- a saída da catraca é livre e não passa pela ponte.

Se a internet cair, a ponte decide pela última lista que baixou (atualiza a cada 5 minutos) e guarda as passagens para enviar depois. Se a ponte cair, o leitor (no modo automático, server_verify 2) decide sozinho e manda as passagens guardadas quando a ponte volta.

## Situação

| Parte | Estado |
|---|---|
| Servidor (regras, lista, registro das passagens) | Pronto e testado |
| Tela Catraca no admin | Pronta e testada |
| Ponte: servidor, lista sem internet, fila | Pronta e testada |
| Ponte: driver `leitor` (protocolo WebSocket do leitor facial Topdata) | Pronto e testado com o leitor simulado |
| Ponte: comandos para o leitor (enviar foto e senha, listar, apagar) | Prontos, falta ligar ao cadastro facial do app |
| Teste com o leitor de verdade | Depende do leitor estar em rede |

## Configuração do leitor facial

MENU > REDE > ETHERNET: IP na mesma rede deste computador.
MENU > REDE > SERVIDOR: Req. Servidor **Sim**, Domínio **Não**, URL vazio, IP **deste computador**, Porta **7792**, Heartbeat 3, Servidor valida **Sim**.

Cadastre pelo menos dois administradores no leitor (o manual da Topdata recomenda), senão qualquer pessoa abre o menu.

## Antes do dia da troca

1. Em Catraca, no admin, use **Importar IDs do leitor** para gravar o ID de cada aluno (o mesmo número usado hoje no leitor). Sem ID, o aluno não é reconhecido.
2. Garanta o plano pago do Render: no plano gratuito o servidor dorme, e a primeira passagem depois disso decidiria pela lista guardada.

## Instalação no computador da recepção

1. Instale o Node.js (versão LTS) pelo site nodejs.org.
2. Copie esta pasta `ponte-catraca` para o computador, por exemplo em `C:\ImperioPonte`.
3. Copie `config.exemplo.json` para `config.json`.
4. No admin, em Catraca, clique em **Gerar código da ponte**, copie o código e cole no campo `token` do `config.json`.
5. Para testar sem mexer na catraca, deixe `"driver": "simulador"`, abra o Prompt de Comando na pasta e rode:

   ```
   npm start
   ```

   Abra http://127.0.0.1:7790 no navegador, digite o ID de um aluno e veja se ele seria liberado. No admin, a tela Catraca passa a mostrar "Catraca conectada" e a passagem aparece na lista do dia.
6. Para testar o protocolo do leitor sem o leitor de verdade, use `"driver": "leitor"`, rode `npm start` e, em outro Prompt de Comando, `node ferramentas/leitor-simulado.js 1234` (troque 1234 pelo ID de um aluno).
7. No dia da troca, com `"driver": "leitor"`: configure a placa e o leitor como acima, feche o programa do Next Fit e rode `npm start`.

## config.json

| Campo | O que é |
|---|---|
| `servidor` | Endereço do sistema |
| `token` | Código gerado no admin, em Catraca. Não compartilhe |
| `driver` | `leitor` para o leitor facial, `simulador` para teste pelo navegador |
| `leitor.porta` | Porta em que o leitor se conecta (padrão 7792) |
| `inner.ip`, `inner.porta`, `inner.numero` | Endereço da placa da catraca |
| `tempoRespostaMs` | Quanto esperar o servidor antes de decidir pela lista guardada |
| `atualizarListaMin` | De quantos em quantos minutos baixa a lista |
| `semListaSemInternet` | `barrar` ou `liberar`, só para o caso raro de não ter lista nenhuma e estar sem internet |

A ponte guarda a lista, a fila e o registro (`ponte.log`) na pasta `dados`.

## Testes

```
npm test
```
