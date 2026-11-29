// Novedades: una pantalla grande que tapa la lobby cuando hay algo nuevo (como las noticias de Fortnite):
// un póster gigante que va rotando solo, la lista al costado y "Continuar". Se muestra sola una vez por
// versión (si ya la viste, se abre desde el botón de la lobby). También la pantalla de misiones del evento.
import { api, esc } from './comun.js';
import { visorSkin } from './visor-skin.js';
import { fotoDe } from '/comun/foto.js';

// La primera es la más nueva. Cambiar VERSION cuando se agreguen novedades (así se vuelve a mostrar).
const VERSION = '2026-11-29b';
const CLAVE = 'cadalado.novedades.vistas';
const NOVEDADES = [
  {
    id: 'basket', etiqueta: 'Juego nuevo', color: '#ff3a1a',
    titulo: 'El basket de Poppy',
    texto: 'Llegó el básquet a cadalado: 5 contra 5 en 3D con los personajes del club y tiros como el 2K (soltá en la franja verde). Triples, volcadas, alley-oops, tapones, robos y jugadores en llamas. Y si te animás, bajá al inframundo: los cinco contra Poppy, que mide cuatro metros, vuela desde la línea y no perdona. Elegí su nivel, de Fácil a Imposible (seis metros y ultra instinto). Si le ganás en Imposible: 50.000 fichas, la skin de Poppy y tu nombre en la leyenda. Contiene sustos.',
    imagenes: ['/img/basket-poster.jpg?v=1', '/img/basket-clasico.jpg?v=1'], accion: { texto: 'Jugar', href: '/basket/' },
  },
  {
    id: 'truco-nuevo', etiqueta: 'Juego nuevo', color: '#c5f04a',
    titulo: 'Nuevo Truco: llegó Trukeados',
    texto: 'El Truco de cadalado es otro: ahora es Trukeados, en 3D, con señas que solo ve el que te está mirando, envido, flor, muestra, pica-pica y bots que aprenden cómo jugás. Y te sentás a la mesa con cualquiera de tus skins de cadalado. Partida rápida, contra bots o armá una mesa con tus amigos: cada partida suma al torneo.',
    imagenes: ['/img/truco-poster.webp'], accion: { texto: 'Jugar al Truco', href: '/truco/' },
  },
  {
    id: 'torneo-truco', etiqueta: 'Torneo · 2 semanas', color: '#f2c94c',
    titulo: 'Torneo de Truco: 100.000 fichas',
    texto: 'Del 26 de noviembre al 9 de diciembre, cada partida de Truco con tu cuenta suma al ranking: 3 puntos por ganarle a personas y 1 por ganarle a bots. El podio se lleva 60.000, 30.000 y 10.000 fichas, y el campeón además gana la skin mítica de Warden. ¡Armá tu mesa e invitá a tus amigos!',
    imagenes: ['/img/truco-poster.webp', '/img/tienda/guardian.webp'], accion: { texto: 'Ver el ranking', ranking: true },
  },
  {
    id: 'esteban', etiqueta: 'Skin gratis', color: '#2fb5b5',
    titulo: 'Llegó Steve',
    texto: 'Es de cubitos, corre como loco y no entiende por qué todo es cuadrado. Ahora se gana con la Misión Steve: ganale a Poppy en Normal o más, meté 15 triples en El basket de Poppy, ganá 5 partidas online y contalo en el muro.',
    modelo: 'esteban', fondo: '/img/tienda/esteban.webp', mini: '/img/personajes/esteban.webp',
    imagenes: ['/img/tienda/esteban.webp'], accion: { texto: 'Ver misiones', misiones: true },
  },
  {
    id: 'paloma', etiqueta: 'Evento · 12 días', color: '#5ae07a',
    titulo: 'Operativo Paloma Grinfeld',
    texto: 'Tres misiones, 12 días y un premio: la skin mítica de La Paloma del Urito. Publicá en el muro, cazá palomas en Battle Shmitz, jugá con tus amigos y demostrá quién manda en la plaza.',
    // la skin en 3D, girable (como en la tienda), sobre su fondo
    modelo: 'paloma', fondo: '/img/tienda/paloma.webp', mini: '/img/personajes/paloma.webp',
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
    imagenes: ['/img/futbol-poster.jpg?v=4'], accion: { texto: 'Jugar', href: '/futbol/' },
  },
  {
    id: 'carrera', etiqueta: 'Carreras', color: '#ff6b2c',
    titulo: 'La Carrera de Elidiprimio',
    texto: 'Elegí con qué correr: de la banana a la silla del comedor. Y ojo con las palomas en la pista: si las atropellás, te dan fichas.',
    imagenes: ['/img/picada-poster.jpg?v=4'], accion: { texto: 'Correr', href: '/picada/' },
  },
  {
    id: 'publicaciones', etiqueta: 'El club', color: '#7aa2ff',
    titulo: 'Publicaciones: te avisamos',
    texto: 'Ahora te llega un aviso cuando un amigo hace una publicación o cuando te comentan, y editás lo tuyo ahí mismo, sin ventanitas.',
    avisos: [['maica', 'Maica', 'hizo una publicación: “¿Quién se suma a una de Battle Shmitz?”'], ['teo', 'Teo Perles', 'comentó tu publicación: “T-t-todo bien, me sumo”'], ['suti', 'Suti', 'respondió en una publicación: “Jajaja, yo también”']],
    mini: '/img/personajes/maica.webp', imagenes: [], accion: { texto: 'Ver publicaciones', href: '/#muro' },
  },
];

