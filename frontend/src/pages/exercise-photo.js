// Editor de foto do exercício: encaixa a foto num quadro 16:10 (1280x800) sem esticar,
// com zoom, arrastar, girar e endireitar, e devolve um JPEG pronto para enviar.
const W = 1280, H = 800, MAX_SRC = 2560;
const ERRO = 'Não consegui abrir essa foto. Use JPG, PNG ou WEBP. No iPhone, escolha a foto pelo navegador do próprio celular.';

// O navegador já aplica a orientação da foto do celular (EXIF) ao abrir pelo <img>.
async function loadPhoto(file) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error(ERRO);
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(ERRO);
  }
  // Foto muito grande pesa para arrastar no celular: trabalha com uma cópia de até 2560 px.
  const scale = Math.min(1, MAX_SRC / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c;
}

// Tamanho da foto depois de girar em passos de 90°.
const turned = (src, rot) => (rot % 180 ? [src.height, src.width] : [src.width, src.height]);

// Fundo das sobras: a própria foto cobrindo o quadro, reduzida a 32x20 (fica desfocada ao ampliar).
function blurSource(src, rot) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 20;
  const g = c.getContext('2d');
  const [ew, eh] = turned(src, rot);
  const s = Math.max(32 / ew, 20 / eh);
  g.translate(16, 10);
  g.rotate((rot * Math.PI) / 180);
  g.drawImage(src, (-src.width * s) / 2, (-src.height * s) / 2, src.width * s, src.height * s);
  return c;
}

function draw(ctx, src, st) {
  ctx.save();
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(st.blur, 0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(0, 0, W, H);
  const [ew, eh] = turned(src, st.rot);
  const s = Math.min(W / ew, H / eh) * st.zoom; // zoom 1 = foto inteira no quadro
  ctx.translate(W / 2 + st.x, H / 2 + st.y);
  ctx.rotate(((st.rot + st.tilt) * Math.PI) / 180);
  ctx.drawImage(src, (-src.width * s) / 2, (-src.height * s) / 2, src.width * s, src.height * s);
  ctx.restore();
}

/**
 * Mostra o editor dentro de `container`. Resolve com o JPEG 1280x800 em "Usar esta foto",
 * com null em "Cancelar", e rejeita se o navegador não conseguir abrir o arquivo.
 */
export async function editPhoto(container, file) {
  const src = await loadPhoto(file);
  container.innerHTML = `<div class="photo-editor">
    <canvas class="photo-canvas" width="${W}" height="${H}" aria-label="Prévia da foto. Arraste para enquadrar."></canvas>
    <div class="photo-tools">
      <label>Zoom<input type="range" data-ed="zoom" min="1" max="4" step="0.01" value="1"></label>
      <label>Endireitar<input type="range" data-ed="tilt" min="-15" max="15" step="0.5" value="0"></label>
      <button type="button" class="btn" data-ed="rotate">Girar</button>
      <button type="button" class="btn" data-ed="reset">Recomeçar</button>
    </div>
    <p class="muted">Arraste a foto para enquadrar. O que sobrar no quadro fica com um fundo desfocado da própria foto.</p>
    <div class="actions"><button type="button" class="btn" data-ed="cancel">Cancelar</button><button type="button" class="btn primary" data-ed="apply">Usar esta foto</button></div>
  </div>`;
  const canvas = container.querySelector('canvas'), ctx = canvas.getContext('2d');
  const zoom = container.querySelector('[data-ed="zoom"]'), tilt = container.querySelector('[data-ed="tilt"]');
  const st = {rot: 0, tilt: 0, zoom: 1, x: 0, y: 0, blur: blurSource(src, 0)};
  const paint = () => draw(ctx, src, st);
  const clamp = () => {
    st.x = Math.max(-W / 2, Math.min(W / 2, st.x));
    st.y = Math.max(-H / 2, Math.min(H / 2, st.y));
  };
  paint();

  zoom.addEventListener('input', () => {
    st.zoom = Number(zoom.value);
    paint();
  });
  tilt.addEventListener('input', () => {
    st.tilt = Number(tilt.value);
    paint();
  });
  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      st.zoom = Math.max(1, Math.min(4, st.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06)));
      zoom.value = String(st.zoom);
      paint();
    },
    {passive: false},
  );
  let drag = null;
  canvas.addEventListener('pointerdown', e => {
    drag = {x: e.clientX, y: e.clientY, k: W / canvas.clientWidth};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    st.x += (e.clientX - drag.x) * drag.k;
    st.y += (e.clientY - drag.y) * drag.k;
    drag.x = e.clientX;
    drag.y = e.clientY;
    clamp();
    paint();
  });
  const stop = () => (drag = null);
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  return new Promise(resolve => {
    container.querySelector('.photo-tools').addEventListener('click', e => {
      const b = e.target.closest('[data-ed]');
      if (b?.dataset.ed === 'rotate') {
        st.rot = (st.rot + 90) % 360;
        st.blur = blurSource(src, st.rot);
        st.x = st.y = 0;
      } else if (b?.dataset.ed === 'reset') {
        Object.assign(st, {rot: 0, tilt: 0, zoom: 1, x: 0, y: 0, blur: blurSource(src, 0)});
        zoom.value = '1';
        tilt.value = '0';
      } else return;
      paint();
    });
    const finish = value => {
      container.replaceChildren();
      resolve(value);
    };
    container.querySelector('[data-ed="cancel"]').addEventListener('click', () => finish(null));
    container.querySelector('[data-ed="apply"]').addEventListener('click', () => {
      paint();
      canvas.toBlob(blob => finish(blob), 'image/jpeg', 0.85);
    });
  });
}
