// Novedades: una pantalla grande que tapa la lobby cuando hay algo nuevo (como las noticias de Fortnite):
// un póster gigante que va rotando solo, la lista al costado y "Continuar". Se muestra sola una vez por
// versión (si ya la viste, se abre desde el botón de la lobby). También la pantalla de misiones del evento.
import { api, esc } from './comun.js';

// La primera es la más nueva. Cambiar VERSION cuando se agreguen novedades (así se vuelve a mostrar).
const VERSION = '2026-11-20';
const CLAVE = 'cadalado.novedades.vistas';
const NOVEDADES = [
  {
    id: 'paloma', etiqueta: 'Evento · 7 días', color: '#5ae07a',
    titulo: 'Operativo Paloma',
    texto: 'Cinco misiones, una semana y un premio: la skin mítica de La Paloma. Cazá palomas en Battle Shmitz, atropellalas en la carrera y demostrá quién manda en la plaza.',
    imagenes: ['/img/tienda/paloma.webp'], accion: { texto: 'Ver misiones', misiones: true },
  },
  {
    id: 'presidentes', etiqueta: 'Elenco', color: '#ffb340',
    titulo: 'Llegaron los presidentes',
    texto: 'Netanyahu, Donald Trump y Milei se suman como legendarios, y Alfred trae pokes de Kiwi (¿cómo le transferís?). Ya están en la tienda y aparecen como bots.',
    imagenes: ['/img/tienda/netanyahu.webp', '/img/tienda/trump.webp', '/img/tienda/milei.webp', '/img/tienda/alfred.webp'], accion: { texto: 'Ir a la tienda', href: '/tienda' },
  },
  {
    id: 'canchita', etiqueta: 'Juego renovado', color: '#5ae07a',
    titulo: 'La Canchita, recargada',
    texto: 'Tiro potente, arqueros que atajan de verdad, penales para todos, pantalla completa y el gol con el nombre de quien la metió. Armá tu equipo con los personajes que quieras.',
    imagenes: ['/img/futbol-poster.jpg'], accion: { texto: 'Jugar', href: '/futbol/' },
  },
  {
    id: 'carrera', etiqueta: 'Carreras', color: '#ff6b2c',
    titulo: 'La Carrera de Elidiprimio',
    texto: 'Elegí con qué correr: de la banana a la silla del comedor. Y ojo con las palomas en la pista: si las atropellás, te dan fichas.',
    imagenes: ['/img/picada-poster.jpg'], accion: { texto: 'Correr', href: '/picada/' },
  },
  {
    id: 'muro', etiqueta: 'El club', color: '#7aa2ff',
    titulo: 'El muro te avisa',
    texto: 'Ahora te llega una notificación cuando un amigo publica o cuando te comentan, y editás tus publicaciones ahí mismo, sin ventanitas.',
    imagenes: ['/img/tienda/cyborg.webp'], accion: { texto: 'Ver el muro', href: '/#muro' },
  },
];

const visto = () => { try { return localStorage.getItem(CLAVE) === VERSION; } catch { return true; } };
const marcarVisto = () => { try { localStorage.setItem(CLAVE, VERSION); } catch {} };
export const hayNovedades = () => !visto();

const arte = (n) => n.imagenes.length > 1
  ? `<div class="nv-collage">${n.imagenes.map((src) => `<img src="${src}" alt="" loading="lazy">`).join('')}</div>`
  : `<img class="nv-img" src="${n.imagenes[0]}" alt="" loading="lazy">`;

