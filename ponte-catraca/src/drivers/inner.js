'use strict';
// Driver da placa da catraca Topdata (Inner), ligada por cabo no computador da recepção
// (na Império: IP 192.168.100.231, número 1).
//
// Como funciona na catraca da academia: o leitor facial reconhece o rosto e manda o ID para a
// placa. Com a placa em modo online, ela pergunta ao programa do computador se libera. Hoje quem
// responde é o programa do Next Fit; com a ponte, quem responde é o nosso sistema.
//
// Falta implementar a troca de mensagens com a placa. O protocolo é o da Topdata para integradores
// (SDK EasyInner, porta 3570), e só vamos escrever essa parte com o manual oficial em mãos, para
// não mandar comando errado para a catraca. O resto da ponte (servidor, lista sem internet, fila)
// já está pronto e testado com o simulador.
//
// O que este driver precisa fazer quando for escrito:
//   1. Conectar na placa (ip, porta e número do config.json) e colocá-la em modo online.
//   2. Em laço: receber cada leitura (o ID que veio do leitor facial).
//   3. Chamar nucleo.aoLer(id) e, conforme a resposta, liberar o giro ou negar, mostrando
//      a mensagem no visor (2 linhas de 16 caracteres).
//   4. Reconectar sozinho se o cabo ou a placa cair.

function iniciar() {
  throw new Error(
    'O driver da placa Topdata (Inner) ainda não foi escrito: depende do manual do SDK da Topdata. ' +
      'Use "driver": "simulador" no config.json para testar a ponte enquanto isso.'
  );
}

module.exports = {iniciar};
