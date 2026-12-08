// Avisos rápidos no canto da tela: deu certo (ok), deu errado (erro) ou aguarde (info).
// Fica numa camada "popover" quando o navegador permite, para aparecer até por cima de janelas abertas.
let box = null;
const CORES = {ok: ['#1a7f37', '#dafbe1', '#a6dbb3'], erro: ['#a32935', '#ffebe9', '#f0b4b9'], info: ['#5c4400', '#fff6d6', '#f2d47c']};

function container() {
  if (!box || !box.isConnected) {
    box = document.createElement('div');
    box.className = 'app-toasts';
    box.setAttribute('aria-live', 'polite');
    Object.assign(box.style, {position: 'fixed', inset: 'auto 16px 16px auto', margin: '0', padding: '0', border: '0', background: 'transparent', overflow: 'visible', zIndex: '2147483000', display: 'grid', gap: '8px', width: 'min(420px, calc(100vw - 32px))'});
    if ('popover' in HTMLElement.prototype) box.popover = 'manual';
    document.body.appendChild(box);
  }
  // Mostra de novo para ficar por cima de qualquer janela aberta depois.
  if (box.popover) {
    try {
      if (box.matches(':popover-open')) box.hidePopover();
      box.showPopover();
    } catch {}
  }
  return box;
}

export function toast(message, kind = 'ok', ms = 6000) {
  const [cor, fundo, borda] = CORES[kind] || CORES.ok;
  const el = document.createElement('div');
  el.className = 'app-toast app-toast-' + kind;
  el.setAttribute('role', kind === 'erro' ? 'alert' : 'status');
  Object.assign(el.style, {display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '12px 14px', borderRadius: '12px', border: '1px solid ' + borda, background: fundo, color: cor, font: '600 14px/1.45 system-ui, sans-serif', boxShadow: '0 10px 30px rgba(0,0,0,.22)'});
  const texto = document.createElement('span');
  texto.textContent = message;
  texto.style.flex = '1';
  const fechar = document.createElement('button');
  fechar.type = 'button';
  fechar.textContent = '×';
  fechar.setAttribute('aria-label', 'Fechar aviso');
  Object.assign(fechar.style, {border: '0', background: 'transparent', color: cor, font: '700 18px/1 system-ui', cursor: 'pointer', padding: '0 2px'});
  const sair = () => {
    el.remove();
    if (box && !box.children.length && box.popover) {
      try {
        box.hidePopover();
      } catch {}
    }
  };
  fechar.addEventListener('click', sair);
  el.append(texto, fechar);
  container().appendChild(el);
  if (ms) setTimeout(sair, ms);
  return {close: sair};
}

// Servidor do plano grátis do Render dorme: se a resposta demorar, avisa e tira o aviso quando chegar.
let esperando = 0, aviso = null, timer = null;
export function slowStart() {
  esperando++;
  if (!timer && !aviso)
    timer = setTimeout(() => {
      timer = null;
      if (esperando) aviso = toast('O servidor está acordando. Isso pode levar até 2 minutos; não feche a página.', 'info', 0);
    }, 4000);
}
export function slowEnd() {
  esperando = Math.max(0, esperando - 1);
  if (esperando) return;
  clearTimeout(timer);
  timer = null;
  aviso?.close();
  aviso = null;
}
