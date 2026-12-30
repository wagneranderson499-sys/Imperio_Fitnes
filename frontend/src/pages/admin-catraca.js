// Seção Catraca do painel: situação da ponte (o programa da recepção), acessos do dia e a
// importação dos IDs que a academia já usa no leitor facial.
import {api, list} from '../shared/api.js';
import {ask} from '../shared/ask.js';
import {toast} from '../shared/toast.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const $ = s => document.querySelector(s);
const hoje = () => new Date().toLocaleDateString('en-CA');

export const MOTIVOS = {
  LIBERADO: 'Liberado',
  NAO_CADASTRADO: 'ID não cadastrado',
  CONTA_INATIVA: 'Conta desativada',
  MENSALIDADE_VENCIDA: 'Mensalidade vencida',
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  PLANO_SUSPENSO: 'Plano suspenso',
  SEM_PLANO: 'Sem plano ativo',
  LIMITE_SEMANA: 'Limite de dias da semana',
  BLOQUEADO_LISTA: 'Barrado pela lista guardada',
  SEM_LISTA: 'Ponte sem lista e sem internet',
  SEM_LISTA_LIBERADO: 'Liberado sem conferir (sem internet)',
  PLANO_ANTIGO_VENCIDO: 'Plano do sistema antigo vencido'
};

let dia = hoje();
let dados = null;
let demo = false;

const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
const quando = iso => {
  if (!iso) return 'nunca';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'agora há pouco';
  if (s < 3600) return 'há ' + Math.round(s / 60) + ' min';
  return new Date(iso).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
};

export function catracaHtml(isDemo = false) {
  demo = isDemo;
  return `<div class="heading"><h1>Catraca</h1><p>Quem passa na catraca, a ligação com o computador da recepção e o número de cada aluno no leitor facial.</p></div>
<div class="card"><h2>Ligação com a catraca</h2><div id="gate-ponte"><p class="muted">Carregando…</p></div></div>
<div class="card"><h2>Acessos</h2><div class="gate-bar"><label>Dia <input type="date" id="gate-dia" value="${esc(dia)}" max="${hoje()}"></label><span id="gate-resumo" class="muted"></span></div><div id="gate-acessos"><p class="muted">Carregando…</p></div></div>
<div class="card"><h2>Alunos do sistema antigo</h2><p class="muted">Quem ainda tem plano pago no sistema antigo continua entrando com o rosto que já está no leitor, até a data de validade. Cole uma linha por aluno: o número que aparece no leitor, o nome e o último dia do plano pago, separados por ponto e vírgula. Exemplo: <code>8871;Ana Souza;15/01/2027</code>. Quando o aluno passar para o nosso sistema, ligue o número antigo à conta dele: o rosto antigo continua valendo e a catraca passa a olhar o plano novo.</p>
<textarea id="gate-antigos-linhas" rows="6" placeholder="8871;Ana Souza;15/01/2027&#10;2317;Bruno Lima;20/01/2027"></textarea>
<div class="gate-actions"><button type="button" class="btn" data-gate="antigos-conferir">Conferir lista</button></div><div id="gate-antigos-import"></div>
<div class="toolbar" style="margin-top:14px"><input id="gate-antigos-busca" placeholder="Buscar nome ou número" autocomplete="off"></div><div id="gate-antigos-lista"><p class="muted">Carregando…</p></div></div>
<div class="card"><h2>Importar IDs do leitor</h2><p class="muted">Cole uma linha por aluno, com o nome completo e o ID (a senha usada no leitor facial), separados por ponto e vírgula. Exemplo: <code>Ana Souza;482915</code>. Primeiro confira, depois aplique. O ID de um aluno também pode ser mudado em Gerenciar alunos, no Editar.</p>
<textarea id="gate-linhas" rows="6" placeholder="Ana Souza;482915&#10;Bruno Lima;730264"></textarea>
<div class="gate-actions"><button type="button" class="btn" data-gate="conferir">Conferir lista</button></div><div id="gate-import"></div></div>`;
}

