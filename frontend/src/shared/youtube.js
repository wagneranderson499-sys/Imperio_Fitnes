// Links do YouTube e o player que repete só um trecho do vídeo (painel e portal do aluno).
const HOSTS = /^(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com$/;
const ID = /^[\w-]{11}$/;

function parse(url) {
  try {
    return new URL(String(url || '').trim());
  } catch {
    return null;
  }
}

// Id do vídeo em qualquer formato de link (watch, shorts, embed, youtu.be). Vazio se não for YouTube.
export function ytId(url) {
  const u = parse(url);
  if (!u || !/^https?:$/.test(u.protocol)) return '';
  const host = u.hostname.toLowerCase();
  let id = '';
  if (host === 'youtu.be') id = u.pathname.split('/')[1] || '';
  else if (HOSTS.test(host)) {
    const [, first, second] = u.pathname.split('/');
    if (first === 'watch') id = u.searchParams.get('v') || '';
    else if (['shorts', 'embed', 'live', 'v'].includes(first)) id = second || '';
  }
  return ID.test(id) ? id : '';
}

// Começo marcado no próprio link (t=65, t=1m5s, start=30), em segundos.
export function ytStart(url) {
  const u = parse(url);
  if (!u || !ytId(url)) return null;
  const raw = u.searchParams.get('t') || u.searchParams.get('start') || (u.hash.match(/t=([^&]+)/) || [])[1];
  const m = String(raw || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!raw || !m || !m[0]) return null;
  return (Number(m[1]) || 0) * 3600 + (Number(m[2]) || 0) * 60 + (Number(m[3]) || 0);
}

// "1:05" -> 65. Vazio -> null. Texto inválido -> NaN.
export function toSeconds(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  if (!/^\d+(?::\d{1,2}){0,2}$/.test(s)) return NaN;
  const parts = s.split(':').map(Number);
  if (parts.slice(1).some(p => p >= 60)) return NaN;
  return parts.reduce((total, p) => total * 60 + p, 0);
}

// 65 -> "1:05"; 3723 -> "1:02:03"; null -> "".
export function fmtTime(sec) {
  if (sec == null || !Number.isFinite(Number(sec))) return '';
  const t = Math.max(0, Math.floor(Number(sec)));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export const watchUrl = id => `https://www.youtube.com/watch?v=${id}`;

let api = null;
// Carrega o player oficial do YouTube uma vez só.
export function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!api)
    api = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previous === 'function') previous();
        resolve(window.YT);
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        api = null;
        reject(new Error('Não consegui carregar o vídeo do YouTube. Confira a internet e tente de novo.'));
      };
      document.head.appendChild(script);
    });
  return api;
}

// Abre o vídeo dentro de `el` e repete só o trecho [start, end). Sem `end`, repete até o fim do vídeo.
export async function playSegment(el, {id, start = 0, end = null, autoplay = true} = {}) {
  const YT = await loadYouTubeApi();
  const holder = document.createElement('div');
  el.replaceChildren(holder);
  const from = Math.max(0, Number(start) || 0);
  const to = Number(end) > from ? Number(end) : null;
  return new Promise(resolve => {
    let timer = null;
    const player = new YT.Player(holder, {
      host: 'https://www.youtube-nocookie.com',
      videoId: id,
      width: '100%',
      height: '100%',
      playerVars: {autoplay: autoplay ? 1 : 0, start: from, ...(to ? {end: to} : {}), rel: 0, playsinline: 1},
      events: {
        onReady: () => {
          resolve(player);
          timer = setInterval(() => {
            const frame = player.getIframe?.();
            if (!frame || !frame.isConnected) return clearInterval(timer);
            if (to && player.getCurrentTime?.() >= to - 0.15) player.seekTo(from, true);
          }, 250);
        },
        onError: () => resolve(player),
        onStateChange: e => {
          if (e.data === YT.PlayerState.ENDED) {
            player.seekTo(from, true);
            player.playVideo();
          }
        },
      },
    });
  });
}
