'use strict';
// Conversa com o sistema da academia (o servidor no Render). Cada chamada leva o código da ponte,
// gerado no admin em Catraca.

const VERSAO = require('../package.json').version;

class ErroServidor extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function criarServidor({servidor, token, tempoRespostaMs = 2500}, fetchImpl = globalThis.fetch) {
  if (!servidor) throw new Error('Falta o endereço do servidor no config.json.');
  if (!token || token.startsWith('COLE_AQUI')) throw new Error('Falta o código da ponte no config.json. Gere em Catraca, no admin.');
  const base = servidor.replace(/\/+$/, '');

  async function chamar(metodo, caminho, corpo, tempoMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), tempoMs);
    try {
      const r = await fetchImpl(base + caminho, {
        method: metodo,
        headers: {'Content-Type': 'application/json', 'X-Ponte-Token': token, 'X-Ponte-Versao': VERSAO},
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        signal: ctrl.signal
      });
      const texto = await r.text();
      if (r.status === 401) throw new ErroServidor('Código da ponte recusado. Gere um código novo no admin, em Catraca.', 401);
      if (!r.ok) throw new ErroServidor('Servidor respondeu ' + r.status + ': ' + texto.slice(0, 200), r.status);
      return texto ? JSON.parse(texto) : null;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    /** Pergunta se o ID pode entrar agora. Curto de propósito: o aluno está parado na catraca. */
    validar: (idCatraca, eventoId) => chamar('POST', '/api/ponte/validar', {idCatraca, eventoId}, tempoRespostaMs),
    /** Lista para decidir sem internet. O servidor demora mais para montar, então tem prazo maior. */
    lista: () => chamar('GET', '/api/ponte/lista', undefined, 30000),
    /** Passagens decididas sem internet. */
    enviarEventos: eventos => chamar('POST', '/api/ponte/eventos', {eventos}, 30000),
    /** Rostos cadastrados pelo portal/app que ainda não foram para o leitor. */
    rostos: () => chamar('GET', '/api/ponte/rostos', undefined, 30000),
    /** Diz ao sistema se o leitor aceitou o rosto. */
    resultadoRosto: (alunoId, versao, ok, erro) =>
      chamar('POST', '/api/ponte/rostos/' + encodeURIComponent(alunoId), {versao, ok, erro: erro || null}, 15000),
    /** Números que precisam sair do leitor (aluno apagou a foto ou excluiu a conta). */
    remocoes: () => chamar('GET', '/api/ponte/rostos/remover', undefined, 30000),
    /** Confirma que o número saiu do leitor. */
    rostoRemovido: idCatraca => chamar('POST', '/api/ponte/rostos/remover/' + encodeURIComponent(idCatraca), undefined, 15000)
  };
}

module.exports = {criarServidor, ErroServidor, VERSAO};
