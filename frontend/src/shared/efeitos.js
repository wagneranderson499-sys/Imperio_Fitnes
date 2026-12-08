// Efeitos visuais leves, usados na Home, no login, no portal e no admin.
// Os que dependem do mouse só ligam em computador; nenhum liga para quem pediu menos movimento.

export const menosMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const temMouse = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

let estiloPronto = false;
function estiloBase() {
  if (estiloPronto) return;
  estiloPronto = true;
  const s = document.createElement('style');
  s.id = 'efeitos-base';
  s.textContent = `
.voltar-topo{position:fixed;right:var(--vt-direita,22px);bottom:var(--vt-baixo,22px);z-index:60;width:46px;height:46px;border-radius:50%;
 border:1px solid var(--vt-borda,#ffc21a66);background:var(--vt-fundo,#151517e6);color:var(--vt-cor,#ffc21a);display:grid;place-items:center;
 box-shadow:0 10px 28px #0006;backdrop-filter:blur(8px);cursor:pointer;opacity:0;transform:translateY(14px) scale(.9);pointer-events:none;
 transition:opacity .25s,transform .25s,background .2s}
.voltar-topo.visivel{opacity:1;transform:none;pointer-events:auto}
.voltar-topo:hover{background:var(--vt-fundo-hover,#232326)}
.voltar-topo:active{transform:scale(.92)}
.voltar-topo:focus-visible{outline:2px solid var(--vt-cor,#ffc21a);outline-offset:3px}
.surgir{opacity:0;transform:translateY(22px);transition:opacity .6s ease,transform .6s ease;transition-delay:var(--atraso,0ms)}
.surgir.surgiu{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.voltar-topo{transition:none}.surgir{opacity:1;transform:none;transition:none}}`;
  document.head.appendChild(s);
}

/** Botão redondo que aparece depois de rolar e volta suavemente ao topo. */
export function voltarAoTopo({depois = 600} = {}) {
  estiloBase();
  if (document.querySelector('.voltar-topo')) return document.querySelector('.voltar-topo');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'voltar-topo';
  b.setAttribute('aria-label', 'Voltar ao topo');
  b.title = 'Voltar ao topo';
  b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  b.addEventListener('click', () => window.scrollTo({top: 0, behavior: menosMovimento() ? 'auto' : 'smooth'}));
  document.body.appendChild(b);
  let pendente = false;
  const conferir = () => { pendente = false; b.classList.toggle('visivel', window.scrollY > depois); };
  window.addEventListener('scroll', () => { if (!pendente) { pendente = true; requestAnimationFrame(conferir); } }, {passive: true});
  conferir();
  return b;
}

/** Elementos aparecem subindo de leve quando entram na tela, um depois do outro. */
export function surgir(elementos, {intervalo = 70} = {}) {
  estiloBase();
  const lista = [...elementos].filter(e => !e.classList.contains('surgir'));
  if (!lista.length) return;
  if (menosMovimento() || !('IntersectionObserver' in window)) return;
  lista.forEach((e, i) => { e.style.setProperty('--atraso', Math.min(i, 6) * intervalo + 'ms'); e.classList.add('surgir'); });
  const obs = new IntersectionObserver(entradas => entradas.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('surgiu'); obs.unobserve(en.target); }
  }), {threshold: .08});
  lista.forEach(e => obs.observe(e));
  // Garantia: nada fica invisível se o observador não disparar (aba em segundo plano, impressão).
  setTimeout(() => lista.forEach(e => e.classList.add('surgiu')), 2500);
}

/** Botão puxado de leve na direção do mouse quando ele chega perto; volta ao lugar quando sai. */
export function botaoMagnetico(el, {forca = .3, raio = 110} = {}) {
  if (!el || !temMouse() || menosMovimento()) return;
  el.style.transition = (el.style.transition ? el.style.transition + ',' : '') + 'transform .25s ease-out';
  let quadro = 0;
  window.addEventListener('pointermove', ev => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
      const perto = Math.hypot(dx, dy) < raio + Math.max(r.width, r.height) / 2;
      el.style.transform = perto ? `translate(${(dx * forca).toFixed(1)}px, ${(dy * forca).toFixed(1)}px)` : '';
    });
  }, {passive: true});
}

/** Luz que segue o mouse dentro de uma área e acende a borda dos cartões perto dele. */
export function holofote(area, seletor) {
  if (!area || !temMouse() || menosMovimento()) return;
  area.classList.add('com-holofote');
  let quadro = 0;
  const mover = ev => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => area.querySelectorAll(seletor).forEach(c => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (ev.clientX - r.left).toFixed(0) + 'px');
      c.style.setProperty('--my', (ev.clientY - r.top).toFixed(0) + 'px');
    }));
  };
  area.addEventListener('pointermove', mover, {passive: true});
  area.addEventListener('pointerleave', () => area.querySelectorAll(seletor).forEach(c => {
    c.style.setProperty('--mx', '-999px');
    c.style.setProperty('--my', '-999px');
  }));
}

/** Menu do topo diminui e fica translúcido depois de rolar um pouco. */
export function menuQueEncolhe(el, {limite = 24, classe = 'encolhido'} = {}) {
  if (!el) return;
  let pendente = false;
  const conferir = () => { pendente = false; el.classList.toggle(classe, window.scrollY > limite); };
  window.addEventListener('scroll', () => { if (!pendente) { pendente = true; requestAnimationFrame(conferir); } }, {passive: true});
  conferir();
}
