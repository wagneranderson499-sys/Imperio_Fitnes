'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const {criarAtualizador, maior, permitido} = require('../src/atualizar');

const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function site(arquivos, versao = '9.0.0', mexer = {}) {
  const manifest = {versao, arquivos: Object.entries(arquivos).map(([caminho, c]) => ({caminho, sha256: mexer[caminho] || sha(Buffer.from(c))}))};
  return async u => {
    if (u.endsWith('manifest.json')) return {ok: true, json: async () => manifest};
    const rel = u.replace('https://x/ponte/', '');
    if (!(rel in arquivos)) return {ok: false, status: 404};
    return {ok: true, arrayBuffer: async () => Buffer.from(arquivos[rel])};
  };
}
function pasta() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ponte-'));
  fs.mkdirSync(path.join(d, 'src'));
  fs.writeFileSync(path.join(d, 'src', 'main.js'), 'velho');
  fs.writeFileSync(path.join(d, 'package.json'), '{"version":"1.0.0"}');
  fs.writeFileSync(path.join(d, 'config.json'), '{"token":"segredo"}');
  return d;
}

test('compara versões', () => {
  assert.ok(maior('1.1.0', '1.0.9'));
  assert.ok(maior('2.0.0', '1.9.9'));
  assert.ok(!maior('1.0.0', '1.0.0'));
  assert.ok(!maior('1.0.0', '1.0.1'));
});

test('só deixa escrever em src/*.js e no package.json', () => {
  assert.ok(permitido('src/main.js'));
  assert.ok(permitido('src/drivers/leitor.js'));
  assert.ok(permitido('package.json'));
  assert.ok(!permitido('config.json'));
  assert.ok(!permitido('../config.json'));
  assert.ok(!permitido('src/../config.json'));
  assert.ok(!permitido('iniciar-ponte.bat'));
});

test('versão nova: troca os arquivos, mantém o config e reinicia', async () => {
  const d = pasta();
  let saiu = false;
  const a = criarAtualizador({pasta: d, versao: '1.0.0', url: 'https://x/ponte/manifest.json', log: () => {},
    fetchImpl: site({'src/main.js': 'novo', 'package.json': '{"version":"9.0.0"}'}), sair: () => { saiu = true; }});
  assert.strictEqual(await a.verificar(), true);
  assert.ok(saiu);
  assert.strictEqual(fs.readFileSync(path.join(d, 'src', 'main.js'), 'utf8'), 'novo');
  assert.strictEqual(fs.readFileSync(path.join(d, 'config.json'), 'utf8'), '{"token":"segredo"}');
});

test('mesma versão: não mexe em nada', async () => {
  const d = pasta();
  const a = criarAtualizador({pasta: d, versao: '9.0.0', url: 'https://x/ponte/manifest.json', log: () => {},
    fetchImpl: site({'src/main.js': 'novo', 'package.json': '{}'}), sair: () => assert.fail('não devia sair')});
  assert.strictEqual(await a.verificar(), false);
  assert.strictEqual(fs.readFileSync(path.join(d, 'src', 'main.js'), 'utf8'), 'velho');
});

test('arquivo com código diferente: não troca nada', async () => {
  const d = pasta();
  const a = criarAtualizador({pasta: d, versao: '1.0.0', url: 'https://x/ponte/manifest.json', log: () => {},
    fetchImpl: site({'src/main.js': 'novo', 'package.json': '{}'}, '9.0.0', {'src/main.js': 'errado'}), sair: () => assert.fail('não devia sair')});
  assert.strictEqual(await a.verificar(), false);
  assert.strictEqual(fs.readFileSync(path.join(d, 'src', 'main.js'), 'utf8'), 'velho');
});

test('manifest querendo mexer no config: recusa', async () => {
  const d = pasta();
  const a = criarAtualizador({pasta: d, versao: '1.0.0', url: 'https://x/ponte/manifest.json', log: () => {},
    fetchImpl: site({'config.json': '{"token":"outro"}', 'package.json': '{}'}), sair: () => assert.fail('não devia sair')});
  assert.strictEqual(await a.verificar(), false);
  assert.strictEqual(fs.readFileSync(path.join(d, 'config.json'), 'utf8'), '{"token":"segredo"}');
});
