// Rueda de gestos como en Fortnite: mantenés la B, movés el mouse hacia un gesto y al soltar la B lo hace.
// También anda con los números (1-6) mientras la rueda está abierta, o con un click en el gesto.
import { miRueda } from './gestos.js';

let estilos = false;
function ponerEstilos() {
  if (estilos) return;
  estilos = true;
  const st = document.createElement('style');
  st.textContent = `
  .rueda-gestos{position:fixed;inset:0;z-index:60;display:grid;place-items:center;pointer-events:none}
  .rueda-gestos[hidden]{display:none}
  .rueda-gestos .rg-caja{display:grid;justify-items:center;gap:6px;pointer-events:auto;animation:rg-a .12s ease-out}
  .rueda-gestos .rg-titulo{font:900 18px/1 'Barlow Condensed',Barlow,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#fff;text-shadow:0 2px 8px #000}
  .rueda-gestos svg{width:min(84vmin,500px);height:min(84vmin,500px);overflow:visible;filter:drop-shadow(0 12px 30px rgba(0,0,0,.45))}
  .rueda-gestos .sector{fill:rgba(38,38,40,.78);stroke:rgba(255,255,255,.22);stroke-width:1.2;cursor:pointer;transition:fill .08s}
  .rueda-gestos .sector.on{fill:rgba(236,236,236,.82)}
  .rueda-gestos .fig{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
  .rueda-gestos .fig .cabeza{fill:#fff;stroke:none}
  .rueda-gestos .fig.on{stroke:#1a1a1a}.rueda-gestos .fig.on .cabeza{fill:#1a1a1a}
  .rueda-gestos .etq{font:700 15px Barlow,Arial,sans-serif;fill:#fff;pointer-events:none;paint-order:stroke;stroke:rgba(0,0,0,.55);stroke-width:3px}
  .rueda-gestos .etq.on{fill:#fff;font-weight:900}
  .rueda-gestos .tecla{font:800 11px 'JetBrains Mono',monospace;fill:rgba(255,255,255,.55);pointer-events:none}
  .rueda-gestos .tecla.on{fill:rgba(20,20,20,.7)}
  .rueda-gestos .centro{fill:rgba(26,26,28,.55);stroke:rgba(255,255,255,.35);stroke-width:2}
  .rueda-gestos .num{font:900 30px 'Barlow Condensed',Barlow,Arial,sans-serif;fill:#fff;text-anchor:middle;dominant-baseline:central}
  .rueda-gestos .anillo{fill:none;stroke:rgba(255,255,255,.75);stroke-width:5;stroke-dasharray:6 4}
  @keyframes rg-a{from{opacity:0;transform:scale(.94)}}`;
  document.head.append(st);
}

// Siluetas de cada gesto (como los íconos de la rueda de Fortnite), en un cuadro de 40×40.
const POSE = {
  baila: '<circle class="cabeza" cx="20" cy="7" r="4"/><path d="M20 12v12M20 15l-8-6M20 15l8 4M20 24l-6 9M20 24l7 5 1 5"/>',
  festeja: '<circle class="cabeza" cx="20" cy="8" r="4"/><path d="M20 13v11M20 15l-7-9M20 15l7-9M20 24l-5 10M20 24l5 10"/>',
  saluda: '<circle class="cabeza" cx="19" cy="8" r="4"/><path d="M19 13v11M19 15l-6 6M19 15l7-4 2-8M19 24l-4 10M19 24l4 10M30 5l2-2M31 8l3-1"/>',
  voltereta: '<circle class="cabeza" cx="13" cy="22" r="4"/><path d="M17 20l8-6 6 4M25 14l4-7M21 25l7 5M17 24l2 9"/>',
  habla: '<circle class="cabeza" cx="16" cy="9" r="4"/><path d="M16 14v11M16 16l-5 7M16 16l6 5M16 25l-4 9M16 25l4 9"/><path d="M24 3h12v8h-6l-3 3v-3h-3z" style="fill:#fff;stroke:none"/>',
  flexiones: '<circle class="cabeza" cx="8" cy="20" r="4"/><path d="M12 22l22 4M15 23v8M30 26l4 5"/>',
  duerme: '<circle class="cabeza" cx="8" cy="27" r="4"/><path d="M12 28h22M16 28l2 4M34 28v4"/><path d="M24 8h6l-6 6h6M31 2h4l-4 4h4"/>',
  musculos: '<circle class="cabeza" cx="20" cy="8" r="4"/><path d="M20 13v11M20 15h-8v-6M20 15h8v-6M20 24l-5 10M20 24l5 10"/>',
  abdominales: '<circle class="cabeza" cx="12" cy="13" r="4"/><path d="M14 17l6 10h12M18 22l-4-6M20 27l8-6 4 6"/>',
  vertical: '<circle class="cabeza" cx="20" cy="31" r="4"/><path d="M20 26V14M20 24l-6 7M20 24l6 7M20 14l-5-10M20 14l5-10"/>',
  mortal: '<circle class="cabeza" cx="26" cy="12" r="4"/><path d="M23 15l-7 7M16 22l-6-2M16 22l4 9M23 15l6 6M23 15l-5-7"/>',
  pavoneo: '<circle class="cabeza" cx="20" cy="7" r="4"/><path d="M20 12v12M20 15l-5 5 4 3M20 15l6 5-3 4M20 24l-3 10M20 24l6 9"/>',
};
const POSE_BASE = '<circle class="cabeza" cx="20" cy="8" r="4"/><path d="M20 13v11M20 15l-6 7M20 15l6 7M20 24l-4 10M20 24l4 10"/>';

