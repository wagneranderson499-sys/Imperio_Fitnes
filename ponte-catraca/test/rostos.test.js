'use strict';
const test = require('node:test');
const assert = require('node:assert');
const {criarSincronizador} = require('../src/rostos');

function falsos({noLeitor = {}, recusar = false, mudo = false} = {}) {
  const resultados = [];
  const enviados = [];
  const servidor = {
    rostos: async () => ({rostos: [{alunoId: 'a1', versao: 3, idCatraca: '482915', nome: 'Jose Araujo', foto: 'QUJD'}]}),
    resultadoRosto: async (alunoId, versao, ok, erro) => resultados.push({alunoId, versao, ok, erro})
  };
  const comandos = {
    conectados: () => [{sn: 'X'}],
    consultar: async id => {
      if (mudo) throw new Error('O leitor não respondeu a getuserinfo.');
      return noLeitor[id] ? {result: true, name: noLeitor[id]} : {result: false, msg: 'have no data'};
    },
    enviarFoto: async (id, nome, foto) => {
      if (recusar) {
        const e = new Error('O leitor recusou a foto (no face).');
        e.recusado = true;
        throw e;
      }
      enviados.push({id, nome, foto});
    }
  };
  return {servidor, comandos, resultados, enviados};
}

test('envia o rosto e avisa o sistema', async () => {
  const f = falsos();
  const n = await criarSincronizador({...f, log: () => {}}).sincronizar();
  assert.strictEqual(n, 1);
  assert.deepStrictEqual(f.enviados, [{id: '482915', nome: 'Jose Araujo', foto: 'QUJD'}]);
  assert.deepStrictEqual(f.resultados, [{alunoId: 'a1', versao: 3, ok: true, erro: null}]);
});

test('o mesmo aluno já no leitor (nome igual, sem acento) é atualizado', async () => {
  const f = falsos({noLeitor: {482915: 'JOSÉ ARAUJO'}});
  await criarSincronizador({...f, log: () => {}}).sincronizar();
  assert.strictEqual(f.enviados.length, 1);
  assert.strictEqual(f.resultados[0].ok, true);
});

test('não sobrescreve outra pessoa que já usa o número no leitor', async () => {
  const f = falsos({noLeitor: {482915: 'Maria Souza'}});
  await criarSincronizador({...f, log: () => {}}).sincronizar();
  assert.strictEqual(f.enviados.length, 0);
  assert.strictEqual(f.resultados[0].ok, false);
  assert.match(f.resultados[0].erro, /já está em uso/);
  assert.doesNotMatch(f.resultados[0].erro, /Maria/);
});

test('foto recusada pelo leitor vira erro para o aluno tirar outra', async () => {
  const f = falsos({recusar: true});
  await criarSincronizador({...f, log: () => {}}).sincronizar();
  assert.strictEqual(f.resultados[0].ok, false);
  assert.match(f.resultados[0].erro, /Tire outra/);
});

test('leitor sem responder: não marca erro, tenta depois', async () => {
  const f = falsos({mudo: true});
  const n = await criarSincronizador({...f, log: () => {}}).sincronizar();
  assert.strictEqual(n, 0);
  assert.strictEqual(f.resultados.length, 0);
});

test('sem leitor conectado não busca nada', async () => {
  const f = falsos();
  let buscou = false;
  f.servidor.rostos = async () => { buscou = true; return {rostos: []}; };
  f.comandos.conectados = () => [];
  await criarSincronizador({...f, log: () => {}}).sincronizar();
  assert.strictEqual(buscou, false);
});

test('apaga do leitor quem pediu para tirar a foto, inclusive quem já não estava lá', async () => {
  const apagados = [], confirmados = [];
  const servidor = {
    rostos: async () => ({rostos: []}),
    remocoes: async () => ({ids: ['482915', '730264', '111111']}),
    rostoRemovido: async id => confirmados.push(id)
  };
  const comandos = {
    conectados: () => [{sn: 'X'}],
    apagar: async id => {
      if (id === '730264') { const e = new Error('O leitor recusou a exclusão.'); e.recusado = true; throw e; }
      if (id === '111111') throw new Error('O leitor não respondeu a deleteuser.');
      apagados.push(id);
    }
  };
  const n = await criarSincronizador({servidor, comandos, log: () => {}}).sincronizar();
  assert.strictEqual(n, 2);
  assert.deepStrictEqual(apagados, ['482915']);
  assert.deepStrictEqual(confirmados, ['482915', '730264']);
});
