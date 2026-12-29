'use strict';
// Driver do leitor facial Topdata, pelo protocolo do "Manual SDK Leitor de Biometria Facial" e do
// "Manual de Comandos do Leitor Facial".
//
// Como a Topdata orientou para a Fit 4 Facial: a placa da catraca fica em modo offline sem
// validação de lista, e quem decide é o leitor. Com "Servidor valida" ligado, o leitor manda um
// "sendlog" a cada rosto reconhecido e espera a resposta com access true/false. Esta ponte
// responde perguntando ao sistema da academia (ou à lista guardada, sem internet).
//
// No leitor: MENU > REDE > SERVIDOR: Req. Servidor Sim, Domínio Não, IP deste computador,
// Porta 7792, Servidor valida Sim.

const {criarServidorWs} = require('../websocket');

const ID_DESCONHECIDO = 99999999;
const JANELA_AO_VIVO_MS = 60000;

function agoraLocal(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** "2026-12-14 15:00:00" no horário do leitor, que é o mesmo deste computador. */
function lerHora(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(texto || '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}

function iniciar({nucleo, config, log, agora = () => new Date()}) {
  const porta = config.leitor?.porta || 7792;
  const leitores = new Map(); // sn -> {conexao, devinfo, pendentes: Map(ret -> [{ok, falha, timer}])}
  let servidor = null;

  function responder(c, objeto) {
    c.enviar(JSON.stringify(objeto));
  }

  async function aoSendlog(c, msg) {
    const registros = Array.isArray(msg.record) ? msg.record : [];
    const base = {ret: 'sendlog', result: true, cloudtime: agoraLocal(agora())};
    const unico = registros.length === 1 ? registros[0] : null;
    const hora = unico ? lerHora(unico.time) : null;
    const aoVivo = unico && (!hora || Math.abs(agora() - hora) <= JANELA_AO_VIVO_MS);

    if (aoVivo) {
      const desconhecido = Number(unico.enrollid) === ID_DESCONHECIDO || unico.event === 2 || !unico.enrollid;
      if (desconhecido) {
        nucleo.registrarDoLeitor({idCatraca: null, ocorridoEm: hora || agora(), liberado: false, motivo: 'NAO_CADASTRADO'});
        return responder(c, {...base, access: false, message: 'Rosto nao cadastrado'});
      }
      const d = await nucleo.aoLer(String(unico.enrollid));
      log(`[leitor ${msg.sn || '?'}] ID ${unico.enrollid}: ${d.liberar ? 'LIBERA' : 'BARRA'} - ${d.mensagem} (${d.origem})`);
      return responder(c, {...base, access: !!d.liberar, message: d.mensagem || ''});
    }

    // Passagens que o leitor guardou enquanto estava sem a ponte: ele já decidiu, só registramos.
    for (const r of registros) {
      const id = Number(r.enrollid);
      const conhecido = id && id !== ID_DESCONHECIDO && r.event !== 2;
      nucleo.registrarDoLeitor({
        idCatraca: conhecido ? String(id) : null,
        ocorridoEm: lerHora(r.time) || agora(),
        liberado: !!conhecido,
        motivo: conhecido ? 'LEITOR_OFFLINE' : 'NAO_CADASTRADO'
      });
    }
    if (registros.length) log(`[leitor ${msg.sn || '?'}] ${registros.length} passagens antigas recebidas do leitor.`);
    responder(c, base);
  }

  function aoConectar(c) {
    let sn = null;
    let ultimoAviso = null;
    const desde = Date.now();
    c.on('message', async texto => {
      c.ultimaMensagem = Date.now();
      let msg;
      try {
        msg = JSON.parse(texto);
      } catch {
        return log('[leitor] mensagem que não é JSON ignorada.');
      }
      try {
        if (msg.cmd === 'reg') {
          sn = msg.sn || 'sem-serie';
          const anterior = leitores.get(sn);
          if (anterior && anterior.conexao !== c) anterior.conexao.fechar();
          leitores.set(sn, {conexao: c, devinfo: msg.devinfo || {}, pendentes: anterior?.pendentes || new Map()});
          const i = msg.devinfo || {};
          log(`[leitor ${sn}] conectado: ${i.modelname || 'modelo ?'}, firmware ${i.firmware || '?'}, ${i.useduser ?? '?'} usuários, ${i.usedface ?? '?'} faces.`);
          // nosenduser: o leitor não precisa mandar para cá os cadastros feitos nele.
          return responder(c, {ret: 'reg', result: true, cloudtime: agoraLocal(agora()), nosenduser: true});
        }
        if (msg.cmd === 'sendlog') return await aoSendlog(c, msg);
        if (msg.cmd) {
          // Qualquer outro aviso do leitor (senduser, heartbeat...) precisa de resposta; sem ela o
          // leitor espera, desiste e derruba a conexão.
          ultimoAviso = msg.cmd;
          log(`[leitor ${sn || '?'}] aviso "${msg.cmd}" respondido.`);
          return responder(c, {ret: msg.cmd, result: true, cloudtime: agoraLocal(agora())});
        }
        if (msg.ret) {
          const fila = sn && leitores.get(sn)?.pendentes.get(msg.ret);
          const p = fila && fila.shift();
          if (p) {
            clearTimeout(p.timer);
            p.ok(msg);
          }
          return;
        }
      } catch (e) {
        log('[leitor] erro ao tratar mensagem: ' + e.message);
        if (msg.cmd === 'sendlog') responder(c, {ret: 'sendlog', result: true, cloudtime: agoraLocal(agora()), access: false, message: 'Procure a recepcao'});
      }
    });
    c.on('close', () => {
      if (sn && leitores.get(sn)?.conexao === c) {
        const l = leitores.get(sn);
        for (const fila of l.pendentes.values()) for (const p of fila) {
          clearTimeout(p.timer);
          p.falha(new Error('Leitor desconectou.'));
        }
        leitores.delete(sn);
        const seg = n => Math.round((Date.now() - n) / 1000);
        log(`[leitor ${sn}] desconectou (${c.motivoFechou || 'motivo desconhecido'}; ficou ${seg(desde)} s conectado, ` +
          `última mensagem há ${c.ultimaMensagem ? seg(c.ultimaMensagem) : '?'} s${ultimoAviso ? ', último aviso "' + ultimoAviso + '"' : ''}).`);
      }
    });
  }

  /** Manda um comando e espera a resposta com o mesmo nome em "ret". */
  function comando(objeto, {sn = null, tempoMs = 15000} = {}) {
    const alvo = sn ? leitores.get(sn) : leitores.values().next().value;
    if (!alvo) return Promise.reject(new Error('Nenhum leitor conectado.'));
    return new Promise((ok, falha) => {
      const ret = objeto.cmd;
      if (!alvo.pendentes.has(ret)) alvo.pendentes.set(ret, []);
      const fila = alvo.pendentes.get(ret);
      const p = {ok, falha};
      p.timer = setTimeout(() => {
        const i = fila.indexOf(p);
        if (i >= 0) fila.splice(i, 1);
        falha(new Error('O leitor não respondeu a ' + ret + '.'));
      }, tempoMs);
      fila.push(p);
      alvo.conexao.enviar(JSON.stringify(objeto));
    });
  }

  function exigirOk(r, oque) {
    if (!r || r.result !== true) {
      const motivo = r && (r.msg || (r.reason !== undefined ? 'código ' + r.reason : ''));
      const e = new Error('O leitor recusou ' + oque + (motivo ? ' (' + motivo + ')' : '') + '.');
      e.recusado = true;
      throw e;
    }
    return r;
  }

  const comandos = {
    conectados: () => [...leitores.entries()].map(([sn, l]) => ({sn, ...l.devinfo})),
    /** Foto JPEG em base64 (sem prefixo data:). O leitor recusa foto fora do padrão. */
    enviarFoto: async (id, nome, base64) =>
      exigirOk(await comando({cmd: 'setuserinfo', enrollid: Number(id), name: nome, backupnum: 50, admin: 0, record: base64}), 'a foto'),
    enviarSenha: async (id, nome, senha) =>
      exigirOk(await comando({cmd: 'setuserinfo', enrollid: Number(id), name: nome, backupnum: 10, admin: 0, record: Number(senha)}), 'a senha'),
    /** Dados de um ID no leitor (nome e se tem rosto). result false quando o ID não existe. */
    consultar: async id => comando({cmd: 'getuserinfo', enrollid: Number(id), backupnum: 13}),
    apagar: async id => exigirOk(await comando({cmd: 'deleteuser', enrollid: Number(id), backupnum: 13}), 'a exclusão'),
    /** Lista os IDs cadastrados no leitor (com o tipo de cada cadastro: 10 senha, 11 cartão, 50 foto). */
    listarUsuarios: async () => {
      await comando({cmd: 'disabledevice'});
      try {
        const todos = [];
        let r = await comando({cmd: 'getuserlist', stn: true});
        for (let voltas = 0; r && r.result && Array.isArray(r.record) && r.record.length && voltas < 1000; voltas++) {
          todos.push(...r.record);
          r = await comando({cmd: 'getuserlist', stn: false});
        }
        const porId = new Map();
        for (const x of todos) {
          const id = String(x.enrollid);
          if (!porId.has(id)) porId.set(id, {idCatraca: id, admin: String(x.admin) !== '0', tipos: []});
          porId.get(id).tipos.push(Number(x.backupnum));
        }
        return [...porId.values()].map(u => ({...u, tipos: [...new Set(u.tipos)].sort((a, b) => a - b)}));
      } finally {
        await comando({cmd: 'enabledevice'}).catch(() => {});
      }
    }
  };

  const pronto = criarServidorWs({porta}, aoConectar).then(s => {
    servidor = s;
    log('Esperando o leitor facial na porta ' + porta + ' (caminho /pub/chat).');
    return s;
  });

  const parar = async () => {
    for (const l of leitores.values()) l.conexao.fechar();
    const s = await pronto.catch(() => null);
    if (s) await new Promise(r => s.close(r));
  };
  parar.pronto = pronto;
  parar.comandos = comandos;
  return parar;
}

module.exports = {iniciar, agoraLocal, lerHora};
