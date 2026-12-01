// "N salas abiertas" (arriba de todo): al tocarlo se ven todas las salas de todos los juegos para entrar.
import { JUEGOS, salasAbiertas } from './datos.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CSS = `
.st-capa{position:fixed;inset:0;z-index:500;display:grid;place-items:center;padding:16px;background:rgba(8,10,8,.72);backdrop-filter:blur(6px);animation:st-a .15s}
.st-caja{width:min(720px,100%);max-height:min(86vh,760px);display:flex;flex-direction:column;background:#161914;border:1px solid #3a4234;border-radius:20px;box-shadow:0 30px 90px #000c;color:#f4f1ea;font-family:Barlow,system-ui,sans-serif;animation:st-s .25s cubic-bezier(.2,1.2,.35,1)}
.st-caja header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 20px 12px}
.st-caja header small{display:block;font:700 11px 'JetBrains Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:#c5f04a}
.st-caja header h2{margin:4px 0 0;font:900 34px/1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.st-x{width:38px;height:38px;border-radius:11px;border:1px solid #3a4234;background:#22261f;color:#fff;font-size:22px;cursor:pointer}
.st-lista{overflow:auto;padding:0 20px 20px;display:grid;gap:14px;scrollbar-width:thin;scrollbar-color:#3a4034 transparent}
.st-juego h3{display:flex;align-items:center;gap:8px;margin:0 0 7px;font:800 15px 'Barlow Condensed',sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--c)}
.st-juego h3 i{width:9px;height:9px;border-radius:50%;background:var(--c)}
.st-sala{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:12px;background:#1d211b;border:1px solid #2c3229;color:inherit;text-decoration:none;margin-bottom:6px;transition:border-color .15s,transform .15s}
.st-sala:hover{border-color:var(--c);transform:translateX(2px)}
.st-sala img{width:64px;height:40px;border-radius:7px;object-fit:cover;flex:none}
.st-sala .q{flex:1;min-width:0}.st-sala .q b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st-sala .q small{color:#9aa08f;font-size:12.5px}
.st-con{display:flex;align-items:center;gap:6px;padding:4px 9px;border-radius:999px;background:#0f110e;font:800 13px 'JetBrains Mono',monospace}
.st-con i{width:7px;height:7px;border-radius:50%;background:#4be36a;box-shadow:0 0 7px #4be36a}
.st-entrar{padding:7px 12px;border-radius:9px;background:#c5f04a;color:#141712;font:800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.st-vacio{color:#9aa08f;text-align:center;padding:30px 10px}
@keyframes st-a{from{opacity:0}}@keyframes st-s{from{opacity:0;transform:translateY(18px) scale(.97)}}
`;
const fase = (s) => (s.fase === 'partida' || s.fase === 'cuenta' || s.fase === 'carrera' || s.fase === 'jugando' || s.fase === 'partido' ? 'Jugando ahora' : s.fase === 'fin' ? 'Terminando' : 'Esperando gente');
const enlace = (j, s) => (j.id === 'casino' ? `/casino/mesa/${s.code}` : ['truco', 'ajedrez'].includes(j.id) || !s.code ? j.url : `${j.url}sala/${s.code}`);

export async function abrirSalasTodas() {
  if (document.querySelector('.st-capa')) return;
  if (!document.getElementById('st-estilos')) { const st = document.createElement('style'); st.id = 'st-estilos'; st.textContent = CSS; document.head.append(st); }
  const capa = document.createElement('div');
  capa.className = 'st-capa';
  capa.innerHTML = `<div class="st-caja" role="dialog" aria-modal="true" aria-label="Salas abiertas"><header><div><small>Todos los juegos</small><h2>Salas abiertas</h2></div><button class="st-x" data-cerrar aria-label="Cerrar">&times;</button></header><div class="st-lista"><div class="st-vacio">Buscando salas…</div></div></div>`;
  const cerrar = () => { capa.remove(); removeEventListener('keydown', tecla, true); };
  const tecla = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cerrar(); } };
  capa.onclick = (e) => { if (e.target === capa || e.target.closest('[data-cerrar]')) cerrar(); };
  addEventListener('keydown', tecla, true);
  document.body.append(capa);
  const todas = await salasAbiertas().catch(() => ({}));
  const bloques = JUEGOS.map((j) => {
    const lista = (todas[j.id]?.salas || todas[j.id]?.open || []).filter(Boolean);
    if (!lista.length) return '';
    return `<section class="st-juego" style="--c:${esc(j.color)}"><h3><i></i>${esc(j.nombre)} <span style="color:#9aa08f;font-weight:600">· ${lista.length}</span></h3>
      ${lista.map((s) => {
        const n = s.conectados ?? s.online ?? s.jugadores ?? s.players ?? 0;
        return `<a class="st-sala" href="${esc(enlace(j, s))}"><img src="${esc(j.captura || j.poster || '')}" alt=""><span class="q"><b>${esc(s.titulo || s.nombre || s.name || j.nombre)}</b><small>${fase(s)}${s.code ? ` · ${esc(s.code)}` : ''}</small></span><span class="st-con" title="Conectados"><i></i>${n}</span><span class="st-entrar">Entrar</span></a>`;
      }).join('')}</section>`;
  }).join('');
  capa.querySelector('.st-lista').innerHTML = bloques || '<div class="st-vacio">No hay salas abiertas ahora. ¡Armá una desde Jugar!</div>';
}
