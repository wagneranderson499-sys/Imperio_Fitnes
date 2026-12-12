'use strict';
// Catraca de mentira, para testar sem a catraca de verdade. Abre uma página só neste computador
// (http://127.0.0.1:7790) onde se digita o ID como se o leitor tivesse reconhecido o rosto, e
// mostra o que a catraca faria. Serve também no dia da instalação, para conferir a ligação com o
// servidor antes de mexer na catraca.

const http = require('http');

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

function pagina(estado, historico) {
  const linhas = historico.map(h => `<tr class="${h.liberar ? 'ok' : 'no'}"><td>${esc(h.hora)}</td><td>${esc(h.id)}</td><td>${h.liberar ? 'LIBERA' : 'BARRA'}</td><td>${esc(h.mensagem)}</td><td>${esc(h.origem)}</td></tr>`).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Ponte da catraca</title>
<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:30px auto;padding:0 16px;color:#182333}
input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #cbd1d9}button{background:#ffc21a;border:0;font-weight:700;cursor:pointer}
table{width:100%;border-collapse:collapse;margin-top:18px}td{padding:8px;border-bottom:1px solid #e3e6ea}tr.ok td:nth-child(3){color:#17683a;font-weight:700}tr.no td:nth-child(3){color:#9b2c20;font-weight:700}
.st{padding:10px 14px;border-radius:10px;background:#f3f5f8}</style></head><body>
<h1>Ponte da catraca (simulador)</h1>
<p class="st">Servidor: <strong>${estado.online === null ? 'ainda não testado' : estado.online ? 'conectado' : 'sem contato'}</strong> · alunos na lista guardada: ${estado.alunosNaLista ?? 'nenhuma lista'} · passagens esperando internet: ${estado.naFila}</p>
<form method="get" action="/ler"><label>ID lido pelo leitor <input name="id" inputmode="numeric" autofocus required></label> <button>Passar na catraca</button></form>
<table><tbody>${linhas || '<tr><td>Nenhuma passagem ainda.</td></tr>'}</tbody></table></body></html>`;
}

function iniciar({nucleo, config, log}) {
  const historico = [];
  const porta = config.simulador?.porta || 7790;
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/ler') {
      const id = url.searchParams.get('id') || '';
      const d = await nucleo.aoLer(id);
      historico.unshift({hora: new Date().toLocaleTimeString('pt-BR'), id, ...d});
      historico.length = Math.min(historico.length, 50);
      log(`[simulador] ID ${id}: ${d.liberar ? 'LIBERA' : 'BARRA'} - ${d.mensagem} (${d.origem})`);
      if (url.searchParams.get('formato') === 'json') {
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(d));
      }
      res.writeHead(303, {Location: '/'});
      return res.end();
    }
    if (url.pathname === '/estado') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(nucleo.estado()));
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(pagina(nucleo.estado(), historico));
  });
  // Só este computador abre a página.
  srv.listen(porta, '127.0.0.1', () => log('Simulador aberto em http://127.0.0.1:' + porta));
  return () => new Promise(r => srv.close(r));
}

module.exports = {iniciar};
