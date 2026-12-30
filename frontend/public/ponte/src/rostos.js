'use strict';
// Leva para o leitor os rostos que os alunos cadastraram pelo portal ou pelo app.
// A cada volta pergunta ao sistema quais estão pendentes, confere se o número do aluno não está
// ocupado por outra pessoa no leitor (os cadastros antigos do Next Fit continuam lá) e envia a foto.

function semAcento(nome) {
  return String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function criarSincronizador({servidor, comandos, log}) {
  let ocupado = false;

  async function enviarUm(r) {
    const id = String(r.idCatraca);
    let info;
    try {
      info = await comandos.consultar(id);
    } catch (e) {
      // Leitor sem responder agora: tenta de novo na próxima volta, sem marcar erro.
      log(`[rostos] não consegui consultar o ID ${id} no leitor (${e.message}). Tento de novo depois.`);
      return false;
    }
    const nomeNoLeitor = info && typeof info.name === 'string' ? info.name.trim() : '';
    if (info && info.result === true && nomeNoLeitor && semAcento(nomeNoLeitor) !== semAcento(r.nome)) {
      log(`[rostos] ID ${id} já está no leitor com outro nome. Não sobrescrevi.`);
      await servidor.resultadoRosto(r.alunoId, r.versao, false, 'O número da catraca deste aluno já está em uso no leitor. Fale com a recepção.');
      return true;
    }
    try {
      await comandos.enviarFoto(id, r.nome, r.foto);
    } catch (e) {
      if (!e.recusado) {
        log(`[rostos] o leitor não respondeu ao enviar o ID ${id} (${e.message}). Tento de novo depois.`);
        return false;
      }
      log(`[rostos] ID ${id} (${r.nome}): ${e.message}`);
      await servidor.resultadoRosto(r.alunoId, r.versao, false, 'O leitor não aceitou a foto. Tire outra, de frente, com boa luz, sem boné e sem óculos escuros.');
      return true;
    }
    await servidor.resultadoRosto(r.alunoId, r.versao, true, null);
    log(`[rostos] rosto de ${r.nome} (ID ${id}) cadastrado no leitor.`);
    return true;
  }

  /** Apaga do leitor quem pediu para tirar a foto ou excluiu a conta. */
  async function removerPendentes() {
    if (!servidor.remocoes || !comandos.apagar) return 0;
    const {ids = []} = (await servidor.remocoes()) || {};
    let feitos = 0;
    for (const id of ids) {
      try {
        await comandos.apagar(id);
      } catch (e) {
        if (!e.recusado) {
          log(`[rostos] o leitor não respondeu ao apagar o ID ${id} (${e.message}). Tento de novo depois.`);
          continue;
        }
        // Recusado: o número já não está no leitor. Pode tirar da fila.
      }
      await servidor.rostoRemovido(id);
      log(`[rostos] cadastro do ID ${id} apagado do leitor.`);
      feitos++;
    }
    return feitos;
  }

  /** Uma volta. Não roda duas ao mesmo tempo. */
  async function sincronizar() {
    if (ocupado || !comandos.conectados().length) return 0;
    ocupado = true;
    let feitos = 0;
    try {
      const {rostos = []} = (await servidor.rostos()) || {};
      for (const r of rostos) if (await enviarUm(r)) feitos++;
      feitos += await removerPendentes();
    } catch (e) {
      log('[rostos] não consegui buscar os rostos pendentes: ' + e.message);
    } finally {
      ocupado = false;
    }
    return feitos;
  }

  return {sincronizar};
}

module.exports = {criarSincronizador, semAcento};