function ponteHtml(p, semId) {
  const aviso = semId ? `<p class="muted">${semId} ${semId === 1 ? 'aluno ativo está' : 'alunos ativos estão'} sem ID da catraca. Sem ID, o aluno não é reconhecido.</p>` : '';
  if (!p) return `<p><span class="gate-dot off"></span><strong>Nenhum computador ligado.</strong></p><p class="muted">No dia da instalação, gere o código abaixo e coloque no programa da ponte, no computador da recepção.</p><button type="button" class="btn" data-gate="token">Gerar código da ponte</button>${aviso}`;
  return `<p><span class="gate-dot ${p.online ? 'on' : 'off'}"></span><strong>${p.online ? 'Catraca conectada' : 'Catraca sem contato'}</strong></p>
<p class="muted">Último contato: ${esc(quando(p.ultimoContatoEm))}${p.versao ? ' · versão ' + esc(p.versao) : ''}. ${p.online ? '' : 'Se o computador da recepção estiver ligado, confira se o programa da ponte está aberto e se tem internet.'}</p>
<div class="gate-actions"><button type="button" class="btn" data-gate="token">Gerar código novo</button><button type="button" class="btn danger" data-gate="desligar">Desligar ponte</button></div>${aviso}`;
}

function acessosHtml(lista) {
  if (!lista.length) return '<p class="muted">Nenhuma passagem nesse dia.</p>';
  return `<div class="gate-list">${lista.map(a => `<div class="item gate-row ${a.resultado === 'PERMITIDO' ? 'ok' : 'no'}"><div><strong>${esc(a.nome || 'ID ' + (a.idCatraca || '?'))}</strong><small>${hora(a.ocorridoEm)} · ${esc(MOTIVOS[a.motivo] || (a.resultado === 'PERMITIDO' ? 'Liberado' : 'Negado'))}${a.origem === 'CATRACA_OFFLINE' ? ' · sem internet' : ''}${a.origem === 'AJUSTE_ADMIN' ? ' · ajuste' : ''}</small></div><span class="pill ${a.resultado === 'PERMITIDO' ? 'ok' : 'no'}">${a.resultado === 'PERMITIDO' ? 'Entrou' : 'Barrado'}</span></div>`).join('')}</div>`;
}

export async function loadCatraca() {
  const box = $('#gate-ponte');
  if (!box) return;
  if (demo) {
    dados = {ponte: null, alunosSemId: 0, acessos: [], resumo: {liberados: 0, negados: 0, alunos: 0}};
  } else {
    try {
      dados = await api('/admin/catraca?dia=' + encodeURIComponent(dia));
    } catch (e) {
      box.innerHTML = `<p class="muted">Não consegui carregar: ${esc(e.message)}</p>`;
      $('#gate-acessos').innerHTML = '<p class="muted">Sem dados enquanto a ligação não carrega.</p>';
      return;
    }
  }
  box.innerHTML = ponteHtml(dados.ponte, Number(dados.alunosSemId || 0));
  const r = dados.resumo || {};
  const n = (v, um, varios) => `${Number(v || 0)} ${Number(v || 0) === 1 ? um : varios}`;
  $('#gate-resumo').textContent = `${n(r.liberados, 'entrada', 'entradas')} · ${n(r.alunos, 'aluno', 'alunos')} · ${n(r.negados, 'barrado', 'barrados')}`;
  $('#gate-acessos').innerHTML = acessosHtml(dados.acessos || []);
  loadAntigos();
}

function importHtml(res) {
  const ok = res.associados || [], prob = res.problemas || [];
  const mud = ok.filter(x => x.anterior !== x.idCatraca);
  let h = `<p><strong>${ok.length}</strong> ${ok.length === 1 ? 'aluno encontrado' : 'alunos encontrados'}${mud.length !== ok.length ? ` (${ok.length - mud.length} já estavam certos)` : ''}${prob.length ? ` · <strong>${prob.length}</strong> ${prob.length === 1 ? 'linha com problema' : 'linhas com problema'}` : ''}.</p>`;
  if (prob.length) h += `<div class="gate-list">${prob.map(p => `<div class="item gate-row no"><div><strong>Linha ${p.linha}: ${esc(p.texto)}</strong><small>${esc(p.motivo)}</small></div></div>`).join('')}</div>`;
  if (res.aplicado) h += '<p class="muted">IDs gravados.</p>';
  else if (mud.length) h += `<div class="gate-actions"><button type="button" class="btn primary" data-gate="aplicar">Gravar ${mud.length} ${mud.length === 1 ? 'ID' : 'IDs'}</button></div><p class="muted">As linhas com problema ficam de fora. Corrija o nome como está no cadastro e confira de novo.</p>`;
  return h;
}

