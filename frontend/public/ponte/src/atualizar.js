'use strict';
// A ponte se atualiza sozinha. De tempos em tempos lê a lista de arquivos publicada no site da
// academia (manifest.json). Se tiver versão nova, baixa cada arquivo, confere o código de cada um
// (sha256), troca os arquivos e sai. O iniciar-ponte.bat liga a ponte de novo em 10 segundos, já na
// versão nova. Só troca arquivos de src/ e o package.json: o config.json, a pasta dados e os .bat
// nunca são mexidos.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const URL_PADRAO = 'https://imperio-fitnes.onrender.com/ponte/manifest.json';

function maior(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
}

/** Caminho que a atualização pode escrever: só .js dentro de src/ e o package.json. */
function permitido(rel) {
  return typeof rel === 'string' && !rel.includes('..') && !rel.includes('\\') &&
    (/^src\/[A-Za-z0-9_\-/]+\.js$/.test(rel) || rel === 'package.json');
}

function criarAtualizador({pasta, versao, url = URL_PADRAO, log, fetchImpl = globalThis.fetch, sair = () => process.exit(0)}) {
  let ocupado = false;

  async function verificar() {
    if (ocupado || !url) return false;
    ocupado = true;
    try {
      const r = await fetchImpl(url, {cache: 'no-store'});
      if (!r.ok) return false;
      const m = await r.json();
      if (!m || typeof m.versao !== 'string' || !maior(m.versao, versao)) return false;
      const base = new URL('.', url).href;
      const novos = [];
      for (const f of m.arquivos || []) {
        if (!permitido(f.caminho)) throw new Error('arquivo fora do lugar: ' + f.caminho);
        const rr = await fetchImpl(base + f.caminho, {cache: 'no-store'});
        if (!rr.ok) throw new Error('não baixou ' + f.caminho + ' (' + rr.status + ')');
        const buf = Buffer.from(await rr.arrayBuffer());
        const h = crypto.createHash('sha256').update(buf).digest('hex');
        if (h !== f.sha256) throw new Error('arquivo diferente do esperado: ' + f.caminho);
        novos.push([f.caminho, buf]);
      }
      if (!novos.some(([c]) => c === 'package.json')) throw new Error('atualização sem package.json');
      // Primeiro grava tudo ao lado; só depois troca. Se faltar algo no meio, nada muda.
      for (const [rel, buf] of novos) {
        const dest = path.join(pasta, ...rel.split('/'));
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        fs.writeFileSync(dest + '.novo', buf);
      }
      for (const [rel] of novos) {
        const dest = path.join(pasta, ...rel.split('/'));
        fs.renameSync(dest + '.novo', dest);
      }
      log(`[atualização] versão ${m.versao} instalada. A ponte vai reiniciar.`);
      await sair();
      return true;
    } catch (e) {
      log('[atualização] não consegui atualizar agora: ' + e.message);
      return false;
    } finally {
      ocupado = false;
    }
  }

  return {verificar};
}

module.exports = {criarAtualizador, maior, permitido, URL_PADRAO};
