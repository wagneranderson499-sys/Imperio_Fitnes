// Regras puras do app (rode com: npm test). Não precisam de celular nem de servidor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as f from '../src/format.js';

test('dinheiro no formato brasileiro', () => {
  assert.equal(f.money(99.99), 'R$ 99,99');
  assert.equal(f.money(1234.5), 'R$ 1.234,50');
  assert.equal(f.money(null), 'R$ 0,00');
});

test('datas', () => {
  assert.equal(f.fullDate('2026-12-09'), '09/12/2026');
  assert.equal(f.dayMonth('2026-12-09'), '09/12');
  assert.equal(f.monthOf('2026-03-10'), 'março');
  assert.equal(f.addDays('2026-12-30', 5), '2027-01-04');
  assert.equal(f.parseBrDate('31/02/2000'), null);
  assert.equal(f.parseBrDate('29/02/2000'), '2000-02-29');
  assert.equal(f.maskDate('01012000'), '01/01/2000');
  assert.equal(f.maskDate('0101'), '01/01');
});

test('situação do plano', () => {
  const base = { hoje: '2026-12-09', prazo: '2026-12-12', mensalidade: { vencimento: '2026-12-07' } };
  assert.equal(f.planState({ ...base, situacao: 'EM_DIA' }).tone, 'ok');
  const v = f.planState({ ...base, situacao: 'VENCIDA' });
  assert.equal(v.tone, 'bad');
  assert.match(v.msg, /faltam 3 dias/);
  assert.match(v.msg, /07\/12\/2026/);
  assert.equal(f.planState({ ...base, situacao: 'BLOQUEADO' }).label, 'Acesso fechado');
  assert.equal(f.planState(null), null);
  assert.ok(!/atrasad|em aberto/i.test(JSON.stringify(['AGUARDANDO_PAGAMENTO', 'VENCE_HOJE', 'VENCIDA', 'BLOQUEADO', 'SUSPENSO', 'EM_DIA'].map(s => f.planState({ ...base, situacao: s })))));
});

test('histórico de mensalidades', () => {
  assert.equal(f.billStatus({ status: 'PAGA', pagoEm: '2026-12-01T15:00:00Z', forma: 'PIX' }, '2026-12-09').tone, 'ok');
  assert.equal(f.billStatus({ status: 'ABERTA', vencimento: '2026-12-01' }, '2026-12-09').text, 'Vencida em 01/12');
  assert.equal(f.billStatus({ status: 'ABERTA', vencimento: '2026-12-20' }, '2026-12-09').text, 'Próxima, vence 20/12');
});

test('treino atual e dias', () => {
  const sheets = [
    { id: 'old', origem: 'ACADEMIA', status: 'APROVADO', criadaEm: '2026-01-01', exercicios: [] },
    { id: 'new', origem: 'ACADEMIA', status: 'APROVADO', criadaEm: '2026-06-01', exercicios: [{ id: 'e2', diaTreino: 'B', ordem: 1 }, { id: 'e1', diaTreino: 'A', ordem: 2 }, { id: 'e0', diaTreino: 'A', ordem: 1 }] },
    { id: 'mine', origem: 'ALUNO', status: 'APROVADO', criadaEm: '2026-12-01', exercicios: [] },
  ];
  const w = f.officialSheet(sheets);
  assert.equal(w.id, 'new');
  const { list, days } = f.sheetDays(w);
  assert.deepEqual(list.map(e => e.id), ['e0', 'e1', 'e2']);
  assert.deepEqual(days, ['A', 'B']);
  assert.equal(f.currentDay(w, days, { realizados: [{ fichaId: 'new', diaTreino: 'A' }] }), 'B');
  assert.equal(f.currentDay(w, days, { realizados: [{ fichaId: 'new', diaTreino: 'B' }] }), 'A');
  assert.equal(f.currentDay(w, days, null), 'A');
});

test('vídeo do YouTube e fotos', () => {
  assert.equal(f.ytId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10'), 'dQw4w9WgXcQ');
  assert.equal(f.ytId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(f.ytId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(f.ytId('javascript:alert(1)'), '');
  const x = f.exInfo({ exercicioId: 'x1', series: 3 }, [{ id: 'x1', nome: 'Supino', midiaId: '123e4567-e89b-12d3-a456-426614174000', imagemFimUrl: '/img/exercicios/a-1.jpg' }]);
  assert.equal(x.nome, 'Supino');
  assert.deepEqual(x.img, { kind: 'midia', id: '123e4567-e89b-12d3-a456-426614174000' });
  assert.deepEqual(x.img2, { kind: 'site', path: '/img/exercicios/a-1.jpg' });
  assert.equal(f.exInfo({ imagemUrl: 'http://inseguro.com/a.jpg' }).img, null);
});

test('busca de exercício e histórico de cargas', () => {
  const o = { nome: 'Agachamento livre', grupo: 'Pernas' };
  assert.equal(f.matchScore(o, 'agach'), 0);
  assert.equal(f.matchScore(o, 'pernas'), 3);
  assert.equal(f.matchScore(o, 'supino'), -1);
  const sheets = [{ id: 's', origem: 'ACADEMIA', status: 'APROVADO', exercicios: [{ id: 'fe1', exercicioId: 'x1', nome: 'Leg press', grupoMuscular: 'Pernas', diaTreino: 'A' }] }];
  assert.equal(f.loadOptions(sheets)[0].dia, 'A');
  const h = f.loadHistory(sheets, [{ fichaExercicioId: 'fe1', cargaKg: 40, registradoEm: '2026-11-01' }, { fichaExercicioId: 'fe1', cargaKg: 50, registradoEm: '2026-12-01' }]);
  assert.equal(h.get('x1').list[0].cargaKg, 50);
});

test('validações', () => {
  assert.equal(f.passwordChangeError('', 'abcdef', 'abcdef'), 'Digite a sua senha atual.');
  assert.match(f.passwordChangeError('a', '123', '123'), /6 a 64/);
  assert.match(f.passwordChangeError('a', 'abcdef', 'abcdeg'), /não são iguais/);
  assert.match(f.passwordChangeError('abcdef', 'abcdef', 'abcdef'), /diferente/);
  assert.equal(f.passwordChangeError('velha1', 'nova123', 'nova123'), null);
  assert.equal(f.cleanPhone('(91) 99999-0000'), '91999990000');
  assert.equal(f.initials('Ana Maria Souza'), 'AM');
});
