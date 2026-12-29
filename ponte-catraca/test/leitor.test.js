'use strict';
const test = require('node:test');
const assert = require('node:assert');
const {criarServidor} = require('../src/servidor');
const {criarNucleo} = require('../src/nucleo');
const leitorDriver = require('../src/drivers/leitor');
const {LeitorSimulado, hora} = require('../ferramentas/leitor-simulado');
const {TOKEN, servidorFalso, pasta, semLog} = require('../ferramentas/servidor-falso');

let portaLivre = 17792;

async function montar({tempoRespostaMs = 2500} = {}) {
  const f = await servidorFalso();
  const nucleo = criarNucleo({servidor: criarServidor({servidor: f.url, token: TOKEN, tempoRespostaMs}), pastaDados: pasta(), log: semLog});
  const porta = portaLivre++;
  const parar = leitorDriver.iniciar({nucleo, config: {leitor: {porta}}, log: semLog});
  await parar.pronto;
  const leitor = new LeitorSimulado({url: `ws://127.0.0.1:${porta}/pub/chat`});
  const reg = await leitor.conectar();
  return {f, nucleo, parar, leitor, reg, porta};
}

async function desmontar(m) {
  m.leitor.fechar();
  await m.parar();
  await m.f.fechar();
}

test('o leitor se registra e recebe a hora do servidor', async () => {
  const m = await montar();
  assert.strictEqual(m.reg.ret, 'reg');
  assert.strictEqual(m.reg.result, true);
  assert.match(m.reg.cloudtime, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  await desmontar(m);
});

test('rosto de aluno em dia libera, vencido barra, com mensagem para a tela', async () => {
  const m = await montar();
  const a = await m.leitor.reconhecer(1234);
  assert.deepStrictEqual([a.ret, a.result, a.access, a.message], ['sendlog', true, true, 'Bom treino Ana']);
  const b = await m.leitor.reconhecer(1235);
  assert.strictEqual(b.access, false);
  assert.strictEqual(b.message, 'Mensalidade vencida');
  assert.deepStrictEqual(m.f.st.validacoes.map(v => v.idCatraca), ['1234', '1235']);
  await desmontar(m);
});

test('rosto desconhecido é barrado sem perguntar ao sistema', async () => {
  const m = await montar();
  const r = await m.leitor.reconhecer(99999999, {event: 2});
  assert.strictEqual(r.access, false);
  assert.strictEqual(m.f.st.validacoes.length, 0);
  assert.strictEqual(m.nucleo.estado().naFila, 1);
  await desmontar(m);
});

test('sem internet, a resposta vem da lista guardada e não trava o leitor', async () => {
  const m = await montar({tempoRespostaMs: 200});
  await m.nucleo.atualizarLista();
  m.f.st.fora = true;
  const inicio = Date.now();
  const r = await m.leitor.reconhecer(1234);
  assert.strictEqual(r.access, true);
  assert.ok(Date.now() - inicio < 1500);
  await desmontar(m);
});

test('passagens antigas guardadas pelo leitor viram registros na fila', async () => {
  const m = await montar();
  const ontem = new Date(Date.now() - 86400000);
  const r = await m.leitor.enviarAntigas([
    {enrollid: 1234, name: '', time: hora(ontem), mode: 1, inout: 0, event: 0},
    {enrollid: 99999999, name: '', time: hora(ontem), mode: 1, inout: 0, event: 2}
  ]);
  assert.strictEqual(r.result, true);
  assert.strictEqual(r.access, undefined, 'não decide passagem antiga');
  assert.strictEqual(m.f.st.validacoes.length, 0);
  assert.strictEqual(m.nucleo.estado().naFila, 2);
  await m.nucleo.enviarFila();
  assert.deepStrictEqual(m.f.st.recebidos.map(e => [e.idCatraca, e.liberado, e.motivo]), [['1234', true, 'LEITOR_OFFLINE'], [null, false, 'NAO_CADASTRADO']]);
  await desmontar(m);
});

test('comandos: enviar foto e senha, listar e apagar usuário no leitor', async () => {
  const m = await montar();
  const c = m.parar.comandos;
  assert.strictEqual(c.conectados()[0].sn, 'SIMULADO0001');
  await c.enviarFoto('4321', 'Ana', 'A'.repeat(500));
  await c.enviarSenha('4321', 'Ana', '4321');
  await assert.rejects(c.enviarFoto('4322', 'Bia', 'curta'), /recusou a foto/);
  const lista = await c.listarUsuarios();
  assert.deepStrictEqual(lista, [{idCatraca: '4321', admin: false, tipos: [10, 50]}]);
  await c.apagar('4321');
  assert.deepStrictEqual(await c.listarUsuarios(), []);
  await desmontar(m);
});

test('comando sem leitor conectado falha com mensagem clara', async () => {
  const m = await montar();
  m.leitor.fechar();
  await new Promise(r => setTimeout(r, 100));
  await assert.rejects(m.parar.comandos.listarUsuarios(), /Nenhum leitor conectado/);
  await m.parar();
  await m.f.fechar();
});

test('foto grande (acima de 64 KB) passa pelo WebSocket inteira', async () => {
  const m = await montar();
  const foto = 'B'.repeat(200 * 1024);
  await m.parar.comandos.enviarFoto('5000', 'Caio', foto);
  assert.strictEqual(m.leitor.usuarios.get('5000').dados[50].length, foto.length);
  await desmontar(m);
});

test('rosto do portal vai para o leitor de verdade (protocolo), e não sobrescreve outra pessoa', async () => {
  const {criarSincronizador} = require('../src/rostos');
  const m = await montar();
  const foto = 'A'.repeat(4000);
  const resultados = [];
  let fila = [
    {alunoId: 'a1', versao: 1, idCatraca: '482915', nome: 'Jose Araujo', foto},
    {alunoId: 'a2', versao: 1, idCatraca: '555001', nome: 'Ana Lima', foto}
  ];
  await m.parar.comandos.enviarFoto('555001', 'Maria Souza', foto); // cadastro antigo no leitor
  const servidor = {rostos: async () => ({rostos: fila}), resultadoRosto: async (alunoId, versao, ok, erro) => resultados.push({alunoId, ok, erro})};
  const s = criarSincronizador({servidor, comandos: m.parar.comandos, log: semLog});
  assert.strictEqual(await s.sincronizar(), 2);
  assert.strictEqual(m.leitor.usuarios.get('482915').name, 'Jose Araujo');
  assert.strictEqual(m.leitor.usuarios.get('482915').dados[50], foto);
  assert.strictEqual(m.leitor.usuarios.get('555001').name, 'Maria Souza');
  assert.deepStrictEqual(resultados.map(r => [r.alunoId, r.ok]), [['a1', true], ['a2', false]]);
  await desmontar(m);
});

test('aviso desconhecido do leitor (senduser) recebe resposta, e o reg pede nosenduser', async () => {
  const m = await montar();
  assert.strictEqual(m.reg.nosenduser, true);
  const r = await m.leitor._pedir({cmd: 'senduser', sn: 'X', enrollid: 5, name: 'teste', backupnum: 50, record: 'abc'}, 'senduser');
  assert.strictEqual(r.ret, 'senduser');
  assert.strictEqual(r.result, true);
  await desmontar(m);
});
