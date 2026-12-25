import { modeloVisual, navidadActiva } from '/comun/estilos-npc.js';
// Novedades: una pantalla grande que tapa la lobby cuando hay algo nuevo (como las noticias de Fortnite):
// un póster gigante que va rotando solo, la lista al costado y "Continuar". Se muestra sola una vez por
// versión (si ya la viste, se abre desde el botón de la lobby). También la pantalla de misiones del evento.
import { api, esc, yo } from './comun.js';
import { visorSkin } from './visor-skin.js';
import { fotoDe } from '/comun/foto.js';
import { novedadCuenta, arteCuenta, arrancarReloj, montarPanelLobby, quitarPanelLobby, ID_NOVEDAD } from './cuenta-regresiva.js';

// La primera es la más nueva. Cambiar VERSION cuando se agreguen novedades (así se vuelve a mostrar).
// El creador puede borrar cualquiera desde la pantalla de novedades (queda oculta para todos).
const VERSION = '2026-12-18b';
const CLAVE = 'cadalado.novedades.vistas';
let NOVEDADES = [
  // Navidad en el club (solo mientras dura la temporada: del 1 de diciembre al 6 de enero)
  ...(navidadActiva() ? [{
    id: 'navidad-club', etiqueta: 'Navidad', color: '#ff4d5e',
    titulo: '¡Llegó la Navidad al club!',
    puntos: ['Ferchus se vistió de Papá Noel y Elidiprimio de duende', 'La lobby se llenó de pinos, regalos, luces y nieve', 'Elegí el estilo navideño desde el casillero', 'La fiesta dura hasta el 6 de enero'],
    imagenes: ['/img/tienda/ferchus-navidad.webp', '/comun/navidad/plaza.webp', '/img/tienda/elidiprimio-navidad.webp'],
    accion: { texto: 'Ir al casillero', href: '/personaje' },
  }] : []),
  // la cuenta regresiva de los 10 personajes nuevos (el texto cambia solo cuando llegan; ver cuenta-regresiva.js)
  novedadCuenta(),
  {
    id: 'robo-del-saco', etiqueta: 'Juego nuevo', color: '#c0392b',
    titulo: 'El robo del saco',
    puntos: ['Elidiprimio le robó el saco a Papá Noel: perseguilo en el trineo de seis renos', 'Tres actos: el pueblo, el valle de los gigantes de hielo y el glaciar de la aurora', 'Bolas de nieve, vuelo de los renos, atajos y regalos trampa', 'Tres dificultades, estrellas, récords y nueve logros'],
    imagenes: ['/img/saco-poster.webp?v=3'], accion: { texto: 'Jugar', href: '/saco/' },
  },
  {
    id: 'stanca-dash-fichas', etiqueta: 'Juego renovado', color: '#39e4d4',
    titulo: 'Stanca Dash da fichas',
    puntos: ['Pasá un nivel por primera vez y ganás fichas', 'Cada moneda que encontrás también paga', 'Las monedas ahora están escondidas: buscalas', 'Más rápido, portales y orbes nuevos y bloques colgados de cadenas'],
    imagenes: ['/img/cadadash-poster.webp?v=3', '/img/cadadash-colgados.webp', '/img/cadadash-final.webp'], accion: { texto: 'Jugar', href: '/cadadash/' },
  },
  {
    id: 'gta-gays-city', etiqueta: 'Juego nuevo', color: '#c8f449',
    titulo: 'Ferchus City 6',
    puntos: ['Ferchus y Vicky toman la ciudad', 'Misiones, armas, autos y locales atendidos por el club', 'Peatones que se asustan, huyen y se defienden', 'Liviano: anda en compus modestas'],
    imagenes: ['/img/gta/portada.webp?v=2'], accion: { texto: 'Jugar', href: '/gta/' },
  },
  {
    id: 'basket-del-club', etiqueta: 'Juego renovado', color: '#ff8a3d',
    titulo: 'El basket del club',
    puntos: ['Ahora es basket normal, sin modos raros', 'Contra bots o online con amigos', 'Cancha nueva con el logo del club'],
    imagenes: ['/img/basket-poster.jpg?v=3'], accion: { texto: 'Jugar', href: '/basket/' },
  },
  {
    id: 'vuelven-legendarias', etiqueta: 'Tienda', color: '#ffc43a',
    titulo: 'Vuelven seis personajes',
    puntos: ['Marti, Sandra, Julo, Faur, Glinsky y Ángeles', 'Vuelven a todos los juegos y a la tienda', 'Ahora son skins legendarias'],
    imagenes: ['/img/tienda/marti.webp', '/img/tienda/sandra.webp', '/img/tienda/julo.webp', '/img/tienda/glinsky.webp'], accion: { texto: 'Ir a la tienda', href: '/tienda' },
  },
  {
    id: 'podio-justo', etiqueta: 'Podio', color: '#ffd75e',
    titulo: 'Un podio más justo',
    puntos: ['Las horas cuentan solo mientras jugás', 'Una pestaña abierta, escondida o sin tocar no suma', 'Se sacaron las horas infladas de pestañas abiertas'],
    podio: true, imagenes: [], accion: { texto: 'Ver el podio', href: '/podio' },
  },
  {
    id: 'podio', etiqueta: 'Nuevo en el club', color: '#ffd75e',
    titulo: 'El podio de horas',
    puntos: ['Cada lunes: 100k al 1º, 75k al 2º, 50k al 3º y 35k al 4º y 5º', 'El top 3 de la semana y el de la historia llevan el verificado verde', 'La leyenda del club: verificado un mes y 50k', 'Los verificados eligen el color de su nombre'],
    podio: true, imagenes: [], accion: { texto: 'Ver el podio', href: '/podio' },
  },
  {
    id: 'haxball-original', etiqueta: 'Juego renovado', color: '#4fd1c5',
    titulo: 'Cambios en Haxball',
    puntos: ['Tu jugador responde al instante', 'Comba: la pelota se pone roja con el efecto', 'Reglas: tamaño de pelota, velocidad y patada', 'Futsal, salida con posiciones y bots por equipo'],
    imagenes: ['/img/haxball-poster.webp?v=4'], accion: { texto: 'Jugar', href: '/haxball/' },
  },
  {
    id: 'voz', etiqueta: 'El club', color: '#c5f04a',
    titulo: 'Chat de voz en tu lobby',
    puntos: ['Hablá con tu lobby por micrófono', 'Anda en la lobby y en todos los juegos', 'Se reconecta solo al cambiar de juego'],
    avisos: [['dobro', 'Dobro', 'se sumó al chat de voz', 'Chat de voz'], ['maica', 'Maica', 'está hablando', 'Chat de voz'], ['teo', 'Teo Perles', 'silenció su micrófono', 'Chat de voz']],
    mini: '/img/personajes/dobro.webp', imagenes: [], accion: { texto: 'Ir a la lobby', href: '/' },
  },
  {
    id: 'dobro-regala', etiqueta: 'Casino', color: '#f2c94c',
    titulo: 'Dobro regala fichas',
    puntos: ['5.000 fichas gratis todos los días', 'Si te quedás seco, la casa te deja en 5.000', 'Más premio por jugar: 1.500 si ganás'],
    imagenes: ['/img/casino-poster.webp?v=6'], accion: { texto: 'Ir al casino', href: '/casino/' },
  },

];
// las que borró el creador (para todos)
let ocultas = null;
async function quitarOcultas() {
  ocultas ??= api('/api/club/novedades').then((d) => d.ocultas || []).catch(() => []);
  const fuera = await ocultas;
  NOVEDADES = NOVEDADES.filter((n) => !fuera.includes(n.id));
}