let abierta = null;
export function abrirNovedades() {
  if (abierta) return;
  marcarVisto();
  document.querySelectorAll('[data-novedades-abrir]').forEach((b) => b.classList.remove('hay'));
  let i = 0, t0 = performance.now(), pausa = false, raf = 0;
  const DUR = 8000;
  const capa = document.createElement('div');
  capa.className = 'nv';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', 'Novedades');
  capa.innerHTML = `<div class="nv-fondo"></div>
    <header class="nv-cab"><h1>Novedades</h1><span>Lo nuevo en cadalado</span></header>
    <div class="nv-cuerpo">
      <article class="nv-grande" data-grande></article>
      <nav class="nv-lista" aria-label="Todas las novedades">${NOVEDADES.map((n, k) => `<button class="nv-item" data-ir="${k}" style="--c:${n.color}"><span class="nv-mini">${arte(n)}</span><span class="nv-item-t"><small>${esc(n.etiqueta)}</small><b>${esc(n.titulo)}</b></span><i class="nv-barra"><i></i></i></button>`).join('')}</nav>
    </div>
    <footer class="nv-pie"><span><kbd>Esc</kbd> para seguir</span><button class="nv-seguir" data-seguir>Continuar</button></footer>`;
  const grande = capa.querySelector('[data-grande]');
  const pintar = () => {
    const n = NOVEDADES[i];
    grande.style.setProperty('--c', n.color);
    grande.innerHTML = `<div class="nv-arte">${arte(n)}</div><div class="nv-sombra"></div>
      <div class="nv-texto"><span class="nv-tag">${esc(n.etiqueta)}</span><h2>${esc(n.titulo)}</h2><p>${esc(n.texto)}</p>
      ${n.accion ? `<button class="nv-accion" data-accion>${esc(n.accion.texto)}</button>` : ''}</div>`;
    grande.classList.remove('entra'); void grande.offsetWidth; grande.classList.add('entra');
    capa.querySelectorAll('[data-ir]').forEach((b, k) => b.classList.toggle('on', k === i));
    grande.querySelector('[data-accion]')?.addEventListener('click', () => {
      if (n.accion.misiones) { cerrar(); abrirMisiones(); } else if (n.accion.href) { cerrar(); location.href = n.accion.href; }
    });
    t0 = performance.now();
  };
  const ir = (k) => { i = (k + NOVEDADES.length) % NOVEDADES.length; pintar(); };
  const animar = (ahora) => {
    raf = requestAnimationFrame(animar);
    if (pausa) { t0 = ahora - (capa._k || 0) * DUR; return; }
    const k = Math.min(1, (ahora - t0) / DUR);
    capa._k = k;
    const barra = capa.querySelector(`[data-ir="${i}"] .nv-barra i`);
    capa.querySelectorAll('.nv-barra i').forEach((b) => { if (b !== barra) b.style.width = '0'; });
    if (barra) barra.style.width = k * 100 + '%';
    if (k >= 1) ir(i + 1);
  };
  const tecla = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); cerrar(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') ir(i + 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ir(i - 1);
  };
  function cerrar() {
    if (!abierta) return;
    abierta = null;
    cancelAnimationFrame(raf);
    removeEventListener('keydown', tecla);
    capa.classList.add('sale');
    setTimeout(() => capa.remove(), 260);
  }
  capa.querySelectorAll('[data-ir]').forEach((b) => (b.onclick = () => ir(+b.dataset.ir)));
  capa.querySelector('[data-seguir]').onclick = cerrar;
  grande.addEventListener('pointerenter', () => (pausa = true));
  grande.addEventListener('pointerleave', () => (pausa = false));
  addEventListener('keydown', tecla);
  document.body.append(capa);
  abierta = capa;
  pintar();
  raf = requestAnimationFrame(animar);
  capa.querySelector('[data-seguir]').focus({ preventScroll: true });
}

