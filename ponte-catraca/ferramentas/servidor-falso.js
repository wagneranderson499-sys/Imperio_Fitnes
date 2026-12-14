'use strict';
// Servidor falso com as rotas da ponte, usado pelos testes.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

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

module.exports = {TOKEN, servidorFalso, pasta, semLog};