const visto = () => { try { return localStorage.getItem(CLAVE) === VERSION; } catch { return true; } };
const marcarVisto = () => { try { localStorage.setItem(CLAVE, VERSION); } catch {} };
export const hayNovedades = () => !visto();

// el arte de cada novedad: collage, imagen, la skin en 3D (se monta aparte) o avisos de ejemplo
const arte = (n, chico = false) => n.cuenta
  ? arteCuenta(chico)
  : chico && n.mini
  ? `<img class="nv-img" src="${n.mini}" alt="" loading="lazy">`
  : n.modelo
  ? `<img class="nv-img nv-fondo-img" src="${n.fondo}" alt=""><div class="nv-3d" data-3d><span class="nv-girar">Arrastrá para girarla</span></div>`
  : n.podio
  ? (chico ? '<span class="nv-podio-mini"><i></i><i></i><i></i></span>' : `<div class="nv-podio"><i class="nv-podio-rayos"></i><div class="nv-podio-p"><div class="p2"><span>2</span></div><div class="p1"><b class="nv-podio-corona"></b><span>1</span></div><div class="p3"><span>3</span></div></div><div class="nv-podio-txt"><b>100.000</b><small>fichas al 1º · cada lunes</small></div></div>`)
  : n.avisos
  ? `<div class="nv-avisos">${n.avisos.map(([id, nombre, txt, etq], k) => `<div class="nv-aviso" style="--k:${k}"><img src="/img/personajes/${modeloVisual(id)}.webp" alt=""><div><small>${etq || (k ? k === 1 ? 'Te comentaron' : 'Te respondieron' : 'Nueva publicación')}</small><p><b>${esc(nombre)}</b> ${esc(txt)}</p></div></div>`).join('')}</div>`
  : n.imagenes.length > 1
  ? `<div class="nv-collage">${n.imagenes.map((src) => `<img src="${src}" alt="" loading="lazy">`).join('')}</div>`
  : `<img class="nv-img" src="${n.imagenes[0]}" alt="" loading="lazy">`;