const visto = () => { try { return localStorage.getItem(CLAVE) === VERSION; } catch { return true; } };
const marcarVisto = () => { try { localStorage.setItem(CLAVE, VERSION); } catch {} };
export const hayNovedades = () => !visto();

// el arte de cada novedad: collage, imagen, la skin en 3D (se monta aparte) o avisos de ejemplo
const arte = (n, chico = false) => chico && n.mini
  ? `<img class="nv-img" src="${n.mini}" alt="" loading="lazy">`
  : n.modelo
  ? `<img class="nv-img nv-fondo-img" src="${n.fondo}" alt=""><div class="nv-3d" data-3d><span class="nv-girar">Arrastrá para girarla</span></div>`
  : n.avisos
  ? `<div class="nv-avisos">${n.avisos.map(([id, nombre, txt], k) => `<div class="nv-aviso" style="--k:${k}"><img src="/img/personajes/${id}.webp" alt=""><div><small>${k ? k === 1 ? 'Te comentaron' : 'Te respondieron' : 'Nueva publicación'}</small><p><b>${esc(nombre)}</b> ${esc(txt)}</p></div></div>`).join('')}</div>`
  : n.imagenes.length > 1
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
      <nav class="nv-lista" aria-label="Todas las novedades">${NOVEDADES.map((n, k) => `<button class="nv-item" data-ir="${k}" style="--c:${n.color}"><span class="nv-mini">${arte(n, true)}</span><span class="nv-item-t"><small>${esc(n.etiqueta)}</small><b>${esc(n.titulo)}</b></span><i class="nv-barra"><i></i></i></button>`).join('')}</nav>
    </div>
    <footer class="nv-pie"><span><kbd>Esc</kbd> para seguir</span><button class="nv-seguir" data-seguir>Continuar</button></footer>`;
  const grande = capa.querySelector('[data-grande]');
  let visor = null, turno = 0;
  const soltarVisor = () => { turno++; visor?.destruir(); visor = null; };
  const pintar = () => {
    const n = NOVEDADES[i];
    soltarVisor();
    grande.style.setProperty('--c', n.color);
    grande.innerHTML = `<div class="nv-arte">${arte(n)}</div><div class="nv-sombra"></div>
      <div class="nv-texto"><span class="nv-tag">${esc(n.etiqueta)}</span><h2>${esc(n.titulo)}</h2><p>${esc(n.texto)}</p>
      ${n.accion ? `<button class="nv-accion" data-accion>${esc(n.accion.texto)}</button>` : ''}</div>`;
    grande.classList.remove('entra'); void grande.offsetWidth; grande.classList.add('entra');
    const lugar3d = grande.querySelector('[data-3d]');
    if (lugar3d) { const mio = turno; visorSkin(lugar3d, n.modelo, { zoom: 1.5 }).then((v) => { if (mio === turno && abierta) visor = v; else v.destruir(); }).catch(() => {}); }
    capa.querySelectorAll('[data-ir]').forEach((b, k) => b.classList.toggle('on', k === i));
    grande.querySelector('[data-accion]')?.addEventListener('click', () => {
      if (n.accion.misiones) { cerrar(); abrirMisiones(); } else if (n.accion.ranking) { cerrar(); abrirRankingTruco(); } else if (n.accion.href) { cerrar(); location.href = n.accion.href; }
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
    soltarVisor();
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
// Podio de los que completaron el operativo: los 3 primeros arriba del cajón y el resto en lista.
const fechaCorta = (t) => (t ? new Date(t).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
function podioHtml(p) {
  const lista = p?.lista || [];
  const persona = (x) => `<a class="mis-pod-av" ${x.usuario ? `href="/perfil?u=${encodeURIComponent(x.usuario)}"` : ''} title="${esc(x.nombre)}">${fotoDe({ usuario: x.usuario, foto: x.foto || 0, nombre: x.nombre, look: x.look })}</a>`;
  const escalon = (x, n) => x ? `<div class="mis-pod-lugar l${n}">${persona(x)}<b>${esc(x.nombre)}</b><small>${esc(fechaCorta(x.cuando))}</small><div class="mis-pod-cajon"><span>${n}</span></div></div>` : `<div class="mis-pod-lugar l${n} vacio"><div class="mis-pod-av"></div><b>—</b><small>&nbsp;</small><div class="mis-pod-cajon"><span>${n}</span></div></div>`;
  return `<section class="mis-podio">
    <h3>Podio del operativo <span>${p?.total ? `${p.total} ${p.total === 1 ? 'lo completó' : 'lo completaron'}` : 'nadie lo completó todavía'}</span></h3>
    <div class="mis-pod-escalones">${escalon(lista[1], 2)}${escalon(lista[0], 1)}${escalon(lista[2], 3)}</div>
    ${lista.length > 3 ? `<ol class="mis-pod-resto" start="4">${lista.slice(3).map((x) => `<li>${persona(x)}<b>${esc(x.nombre)}</b><small>${esc(fechaCorta(x.cuando))}</small></li>`).join('')}</ol>` : ''}
    ${!lista.length ? '<p class="mis-pod-nadie">El primero que complete las misiones se sube al primer escalón.</p>' : ''}
  </section>`;
}
export async function abrirMisiones() {
  // desde otras páginas (el panel) puede no estar cargado el estilo
  if (!document.querySelector('link[href*="novedades.css"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/css/novedades.css?v=6">');
  const capa = document.createElement('div');
  capa.className = 'nv nv-mis';
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-modal', 'true');
  capa.setAttribute('aria-label', 'Misiones del evento');
  capa.innerHTML = '<div class="nv-fondo"></div><div class="mis-caja"><p class="mis-cargando">Cargando misiones…</p></div>';
  let visor = null, cerrada = false;
  const cerrar = () => { cerrada = true; visor?.destruir(); removeEventListener('keydown', tecla); capa.classList.add('sale'); setTimeout(() => capa.remove(), 260); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  addEventListener('keydown', tecla);
  document.body.append(capa);
  const d = await estadoMisiones();
  const caja = capa.querySelector('.mis-caja');
  if (!d) { caja.innerHTML = '<p class="mis-cargando">No pudimos cargar las misiones. Probá de nuevo en un rato.</p><button class="nv-seguir" data-cerrar>Cerrar</button>'; caja.querySelector('[data-cerrar]').onclick = cerrar; return; }
  try { localStorage.setItem('cadalado.evento.visto', d.evento.id); } catch {} // ya no cuenta como aviso nuevo
  const hechas = d.pasos.filter((p) => p.estado === 'hecho').length;
  caja.innerHTML = `<button class="mis-x" data-cerrar aria-label="Cerrar">×</button>
    <div class="mis-premio" data-premio><img src="/img/tienda/paloma.webp" alt="La Paloma del Urito"><span class="nv-girar">Arrastrá para girarla</span><span class="mis-rareza">Mítica · Premio del evento</span></div>
    <div class="mis-info">
      <span class="nv-tag" style="--c:#5ae07a">Evento · ${esc(falta(d.evento.hasta - Date.now()))}</span>
      <h2>${esc(d.evento.nombre)}</h2>
      <p class="mis-sub">${d.hecha ? '¡Completaste el operativo! <b>La Paloma del Urito ya es tuya</b>: ponétela en el casillero.' : `Completá las ${d.pasos.length} misiones, en orden, y ganás la skin mítica de <b>La Paloma del Urito</b>. ${hechas}/${d.pasos.length} completas.`}</p>
      ${d.cuenta ? '' : '<p class="mis-aviso"><a href="/entrar">Entrá con tu cuenta</a> para sumar avance: sin cuenta no se puede guardar.</p>'}
      ${d.evento.activo ? '' : '<p class="mis-aviso">El evento no está activo en este momento.</p>'}

      <ol class="mis-lista">${d.pasos.map((p, k) => `<li class="${p.estado}"><span class="mis-n">${p.estado === 'hecho' ? '✓' : k + 1}</span><div><b>${esc(p.texto)}</b><i class="mis-barra"><i style="width:${(p.progreso / p.meta) * 100}%"></i></i></div><span class="mis-cuenta">${p.estado === 'bloqueado' ? 'Bloqueada' : `${p.progreso}/${p.meta}`}</span></li>`).join('')}</ol>
      <div class="mis-botones">${d.hecha ? '<a class="nv-seguir" href="/personaje">Ir al casillero</a>' : '<a class="nv-seguir" href="/royale/">Jugar Battle Shmitz</a>'}<button class="nv-accion" data-cerrar>Cerrar</button></div>
    </div>
    ${podioHtml(d.podio)}
    ${steveHtml(d.esteban)}
    ${leyendaHtml(d.leyenda)}`;
  caja.querySelectorAll('[data-cerrar]').forEach((b) => (b.onclick = cerrar));
  // la skin del premio en 3D, girable
  const premio = caja.querySelector('[data-premio]');
  visorSkin(premio, d.evento.premio, { zoom: 1.3 }).then((v) => { if (cerrada) v.destruir(); else { visor = v; premio.classList.add('en-3d'); } }).catch(() => {});
}

// Misión Steve: siempre activa, cuatro misiones en orden
function steveHtml(e) {
  if (!e?.pasos) return '';
  const hechas = e.pasos.filter((p) => p.estado === 'hecho').length;
  return `<section class="mis-steve">
    <img src="/img/personajes/esteban.webp" alt="">
    <div><h3>${esc(e.nombre)} <span>${e.hecha ? 'Steve es tuyo' : `${hechas}/${e.pasos.length} · premio: Steve`}</span></h3>
    <ol class="mis-lista">${e.pasos.map((p, k) => `<li class="${p.estado}"><span class="mis-n">${p.estado === 'hecho' ? '✓' : k + 1}</span><div><b>${esc(p.texto)}</b><i class="mis-barra"><i style="width:${(p.progreso / p.meta) * 100}%"></i></i></div><span class="mis-cuenta">${p.estado === 'bloqueado' ? 'Bloqueada' : p.estado === 'actual' && p.ir ? `<a href="${p.ir}">${p.progreso}/${p.meta} · Ir</a>` : `${p.progreso}/${p.meta}`}</span></li>`).join('')}</ol></div>
  </section>`;
}
// La leyenda del inframundo: el altar de los que le ganaron a Poppy en Imposible y los rankings
function leyendaHtml(l) {
  if (!l) return '';
  const fecha = (t) => new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  const persona = (x) => `<a class="mis-pod-av" ${x.usuario ? `href="/perfil?u=${encodeURIComponent(x.usuario)}"` : ''} title="${esc(x.nombre)}">${fotoDe({ usuario: x.usuario, foto: x.foto || 0, nombre: x.nombre, look: x.look })}</a>`;
  const altar = l.campeones.length
    ? `<div class="ley-altar">${l.campeones.map((c, i) => `<div class="ley-campeon ${i ? '' : 'primero'}"><span class="ley-corona">♛</span>${persona(c)}<b>${esc(c.nombre)}</b><small>${i ? 'También venció a Poppy' : 'El primero en vencer a Poppy'}</small><em>${c.marcador ? `${c.marcador[0]} a ${c.marcador[1]}` : ''} · ${c.pts} puntos · ${esc(fecha(c.cuando))}</em><span class="ley-velas"><i></i><i></i></span></div>`).join('')}</div><p class="ley-gloria">Gloria eterna a quienes bajaron al inframundo y volvieron.</p>`
    : '<div class="ley-vacio"><b>El altar está vacío</b><span>Nadie le ganó a Poppy en Imposible. El primero se lleva 50.000 fichas, la skin de Poppy y este lugar para siempre.</span></div>';
  return `<section class="mis-leyenda">
    <div class="ley-cabeza"><img src="/img/tienda/poppy.webp" alt=""><div><span class="nv-tag" style="--c:#ff3a1a">Siempre activa · la más difícil</span><h3>${esc(l.nombre)}</h3>
      <p>${l.soyCampeon ? '<b>Sos leyenda.</b> Le ganaste a Poppy en Imposible: la skin de Poppy ya es tuya.' : `${esc(l.texto)}, en El basket de Poppy. Premio: <b>${Number(l.fichas).toLocaleString('es-AR')} fichas</b>, la skin de Poppy y tu nombre en el altar.`}</p>
      <a class="nv-seguir" href="/basket/jugar?modo=inframundo">Bajar al inframundo</a></div></div>
    ${altar}
    <div class="ley-rankings">
      <div><h4>Los que más le metieron</h4>${l.individual.length ? `<ol>${l.individual.map((x) => `<li>${persona(x)}<b>${esc(x.nombre)}</b><span>${x.pts} pts${x.gano ? ' · ganó' : ''}</span></li>`).join('')}</ol>` : '<p>Todavía nadie jugó en Imposible.</p>'}</div>
      <div><h4>Los equipos que más le metieron</h4>${l.equipos.length ? `<ol>${l.equipos.map((e) => `<li><b>${e.nombres.map(esc).join(', ')}</b><span>${e.total} a ${e.poppy}${e.gano ? ' · ganaron' : ''}</span></li>`).join('')}</ol>` : '<p>Todavía nadie jugó en Imposible.</p>'}</div>
    </div>
  </section>`;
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
      tarjeta.querySelector('[data-evento-estado]').textContent = d.hecha ? '¡La Paloma del Urito es tuya!' : `${hechas}/${d.pasos.length} misiones · ${falta(d.evento.hasta - Date.now())}`;
      tarjeta.querySelector('[data-evento-barra]').style.width = (hechas / d.pasos.length) * 100 + '%';
    }
  }
  let auto = true;
  try { auto = localStorage.getItem('cadalado.novedades.auto') !== 'no'; } catch {}
  if (auto && hayNovedades()) setTimeout(abrirNovedades, 700);
}

// ---------------------------------------------------------------- torneo de truco (ranking de dos semanas)
export async function abrirRankingTruco() {
  if (!document.querySelector('link[href*="novedades.css"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/css/novedades.css?v=6">');
  const capa = document.createElement('div');
  capa.className = 'nv nv-mis';
  capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Torneo de Truco');
  capa.innerHTML = '<div class="nv-fondo"></div><div class="mis-caja"><p class="mis-cargando">Cargando el ranking…</p></div>';
  const cerrar = () => { removeEventListener('keydown', tecla); capa.classList.add('sale'); setTimeout(() => capa.remove(), 260); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  addEventListener('keydown', tecla);
  document.body.append(capa);
  let d = null;
  try { d = await api('/api/club/ranking-truco'); } catch {}
  const caja = capa.querySelector('.mis-caja');
  if (!d) { caja.innerHTML = '<p class="mis-cargando">No pudimos cargar el ranking. Probá de nuevo en un rato.</p><button class="nv-seguir" data-cerrar>Cerrar</button>'; caja.querySelector('[data-cerrar]').onclick = cerrar; return; }
  const t = d.torneo, fmt = (n) => Number(n).toLocaleString('es-AR');
  const estado = t.termino ? 'Terminó' : t.activo ? falta(t.hasta - Date.now()) : 'Empieza el 26 de noviembre';
  const fila = (x) => `<li class="${x.yo ? 'actual' : 'hecho'}"><span class="mis-n">${x.puesto}</span><div><b>${esc(x.nombre)}${x.yo ? ' (vos)' : ''}</b><small style="display:block;opacity:.75">${x.ganadas} ganadas · ${x.jugadas} jugadas${x.premio ? ` · premio ${fmt(x.premio)} fichas` : ''}</small></div><span class="mis-cuenta">${fmt(x.puntos)} pts</span></li>`;
  caja.innerHTML = `<button class="mis-x" data-cerrar aria-label="Cerrar">×</button>
    <div class="mis-info" style="grid-column:1/-1">
      <span class="nv-tag" style="--c:#f2c94c">Torneo · ${esc(estado)}</span>
      <h2>${esc(t.nombre)}</h2>
      <p class="mis-sub">Premios: <b>${t.premios.map((pr, i) => `${i + 1}º ${fmt(pr)}`).join(' · ')}</b> fichas, y el 1º se lleva la skin mítica de <b>Warden</b>. Ganar contra personas suma ${d.puntos.contraPersonas} puntos; contra bots, ${d.puntos.contraBots} (hasta ${d.puntos.topeBotsDia} por día).</p>
      ${d.cuenta ? '' : '<p class="mis-aviso"><a href="/entrar">Entrá con tu cuenta</a> para sumar puntos: sin cuenta no se puede guardar.</p>'}
      ${d.lista.length ? `<ol class="mis-lista">${d.lista.map(fila).join('')}</ol>` : '<p class="mis-pod-nadie">Todavía nadie sumó puntos. ¡El primero que gane una partida se pone arriba!</p>'}
      ${d.yo && d.yo.puesto > 20 ? `<ol class="mis-lista">${fila(d.yo)}</ol>` : ''}
      <div class="mis-botones"><a class="nv-seguir" href="/truco/">Jugar Truco</a><button class="nv-accion" data-cerrar>Cerrar</button></div>
    </div>`;
  caja.querySelectorAll('[data-cerrar]').forEach((b) => (b.onclick = cerrar));
}
