'use strict';
// O coração da ponte. Quando a catraca lê um ID, pergunta ao servidor. Se o servidor não responder
// a tempo (internet caiu, Render acordando), decide pela última lista baixada e guarda a passagem
// numa fila, que é enviada quando a internet volta. Assim a catraca nunca fica travada esperando.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MENSAGENS = {
  NAO_CADASTRADO: 'Procure a recepcao',
  SEM_LISTA: 'Sistema offline'
};

function lerJson(arquivo, padrao) {
  try {
    return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  } catch {
    return padrao;
  }
}

function gravarJson(arquivo, valor) {
  fs.mkdirSync(path.dirname(arquivo), {recursive: true});
  const tmp = arquivo + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(valor));
  fs.renameSync(tmp, arquivo);
}

function criarNucleo({servidor, pastaDados, semListaSemInternet = 'barrar', log = console.log, agora = () => new Date()}) {
  const arqLista = path.join(pastaDados, 'lista.json');
  const arqFila = path.join(pastaDados, 'fila.json');
  let lista = lerJson(arqLista, null); // {geradaEm, alunos:[{idCatraca,nome,liberado,mensagem}]}
  let fila = lerJson(arqFila, []);
  let online = null;

  function indice() {
    const m = new Map();
    for (const a of lista?.alunos || []) m.set(String(a.idCatraca), a);
    return m;
  }

  function marcar(estado, motivo) {
    if (online === estado) return;
    online = estado;
    log(estado ? 'Conectado ao servidor.' : 'Sem contato com o servidor (' + motivo + '). Decidindo pela lista guardada.');
  }

  /** Decisão offline pela lista guardada. */
  function decidirOffline(idCatraca) {
    if (!lista) {
      const liberar = semListaSemInternet === 'liberar';
      return {liberar, motivo: liberar ? 'SEM_LISTA_LIBERADO' : 'SEM_LISTA', mensagem: liberar ? 'Bom treino' : MENSAGENS.SEM_LISTA, nome: null};
    }
    const a = indice().get(String(idCatraca));
    if (!a) return {liberar: false, motivo: 'NAO_CADASTRADO', mensagem: MENSAGENS.NAO_CADASTRADO, nome: null};
    return {liberar: !!a.liberado, motivo: a.liberado ? 'LIBERADO' : 'BLOQUEADO_LISTA', mensagem: a.mensagem || (a.liberado ? 'Bom treino' : 'Procure a recepcao'), nome: a.nome || null};
  }

  /**
   * Chamado pelo driver a cada leitura. Sempre devolve uma decisão, nunca lança erro.
   * @returns {Promise<{liberar:boolean,motivo:string,mensagem:string,nome:string|null,origem:'online'|'offline'}>}
   */
  async function aoLer(idCatraca) {
    const id = String(idCatraca || '').trim();
    const eventoId = crypto.randomUUID();
    if (!/^[1-9][0-9]{0,11}$/.test(id)) {
      return {liberar: false, motivo: 'NAO_CADASTRADO', mensagem: MENSAGENS.NAO_CADASTRADO, nome: null, origem: 'local'};
    }
    try {
      const r = await servidor.validar(id, eventoId);
      marcar(true);
      return {liberar: !!r.liberar, motivo: r.motivo, mensagem: r.mensagem, nome: r.nome || null, origem: 'online'};
    } catch (e) {
      if (e.status === 401) log('ATENÇÃO: ' + e.message);
      marcar(false, e.status ? 'erro ' + e.status : e.name === 'AbortError' ? 'demorou demais' : e.message);
      const d = decidirOffline(id);
      fila.push({eventoId, idCatraca: id, ocorridoEm: agora().toISOString(), liberado: d.liberar, motivo: d.motivo});
      if (fila.length > 20000) fila = fila.slice(-20000);
      gravarJson(arqFila, fila);
      return {...d, origem: 'offline'};
    }
  }

  /**
   * Passagem que o próprio leitor decidiu (guardada enquanto a ponte estava fora, ou rosto
   * desconhecido). Vai para a fila e segue para o sistema no próximo envio.
   */
  function registrarDoLeitor({idCatraca, ocorridoEm, liberado, motivo}) {
    const id = idCatraca && /^[1-9][0-9]{0,11}$/.test(String(idCatraca)) ? String(idCatraca) : null;
    fila.push({eventoId: crypto.randomUUID(), idCatraca: id, ocorridoEm: (ocorridoEm || agora()).toISOString(), liberado: !!liberado, motivo});
    if (fila.length > 20000) fila = fila.slice(-20000);
    gravarJson(arqFila, fila);
  }

  /** Baixa a lista nova. Também serve de sinal de vida para o admin. */
  async function atualizarLista() {
    try {
      const nova = await servidor.lista();
      lista = nova;
      gravarJson(arqLista, nova);
      marcar(true);
      return nova.alunos.length;
    } catch (e) {
      if (e.status === 401) log('ATENÇÃO: ' + e.message);
      marcar(false, e.status ? 'erro ' + e.status : e.message);
      return null;
    }
  }

  /** Envia a fila de passagens decididas sem internet, em lotes. */
  async function enviarFila() {
    let enviados = 0;
    while (fila.length) {
      const lote = fila.slice(0, 500);
      try {
        await servidor.enviarEventos(lote);
      } catch (e) {
        marcar(false, e.status ? 'erro ' + e.status : e.message);
        break;
      }
      fila = fila.slice(lote.length);
      gravarJson(arqFila, fila);
      enviados += lote.length;
    }
    if (enviados) log('Enviadas ' + enviados + ' passagens que ficaram guardadas sem internet.');
    return enviados;
  }

  return {
    aoLer,
    registrarDoLeitor,
    atualizarLista,
    enviarFila,
    estado: () => ({online, alunosNaLista: lista?.alunos?.length ?? null, listaGeradaEm: lista?.geradaEm ?? null, naFila: fila.length})
  };
}

module.exports = {criarNucleo};