let abierta = null;
export async function abrirNovedades(desde) {
  if (abierta) return;
  await quitarOcultas();
  if (!document.querySelector('link[href*="cuenta-regresiva.css"]')) document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/css/cuenta-regresiva.css?v=1">');
  const soyCreador = (await import('./comun.js').then((m) => m.yo()).catch(() => null))?.usuario === 'elcreador';
  if (!NOVEDADES.length) return;
  marcarVisto();
  document.querySelectorAll('[data-novedades-abrir]').forEach((b) => b.classList.remove('hay'));
  // se puede abrir directo en una novedad (por ejemplo, tocando el panel de la cuenta regresiva)
  let i = Math.max(0, typeof desde === 'string' ? NOVEDADES.findIndex((n) => n.id === desde) : 0), t0 = performance.now(), pausa = false, raf = 0;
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
      <div class="nv-texto"><span class="nv-tag">${esc(n.etiqueta)}</span><h2>${esc(n.titulo)}</h2>${n.puntos ? `<ul class="nv-puntos">${n.puntos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(n.texto)}</p>`}
      ${n.accion ? `<button class="nv-accion" data-accion>${esc(n.accion.texto)}</button>` : ''}${soyCreador ? '<button class="nv-borrar" data-borrar-nov title="Solo el creador">Borrar esta novedad</button>' : ''}</div>`;
    grande.classList.remove('entra'); void grande.offsetWidth; grande.classList.add('entra');
    const lugar3d = grande.querySelector('[data-3d]');
    if (lugar3d) { const mio = turno; visorSkin(lugar3d, n.modelo, { zoom: 1.5 }).then((v) => { if (mio === turno && abierta) visor = v; else v.destruir(); }).catch(() => {}); }
    capa.querySelectorAll('[data-ir]').forEach((b, k) => b.classList.toggle('on', k === i));
    grande.querySelector('[data-borrar-nov]')?.addEventListener('click', async () => {
      const { confirmar } = await import('/comun/confirmar.js');
      if (!(await confirmar({ titulo: '¿Borrar esta novedad?', texto: `“${n.titulo}” deja de verse para todos.`, si: 'Borrar', peligro: true }))) return;
      try {
        await api('/api/club/novedades', { ocultar: n.id });
        NOVEDADES = NOVEDADES.filter((x) => x.id !== n.id);
        if (n.id === ID_NOVEDAD) quitarPanelLobby();
        capa.querySelector(`[data-ir="${i}"]`)?.remove();
        capa.querySelectorAll('[data-ir]').forEach((b, k) => (b.dataset.ir = k));
        if (!NOVEDADES.length) return cerrar();
        ir(Math.min(i, NOVEDADES.length - 1));
      } catch (e) { alert(e.message); }
    });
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
  arrancarReloj();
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
  const cerrar = () => { removeEventListener('keydown', tecla); capa.classList.add('sale'); setTimeout(() => capa.remove(), 260); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  addEventListener('keydown', tecla);
  document.body.append(capa);
  const d = await estadoMisiones();
  const caja = capa.querySelector('.mis-caja');
  if (!d) { caja.innerHTML = '<p class="mis-cargando">No pudimos cargar las misiones. Probá de nuevo en un rato.</p><button class="nv-seguir" data-cerrar>Cerrar</button>'; caja.querySelector('[data-cerrar]').onclick = cerrar; return; }
  // (la Misión Steve se borró: por ahora no hay misiones siempre activas)
  caja.innerHTML = '<p class="mis-cargando">Por ahora no hay misiones activas.</p><button class="nv-seguir" data-cerrar>Cerrar</button>';
  caja.querySelector('[data-cerrar]').onclick = cerrar;
}

// En la lobby: se abre sola si hay novedades sin ver; botones para volver a verlas y para las misiones.
export async function montarNovedades() {
  await quitarOcultas();
  const top = NOVEDADES[0];
  document.querySelectorAll('[data-novedades-abrir]').forEach((b) => {
    b.classList.toggle('hay', hayNovedades());
    b.onclick = () => abrirNovedades();
    // un cartel grande con la novedad más nueva (no un botoncito)
    if (top) {
      b.classList.add('lb-nov-grande');
      b.style.setProperty('--c', top.color);
      b.innerHTML = `<span class="lb-nov-img">${top.imagenes?.[0] ? `<img src="${top.imagenes[0]}" alt="">` : top.mini ? `<img src="${top.mini}" alt="">` : top.podio || top.cuenta ? arte(top, true) : ''}</span><span class="lb-nov-tx"><small>Novedades · ${NOVEDADES.length}</small><b>${esc(top.titulo)}</b><em>Ver todo lo nuevo</em></span>`;
    } else b.hidden = true;
  });
  // el panel holográfico de la cuenta regresiva en la escena (si el creador ocultó la novedad, tampoco va)
  if (NOVEDADES.some((n) => n.id === ID_NOVEDAD)) montarPanelLobby(document.querySelector('.lb-centro'), { alAbrir: abrirNovedades });
  else quitarPanelLobby();
  arrancarReloj();
  let auto = true;
  try { auto = localStorage.getItem('cadalado.novedades.auto') !== 'no'; } catch {}
  // Solo a quien ya es del club: a quien entra por primera vez no se le tapa la portada (le queda el botón).
  if (auto && hayNovedades() && await yo()) setTimeout(abrirNovedades, 700);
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
      <p class="mis-sub">Premios: <b>${t.premios.map((pr, i) => `${i + 1}º ${fmt(pr)}`).join(' · ')}</b> fichas, y el 1º se lleva la skin mítica de <b>Dobro</b> (si ya la tiene, otra mítica que le falte). Ganar contra personas suma ${d.puntos.contraPersonas} puntos; contra bots, ${d.puntos.contraBots} (hasta ${d.puntos.topeBotsDia} por día).</p>
      ${d.cuenta ? '' : '<p class="mis-aviso"><a href="/entrar">Entrá con tu cuenta</a> para sumar puntos: sin cuenta no se puede guardar.</p>'}
      ${d.lista.length ? `<ol class="mis-lista">${d.lista.map(fila).join('')}</ol>` : '<p class="mis-pod-nadie">Todavía nadie sumó puntos. ¡El primero que gane una partida se pone arriba!</p>'}
      ${d.yo && d.yo.puesto > 20 ? `<ol class="mis-lista">${fila(d.yo)}</ol>` : ''}
      <div class="mis-botones"><a class="nv-seguir" href="/truco/">Jugar Truco</a><button class="nv-accion" data-cerrar>Cerrar</button></div>
    </div>`;
  caja.querySelectorAll('[data-cerrar]').forEach((b) => (b.onclick = cerrar));
}