// alElegir(id): hacer el gesto. puede(): si se puede abrir ahora (por ejemplo, no estás muerto).
export function ruedaGestos({ alElegir, puede = () => true } = {}) {
  ponerEstilos();
  const GESTOS = miRueda(); // los 8 que eligió en el casillero
  const n = GESTOS.length, C = 250, R = 170, r0 = 62, paso = (Math.PI * 2) / n, hueco = 0.012;
  const pt = (rad, a) => [C + Math.cos(a) * rad, C + Math.sin(a) * rad];
  const p = (rad, a) => pt(rad, a).map((v) => v.toFixed(1)).join(',');
  const el = document.createElement('div');
  el.className = 'rueda-gestos'; el.hidden = true;
  el.innerHTML = `<div class="rg-caja"><div class="rg-titulo">Gestos (${n})</div><svg viewBox="0 0 500 500">${GESTOS.map((g, i) => {
    const a0 = -Math.PI / 2 - paso / 2 + i * paso + hueco, a1 = a0 + paso - hueco * 2, am = (a0 + a1) / 2;
    const [ix, iy] = pt((R + r0) / 2, am), [ex, ey] = pt(R + 16, am);
    const lado = Math.cos(am) > 0.25 ? 'start' : Math.cos(am) < -0.25 ? 'end' : 'middle';
    const dy = Math.sin(am) > 0.6 ? 14 : Math.sin(am) < -0.6 ? -6 : 5;
    return `<path class="sector" data-i="${i}" d="M${p(r0 + 4, a0)} L${p(R, a0)} A${R},${R} 0 0 1 ${p(R, a1)} L${p(r0 + 4, a1)} A${r0 + 4},${r0 + 4} 0 0 0 ${p(r0 + 4, a0)}Z"/>
      <g class="fig" data-f="${i}" transform="translate(${(ix - 22).toFixed(1)},${(iy - 26).toFixed(1)}) scale(1.1)">${POSE[g.id] || POSE_BASE}</g>
      ${g.tecla ? `<text class="tecla" data-k="${i}" x="${ix.toFixed(1)}" y="${(iy + 26).toFixed(1)}" text-anchor="middle">${g.tecla}</text>` : ''}
      <text class="etq" data-t="${i}" x="${ex.toFixed(1)}" y="${(ey + dy).toFixed(1)}" text-anchor="${lado}">${g.nombre}</text>`;
  }).join('')}<circle class="centro" cx="${C}" cy="${C}" r="${r0 - 4}"/><circle class="anillo" cx="${C}" cy="${C}" r="${r0 - 20}"/>
  <text class="num" x="${C}" y="${C}">${n}</text></svg></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s);
  let abierta = false, sel = -1, dx = 0, dy = 0;
  const marcar = (i) => {
    sel = i;
    el.querySelectorAll('.sector').forEach((x, k) => x.classList.toggle('on', k === i));
    el.querySelectorAll('[data-f],[data-t],[data-k]').forEach((x) => x.classList.toggle('on', +(x.dataset.f ?? x.dataset.t ?? x.dataset.k) === i));
  };
  const abrir = () => { if (abierta || !puede()) return; abierta = true; dx = dy = 0; marcar(-1); el.hidden = false; };
  const cerrar = (hacer) => {
    if (!abierta) return;
    abierta = false; el.hidden = true;
    if (hacer && sel >= 0) alElegir(GESTOS[sel].id);
  };
  const enInput = (e) => e.target?.closest?.('input, select, textarea');
  const abajo = (e) => {
    if (enInput(e)) return;
    if (e.code === 'KeyB' && !e.repeat) { abrir(); e.preventDefault(); }
    else if (abierta) {
      const i = GESTOS.findIndex((g) => e.code === 'Digit' + g.tecla || e.code === 'Numpad' + g.tecla);
      if (i >= 0) { marcar(i); cerrar(true); e.preventDefault(); }
      if (e.code === 'Escape') cerrar(false);
    }
  };
  const arriba = (e) => { if (e.code === 'KeyB') cerrar(true); };
  // el gesto es el que queda en la dirección del mouse, medida desde el centro de la rueda
  // (con el puntero bloqueado, desde donde estaba al apretar la B)
  const mover = (e) => {
    if (!abierta) return;
    let x, y, muerto;
    if (document.pointerLockElement) { dx += e.movementX || 0; dy += e.movementY || 0; x = dx; y = dy; muerto = 18; }
    else {
      const r = $('svg').getBoundingClientRect();
      x = e.clientX - (r.left + r.width / 2); y = e.clientY - (r.top + r.height / 2);
      muerto = (r.width / 500) * (r0 - 8);
      // si el mouse arrancó lejos del centro, también vale mover en la dirección del gesto
      if (Math.hypot(x, y) > r.width / 2 + 40) { dx += e.movementX || 0; dy += e.movementY || 0; if (Math.hypot(dx, dy) > 18) { x = dx; y = dy; } }
    }
    if (Math.hypot(x, y) < muerto) return marcar(-1);
    const a = Math.atan2(y, x) + Math.PI / 2 + paso / 2;
    marcar(((Math.floor(a / paso) % n) + n) % n);
  };
  el.addEventListener('click', (e) => { const s = e.target.closest('.sector'); if (s) { marcar(+s.dataset.i); cerrar(true); } });
  addEventListener('keydown', abajo); addEventListener('keyup', arriba); addEventListener('mousemove', mover);
  addEventListener('blur', () => cerrar(false));
  return {
    get abierta() { return abierta; },
    destruir() { removeEventListener('keydown', abajo); removeEventListener('keyup', arriba); removeEventListener('mousemove', mover); el.remove(); },
  };
}