// ---------------------------------------------------------------- misiones del evento
const falta = (ms) => {
  if (ms <= 0) return 'Terminó';
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000);
  return d ? `Quedan ${d} d ${h} h` : `Quedan ${h} h ${Math.floor((ms % 3_600_000) / 60_000)} min`;
};
export async function estadoMisiones() {
  try { return await api('/api/club/misiones'); } catch { return null; }
}
export async function abrirMisiones() {
  const capa = document.createElement('div');
  capa.className = 'nv nv-mis';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', 'Misiones del evento');
  capa.innerHTML = '<div class="nv-fondo"></div><div class="mis-caja"><p class="mis-cargando">Cargando misiones…</p></div>';
  const cerrar = () => { removeEventListener('keydown', tecla); capa.classList.add('sale'); setTimeout(() => capa.remove(), 260); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  addEventListener('keydown', tecla);
  document.body.append(capa);
  const d = await estadoMisiones();
  const caja = capa.querySelector('.mis-caja');
  if (!d) { caja.innerHTML = '<p class="mis-cargando">No pudimos cargar las misiones. Probá de nuevo en un rato.</p><button class="nv-seguir" data-cerrar>Cerrar</button>'; caja.querySelector('[data-cerrar]').onclick = cerrar; return; }
  const hechas = d.pasos.filter((p) => p.estado === 'hecho').length;
  caja.innerHTML = `<button class="mis-x" data-cerrar aria-label="Cerrar">×</button>
    <div class="mis-premio"><img src="/img/tienda/paloma.webp" alt="La Paloma"><span class="mis-rareza">Mítica · Premio del evento</span></div>
    <div class="mis-info">
      <span class="nv-tag" style="--c:#5ae07a">Evento · ${esc(falta(d.evento.hasta - Date.now()))}</span>
      <h2>${esc(d.evento.nombre)}</h2>
      <p class="mis-sub">${d.hecha ? '¡Completaste el operativo! <b>La Paloma ya es tuya</b>: ponétela en el casillero.' : `Completá las 5 misiones, en orden, y ganás la skin mítica de <b>La Paloma</b>. ${hechas}/5 completas.`}</p>
      ${d.cuenta ? '' : '<p class="mis-aviso"><a href="/entrar">Entrá con tu cuenta</a> para sumar avance: sin cuenta no se puede guardar.</p>'}
      ${d.evento.activo ? '' : '<p class="mis-aviso">El evento no está activo en este momento.</p>'}
      <ol class="mis-lista">${d.pasos.map((p, k) => `<li class="${p.estado}"><span class="mis-n">${p.estado === 'hecho' ? '✓' : k + 1}</span><div><b>${esc(p.texto)}</b><i class="mis-barra"><i style="width:${(p.progreso / p.meta) * 100}%"></i></i></div><span class="mis-cuenta">${p.estado === 'bloqueado' ? 'Bloqueada' : `${p.progreso}/${p.meta}`}</span></li>`).join('')}</ol>
      <div class="mis-botones">${d.hecha ? '<a class="nv-seguir" href="/personaje">Ir al casillero</a>' : '<a class="nv-seguir" href="/royale/">Jugar Battle Shmitz</a>'}<button class="nv-accion" data-cerrar>Cerrar</button></div>
    </div>`;
  caja.querySelectorAll('[data-cerrar]').forEach((b) => (b.onclick = cerrar));
}

// En la lobby: se abre sola si hay novedades sin ver; botones para volver a verlas y para las misiones.
export async function montarNovedades() {
  document.querySelectorAll('[data-novedades-abrir]').forEach((b) => { b.classList.toggle('hay', hayNovedades()); b.onclick = abrirNovedades; });
  const tarjeta = document.querySelector('[data-evento]');
  if (tarjeta) {
    tarjeta.onclick = abrirMisiones;
    const d = await estadoMisiones();
    if (d) {
      const hechas = d.pasos.filter((p) => p.estado === 'hecho').length;
      tarjeta.hidden = !d.evento.activo && !d.hecha;
      tarjeta.querySelector('[data-evento-estado]').textContent = d.hecha ? '¡La Paloma es tuya!' : `${hechas}/5 misiones · ${falta(d.evento.hasta - Date.now())}`;
      tarjeta.querySelector('[data-evento-barra]').style.width = (hechas / 5) * 100 + '%';
    }
  }
  if (hayNovedades()) setTimeout(abrirNovedades, 700);
}
