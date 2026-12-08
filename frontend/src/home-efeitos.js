// Efeitos da Home pública: menu que encolhe, luz nos planos, botão magnético, entrada dos cartões e voltar ao topo.
import {voltarAoTopo, surgir, botaoMagnetico, holofote, menuQueEncolhe} from './shared/efeitos.js';

menuQueEncolhe(document.querySelector('.topbar'));
voltarAoTopo({depois: 700});
botaoMagnetico(document.getElementById('heroButton'));
holofote(document.getElementById('plans'), '.plan');

// Planos, fotos e diferenciais chegam depois dos dados; animam só na primeira vez que aparecem.
function aoMontar(id, seletor) {
  const area = document.getElementById(id);
  if (!area) return;
  const aplicar = () => {
    const itens = area.querySelectorAll(seletor);
    if (!itens.length) return false;
    surgir(itens);
    return true;
  };
  if (aplicar()) return;
  const obs = new MutationObserver(() => { if (aplicar()) obs.disconnect(); });
  obs.observe(area, {childList: true});
}
aoMontar('plans', '.plan');
aoMontar('gallery', '.gallery-item');
aoMontar('features', ':scope > *');
