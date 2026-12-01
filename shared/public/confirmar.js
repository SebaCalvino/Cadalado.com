// Confirmación con el estilo del sitio (en vez del cartel gris del navegador).
//   if (await confirmar({ titulo: '¿Reiniciar?', texto: '…', si: 'Reiniciar', peligro: true })) …
// Se puede mostrar adentro de otro panel (dentro: elemento) o sobre toda la pantalla.
const CSS = `
.cf-capa{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:16px;background:rgba(8,10,8,.62);backdrop-filter:blur(6px);animation:cf-a .15s}
.cf-capa.dentro{position:absolute;border-radius:inherit;z-index:20}
.cf-caja{width:min(420px,100%);padding:22px 22px 18px;border-radius:18px;background:#191c17;border:1px solid #3a4234;box-shadow:0 30px 90px #000b;color:#f4f1ea;font-family:Barlow,system-ui,sans-serif;text-align:center;animation:cf-s .25s cubic-bezier(.2,1.2,.35,1)}
.cf-ic{width:58px;height:58px;margin:0 auto 12px;border-radius:16px;display:grid;place-items:center;background:color-mix(in srgb,var(--cf) 18%,#20241d);color:var(--cf)}
.cf-ic svg{width:30px;height:30px}
.cf-caja h3{margin:0 0 6px;font:900 30px/1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.cf-caja p{margin:0 0 18px;color:#c8ccbd;font-size:15px;line-height:1.35}
.cf-bts{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cf-bts button{padding:12px 14px;border-radius:12px;border:1px solid #4a5143;background:none;color:#f4f1ea;font:800 17px 'Barlow Condensed',sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}
.cf-bts button:hover{border-color:#8f9b89}
.cf-bts .cf-si{background:var(--cf);border-color:var(--cf);color:#141413}
.cf-bts .cf-si:hover{filter:brightness(1.08)}
@keyframes cf-a{from{opacity:0}}@keyframes cf-s{from{opacity:0;transform:translateY(14px) scale(.96)}}
`;
const IC = {
  peligro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.01"/></svg>',
  pregunta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.3-2.7 4M12 17.5v.01"/></svg>',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function confirmar({ titulo = '¿Seguro?', texto = '', si = 'Sí', no = 'Cancelar', peligro = false, icono = null, dentro = null } = {}) {
  if (!document.getElementById('cf-estilos')) { const st = document.createElement('style'); st.id = 'cf-estilos'; st.textContent = CSS; document.head.append(st); }
  return new Promise((ok) => {
    const capa = document.createElement('div');
    capa.className = 'cf-capa' + (dentro ? ' dentro' : '');
    capa.style.setProperty('--cf', peligro ? '#ff6b5a' : '#c5f04a');
    capa.innerHTML = `<div class="cf-caja" role="alertdialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="cf-ic">${icono || (peligro ? IC.peligro : IC.pregunta)}</div><h3>${esc(titulo)}</h3>${texto ? `<p>${esc(texto)}</p>` : ''}
      <div class="cf-bts"><button type="button" data-no>${esc(no)}</button><button type="button" class="cf-si" data-si>${esc(si)}</button></div></div>`;
    const fin = (v) => { removeEventListener('keydown', tecla, true); capa.remove(); ok(v); };
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fin(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); fin(true); }
    };
    capa.addEventListener('click', (e) => { if (e.target.closest('[data-si]')) fin(true); else if (e.target === capa || e.target.closest('[data-no]')) fin(false); });
    addEventListener('keydown', tecla, true);
    (dentro || document.body).append(capa);
    capa.querySelector('[data-no]').focus();
  });
}
