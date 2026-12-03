// Comprar fichas: cuatro packs (con bonificación los grandes), se paga en Mercado Pago y se vuelve acá.
import { iniciarPagina, api, yo, esc, toast, pidDe } from './comun.js';

iniciarPagina();
const $ = (s) => document.querySelector(s);
const fmt = (n) => Number(n || 0).toLocaleString('es-AR');
const u = await yo();

async function saldo() {
  try { $('[data-saldo]').textContent = fmt((await api('/api/club/fichas?pid=' + encodeURIComponent(pidDe('cadalado.pid')))).saldo); } catch {}
}

// Una pila de fichas dibujada: más columnas y más altas según el pack (como las pilas de monedas de las tiendas).
function pila(nivel) {
  const cols = [[1, 6], [3, 9], [5, 12], [7, 14]][nivel];
  const [n, alto] = cols;
  const w = 220, h = 150, r = 19, paso = 7;
  const xs = Array.from({ length: n }, (_, i) => w / 2 + (i - (n - 1) / 2) * (n > 5 ? 26 : 34));
  // las del medio más altas, las del costado más bajas y un poco más adelante
  const orden = xs.map((x, i) => ({ x, d: Math.abs(i - (n - 1) / 2) })).sort((a, b) => a.d - b.d); // las de adelante (costados) al final
  let svg = '';
  for (const { x, d } of orden) {
    const cuantas = Math.max(1, Math.round(alto - d * 2.2));
    const base = h - 16 + d * 5;
    for (let k = 0; k < cuantas; k++) {
      const y = base - k * paso;
      svg += `<g transform="translate(${x.toFixed(1)} ${y})"><ellipse rx="${r}" ry="7" cy="3.5" fill="#8a5a08"/><rect x="${-r}" y="-.5" width="${r * 2}" height="4" fill="#b37a12"/><ellipse rx="${r}" ry="7" fill="url(#fi-cara)"/><ellipse rx="${r - 6}" ry="4.2" fill="none" stroke="#8a5a08" stroke-width="1.4" stroke-dasharray="3 2.4"/></g>`;
    }
  }
  // algunas fichas sueltas tiradas adelante en los packs grandes
  const sueltas = [[], [[38, 140]], [[30, 142], [190, 138]], [[22, 140], [60, 146], [168, 144], [204, 136]]][nivel];
  for (const [x, y] of sueltas) svg += `<g transform="translate(${x} ${y}) rotate(-14)"><ellipse rx="${r}" ry="7" cy="3" fill="#8a5a08"/><ellipse rx="${r}" ry="7" fill="url(#fi-cara)"/></g>`;
  return `<svg class="fi-pila" viewBox="0 0 ${w} ${h + 6}" aria-hidden="true"><defs><linearGradient id="fi-cara" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#f6c443"/><stop offset="1" stop-color="#d1931c"/></linearGradient></defs>${svg}</svg>`;
}

let datos = null;
async function cargar() {
  try { datos = await api('/api/club/pagos/packs'); }
  catch { $('[data-packs]').innerHTML = '<p class="fi-vacio">No se pudieron cargar los packs. Probá de nuevo en un rato.</p>'; return; }
  const aviso = $('[data-aviso]');
  if (!datos.habilitado) { aviso.hidden = false; aviso.textContent = 'La compra de fichas se habilita muy pronto.'; }
  else if (!u) { aviso.hidden = false; aviso.innerHTML = 'Para comprar fichas <a href="/entrar?volver=/fichas">entrá con tu cuenta</a>: así quedan guardadas aunque cambies de dispositivo.'; }
  $('[data-packs]').innerHTML = datos.packs.map((p, i) => `
    <button class="fi-pack n${i}" data-pack="${esc(p.id)}" ${datos.habilitado ? '' : 'disabled'} style="--i:${i}">
      ${p.extra ? `<span class="fi-bono">¡${p.extra} % de bonificación!</span>` : ''}
      <span class="fi-arte"><span class="fi-rayos"></span>${pila(i)}<span class="fi-destellos"><i></i><i></i><i></i></span></span>
      <span class="fi-cant"><b>${fmt(p.fichas)}</b><small>fichas</small></span>
      <span class="fi-precio">$ ${fmt(p.pesos)}</span>
    </button>`).join('');
  document.querySelectorAll('[data-pack]').forEach((b) => (b.onclick = () => comprar(b.dataset.pack, b)));
  if (datos.compras?.length) {
    const c = $('[data-compras]');
    c.hidden = false;
    c.innerHTML = `<h2>Tus compras</h2><ul>${datos.compras.map((x) => `<li><span>${new Date(x.ts).toLocaleDateString('es-AR')}</span><b>+${fmt(x.fichas)} fichas</b><span>$ ${fmt(x.pesos)}</span></li>`).join('')}</ul>`;
  }
}

async function comprar(id, boton) {
  if (!u) { location.href = '/entrar?volver=/fichas'; return; }
  boton.classList.add('yendo');
  try {
    const { url } = await api('/api/club/pagos/crear', { pack: id });
    location.href = url;
  } catch (e) {
    boton.classList.remove('yendo');
    toast(e.message, true);
  }
}

// Al volver de Mercado Pago: se confirma el pago (si el aviso no llegó antes) y se festeja.
function festejo(fichas) {
  const m = $('[data-modal]');
  m.hidden = false;
  m.innerHTML = `<div class="fi-festejo" role="dialog" aria-label="Compra aprobada"><span class="fi-lluvia" aria-hidden="true">${'<i></i>'.repeat(24)}</span>
    ${pila(3)}<small>¡Gracias por bancar al club!</small><b>+${fmt(fichas)}</b><span>fichas en tu cuenta</span><button data-ok>¡A jugar!</button></div>`;
  m.querySelector('[data-ok]').onclick = () => { m.hidden = true; history.replaceState(null, '', '/fichas'); };
}
async function vuelta() {
  const q = new URLSearchParams(location.search);
  if (!q.has('vuelta')) return;
  const pago = q.get('payment_id') || q.get('collection_id');
  const estado = q.get('status') || q.get('collection_status');
  if (q.get('vuelta') === '0' || estado === 'rejected' || estado === 'null') { toast('El pago no se completó. No se te cobró nada.', true); history.replaceState(null, '', '/fichas'); return; }
  if (!pago) return;
  for (let i = 0; i < 6; i++) {
    try {
      const r = await api('/api/club/pagos/confirmar', { pago });
      if (r.estado === 'approved') { festejo(r.fichas); await saldo(); dispatchEvent(new Event('cadalado:fichas')); return; }
      if (r.estado === 'pending' || r.estado === 'in_process') { toast('Tu pago está pendiente: las fichas llegan solas apenas se apruebe.'); history.replaceState(null, '', '/fichas'); return; }
      if (r.estado === 'rejected' || r.estado === 'cancelled') { toast('El pago fue rechazado. No se te cobró nada.', true); history.replaceState(null, '', '/fichas'); return; }
    } catch (e) { if (i === 5) toast(e.message, true); }
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
}

saldo();
await cargar();
vuelta();