async function importar(aplicar) {
  const linhas = $('#gate-linhas').value;
  if (!linhas.trim()) throw Error('Cole a lista antes de conferir.');
  const res = await api('/admin/catraca/importar', {method: 'POST', body: {linhas, aplicar}});
  $('#gate-import').innerHTML = importHtml(res);
  if (aplicar) {
    toast('IDs da catraca gravados.', 'ok');
    document.dispatchEvent(new CustomEvent('imperio:refresh'));
  }
}

// Alunos do sistema antigo: número no leitor, nome, validade e (quando passa para cá) a conta ligada.
let antigos = [], alunosLista = [], buscaAntigos = '';
const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const dataBr = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '';
function antigosHtml() {
  const q = semAcento(buscaAntigos).trim();
  const lista = antigos.filter(a => !q || semAcento(a.nome + ' ' + a.idCatraca + ' ' + (a.alunoNome || '')).includes(q));
  if (!antigos.length) return '<p class="muted">Nenhum aluno do sistema antigo cadastrado ainda.</p>';
  const vencidos = antigos.filter(a => !a.alunoId && String(a.validoAte) < hoje()).length;
  return `<p class="muted">${antigos.length} ${antigos.length === 1 ? 'aluno' : 'alunos'} · ${antigos.filter(a => a.alunoId).length} já ligados a uma conta · ${vencidos} com o plano antigo vencido.</p>
<datalist id="gate-alunos">${alunosLista.map(s => `<option value="${esc(s.nome)}"></option>`).join('')}</datalist>
<div class="tablewrap"><table><thead><tr><th>Número</th><th>Nome</th><th>Válido até</th><th>Conta neste sistema</th><th></th></tr></thead><tbody>${lista.slice(0, 200).map(a => `<tr data-num="${esc(a.idCatraca)}"><td data-label="Número">${esc(a.idCatraca)}</td><td data-label="Nome">${esc(a.nome)}</td><td data-label="Válido até"><input type="date" name="validoAte" value="${esc(String(a.validoAte).slice(0, 10))}"></td><td data-label="Conta"><input name="aluno" list="gate-alunos" placeholder="Ainda não passou" value="${esc(a.alunoNome || '')}"></td><td><button type="button" class="btn" data-gate="antigo-salvar" data-num="${esc(a.idCatraca)}">Salvar</button> <button type="button" class="btn danger" data-gate="antigo-excluir" data-num="${esc(a.idCatraca)}">Remover</button></td></tr>`).join('')}</tbody></table></div>${lista.length > 200 ? '<p class="muted">Mostrando os 200 primeiros. Use a busca para achar os outros.</p>' : ''}`;
}
async function loadAntigos() {
  const box = $('#gate-antigos-lista');
  if (!box) return;
  if (demo) { antigos = []; box.innerHTML = antigosHtml(); return; }
  try {
    const [r, alunos] = await Promise.all([api('/admin/catraca/antigos'), list('/admin/alunos')]);
    antigos = r.itens || [];
    alunosLista = alunos || [];
    box.innerHTML = antigosHtml();
  } catch (e) {
    box.innerHTML = `<p class="muted">Não consegui carregar: ${esc(e.message)}</p>`;
  }
}
function antigosImportHtml(res) {
  const ok = res.validos || [], prob = res.problemas || [];
  let h = `<p><strong>${ok.length}</strong> ${ok.length === 1 ? 'linha certa' : 'linhas certas'}${prob.length ? ` · <strong>${prob.length}</strong> ${prob.length === 1 ? 'linha com problema' : 'linhas com problema'}` : ''}.</p>`;
  if (prob.length) h += `<div class="gate-list">${prob.map(p => `<div class="item gate-row no"><div><strong>Linha ${p.linha}: ${esc(p.texto)}</strong><small>${esc(p.motivo)}</small></div></div>`).join('')}</div>`;
  if (res.aplicado) h += '<p class="muted">Lista gravada.</p>';
  else if (ok.length) h += `<div class="gate-actions"><button type="button" class="btn primary" data-gate="antigos-aplicar">Gravar ${ok.length} ${ok.length === 1 ? 'aluno' : 'alunos'}</button></div><p class="muted">Quem já estava na lista tem o nome e a validade atualizados. As linhas com problema ficam de fora.</p>`;
  return h;
}
async function importarAntigos(aplicar) {
  const linhas = $('#gate-antigos-linhas').value;
  if (!linhas.trim()) throw Error('Cole a lista antes de conferir.');
  const res = await api('/admin/catraca/antigos/importar', {method: 'POST', body: {linhas, aplicar}});
  $('#gate-antigos-import').innerHTML = antigosImportHtml(res);
  if (aplicar) { toast('Alunos do sistema antigo gravados.', 'ok'); await loadAntigos(); }
}
async function salvarAntigo(num) {
  const tr = document.querySelector(`tr[data-num="${CSS.escape(num)}"]`);
  const validoAte = tr.querySelector('[name=validoAte]').value;
  const nome = tr.querySelector('[name=aluno]').value.trim();
  if (!validoAte) throw Error('Informe a data de validade.');
  let alunoId = null;
  if (nome) {
    const achados = alunosLista.filter(s => semAcento(s.nome) === semAcento(nome));
    if (achados.length !== 1) throw Error(achados.length ? 'Tem mais de um aluno com esse nome. Confira o cadastro.' : 'Escolha a conta na lista que aparece ao digitar.');
    alunoId = achados[0].id;
  }
  await api('/admin/catraca/antigos/' + encodeURIComponent(num), {method: 'PUT', body: {validoAte, alunoId}});
  toast('Salvo.', 'ok');
  await loadAntigos();
}

