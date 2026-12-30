'use strict';
// Gera a atualização automática da ponte no site da academia (frontend/public/ponte).
// Rode depois de mudar a ponte e subir o número da versão no package.json:
//   node ferramentas/publicar.js
// O site publica a pasta, e cada ponte ligada se atualiza sozinha em até 30 minutos.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const destino = path.join(raiz, '..', 'frontend', 'public', 'ponte');
const versao = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8')).version;

function listar(pasta, base = '') {
  return fs.readdirSync(pasta, {withFileTypes: true}).flatMap(e => {
    const rel = base ? base + '/' + e.name : e.name;
    return e.isDirectory() ? listar(path.join(pasta, e.name), rel) : e.name.endsWith('.js') ? [rel] : [];
  });
}

const arquivos = ['package.json', ...listar(path.join(raiz, 'src'), 'src')];
fs.rmSync(destino, {recursive: true, force: true});
const manifest = {versao, geradoEm: new Date().toISOString(), arquivos: []};
for (const rel of arquivos) {
  const conteudo = fs.readFileSync(path.join(raiz, ...rel.split('/')));
  const alvo = path.join(destino, ...rel.split('/'));
  fs.mkdirSync(path.dirname(alvo), {recursive: true});
  fs.writeFileSync(alvo, conteudo);
  manifest.arquivos.push({caminho: rel, sha256: crypto.createHash('sha256').update(conteudo).digest('hex')});
}
fs.writeFileSync(path.join(destino, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Ponte ${versao}: ${arquivos.length} arquivos em ${path.relative(path.join(raiz, '..'), destino)}`);
