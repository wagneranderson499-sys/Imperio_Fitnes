# Ponte da catraca

Programa que roda no computador da recepção e liga a catraca Topdata ao sistema da Império Fitness.

## Como a catraca da academia funciona

O leitor facial reconhece o rosto e manda o ID do aluno (a "senha" cadastrada no leitor) para a placa da catraca. A placa está em modo online e ligada por cabo no computador da recepção (IP da placa: 192.168.100.231). Com a placa em modo online, quem decide se libera é o programa desse computador.

Hoje esse programa é o do Next Fit. Com a ponte, quem decide passa a ser o nosso sistema, pela mensalidade:

- entra quem está com o mês pago (em dia ou vencendo hoje);
- no plano com limite de dias, o primeiro acesso do dia conta um dia, e voltar no mesmo dia não gasta outro;
- quem está com a mensalidade vencida, sem plano ou com a conta desativada é barrado, e o visor mostra o motivo.

Se a internet cair, a ponte decide pela última lista que baixou (ela atualiza a cada 5 minutos) e guarda as passagens. Quando a internet volta, envia tudo para o sistema.

## Situação

| Parte | Estado |
|---|---|
| Servidor (regras, lista, registro das passagens) | Pronto e testado |
| Tela Catraca no admin (código da ponte, acessos do dia, importação de IDs) | Pronta e testada |
| Ponte: conversa com o servidor, lista sem internet, fila | Pronta e testada |
| Ponte: simulador para testar sem a catraca | Pronto |
| Ponte: conversa com a placa da catraca (driver `inner`) | Falta. Depende do manual do SDK da Topdata |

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
6. No dia da troca, com o driver da placa pronto: feche o programa do Next Fit, troque para `"driver": "inner"` e rode `npm start` de novo.

## config.json

| Campo | O que é |
|---|---|
| `servidor` | Endereço do sistema |
| `token` | Código gerado no admin, em Catraca. Não compartilhe |
| `driver` | `simulador` para teste, `inner` para a catraca de verdade |
| `inner.ip`, `inner.porta`, `inner.numero` | Endereço da placa da catraca |
| `tempoRespostaMs` | Quanto esperar o servidor antes de decidir pela lista guardada |
| `atualizarListaMin` | De quantos em quantos minutos baixa a lista |
| `semListaSemInternet` | `barrar` ou `liberar`, só para o caso raro de não ter lista nenhuma e estar sem internet |

A ponte guarda a lista, a fila e o registro (`ponte.log`) na pasta `dados`.

## Testes

```
npm test
```