async function gerarToken() {
  const existe = !!dados?.ponte;
  if (existe && !await ask('Gerar um código novo? O computador da recepção para de se comunicar até receber o código novo.', {ok: 'Gerar código'})) return;
  const {token} = await api('/admin/catraca/ponte', {method: 'POST'});
  $('#gate-ponte').innerHTML = `<p><strong>Código da ponte</strong></p><p class="muted">Copie agora e coloque no programa da ponte, no computador da recepção. Por segurança ele não aparece de novo. Se perder, é só gerar outro.</p><div class="gate-token"><code id="gate-token">${esc(token)}</code><button type="button" class="btn" data-gate="copiar">Copiar</button></div><div class="gate-actions"><button type="button" class="btn" data-gate="recarregar">Pronto</button></div>`;
}

document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-gate]');
  if (!b) return;
  const acao = b.dataset.gate;
  if (b.dataset.enviando) return;
  b.dataset.enviando = '1';
  b.disabled = true;
  try {
    if (demo && acao !== 'copiar' && acao !== 'recarregar') throw Error('Modo apresentação: nenhuma alteração real é gravada.');
    if (acao === 'antigos-conferir') await importarAntigos(false);
    if (acao === 'antigos-aplicar') await importarAntigos(true);
    if (acao === 'antigo-salvar') await salvarAntigo(b.dataset.num);
    if (acao === 'antigo-excluir' && await ask('Remover o número ' + b.dataset.num + ' da lista? A pessoa deixa de entrar com o rosto antigo.', {ok: 'Remover'})) {
      await api('/admin/catraca/antigos/' + encodeURIComponent(b.dataset.num), {method: 'DELETE'});
      toast('Removido.', 'ok');
      await loadAntigos();
    }
    if (acao === 'conferir') await importar(false);
    if (acao === 'aplicar') await importar(true);
    if (acao === 'token') await gerarToken();
    if (acao === 'copiar') {
      await navigator.clipboard?.writeText($('#gate-token').textContent);
      toast('Código copiado.', 'ok');
    }
    if (acao === 'recarregar') await loadCatraca();
    if (acao === 'desligar') {
      if (await ask('Desligar a ponte? A catraca para de consultar o sistema até um código novo ser gerado.', {ok: 'Desligar'})) {
        await api('/admin/catraca/ponte', {method: 'DELETE'});
        toast('Ponte desligada.', 'ok');
        await loadCatraca();
      }
    }
  } catch (e) {
    toast(e.message, 'erro');
  } finally {
    if (b.isConnected) {
      delete b.dataset.enviando;
      b.disabled = false;
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.id !== 'gate-dia') return;
  dia = e.target.value || hoje();
  loadCatraca();
});

document.addEventListener('input', e => {
  if (e.target.id !== 'gate-antigos-busca') return;
  buscaAntigos = e.target.value;
  const box = $('#gate-antigos-lista');
  if (box) box.innerHTML = antigosHtml();
});
