'use strict';
// Servidor WebSocket mínimo (RFC 6455), sem dependências, para o leitor facial Topdata se conectar.
// O leitor é o cliente: ele abre a conexão em ws://IP-do-computador:7792/pub/chat e manda JSON.
// Só o necessário: texto, fragmentação, ping/pong e fechamento. Mensagens de foto chegam a ~200 KB.

const http = require('http');
const crypto = require('crypto');
const {EventEmitter} = require('events');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MENSAGEM = 8 * 1024 * 1024;

class Conexao extends EventEmitter {
  constructor(socket, remoto) {
    super();
    this.socket = socket;
    this.remoto = remoto;
    this.buffer = Buffer.alloc(0);
    this.partes = [];
    this.aberta = true;
    socket.on('data', d => this._receber(d));
    socket.on('close', () => {
      this.motivoFechou = this.motivoFechou || 'o leitor fechou a conexão de rede';
      this._fechou();
    });
    socket.on('error', e => {
      this.motivoFechou = this.motivoFechou || 'erro de rede: ' + (e.code || e.message);
      this._fechou();
    });
  }

  enviar(texto) {
    if (!this.aberta) return false;
    this.socket.write(quadro(0x1, Buffer.from(texto, 'utf8')));
    return true;
  }

  fechar() {
    if (!this.aberta) return;
    try {
      this.socket.write(quadro(0x8, Buffer.alloc(0)));
    } catch {
      // já caiu
    }
    this.socket.end();
    this._fechou();
  }

  _fechou() {
    if (!this.aberta) return;
    this.aberta = false;
    this.emit('close');
  }

  _receber(dados) {
    this.buffer = Buffer.concat([this.buffer, dados]);
    for (;;) {
      if (this.buffer.length < 2) return;
      const b0 = this.buffer[0], b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const op = b0 & 0x0f;
      const comMascara = (b1 & 0x80) !== 0;
      let tam = b1 & 0x7f;
      let pos = 2;
      if (tam === 126) {
        if (this.buffer.length < 4) return;
        tam = this.buffer.readUInt16BE(2);
        pos = 4;
      } else if (tam === 127) {
        if (this.buffer.length < 10) return;
        const alto = this.buffer.readUInt32BE(2);
        tam = alto * 2 ** 32 + this.buffer.readUInt32BE(6);
        pos = 10;
      }
      if (tam > MAX_MENSAGEM) {
        this.motivoFechou = 'mensagem grande demais';
        return this.fechar();
      }
      const mascara = comMascara ? 4 : 0;
      if (this.buffer.length < pos + mascara + tam) return;
      let carga = this.buffer.subarray(pos + mascara, pos + mascara + tam);
      if (comMascara) {
        const m = this.buffer.subarray(pos, pos + 4);
        carga = Buffer.from(carga);
        for (let i = 0; i < carga.length; i++) carga[i] ^= m[i & 3];
      }
      this.buffer = this.buffer.subarray(pos + mascara + tam);

      if (op === 0x8) {
        const cod = carga.length >= 2 ? carga.readUInt16BE(0) : null;
        this.motivoFechou = 'o leitor pediu para fechar' + (cod ? ' (código ' + cod + ')' : '');
        return this.fechar();
      }
      if (op === 0x9) {
        this.socket.write(quadro(0xa, carga));
        continue;
      }
      if (op === 0xa) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) {
        this.partes.push(carga);
        if (this.partes.reduce((s, p) => s + p.length, 0) > MAX_MENSAGEM) return this.fechar();
        if (fin) {
          const texto = Buffer.concat(this.partes).toString('utf8');
          this.partes = [];
          this.emit('message', texto);
        }
      }
    }
  }
}

function quadro(op, carga) {
  const n = carga.length;
  let cab;
  if (n < 126) cab = Buffer.from([0x80 | op, n]);
  else if (n < 65536) {
    cab = Buffer.alloc(4);
    cab[0] = 0x80 | op;
    cab[1] = 126;
    cab.writeUInt16BE(n, 2);
  } else {
    cab = Buffer.alloc(10);
    cab[0] = 0x80 | op;
    cab[1] = 127;
    cab.writeUInt32BE(Math.floor(n / 2 ** 32), 2);
    cab.writeUInt32BE(n >>> 0, 6);
  }
  return Buffer.concat([cab, carga]);
}

/** Sobe o servidor. aoConectar(conexao) é chamado a cada leitor que se conecta. */
function criarServidorWs({porta, host = '0.0.0.0', caminho = '/pub/chat'}, aoConectar) {
  const srv = http.createServer((req, res) => {
    res.writeHead(426, {'Content-Type': 'text/plain; charset=utf-8'});
    res.end('Ponte da catraca: use WebSocket.');
  });
  srv.on('upgrade', (req, socket) => {
    const chave = req.headers['sec-websocket-key'];
    const url = (req.url || '').split('?')[0];
    if (!chave || (caminho && url !== caminho && url !== caminho + '/')) {
      socket.end('HTTP/1.1 404 Not Found\r\n\r\n');
      return;
    }
    const aceite = crypto.createHash('sha1').update(chave + GUID).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
        'Sec-WebSocket-Accept: ' + aceite + '\r\n\r\n'
    );
    socket.setNoDelay(true);
    socket.setKeepAlive(true, 30000);
    aoConectar(new Conexao(socket, socket.remoteAddress));
  });
  return new Promise((ok, falha) => {
    srv.once('error', falha);
    srv.listen(porta, host, () => ok(srv));
  });
}

module.exports = {criarServidorWs};
