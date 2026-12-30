'use strict';
// Ponte da catraca da Império Fitness. Roda no computador da recepção.
// Uso: node src/main.js   (lê o config.json da pasta da ponte)

const fs = require('fs');
const path = require('path');
const {criarServidor, VERSAO} = require('./servidor');
const {criarNucleo} = require('./nucleo');
const {criarSincronizador} = require('./rostos');
const {criarAtualizador} = require('./atualizar');

const DRIVERS = {
  simulador: () => require('./drivers/simulador'),
  leitor: () => require('./drivers/leitor'),
  inner: () => require('./drivers/inner')
};

function lerConfig(pasta) {
  const arq = path.join(pasta, 'config.json');
  if (!fs.existsSync(arq)) throw new Error('Não achei o config.json. Copie o config.exemplo.json para config.json e preencha o código da ponte.');
  return JSON.parse(fs.readFileSync(arq, 'utf8'));
}

function registro(pasta) {
  const arq = path.join(pasta, 'dados', 'ponte.log');
  fs.mkdirSync(path.dirname(arq), {recursive: true});
  return msg => {
    const linha = new Date().toLocaleString('pt-BR') + '  ' + msg;
    console.log(linha);
    try {
      fs.appendFileSync(arq, linha + '\n');
    } catch {
      // o log em arquivo é só ajuda; a ponte segue sem ele
    }
  };
}

async function iniciar(pasta = path.join(__dirname, '..')) {
  const config = lerConfig(pasta);
  const log = registro(pasta);
  log('Ponte da catraca ' + VERSAO + ' iniciando (driver: ' + config.driver + ').');
  const servidor = criarServidor(config);
  const nucleo = criarNucleo({servidor, pastaDados: path.join(pasta, 'dados'), semListaSemInternet: config.semListaSemInternet, log});
  const n = await nucleo.atualizarLista();
  log(n === null ? 'Não consegui baixar a lista agora. Uso a última guardada, se houver.' : 'Lista baixada: ' + n + ' alunos.');
  await nucleo.enviarFila();

  const carregar = DRIVERS[config.driver];
  if (!carregar) throw new Error('Driver desconhecido no config.json: ' + config.driver);
  const parar = carregar().iniciar({nucleo, config, log});

  const t1 = setInterval(() => nucleo.atualizarLista(), (config.atualizarListaMin || 5) * 60000);
  const t2 = setInterval(() => nucleo.enviarFila(), (config.enviarFilaSeg || 30) * 1000);
  // Rostos cadastrados pelo portal/app vão para o leitor (só no driver do leitor facial).
  const rostos = parar && parar.comandos && parar.comandos.enviarFoto ? criarSincronizador({servidor, comandos: parar.comandos, log}) : null;
  const t3 = rostos ? setInterval(() => rostos.sincronizar(), (config.rostosSeg || 15) * 1000) : null;
  // Atualização automática: confere 1 minuto depois de ligar e depois a cada 30 minutos.
  // "atualizacao": false no config.json desliga.
  const atualizador = config.atualizacao === false ? null : criarAtualizador({
    pasta, versao: VERSAO, url: config.atualizacao || undefined, log, sair: () => sair()
  });
  const t4 = atualizador ? setTimeout(() => atualizador.verificar(), 60000) : null;
  const t5 = atualizador ? setInterval(() => atualizador.verificar(), 30 * 60000) : null;
  const sair = async () => {
    clearInterval(t1);
    clearInterval(t2);
    if (t3) clearInterval(t3);
    if (t4) clearTimeout(t4);
    if (t5) clearInterval(t5);
    await Promise.resolve(parar && parar());
    log('Ponte encerrada.');
    process.exit(0);
  };
  process.on('SIGINT', sair);
  process.on('SIGTERM', sair);
}

if (require.main === module) {
  iniciar().catch(e => {
    console.error('Erro: ' + e.message);
    process.exit(1);
  });
}

module.exports = {iniciar};
