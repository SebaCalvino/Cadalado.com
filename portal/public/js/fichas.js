// Comprar fichas: cuatro packs (con bonificación los grandes), se paga en Mercado Pago y se vuelve acá.
import { iniciarPagina, api, yo, esc, toast, pidDe } from './comun.js';
import { pila } from './pila-fichas.js';

iniciarPagina();
const $ = (s) => document.querySelector(s);
const fmt = (n) => Number(n || 0).toLocaleString('es-AR');
const u = await yo();

async function saldo() {
  try { $('[data-saldo]').textContent = fmt((await api('/api/club/fichas?pid=' + encodeURIComponent(pidDe('cadalado.pid')))).saldo); } catch {}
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
  donarMeta(datos.donar);
  if (datos.compras?.length) {
    const c = $('[data-compras]');
    c.hidden = false;
    c.innerHTML = `<h2>Tus compras</h2><ul>${datos.compras.map((x) => `<li><span>${new Date(x.ts).toLocaleDateString('es-AR')}${x.donacion ? ' · donación' : ''}</span><b>+${fmt(x.fichas)} fichas</b><span>$ ${fmt(x.pesos)}</span></li>`).join('')}</ul>`;
  }
}

// ---------------------------------------------------------------- donar (monto libre; con cuenta, 35 fichas por peso)
let monto = 2500, porPeso = 35;
function donarMeta(d) {
  if (!d) return;
  porPeso = d.fichasPorPeso || porPeso;
  ponerMonto(monto);
  if (!u) $('[data-donar-nota]').innerHTML = 'Donar también carga fichas (<b>cada $ 1.000 son 35.000</b>), pero para recibirlas <a href="/entrar?volver=/fichas">entrá con tu cuenta</a>. Las compras de packs también suman a la meta.';
  const pct = Math.min(100, (d.juntado / d.meta) * 100);
  $('[data-juntado]').textContent = '$ ' + fmt(d.juntado);
  $('[data-meta-relleno]').style.width = Math.max(pct, d.juntado ? 2 : 0) + '%';
  $('[data-meta-barra]').setAttribute('aria-valuenow', String(d.juntado));
  $('[data-donantes]').textContent = d.donantes ? `${d.donantes} ${d.donantes === 1 ? 'persona ya aportó' : 'personas ya aportaron'}` : 'Sé la primera persona en aportar';
  if (!datos.habilitado) { $('[data-donar-ir]').disabled = true; $('[data-donar-ir]').textContent = 'Muy pronto'; }
}
const ponerMonto = (n) => {
  monto = n;
  $('[data-donar-monto]').textContent = n >= 500 ? '$ ' + fmt(n) : '';
  $('[data-donar-fichas]').textContent = n >= 500 && u ? `+${fmt(Math.round(n * porPeso))} fichas` : '';
};
document.querySelectorAll('[data-monto]').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('[data-monto]').forEach((x) => x.classList.toggle('on', x === b));
  $('[data-otro]').value = '';
  ponerMonto(Number(b.dataset.monto));
}));
$('[data-otro]').oninput = (e) => {
  document.querySelectorAll('[data-monto]').forEach((x) => x.classList.remove('on'));
  ponerMonto(Math.round(Number(e.target.value) || 0));
};
$('[data-donar-ir]').onclick = async () => {
  const b = $('[data-donar-ir]');
  if (!(monto >= 500)) { toast('El mínimo para donar es $ 500.', true); return; }
  b.disabled = true;
  try { location.href = (await api('/api/club/pagos/donar', { monto })).url; }
  catch (e) { b.disabled = false; toast(e.message, true); }
};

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
function gracias(pesos, fichas) {
  const m = $('[data-modal]');
  m.hidden = false;
  m.innerHTML = `<div class="fi-festejo fd-gracias" role="dialog" aria-label="Donación aprobada"><span class="fi-lluvia" aria-hidden="true">${'<i></i>'.repeat(24)}</span>
    ${fichas ? pila(2) : ''}<small>¡Gracias de verdad!</small><b>${fichas ? '+' + fmt(fichas) : '$ ' + fmt(pesos)}</b><span>${fichas ? `fichas en tu cuenta. Tus $ ${fmt(pesos)} ya suman para la meta de las +20 skins nuevas.` : 'Tu donación ya suma para la meta de las +20 skins nuevas.'}</span><button data-ok>${fichas ? '¡A jugar!' : 'Volver'}</button></div>`;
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
      if (r.estado === 'approved' && r.donacion) { gracias(r.pesos, r.fichas); if (r.fichas) { await saldo(); dispatchEvent(new Event('cadalado:fichas')); } try { donarMeta((await api('/api/club/pagos/packs')).donar); } catch {} return; }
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
