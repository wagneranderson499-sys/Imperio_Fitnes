'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {criarServidor} = require('../src/servidor');
const {criarNucleo} = require('../src/nucleo');

const TOKEN = 'ponte_tokendeteste1234567890';

// Servidor falso com as mesmas rotas do sistema.
function servidorFalso() {
  const st = {fora: false, lento: false, recebidos: [], validacoes: []};
  const alunos = {1234: {nome: 'Ana', liberado: true, mensagem: 'Bom treino Ana'}, 1235: {nome: 'Bruno', liberado: false, mensagem: 'Mensalidade vencida'}};
  const srv = http.createServer((req, res) => {
    let corpo = '';
    req.on('data', c => (corpo += c));
    req.on('end', () => {
      if (st.fora) return res.destroy();
      const responder = (s, b) => { res.writeHead(s, {'Content-Type': 'application/json'}); res.end(JSON.stringify(b)); };
      if (req.headers['x-ponte-token'] !== TOKEN) return responder(401, {detail: 'Ponte não autorizada.'});
      const go = () => {
        if (req.url === '/api/ponte/validar') {
          const b = JSON.parse(corpo);
          st.validacoes.push(b);
          const a = alunos[b.idCatraca];
          return responder(200, a ? {liberar: a.liberado, motivo: a.liberado ? 'LIBERADO' : 'MENSALIDADE_VENCIDA', mensagem: a.mensagem, nome: a.nome} : {liberar: false, motivo: 'NAO_CADASTRADO', mensagem: 'Procure a recepcao', nome: null});
        }
        if (req.url === '/api/ponte/lista') return responder(200, {geradaEm: new Date().toISOString(), alunos: Object.entries(alunos).map(([id, a]) => ({idCatraca: id, ...a}))});
        if (req.url === '/api/ponte/eventos') { const b = JSON.parse(corpo); st.recebidos.push(...b.eventos); return responder(200, {gravados: b.eventos.length}); }
        responder(404, {});
      };
      st.lento ? setTimeout(go, 400) : go();
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({st, url: 'http://127.0.0.1:' + srv.address().port, fechar: () => new Promise(f => srv.close(f))})));
}

const pasta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ponte-'));
const semLog = () => {};

test('com internet, decide pelo servidor', async () => {
  const f = await servidorFalso();
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: TOKEN}), pastaDados: pasta(), log: semLog});
  const a = await nucleo.aoLer('1234');
  assert.strictEqual(a.liberar, true);
  assert.strictEqual(a.origem, 'online');
  assert.strictEqual(a.mensagem, 'Bom treino Ana');
  const b = await nucleo.aoLer('1235');
  assert.strictEqual(b.liberar, false);
  assert.strictEqual(nucleo.estado().naFila, 0);
  assert.match(f.st.validacoes[0].eventoId, /^[0-9a-f-]{36}$/);
  await f.fechar();
});

test('sem internet, decide pela lista guardada e envia depois', async () => {
  const f = await servidorFalso();
  const dados = pasta();
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: TOKEN, tempoRespostaMs: 200}), pastaDados: dados, log: semLog});
  assert.strictEqual(await nucleo.atualizarLista(), 2);
  f.st.fora = true;
  const a = await nucleo.aoLer('1234');
  const b = await nucleo.aoLer('1235');
  const c = await nucleo.aoLer('999');
  assert.deepStrictEqual([a.liberar, b.liberar, c.liberar], [true, false, false]);
  assert.strictEqual(a.origem, 'offline');
  assert.strictEqual(c.motivo, 'NAO_CADASTRADO');
  assert.strictEqual(nucleo.estado().naFila, 3);
  assert.strictEqual(await nucleo.enviarFila(), 0, 'sem internet não envia');
  f.st.fora = false;
  assert.strictEqual(await nucleo.enviarFila(), 3);
  assert.strictEqual(nucleo.estado().naFila, 0);
  assert.deepStrictEqual(f.st.recebidos.map(e => [e.idCatraca, e.liberado]), [['1234', true], ['1235', false], ['999', false]]);
  await f.fechar();
});

test('servidor lento demais vira decisão offline sem travar a catraca', async () => {
  const f = await servidorFalso();
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: TOKEN, tempoRespostaMs: 100}), pastaDados: pasta(), log: semLog});
  await nucleo.atualizarLista();
  f.st.lento = true;
  const inicio = Date.now();
  const a = await nucleo.aoLer('1234');
  assert.ok(Date.now() - inicio < 350, 'respondeu rápido');
  assert.strictEqual(a.origem, 'offline');
  assert.strictEqual(a.liberar, true);
  await f.fechar();
});

test('lista e fila sobrevivem ao reiniciar o computador', async () => {
  const f = await servidorFalso();
  const dados = pasta();
  const s = criarServidor({servidor: f.url, token: TOKEN, tempoRespostaMs: 200});
  const n1 = criarNucleo({servidor: s, pastaDados: dados, log: semLog});
  await n1.atualizarLista();
  f.st.fora = true;
  await n1.aoLer('1234');
  const n2 = criarNucleo({servidor: s, pastaDados: dados, log: semLog});
  assert.strictEqual(n2.estado().alunosNaLista, 2);
  assert.strictEqual(n2.estado().naFila, 1);
  assert.strictEqual((await n2.aoLer('1235')).liberar, false);
  await f.fechar();
});

test('sem lista e sem internet segue a regra do config', async () => {
  const s = criarServidor({servidor: 'http://127.0.0.1:1', token: TOKEN, tempoRespostaMs: 200});
  const barrar = criarNucleo({servidor: s, pastaDados: pasta(), log: semLog});
  assert.strictEqual((await barrar.aoLer('1234')).liberar, false);
  const liberar = criarNucleo({servidor: s, pastaDados: pasta(), semListaSemInternet: 'liberar', log: semLog});
  assert.strictEqual((await liberar.aoLer('1234')).liberar, true);
});

test('código recusado avisa no log e não libera desconhecido', async () => {
  const f = await servidorFalso();
  const logs = [];
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: 'ponte_codigoerrado12345678'}), pastaDados: pasta(), log: m => logs.push(m)});
  const a = await nucleo.aoLer('1234');
  assert.strictEqual(a.liberar, false);
  assert.ok(logs.some(l => l.includes('Código da ponte recusado')), logs.join('|'));
  await f.fechar();
});

test('ID inválido nem consulta o servidor', async () => {
  const f = await servidorFalso();
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: TOKEN}), pastaDados: pasta(), log: semLog});
  for (const id of ['', '0123', 'abc', '1'.repeat(19)]) assert.strictEqual((await nucleo.aoLer(id)).liberar, false);
  assert.strictEqual(f.st.validacoes.length, 0);
  await f.fechar();
});

test('config sem código da ponte dá erro claro', () => {
  assert.throws(() => criarServidor({servidor: 'http://x', token: 'COLE_AQUI_O_CODIGO'}), /código da ponte/);
});

test('simulador: digitar o ID passa pela ponte', async () => {
  const f = await servidorFalso();
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: TOKEN}), pastaDados: pasta(), log: semLog});
  const parar = require('../src/drivers/simulador').iniciar({nucleo, config: {simulador: {porta: 7799}}, log: semLog});
  await new Promise(r => setTimeout(r, 100));
  const r = await fetch('http://127.0.0.1:7799/ler?id=1234&formato=json').then(x => x.json());
  assert.strictEqual(r.liberar, true);
  const html = await fetch('http://127.0.0.1:7799/').then(x => x.text());
  assert.match(html, /LIBERA/);
  await parar();
  await f.fechar();
});
