// Confirmação feita na própria página. O navegador do app do Claude (e alguns navegadores de celular)
// responde "não" ao confirm() nativo sem mostrar nada, e aí os botões pareciam não funcionar.
// É um <dialog> aberto com showModal(), então aparece por cima de outro modal que já esteja aberto.
export function ask(message, {ok = 'Confirmar', cancel = 'Voltar'} = {}) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'ask-dialog';
    d.setAttribute('aria-label', 'Confirmação');
    Object.assign(d.style, {border: '0', borderRadius: '14px', padding: '20px', width: 'min(420px, calc(100% - 32px))', background: '#fff', color: '#182333', font: 'inherit', boxShadow: '0 16px 40px rgba(0,0,0,.35)'});
    d.innerHTML = '<p class="ask-text" style="margin:0 0 18px;font-size:15px;line-height:1.5;white-space:pre-line"></p>'
      + '<div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">'
      + '<button type="button" class="ask-cancel" style="min-height:42px;padding:0 16px;border-radius:9px;border:1px solid #cbd1d9;background:#fff;color:#182333;font:inherit;font-weight:600;cursor:pointer"></button>'
      + '<button type="button" class="ask-ok" style="min-height:42px;padding:0 16px;border-radius:9px;border:0;background:#ffc21a;color:#14120a;font:inherit;font-weight:700;cursor:pointer"></button></div>';
    d.querySelector('.ask-text').textContent = message;
    d.querySelector('.ask-cancel').textContent = cancel;
    d.querySelector('.ask-ok').textContent = ok;
    const done = value => {
      if (d.open) d.close();
      d.remove();
      resolve(value);
    };
    d.querySelector('.ask-ok').addEventListener('click', () => done(true));
    d.querySelector('.ask-cancel').addEventListener('click', () => done(false));
    d.addEventListener('cancel', e => {
      e.preventDefault();
      done(false);
    });
    document.body.appendChild(d);
    d.showModal();
    d.querySelector('.ask-ok').focus();
  });
}
