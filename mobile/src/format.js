// Formatos e regras de tela iguais às do portal do aluno no site.

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DAY_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export function money(x) {
  const n = Number(x || 0);
  const [int, dec] = n.toFixed(2).split('.');
  return 'R$ ' + int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dec;
}

export function dayMonth(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[3] + '/' + m[2] : '';
}

export function fullDate(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}

/** Data e hora de um instante (ISO), no fuso do aparelho: dd/mm. */
export function fmtDay(t) {
  const d = new Date(t);
  if (isNaN(d)) return '';
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
}

export function monthOf(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})/);
  return m ? MESES[+m[2] - 1] : '';
}

export const capitalize = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const shortPlan = n => String(n || '').replace(/^plano\s+mensal\s+/i, '');
export const periodLabel = v => ({ MENSAL: '/mês', TRIMESTRAL: '/trimestre', ANUAL: '/ano' }[v] || '');

export function todayIso(planInfo) {
  if (planInfo?.hoje) return planInfo.hoje;
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export const fmtKg = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' kg';

export const norm = x => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const initials = name => String(name || 'A').split(' ').filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();

/**
 * Situação do mês de treino (mensalidade paga adiantada). O vencimento é o último dia de treino;
 * depois dele o app fica aberto só para renovar até o prazo (vencimento + 5 dias) e então fecha.
 */
export function planState(info) {
  const b = info?.mensalidade;
  const prazo = fullDate(info?.prazo);
  const venc = fullDate(b?.vencimento);
  const left = info?.prazo ? Math.max(0, Math.round((new Date(info.prazo + 'T12:00:00') - new Date(todayIso(info) + 'T12:00:00')) / 864e5)) : 0;
  switch (info?.situacao) {
    case 'AGUARDANDO_PAGAMENTO':
      return { label: 'Aguardando pagamento', tone: 'warn', msg: 'Pague a primeira mensalidade para começar o seu mês de treino. O app fica aberto até ' + prazo + '; depois disso, ele fecha até o pagamento.' };
    case 'VENCE_HOJE':
      return { label: 'Último dia', tone: 'warn', msg: 'Hoje é o último dia do seu mês de treino. Renove a mensalidade para continuar treinando a partir de amanhã.' };
    case 'VENCIDA':
      return { label: 'Mês de treino acabou', tone: 'bad', msg: 'Seu mês de treino acabou em ' + venc + '. O app fica aberto até ' + prazo + ' para você renovar' + (left ? ' (' + (left === 1 ? 'falta 1 dia' : 'faltam ' + left + ' dias') + ')' : '') + '; depois disso, ele fecha até o pagamento. O novo mês começa no dia em que você pagar.' };
    case 'BLOQUEADO':
      return { label: 'Acesso fechado', tone: 'bad', msg: 'Seu mês de treino acabou em ' + venc + '. Pague a mensalidade para voltar a usar o app e a treinar. O novo mês começa no dia do pagamento.' };
    case 'SUSPENSO':
      return { label: 'Plano suspenso', tone: 'bad', msg: 'Seu plano está suspenso pela academia. Fale com a recepção.' };
    case 'EM_DIA':
      return { label: 'Em dia', tone: 'ok', msg: b ? 'Seu mês de treino vai até ' + venc + '. Pagando antes, você não perde nenhum dia: o próximo mês continua contando a partir dessa data.' : 'Tudo certo com a sua mensalidade.' };
    default:
      return null;
  }
}

export const PAYABLE = ['AGUARDANDO_PAGAMENTO', 'VENCE_HOJE', 'VENCIDA', 'BLOQUEADO'];

/** Situação de uma mensalidade no histórico. */
export function billStatus(b, today) {
  const formas = { PIX: 'PIX', CARTAO: 'cartão', DINHEIRO: 'dinheiro', TRANSFERENCIA: 'transferência' };
  if (b.status === 'PAGA') return { tone: 'ok', text: 'Paga' + (b.pagoEm ? ' em ' + fmtDay(b.pagoEm) : '') + (b.forma ? ' no ' + (formas[b.forma] || b.forma) : '') };
  if (b.status === 'CANCELADA') return { tone: 'muted', text: 'Cancelada' };
  if (b.vencimento < today) return { tone: 'bad', text: 'Vencida em ' + dayMonth(b.vencimento) };
  return { tone: 'warn', text: 'Próxima, vence ' + dayMonth(b.vencimento) };
}

// ---------- Treinos ----------
export function orderedEx(w) {
  return (w?.exercicios || []).slice().sort((a, b) => String(a.diaTreino).localeCompare(String(b.diaTreino)) || a.ordem - b.ordem);
}

export function sheetDays(w) {
  const list = orderedEx(w);
  return { list, days: [...new Set(list.map(e => e.diaTreino))] };
}

/** O treino atual é a ficha da academia escolhida ou atribuída por último. */
export function officialSheet(sheets) {
  const off = (sheets || []).filter(w => w.origem !== 'ALUNO' && w.status === 'APROVADO');
  return off.sort((a, b) => String(b.criadaEm || '').localeCompare(String(a.criadaEm || '')))[0] || null;
}

/** Próximo dia de treino (A, B, C...) depois do último concluído. */
export function currentDay(w, days, weekInfo, lastLocal) {
  const r = (weekInfo?.realizados || []).filter(x => x.fichaId === w.id).pop();
  const last = r ? r.diaTreino : lastLocal;
  const i = days.indexOf(last);
  return days[i < 0 ? 0 : (i + 1) % days.length];
}

export function nextTrainingDay(info) {
  const days = info.diasTreino || [];
  for (let i = 1; i <= 7; i++) {
    const wd = (info.diaSemanaHoje + i) % 7;
    if (days.includes(wd)) return DAY_LONG[wd];
  }
  return '';
}

export const safeVideo = u => (/^https:\/\/\S+$/.test(u || '') ? u : '');

export function ytId(url) {
  const m = String(url || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : '';
}

const segundo = v => (Number.isInteger(v) && v >= 0 ? v : null);

/**
 * Dados de um exercício da ficha, completados pela biblioteca. As fotos podem ser da academia
 * (guardadas no servidor, pedem login) ou do site (/img/exercicios/...).
 */
export function exInfo(e, exercises = []) {
  const ex = exercises.find(x => x.id === e.exercicioId) || {};
  const pick = (a, b) => (a !== undefined && a !== null && a !== '' ? a : b);
  const media = (id, url) => {
    if (/^[0-9a-f-]{36}$/i.test(id || '')) return { kind: 'midia', id };
    if (/^https:\/\/[^\s"'<>]+$/.test(url || '')) return { kind: 'url', url };
    if (/^\/img\/[^\s"'<>]+$/.test(url || '')) return { kind: 'site', path: url };
    return null;
  };
  return {
    nome: pick(e.nome, ex.nome) || 'Exercício',
    grupo: pick(e.grupoMuscular, ex.grupoMuscular) || '',
    instr: pick(e.instrucoes, ex.instrucoes) || '',
    video: safeVideo(pick(e.videoUrl, ex.videoUrl)),
    img: media(pick(e.midiaId, ex.midiaId), pick(e.imagemUrl, ex.imagemUrl)),
    img2: media(pick(e.midiaFimId, ex.midiaFimId), pick(e.imagemFimUrl, ex.imagemFimUrl)),
    vi: segundo(pick(e.videoInicio, ex.videoInicio)),
  };
}

export function matchScore(o, q) {
  if (!q) return 0;
  const n = norm(o.nome), g = norm(o.grupo);
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.every(t => n.includes(t) || g.includes(t))) return -1;
  return n.startsWith(q) ? 0 : n.split(/\s+/).some(t => t.startsWith(words[0])) ? 1 : n.includes(q) ? 2 : 3;
}

/** Exercícios que o aluno pode registrar carga: os da ficha atual primeiro. */
export function loadOptions(sheets) {
  const w = officialSheet(sheets);
  const seen = new Map();
  const ordered = [...(w ? [w] : []), ...(sheets || []).filter(x => x !== w && x.status === 'APROVADO')];
  for (const sh of ordered)
    for (const e of sh.exercicios || [])
      if (!seen.has(e.exercicioId)) seen.set(e.exercicioId, { id: e.id, exId: e.exercicioId, nome: e.nome || 'Exercício', grupo: e.grupoMuscular || '', dia: sh === w ? e.diaTreino : '' });
  return [...seen.values()];
}

/** Histórico de cargas agrupado por exercício, do registro mais novo para o mais antigo. */
export function loadHistory(sheets, loads) {
  const byFe = new Map();
  for (const sh of sheets || []) for (const e of sh.exercicios || []) byFe.set(e.id, { exId: e.exercicioId, nome: e.nome || 'Exercício', grupo: e.grupoMuscular || '' });
  const byEx = new Map();
  for (const l of loads || []) {
    const f = byFe.get(l.fichaExercicioId);
    if (!f) continue;
    if (!byEx.has(f.exId)) byEx.set(f.exId, { nome: f.nome, grupo: f.grupo, list: [] });
    byEx.get(f.exId).list.push(l);
  }
  for (const v of byEx.values()) v.list.sort((a, b) => String(b.registradoEm).localeCompare(String(a.registradoEm)));
  return byEx;
}

/** Validação da troca de senha, a mesma do portal. Devolve a mensagem de erro ou null. */
export function passwordChangeError(atual, nova, conf) {
  if (!atual) return 'Digite a sua senha atual.';
  if (nova.length < 6 || nova.length > 64) return 'A senha nova precisa ter de 6 a 64 caracteres.';
  if (nova !== conf) return 'As duas senhas novas não são iguais.';
  if (nova === atual) return 'A senha nova precisa ser diferente da atual.';
  return null;
}

/** Celular só com números (e o + do DDI), como o servidor aceita. */
export const cleanPhone = v => String(v || '').replace(/[^0-9+]/g, '');

/** dd/mm/aaaa digitado -> aaaa-mm-dd, ou null se a data não existe. */
export function parseBrDate(text) {
  const m = String(text || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const iso = m[3] + '-' + m[2] + '-' + m[1];
  const d = new Date(iso + 'T12:00:00');
  if (isNaN(d) || d.getDate() !== +m[1] || d.getMonth() + 1 !== +m[2]) return null;
  return iso;
}

/** Máscara de data enquanto digita: 01012000 -> 01/01/2000. */
export function maskDate(text) {
  const d = String(text || '').replace(/\D/g, '').slice(0, 8);
  return d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
}
