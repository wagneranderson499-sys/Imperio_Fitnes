// Página Vendas: receita, descontos, formas de pagamento e o que entra nos próximos dias.
// O servidor só responde para a conta da dona da academia.
import './vendas.css';
import {api} from '../shared/api.js';

const app = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const money = n => Number(n || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
const curto = n => {const v = Number(n || 0); return v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + ' mil' : money(v).replace(',00', '');};
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const rotulo = ym => MESES[Number(ym.slice(5, 7)) - 1] + '/' + ym.slice(2, 4);
const nomeMes = ym => MESES_LONGOS[Number(ym.slice(5, 7)) - 1] + ' de ' + ym.slice(0, 4);
const data = iso => iso ? new Date(iso).toLocaleDateString('pt-BR') : '';

function barras(meses, chave, fmt) {
  const max = Math.max(1, ...meses.map(m => Number(m[chave] || 0)));
  return `<div class="bars">${meses.map(m => {const v = Number(m[chave] || 0); return `<div class="bar" title="${esc(nomeMes(m.mes) + ': ' + money(v))}"><span class="bar-v">${esc(v ? fmt(v) : '')}</span><span class="bar-f" style="height:${Math.max(v ? 2 : 0, Math.round(v / max * 100))}%"></span><span class="bar-l">${esc(rotulo(m.mes))}</span></div>`;}).join('')}</div>`;
}

function formas(m) {
  const itens = [['PIX', m.pix], ['Cartão', m.cartao], ['Dinheiro', m.dinheiro], ['Transferência', m.transferencia]];
  const total = itens.reduce((t, [, v]) => t + Number(v || 0), 0);
  if (!total) return '<p class="v-muted">Nenhum pagamento neste mês ainda.</p>';
  return `<div class="v-split">${itens.filter(([, v]) => Number(v) > 0).map(([n, v]) => {const p = Math.round(Number(v) / total * 100); return `<div class="v-split-row"><span>${esc(n)}</span><div class="v-track"><span style="width:${p}%"></span></div><strong>${money(v)}</strong><small>${p}%</small></div>`;}).join('')}</div>`;
}

function render(r) {
  const meses = r.meses || [];
  const atual = meses[meses.length - 1] || {}, antes = meses[meses.length - 2] || {};
  const rec = Number(atual.receita || 0), recAntes = Number(antes.receita || 0);
  const ticket = Number(atual.pagamentos) ? rec / Number(atual.pagamentos) : 0;
  const ano = meses.filter(m => m.mes.slice(0, 4) === (r.hoje || '').slice(0, 4)).reduce((t, m) => t + Number(m.receita || 0), 0);
  const online = Number(atual.online || 0);
  app.innerHTML = `<h1>Vendas</h1><p class="v-muted">Pagamentos confirmados neste sistema, pelo portal e na recepção. O que foi vendido no sistema antigo não aparece aqui.</p>
<div class="v-stats">
<div class="v-stat"><small>Receita em ${esc(nomeMes(atual.mes || r.hoje.slice(0, 7)))}</small><strong>${money(rec)}</strong><em>Até hoje · mês anterior inteiro: ${money(recAntes)}</em></div>
<div class="v-stat"><small>Pagamentos no mês</small><strong>${Number(atual.pagamentos || 0)}</strong><em>Ticket médio ${money(ticket)}</em></div>
<div class="v-stat"><small>A receber até 7 dias</small><strong>${money(r.aReceber?.total)}</strong><em>${Number(r.aReceber?.mensalidades || 0)} mensalidades em aberto</em></div>
<div class="v-stat"><small>Descontos no mês</small><strong>${money(atual.descontos)}</strong><em>Receita no ano: ${money(ano)}</em></div>
</div>
<section class="v-card"><h2>Receita por mês</h2>${barras(meses, 'receita', curto)}</section>
<div class="v-cols">
<section class="v-card"><h2>Formas de pagamento no mês</h2>${formas(atual)}${rec ? `<p class="v-muted">Online (Mercado Pago): <strong>${money(online)}</strong> · Recepção: <strong>${money(rec - online)}</strong></p>` : ''}</section>
<section class="v-card"><h2>Descontos dados</h2>${(r.descontosRecentes || []).length ? `<div class="v-list">${r.descontosRecentes.map(d => `<div class="v-item"><div><strong>${esc(d.nome || d.descontoMotivo || 'Desconto')}</strong><small>${d.nome ? esc(d.descontoMotivo || 'Desconto') + ' · ' : ''}${esc(data(d.descontoEm))}${d.dadoPor ? ' · por ' + esc(d.dadoPor) : ''}</small></div><span>− ${money(d.desconto)}</span></div>`).join('')}</div>` : '<p class="v-muted">Nenhum desconto dado ainda.</p>'}</section>
</div>
<section class="v-card"><h2>Mês a mês</h2><div class="v-table"><table><thead><tr><th>Mês</th><th>Receita</th><th>Pagamentos</th><th>PIX</th><th>Cartão</th><th>Dinheiro</th><th>Descontos</th></tr></thead><tbody>${[...meses].slice(Math.max(0, meses.findIndex(m => Number(m.receita) > 0 || Number(m.pagamentos) > 0))).reverse().map(m => `<tr><td>${esc(nomeMes(m.mes))}</td><td><strong>${money(m.receita)}</strong></td><td>${Number(m.pagamentos)}</td><td>${money(m.pix)}</td><td>${money(m.cartao)}</td><td>${money(m.dinheiro)}</td><td>${money(m.descontos)}</td></tr>`).join('')}</tbody></table></div></section>`;
}

// Link do celular da dona: a chave fica depois do # no endereço (não vai para o servidor no
// endereço, só no cabeçalho da consulta). Sem chave, a página usa o login do painel.
const chave = new URLSearchParams(location.hash.slice(1)).get('chave');
if (chave) document.querySelector('.v-back')?.remove();

async function porLink() {
  const r = await fetch('/api/public/vendas', {headers: {'X-Vendas-Chave': chave}, cache: 'no-store'});
  if (r.status === 401) throw Object.assign(new Error('Este link de vendas foi desativado. Peça um link novo.'), {status: 'link'});
  if (!r.ok) throw new Error('Não consegui carregar as vendas agora. Tente de novo em instantes.');
  return r.json();
}

(async () => {
  try {
    render(chave ? await porLink() : await api('/admin/vendas/resumo?meses=12'));
  } catch (e) {
    if (e.status === 401) { location.href = '/admin-home.html'; return; }
    app.innerHTML = `<h1>Vendas</h1><p class="v-muted">${esc(e.status === 403 ? 'Esta página é só da dona da academia. Entre com a conta da Luciana para ver as vendas.' : e.message)}</p>`;
  }
})();
