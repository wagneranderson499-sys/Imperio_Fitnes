'use strict';
// Leitor facial de mentira que fala o mesmo protocolo do leitor Topdata (reg, sendlog, setuserinfo,
// getuserlist, deleteuser...). Serve para testar a ponte sem ir à academia.
//
// Uso:  node ferramentas/leitor-simulado.js 1234
//       (conecta em ws://127.0.0.1:7792/pub/chat, "reconhece" o ID 1234 e mostra a resposta)

class LeitorSimulado {
  constructor({url = 'ws://127.0.0.1:7792/pub/chat', sn = 'SIMULADO0001', usuarios = []} = {}) {
    this.url = url;
    this.sn = sn;
    this.usuarios = new Map(usuarios.map(u => [String(u.enrollid), {...u, dados: {...(u.dados || {})}}]));
    this.respostas = [];
    this.esperando = [];
    this.lista = null;
  }

  conectar() {
    return new Promise((ok, falha) => {
      this.ws = new WebSocket(this.url);
      this.ws.onerror = () => falha(new Error('Não conectou em ' + this.url));
      this.ws.onopen = async () => {
        this.ws.onmessage = e => this._mensagem(String(e.data));
        const r = await this._pedir({cmd: 'reg', sn: this.sn, devinfo: {modelname: 'AiFace', firmware: 'simulado', useduser: this.usuarios.size, usedface: this.usuarios.size}}, 'reg');
        ok(r);
      };
    });
  }

  /** Simula um rosto reconhecido agora. Devolve a resposta da ponte ({access, message}). */
  reconhecer(enrollid, {event = 0} = {}) {
    const agora = new Date();
    return this._pedir({cmd: 'sendlog', sn: this.sn, count: 1, logindex: Date.now(), record: [{enrollid: Number(enrollid), name: '', time: hora(agora), mode: 1, inout: 0, event}]}, 'sendlog');
  }

  /** Simula o envio das passagens guardadas enquanto estava desconectado. */
  enviarAntigas(registros) {
    return this._pedir({cmd: 'sendlog', sn: this.sn, count: registros.length, logindex: Date.now(), record: registros}, 'sendlog');
  }

  fechar() {
    this.ws?.close();
  }

  _pedir(obj, ret) {
    return new Promise(ok => {
      this.esperando.push({ret, ok});
      this.ws.send(JSON.stringify(obj));
    });
  }

  _mensagem(texto) {
    const msg = JSON.parse(texto);
    if (msg.ret) {
      const i = this.esperando.findIndex(e => e.ret === msg.ret);
      if (i >= 0) this.esperando.splice(i, 1)[0].ok(msg);
      return;
    }
    // Comandos vindos da ponte: responde como o leitor de verdade.
    const responder = extra => this.ws.send(JSON.stringify({ret: msg.cmd, sn: this.sn, result: true, ...extra}));
    switch (msg.cmd) {
      case 'disabledevice':
      case 'enabledevice':
        return responder({});
      case 'setuserinfo': {
        const id = String(msg.enrollid);
        if (msg.backupnum === 50 && (typeof msg.record !== 'string' || msg.record.length < 100))
          return this.ws.send(JSON.stringify({ret: 'setuserinfo', enrollid: msg.enrollid, sn: this.sn, result: false}));
        const u = this.usuarios.get(id) || {enrollid: Number(id), name: msg.name, admin: msg.admin || 0, dados: {}};
        u.name = msg.name;
        u.dados[msg.backupnum] = msg.record;
        this.usuarios.set(id, u);
        return responder({enrollid: msg.enrollid, aliasid: ''});
      }
      case 'getuserinfo': {
        const u = this.usuarios.get(String(msg.enrollid));
        if (!u) return this.ws.send(JSON.stringify({ret: 'getuserinfo', sn: this.sn, enrollid: msg.enrollid, result: false, reason: 1, msg: 'have no data'}));
        return responder({enrollid: u.enrollid, name: u.name, admin: u.admin || 0, backupnum: msg.backupnum, faceflag: u.dados[50] ? 1 : 0});
      }
      case 'deleteuser':
        this.usuarios.delete(String(msg.enrollid));
        return responder({enrollid: msg.enrollid, aliasid: ''});
      case 'getuserlist': {
        if (msg.stn) {
          this.lista = [];
          for (const u of this.usuarios.values())
            for (const b of Object.keys(u.dados)) this.lista.push({enrollid: u.enrollid, aliasid: '', admin: String(u.admin || 0), backupnum: Number(b)});
        }
        const pacote = (this.lista || []).splice(0, 100);
        return responder({count: pacote.length, from: 0, to: pacote.length, record: pacote});
      }
      default:
        return responder({});
    }
  }
}

function hora(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

module.exports = {LeitorSimulado, hora};

if (require.main === module) {
  const id = process.argv[2];
  const url = process.argv[3] || 'ws://127.0.0.1:7792/pub/chat';
  if (!id) {
    console.log('Uso: node ferramentas/leitor-simulado.js <ID do aluno> [endereço da ponte]');
    process.exit(1);
  }
  const l = new LeitorSimulado({url});
  l.conectar()
    .then(() => l.reconhecer(id))
    .then(r => {
      console.log(r.access ? 'LIBERADO' : 'BARRADO', '-', r.message || '');
      l.fechar();
    })
    .catch(e => {
      console.error(e.message);
      process.exit(1);
    });
}
