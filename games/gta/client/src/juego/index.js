// Ferchus City 6: el juego en sí. Une la ciudad, los personajes, los autos, la red y la sala.
// La sala (servidor) decide vida, plata, armas, peatones, policía y misiones; cada navegador maneja
// su propio cuerpo y su auto, y lo comparte con el resto por la red directa (shared/public/red.js).
import * as T from 'three';
import { NPCS, SECRETOS } from '/comun/npcs.js';
import { RETIRADOS } from '/comun/npcs-retirados.js';
import { Red } from '/comun/red.js';
import { HISTORICOS } from '../../../lib/elenco-historico.js';
import { AUTOS, TIENDAS, DADORES, FICHAS, APARECER, alturaSuelo, mover, libre, distanciaRayo } from '../../../lib/mapa.js';
import { ARMAS, ORDEN_ARMAS } from '../../../lib/armas.js';
import { MISIONES, ZONA_PELEA, TALLER } from '../../../lib/misiones.js';
import { progreso, terminarCarga } from '../carga.js';
import { cargarGraficos, guardarGraficos, bajarUno } from './graficos.js';
import { crearCielo } from './cielo.js';
import { construirCiudad } from './ciudad.js';
import { Cuerpo, cargarMovimientos, precargar, ponerGorra, barraVida, cartelNombre } from './personajes.js';
import { crearModeloAuto, animarAuto, pintarAuto, quemarAuto, lucesAutos, Manejo, Transito, tipoDe } from './autos.js';
import { Efectos, Recolectables } from './fx.js';
import { modeloArma, ponerEnMano, BOCA } from './armas3d.js';
import { iniciarAudio, sonar, Motor, Sirena } from './audio.js';
import { Hud } from './hud.js';
import { Paneles } from './paneles.js';
import '../juego.css';

const club = window.ciudad, sala = club.sala;
let e = club.estado;
const YO = e.yo;
const catalogo = new Map([...NPCS, ...SECRETOS, ...RETIRADOS, ...HISTORICOS].map((n) => [n.id, n]));
const identidad = (id) => {
  const elegido = e.personajes?.[id] || 'ferchus', j = e.jugadores.find((x) => x.id === id);
  if (elegido === 'cuenta') {
    const skin = catalogo.get(j?.look?.npc);
    return skin ? { ...skin, look: { ...skin.look, estiloNpc: j.look.estiloNpc } }
      : { id: 'cuenta-' + id, nombre: j?.nombre, look: j?.look || {} };
  }
  return catalogo.get(elegido) || catalogo.get('ferchus');
};
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ahora = () => sala.ahora();
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ render
progreso(8, 'Encendiendo el motor gráfico…');
const g = cargarGraficos();
const canvas = document.querySelector('#game');
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: !!g.aa, powerPreference: 'high-performance', alpha: false, stencil: false });
} catch (err) {
  document.querySelector('#boot-msg').textContent = 'Tu navegador no pudo abrir los gráficos 3D. Probá activar la aceleración por hardware.';
  throw err;
}
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const escena = new T.Scene();
const camara = new T.PerspectiveCamera(62, innerWidth / innerHeight, .2, 1200);
const uniformes = { noche: { value: 0 }, tiempo: { value: 0 }, colorCielo: { value: new T.Color('#bfe3f7') } };
let perdido = false;
canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); perdido = true; window.__gta?.hud?.aviso('Los gráficos se reiniciaron: bajé la calidad.', 4000); });
canvas.addEventListener('webglcontextrestored', () => { perdido = false; Object.assign(g, { sombras: 0, res: Math.min(g.res, .7) }); aplicarGraficos(); });

const cielo = crearCielo(escena, g, uniformes);
progreso(18, 'Levantando edificios…');
await new Promise((r) => setTimeout(r, 30));
const ciudad = await construirCiudad(escena, g, uniformes);
progreso(40, 'Llamando a los vecinos…');
const fx = new Efectos(escena, g);
const recolectables = new Recolectables(escena);
const transito = new Transito(escena);

// modelos: los jugadores, los que atienden los locales y los que dan misiones primero
await cargarMovimientos().catch(() => null);
{
  const ids = new Set([...e.jugadores.map((j) => identidad(j.id).id), ...TIENDAS.map((t) => t.npc), ...DADORES.map((d) => d.npc), ...(e.peatones || []).slice(0, 14).map((n) => n.skin)]);
  let k = 0;
  await Promise.all([...ids].map((id) => precargar(id).then(() => progreso(40 + (++k / ids.size) * 45, 'Vistiendo personajes…'))));
}
progreso(88, 'Abriendo los locales…');

// ------------------------------------------------------------------ HUD y paneles
const hudRaiz = document.querySelector('#hud');
hudRaiz.className = 'g-hud';
const hud = new Hud(hudRaiz);
const enviar = (msg) => sala.enviar(msg);
const paneles = new Paneles(hudRaiz, {
  graficos: g, aplicarGraficos: () => aplicarGraficos(), enviar, estado: () => e, aviso: (t) => hud.aviso(t),
  miAuto: () => (manejo ? manejo.a : null),
  alCerrar: (era) => { teclas.clear(); clic = false; if (era === 'mini') bailando = false; },
  alComprar: (t, item) => { if (t.id === 'taller' && item.startsWith('pintar:') && manejo) { manejo.a.color = Number(item.slice(7)); pintarAuto(mallaAuto(manejo.a.id), manejo.a.color); } if (t.id === 'concesionaria') hud.aviso('Tu auto nuevo está en la puerta.'); if (t.id === 'bar') mareo = 8; },
  alEmpezarMision: (id) => { hud.grande(MISIONES[id].nombre.toUpperCase(), MISIONES[id].resumen, '#ffd21f', 3600); sonar.mision(); },
  alBailar: (si) => { bailando = si; },
});
club.error = (m) => { hud.aviso(m); sonar.error(); };

// ------------------------------------------------------------------ estado local
const p = { x: 0, y: .3, z: 22, yaw: Math.PI, vy: 0, enSuelo: true, aire: 0, vivo: true, vx: 0, vz: 0, volando: null, anim: 'quieto', n: 0 };
{
  const guardada = e.poses?.[YO];
  const a = guardada && libre(guardada.x, guardada.z, .4, guardada.y) ? guardada : APARECER[Math.floor(Math.random() * APARECER.length)];
  p.x = a.x; p.z = a.z; p.y = alturaSuelo(p.x, p.z);
  if (Number.isFinite(a.yaw)) p.yaw = a.yaw;
}
let camYaw = p.yaw, camPitch = .25, camLejos = false, camGolpe = 0;
let arma = 'punos', apunta = false, clic = false, ataqueHasta = 0, combo = 0, ultimoTiro = 0, chat = false, bailando = false, mareo = 0;
let manejo = null, autoOcupado = false, bajeEn = 0;
const teclas = new Set();
const lote = { arma: null, gastadas: 0, golpes: [] };
let seq = Date.now(), movimientoEnCurso = null, ultimoMover = 0, reapareciendo = false, vidaAntes = e.vida?.[YO] ?? 100, muertoDesde = 0, muertePierde = 0;

// mi cuerpo
let miPersonaje = identidad(YO), yoCuerpo = new Cuerpo(miPersonaje, { sombras: true });
escena.add(yoCuerpo.grupo);
const armas3d = new Map();
const armaDe = (id) => { if (!armas3d.has(id)) { const m = modeloArma(id); if (m) m.userData.id = id; armas3d.set(id, m); } return armas3d.get(id); };
let miArma = null;

// ------------------------------------------------------------------ red directa con los otros jugadores
const remotos = new Map(); // id → { cuerpo, nombre, pose, objetivo, ... }
const red = new Red({ sala, code: e.code, miId: YO, ruta: '/api/gta', accionPlanB: 'mensaje', cadaHttp: 500, cadaVivo: 80, alRecibir: recibirPose, alMensaje: recibirMensaje });
function recibirPose(id, s) {
  const r = remotos.get(id); if (!r || typeof s !== 'string') return;
  const v = s.split(',');
  const num = (i) => Number(v[i]) || 0;
  r.pose = { x: num(0), y: num(1), z: num(2), yaw: num(3), anim: v[4] || 'quieto', arma: v[5] || 'punos', apunta: v[6] === '1', ax: num(7), ay: num(8), az: num(9), car: v[10] === '' ? null : Number(v[10]), cx: num(11), cz: num(12), cyaw: num(13), cs: num(14), cy: num(15), n: num(16), t: performance.now() };
}
function recibirMensaje(id, m) {
  if (!m || typeof m !== 'object') return;
  const r = remotos.get(id);
  const dist = r?.pose ? d2(r.pose, p) : 30;
  if (m.k === 'tiro' && Array.isArray(m.a) && Array.isArray(m.b)) { fx.disparo(new T.Vector3(...m.a), new T.Vector3(...m.b)); fx.impacto(...m.b); sonar.disparo(m.arma, dist); }
  if (m.k === 'pina') sonar.pina(dist);
  if (m.k === 'bocina') sonar.bocina(dist);
  if (m.k === 'granada' && Array.isArray(m.a)) granadas.push({ pos: new T.Vector3(...m.a), vel: new T.Vector3(...m.v), t: 0, mia: false, malla: nuevaGranada() });
}

// ------------------------------------------------------------------ autos compartidos
const autos = new Map(); // id → { datos, malla, objetivo }
function datosAuto(id) {
  const v = e.vehiculos?.[id] || AUTOS.find((a) => a.id === Number(id));
  return v;
}
function mallaAuto(id) { return autos.get(Number(id))?.malla; }
function sincronizarAutos() {
  const ids = new Set([...AUTOS.map((a) => a.id), ...Object.keys(e.vehiculos || {}).map(Number)]);
  for (const id of ids) {
    const v = datosAuto(id); if (!v) continue;
    let a = autos.get(id);
    if (!a || a.datos.tipo !== v.tipo) {
      a?.malla.removeFromParent();
      const malla = crearModeloAuto(v.tipo, v.color); malla.userData.color = v.color;
      malla.position.set(v.x, alturaSuelo(v.x, v.z), v.z); malla.rotation.y = v.yaw;
      escena.add(malla);
      a = { datos: { ...v }, malla, x: v.x, z: v.z, yaw: v.yaw, speed: 0, y: 0 };
      autos.set(id, a);
    }
    if (a.datos.color !== v.color) { a.malla.userData.color = v.color; pintarAuto(a.malla, v.color); }
    if (!!a.datos.roto !== !!v.roto) quemarAuto(a.malla, !!v.roto);
    a.datos = { ...v };
  }
  for (const [id, a] of autos) if (!ids.has(id)) { a.malla.removeFromParent(); autos.delete(id); }
}
sincronizarAutos();
// patrulleros de la policía (los maneja el servidor)
const patrullas = new Map();

// ------------------------------------------------------------------ peatones
const npcs = new Map(); // id → { n (datos del servidor), cuerpo, pos, vel, ... }
function cuerpoNpc(n) {
  const c = new Cuerpo(catalogo.get(n.skin) || { id: n.skin, look: {} });
  if (n.tipo === 'poli') ponerGorra(c);
  escena.add(c.grupo);
  return c;
}
// los que atienden los locales y los que dan misiones (decorado: no los simula el servidor)
const fijos = [];
for (const t of TIENDAS) {
  const c = new Cuerpo(catalogo.get(t.npc) || { id: t.npc, look: {} }); c.grupo.position.set(t.npcPos.x, alturaSuelo(t.npcPos.x, t.npcPos.z), t.npcPos.z); c.grupo.rotation.y = t.npcPos.yaw + Math.PI;
  escena.add(c.grupo); fijos.push({ c, tienda: t, anim: 'quieto' });
}
for (const d of DADORES) {
  const c = new Cuerpo(catalogo.get(d.npc) || { id: d.npc, look: {} }); c.grupo.position.set(d.x, alturaSuelo(d.x, d.z), d.z);
  escena.add(c.grupo); fijos.push({ c, dador: d, anim: 'habla' });
}
for (const f of fijos) { f.c.poner(f.anim); f.c.alCargar = () => f.c.poner(f.anim, { reiniciar: true }); }

// ------------------------------------------------------------------ granadas en el aire
const granadas = [];
const geoGranada = new T.IcosahedronGeometry(.09, 1), matGranada = new T.MeshLambertMaterial({ color: '#3d5a2a' });
const nuevaGranada = () => { const m = new T.Mesh(geoGranada, matGranada); escena.add(m); return m; };

// ------------------------------------------------------------------ calidad gráfica en vivo
function aplicarGraficos() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  renderer.setPixelRatio(dpr * g.res);
  renderer.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight; camara.far = g.distancia + 80; camara.updateProjectionMatrix();
  cielo.ajustar(g);
  for (const m of ciudad.deco || []) if (m.userData.total) m.count = Math.ceil(m.userData.total * g.deco);
  ciudad.fachadas.castShadow = g.sombras > 0;
  fx.humo.mat.uniforms.uEscala.value = fx.luz.mat.uniforms.uEscala.value = innerHeight * dpr * g.res * .9;
}
addEventListener('resize', aplicarGraficos);
aplicarGraficos();

// ------------------------------------------------------------------ controles
const enJuego = () => !paneles.abierto() && !chat && !hud.mapaAbierto && !document.hidden;
function soltarControles() {
  teclas.clear();
  clic = false;
  apunta = false;
}
const capturar = () => { if (enJuego() && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {}); };
canvas.addEventListener('click', () => { iniciarAudio(); capturar(); });
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('mousedown', (ev) => {
  iniciarAudio();
  if (!enJuego()) return;
  if (ev.button === 0) { clic = true; if (p.vivo) atacar(true); }
  if (ev.button === 2) apunta = true;
});
addEventListener('mouseup', (ev) => { if (ev.button === 0) clic = false; if (ev.button === 2) apunta = false; });
let arrastre = false, ignorarMouse = 0;
addEventListener('mousemove', (ev) => {
  if (!enJuego()) return;
  const libreMouse = document.pointerLockElement === canvas;
  if (!libreMouse && !(ev.buttons & 3)) return;
  // Chrome a veces manda un salto enorme justo al capturar el mouse: se ignora
  if (ignorarMouse > 0) { ignorarMouse--; return; }
  const mx = Math.max(-120, Math.min(120, ev.movementX)), my = Math.max(-120, Math.min(120, ev.movementY));
  const k = apunta ? .0022 : .0034;
  camYaw -= mx * k; camPitch = Math.max(-.6, Math.min(1.1, camPitch + my * k * .8));
  arrastre = true;
});
addEventListener('wheel', (ev) => { if (!enJuego() || manejo) return; cambiarArma(ev.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener('blur', soltarControles);
document.addEventListener('visibilitychange', () => { if (document.hidden) soltarControles(); });
document.addEventListener('pointerlockchange', () => { ignorarMouse = 2; if (!document.pointerLockElement) soltarControles(); });

function misArmas() { const inv = e.armas?.[YO] || { punos: 1 }; return ORDEN_ARMAS.filter((k) => k === 'punos' || (Object.hasOwn(inv, k) && (ARMAS[k].tipo !== 'lanzar' || inv[k] > 0))); }
function cambiarArma(dir) { const l = misArmas(); arma = l[(l.indexOf(arma) + dir + l.length) % l.length]; sonar.clic(); }

addEventListener('keydown', (ev) => {
  iniciarAudio();
  if (ev.repeat && ['Escape', 'KeyM', 'KeyT'].includes(ev.code)) return;
  if (chat) { if (ev.code === 'Escape') { ev.preventDefault(); abrirChat(false); } return; }
  if (paneles.abierto()) { if (ev.code === 'Escape' && paneles.actual !== 'muerte') { ev.preventDefault(); paneles.cerrar(); } return; }
  if (ev.code === 'Escape') { ev.preventDefault(); soltarControles(); if (hud.mapaAbierto) return hud.abrirMapa(false); paneles.pausa(); document.exitPointerLock?.(); return; }
  if (ev.code === 'KeyM') { soltarControles(); if (!hud.mapaAbierto) document.exitPointerLock?.(); hud.abrirMapa(!hud.mapaAbierto); return; }
  if (hud.mapaAbierto) return;
  if (ev.code === 'KeyT') { ev.preventDefault(); abrirChat(true); return; }
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) ev.preventDefault();
  teclas.add(ev.code);
  if (ev.repeat || !p.vivo) return;
  if (ev.code === 'KeyF') autoEntrarSalir();
  if (ev.code === 'KeyE') interactuar();
  if (ev.code === 'KeyC') camLejos = !camLejos;
  if (ev.code === 'KeyH' && manejo) { sonar.bocina(); red.todos({ k: 'bocina' }); for (const n of npcs.values()) if (d2(n.pos, p) < 14 && n.n.e === 'pasea') n.susto = .8; }
  if (ev.code === 'KeyQ' && e.mision?.[YO]) enviar({ t: 'misionDejar' });
  if (ev.code === 'Space' && !manejo && p.enSuelo && !p.volando) { p.vy = 6.4; p.enSuelo = false; poner('salto'); sonar.salto(); }
  const num = /^Digit([1-7])$/.exec(ev.code);
  if (num && !manejo) { const id = ORDEN_ARMAS[Number(num[1]) - 1]; if (misArmas().includes(id)) { arma = id; sonar.clic(); } else hud.aviso(`No tenés ${ARMAS[id].nombre.toLowerCase()}. Se compran en la armería.`); }
});
addEventListener('keyup', (ev) => teclas.delete(ev.code));
function abrirChat(si) {
  chat = si; const f = document.querySelector('#g-chat'), inp = f.querySelector('input');
  f.hidden = !si; soltarControles();
  if (si) { document.exitPointerLock?.(); inp.focus(); } else inp.blur();
}
document.querySelector('#g-chat').onsubmit = (ev) => { ev.preventDefault(); const inp = ev.target.querySelector('input'); if (inp.value.trim()) enviar({ t: 'chat', texto: inp.value }); inp.value = ''; abrirChat(false); };

// ------------------------------------------------------------------ animación del jugador
const UNA_VEZ = new Set(['salto', 'pina', 'pina2', 'patada', 'batazo', 'golpe', 'granada', 'tumba', 'levanta', 'vuela', 'muerto']);
function poner(anim, opts) { p.anim = anim; if (UNA_VEZ.has(anim)) p.n++; yoCuerpo.poner(anim, { reiniciar: UNA_VEZ.has(anim), ...opts }); p.animDesde = performance.now(); }

// ------------------------------------------------------------------ autos: subir, bajar, robar
async function autoEntrarSalir() {
  if (autoOcupado) return;
  autoOcupado = true;
  try {
    if (manejo) {
      if (Math.abs(manejo.a.speed) > 14) return hud.aviso('Frená un poco para bajarte.');
      const actual = manejo, a = actual.a, s = tipoDe(a.tipo);
      const lateral = s.w / 2 + .9, longitudinal = s.l / 2 + .9;
      const dx = Math.cos(a.yaw), dz = -Math.sin(a.yaw);
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
      const opciones = [
        [a.x - dx * lateral, a.z - dz * lateral],
        [a.x + dx * lateral, a.z + dz * lateral],
        [a.x - fx * longitudinal, a.z - fz * longitudinal],
        [a.x + fx * longitudinal, a.z + fz * longitudinal],
      ];
      const salida = opciones.find(([x, z]) => libre(x, z, .45));
      if (!salida || actual.aire) return hud.aviso('Buscá un lugar libre para bajar.');
      const mov = await moverServidor(true);
      if (!mov || mov.error || manejo !== actual || !p.vivo) return;
      const r = await enviar({ t: 'soltar' });
      if (!r || r.error || manejo !== actual || !p.vivo) return;
      [p.x, p.z] = salida;
      p.y = alturaSuelo(p.x, p.z);
      p.yaw = a.yaw;
      p.vx = p.vz = p.vy = 0;
      p.enSuelo = true;
      manejo = null; bajeEn = performance.now(); yoCuerpo.pose.auto = null; poner('quieto');
      const au = autos.get(a.id);
      if (au) { au.x = a.x; au.z = a.z; au.yaw = a.yaw; au.speed = 0; au.local = performance.now(); }
      await moverServidor(true);
      return;
    }
    // el auto de la sala más cercano
    let mejor = null, dm = 5.2;
    for (const [id, a] of autos) { const d = d2(a, p); if (d < dm && !a.datos.roto && (!a.datos.owner || a.datos.owner === YO)) { dm = d; mejor = id; } }
    if (mejor != null) { const mov = await moverServidor(true); if (!mov || mov.error || !p.vivo) return; const r = await enviar({ t: 'tomar', id: mejor }); if (r && !r.error) subirA(mejor); return; }
    const t = transito.cercano(p, 5.5);
    if (t) {
      const mov = await moverServidor(true);
      if (!mov || mov.error || !p.vivo) return;
      const datos = { t: 'robarTransito', tipo: t.tipo, color: t.color, x: t.x, z: t.z, yaw: t.yaw };
      const r = await enviar(datos);
      if (r && !r.error) {
        transito.sacar(t);
        const v = Object.values(e.vehiculos || {}).find((x) => x.owner === YO);
        if (v) subirA(v.id);
      }
      return;
    }
    hud.aviso('Acercate a un auto y apretá F.');
  } finally { autoOcupado = false; }
}
function subirA(id) {
  sincronizarAutos();
  const v = datosAuto(id), a = autos.get(Number(id));
  if (!v || !a) return;
  manejo = new Manejo({ id: Number(id), tipo: v.tipo, color: v.color, x: v.x, z: v.z, yaw: v.yaw, speed: 0, hp: v.hp ?? 100 });
  yoCuerpo.pose.auto = { asiento: a.malla.userData.asiento + .35 };
  yoCuerpo.pose.apunta = null; apunta = false;
  poner('quieto');
  if (v.tipo === 'patrullero') hud.aviso('Te robaste un patrullero. La policía se dio cuenta.');
}

// ------------------------------------------------------------------ interacción (E)
function cercaDeAlgo() {
  for (const t of TIENDAS) { const d = d2(t.puerta, p); if (d < (t.auto ? 9 : 3.2) && (!manejo || t.auto)) return { tienda: t }; }
  for (const dd of DADORES) {
    const requiereAuto = MISIONES[dd.id].requiere;
    if (manejo && !requiereAuto) continue;
    if (d2(dd, p) < (manejo ? 6.5 : 3)) return { dador: dd };
  }
  return null;
}
function interactuar() {
  const c = cercaDeAlgo(); if (!c) return;
  document.exitPointerLock?.(); soltarControles();
  if (c.tienda) paneles.tienda(c.tienda);
  if (c.dador) paneles.mision(c.dador, { hecha: e.hechas?.[YO]?.[c.dador.id] || 0, ocupado: !!e.mision?.[YO] });
}

// ------------------------------------------------------------------ pelear y disparar
const rayo = new T.Vector3(), origen = new T.Vector3(), tmp = new T.Vector3();
function objetivos() {
  const lista = [];
  for (const n of npcs.values()) if (n.n.hp > 0 && n.n.e !== 'muerto' && n.cuerpo) lista.push({ tipo: 'npc', id: n.n.id, x: n.pos.x, y: n.pos.y, z: n.pos.z, r: .38, h: n.n.e === 'tirado' || n.n.e === 'vuela' ? .6 : 1.8, ref: n });
  if (e.fuegoAmigo) for (const [id, r] of remotos) if (r.pose && r.pose.car == null && r.vivo !== false) lista.push({ tipo: 'jugador', id, x: r.pos.x, y: r.pos.y, z: r.pos.z, r: .4, h: 1.8 });
  return lista;
}
// rayo 3D contra cilindros verticales; devuelve el más cercano
function pegarRayo(o, d, max) {
  let mejor = null, tMin = max;
  const h = Math.hypot(d.x, d.z) || 1e-6;
  // paredes (en 2D, con la altura del rayo)
  const pared = distanciaRayo(o.x, o.z, d.x, d.z, max * h, 1.2) / h;
  if (pared < tMin) tMin = pared;
  // piso
  if (d.y < -1e-3) { const tp = (alturaSuelo(o.x, o.z) - o.y) / d.y; if (tp > 0 && tp < tMin) tMin = tp; }
  for (const c of objetivos()) {
    const ox = o.x - c.x, oz = o.z - c.z, A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - c.r * c.r;
    const disc = B * B - 4 * A * C; if (disc < 0) continue;
    const t = (-B - Math.sqrt(disc)) / (2 * A);
    if (t < .3 || t > tMin) continue;
    const y = o.y + d.y * t;
    if (y < c.y - .1 || y > c.y + c.h + .1) continue;
    tMin = t; mejor = { ...c, cabeza: c.h > 1 && y > c.y + c.h - .3 };
  }
  for (const [id, a] of autos) {
    if (manejo && a === autos.get(manejo.a.id)) continue;
    const s = tipoDe(a.datos.tipo), r = s.w * .6;
    const ox = o.x - a.x, oz = o.z - a.z, A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - r * r, disc = B * B - 4 * A * C;
    if (disc < 0) continue;
    const t = (-B - Math.sqrt(disc)) / (2 * A); if (t < .3 || t > tMin) continue;
    const y = o.y + d.y * t; if (y > a.y + 1.6) continue;
    tMin = t; mejor = { tipo: 'auto', id };
  }
  for (const a of transito.autos) {
    const ox = o.x - a.x, oz = o.z - a.z, r = 1.1, A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - r * r, disc = B * B - 4 * A * C;
    if (disc < 0) continue;
    const t = (-B - Math.sqrt(disc)) / (2 * A); if (t < .3 || t > tMin) continue;
    if (o.y + d.y * t > 1.7) continue;
    tMin = t; mejor = { tipo: 'transito', ref: a };
  }
  return { t: tMin, golpe: mejor, punto: o.clone().addScaledVector(d, tMin) };
}
function municion() { return e.armas?.[YO]?.[arma] ?? 0; }
function atacar(primer = false) {
  const a = ARMAS[arma]; if (!a || !p.vivo || bailando) return;
  const t = performance.now();
  if (t < ultimoTiro + a.cadencia) return;
  if (manejo && a.tipo !== 'bala') return;
  if (!primer && !a.auto) return;
  ultimoTiro = t;
  if (a.tipo === 'cuerpo') return golpear(a);
  if (a.tipo === 'lanzar') return tirarGranada();
  if (municion() - (lote.arma === arma ? lote.gastadas : 0) <= 0) { if (primer) { sonar.vacio(); hud.aviso('Sin balas. Comprá en la armería.'); } return; }
  disparar(a);
}
function golpear(a) {
  const anim = arma === 'bate' ? 'batazo' : ['pina', 'pina2', 'patada'][combo++ % 3];
  // ayuda: si hay alguien cerca y más o menos adelante de la cámara, se gira hacia él
  let yaw = camYaw, mejor = 1e9, paso = null;
  for (const c of objetivos()) {
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
    if (d > a.alcance + 1.6 || Math.abs(c.y - p.y) > 1.2) continue;
    const cos = (dx * Math.sin(camYaw) + dz * Math.cos(camYaw)) / (d || 1);
    if (cos < .2 && d > 1.6) continue;
    const puntaje = d - cos * 1.5;
    if (puntaje < mejor) { mejor = puntaje; yaw = Math.atan2(dx, dz); const k = d > a.alcance - .2 ? Math.min(.9, d - a.alcance + .4) / d : 0; paso = [dx * k, dz * k]; }
  }
  if (paso) mover(p, paso[0], paso[1], .4);
  p.yaw = yaw; poner(anim, { velocidad: 1.35 });
  ataqueHasta = performance.now() + a.cadencia;
  sonar.aire(); red.todos({ k: 'pina' });
  setTimeout(() => {
    if (!p.vivo) return;
    const fw = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
    let pego = false;
    for (const c of objetivos()) {
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
      if (d > a.alcance + .3 || (dx * fw.x + dz * fw.z) / (d || 1) < .35 || Math.abs(c.y - p.y) > 1.2) continue;
      sumarGolpe(c.tipo === 'npc' ? { npc: c.id } : { jugador: c.id });
      fx.golpe(c.x, c.y + 1.3, c.z); pego = true;
      if (c.ref) c.ref.local = { e: a.dano >= 30 && Math.random() < .3 ? 'tumba' : 'golpe', hasta: performance.now() + 600 };
      if (arma === 'punos') break;
    }
    for (const [id, au] of autos) if (arma === 'bate' && d2(au, p) < 2.8 && !au.datos.roto) { sumarGolpe({ auto: id }); pego = true; fx.chispas(au.x, 1, au.z, 6); }
    if (pego) { (arma === 'bate' ? sonar.bate : sonar.pina)(); hud.acierto(); camGolpe = .12; }
    else if (lote.arma !== arma) { lote.arma = arma; } // el servidor igual cuenta la cadencia
  }, arma === 'bate' ? 260 : 180);
}
function sumarGolpe(gp) {
  if (lote.arma && lote.arma !== arma) enviarLote();
  lote.arma = arma; lote.golpes.push(gp);
}
function disparar(a) {
  const n = a.perdigones || 1;
  camara.getWorldDirection(rayo);
  origen.copy(camara.position);
  // la puntería abre si corrés o no apuntás
  const mov = Math.hypot(p.vx, p.vz), abre = (a.abre || .02) * (apunta ? 1 : 2.2) * (mov > 3 ? 1.6 : 1) * (manejo ? 1.8 : 1);
  const boca = miArma ? miArma.localToWorld(new T.Vector3(0, .06, BOCA[arma] || .3)) : tmp.set(p.x, p.y + 1.4, p.z).clone();
  let pego = false;
  for (let i = 0; i < n; i++) {
    const d = rayo.clone().add(new T.Vector3((Math.random() - .5) * abre * 2, (Math.random() - .5) * abre * 2, (Math.random() - .5) * abre * 2)).normalize();
    // el tiro sale desde la cámara pero empieza delante del jugador (para no pegarle a la pared de atrás)
    const adelante = origen.clone().addScaledVector(d, Math.max(0, camara.position.distanceTo(tmp.set(p.x, p.y + 1.4, p.z)) - .3));
    const r = pegarRayo(adelante, d, a.alcance);
    if (i === 0 || r.golpe) fx.disparo(boca, r.punto, i < 2);
    if (r.golpe) {
      pego = true;
      if (r.golpe.tipo === 'npc') { sumarGolpe({ npc: r.golpe.id, cabeza: r.golpe.cabeza || undefined }); fx.impacto(r.punto.x, r.punto.y, r.punto.z, true); r.golpe.ref.local = { e: 'golpe', hasta: performance.now() + 450 }; hud.acierto(r.golpe.cabeza); }
      else if (r.golpe.tipo === 'jugador') { sumarGolpe({ jugador: r.golpe.id, cabeza: r.golpe.cabeza || undefined }); fx.impacto(r.punto.x, r.punto.y, r.punto.z, true); hud.acierto(r.golpe.cabeza); }
      else if (r.golpe.tipo === 'auto') { sumarGolpe({ auto: r.golpe.id }); fx.impacto(r.punto.x, r.punto.y, r.punto.z); }
      else if (r.golpe.tipo === 'transito') { fx.impacto(r.punto.x, r.punto.y, r.punto.z); r.golpe.ref.huye = 4; }
    } else if (r.t < a.alcance) fx.impacto(r.punto.x, r.punto.y, r.punto.z);
    if (i === 0) red.todos({ k: 'tiro', arma, a: [boca.x, boca.y, boca.z].map((v) => Math.round(v * 100) / 100), b: [r.punto.x, r.punto.y, r.punto.z].map((v) => Math.round(v * 100) / 100) });
  }
  if (lote.arma && lote.arma !== arma) enviarLote();
  lote.arma = arma; lote.gastadas++;
  sonar.disparo(arma);
  camGolpe = arma === 'escopeta' ? .25 : .08;
  if (!pego && !manejo) p.yaw = camYaw;
  // los civiles cercanos se asustan enseguida (el servidor después confirma)
  for (const nn of npcs.values()) if (nn.n.tipo === 'civil' && d2(nn.pos, p) < 25 && nn.n.e === 'pasea') nn.susto = 1;
}
function tirarGranada() {
  camara.getWorldDirection(rayo);
  poner('granada', { velocidad: 1.3 }); p.yaw = camYaw;
  setTimeout(() => {
    const desde = new T.Vector3(p.x, p.y + 1.7, p.z).addScaledVector(new T.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), .4);
    const v = new T.Vector3(rayo.x, Math.max(.25, rayo.y + .35), rayo.z).normalize().multiplyScalar(17);
    granadas.push({ pos: desde, vel: v, t: 0, mia: true, malla: nuevaGranada() });
    red.todos({ k: 'granada', a: [desde.x, desde.y, desde.z], v: [v.x, v.y, v.z] });
  }, 350);
}
function enviarLote() {
  if (!lote.arma || (!lote.gastadas && !lote.golpes.length)) { lote.arma = null; return; }
  const msg = { t: 'tiros', arma: lote.arma, gastadas: lote.gastadas, golpes: lote.golpes };
  lote.arma = null; lote.gastadas = 0; lote.golpes = [];
  enviar(msg);
}
setInterval(enviarLote, 200);

// ------------------------------------------------------------------ servidor: posición cada ~300 ms
async function moverServidor(forzar = false) {
  if (movimientoEnCurso && !forzar) return null;
  // Las interacciones esperan la posición en curso y después mandan la más reciente.
  while (movimientoEnCurso) await movimientoEnCurso;
  ultimoMover = performance.now();
  const a = manejo?.a;
  const envio = enviar({
    t: 'mover', seq: ++seq, p: { x: p.x, y: p.y, z: p.z, yaw: p.yaw },
    auto: a ? { x: a.x, z: a.z, yaw: a.yaw, speed: a.speed } : undefined,
  });
  movimientoEnCurso = envio;
  try { return await envio; }
  finally { if (movimientoEnCurso === envio) movimientoEnCurso = null; }
}

// ------------------------------------------------------------------ estado del servidor
function actualizar(nuevo) {
  const antes = e; e = nuevo;
  // mi personaje cambió
  const id = identidad(YO);
  if (id.id !== miPersonaje.id || id.look?.estiloNpc !== miPersonaje.look?.estiloNpc) {
    miPersonaje = id; const pose = yoCuerpo.pose; yoCuerpo.dispose();
    yoCuerpo = new Cuerpo(id, { sombras: true }); yoCuerpo.pose = pose; escena.add(yoCuerpo.grupo);
    yoCuerpo.alCargar = () => yoCuerpo.poner(p.anim, { reiniciar: true });
  }
  // vida: si bajó, dolor; si llegó a cero, al piso
  const vida = e.vida?.[YO] ?? 100;
  if (vida < vidaAntes && p.vivo) { hud.dolor((vidaAntes - vida) / 25); camGolpe = .15; if (!manejo && vida > 0 && !p.volando && !UNA_VEZ.has(p.anim)) poner('golpe', { velocidad: 1.4 }); }
  if (vida <= 0 && p.vivo) morirme();
  if (vida > 0 && !p.vivo) revivir();
  vidaAntes = vida;
  // auto: me lo sacaron (explotó, o el servidor me bajó)
  if (manejo) {
    const v = e.vehiculos?.[manejo.a.id];
    if ((!v || v.owner !== YO) && !autoOcupado) { manejo = null; yoCuerpo.pose.auto = null; if (p.vivo) poner('quieto'); }
    else if (v) { manejo.a.hp = v.hp; manejo.a.color = v.color; }
  } else if (!autoOcupado && performance.now() - bajeEn > 2500 && p.vivo) {
    const v = Object.values(e.vehiculos || {}).find((x) => x.owner === YO && !x.roto);
    if (v) subirA(v.id);
  }
  sincronizarAutos();
  // peatones
  const vistos = new Set();
  for (const n of e.peatones || []) {
    vistos.add(n.id);
    let x = npcs.get(n.id);
    if (!x) { x = { n, pos: { x: n.x, y: n.y, z: n.z }, srv: { x: n.x, z: n.z, t: performance.now() }, vel: { x: 0, z: 0 }, yaw: n.yaw, cuerpo: null }; npcs.set(n.id, x); }
    else {
      const t = performance.now(), dt = (t - x.srv.t) / 1000;
      if (dt > .05 && n.e !== 'vuela') { x.vel.x = x.vel.x * .3 + (n.x - x.srv.x) / dt * .7; x.vel.z = x.vel.z * .3 + (n.z - x.srv.z) / dt * .7; }
      x.srv = { x: n.x, z: n.z, t };
      if (n.e === 'vuela' && x.n.e !== 'vuela' && !x.vuela) x.vuela = { x: n.x, y: n.y, z: n.z, vx: n.vx, vy: n.vy, vz: n.vz };
      if (n.e !== 'vuela') x.vuela = null;
      if (n.tiro && n.tiro.t !== x.n.tiro?.t) tiroNpc(x, n);
      if (n.p && n.p !== x.n.p) { x.pina = n.p; x.pinaN = (x.pinaN || 0) + 1; }
      if (n.e === 'muerto' && x.n.e !== 'muerto') sonar.grito(d2(x.pos, p));
      x.n = n;
    }
  }
  for (const [id, x] of npcs) if (!vistos.has(id)) { x.cuerpo?.dispose(); x.barra?.removeFromParent(); x.arma?.removeFromParent(); npcs.delete(id); }
  // patrulleros
  const ps = new Set();
  for (const v of e.patrullas || []) {
    ps.add(v.id);
    let a = patrullas.get(v.id);
    if (!a) { a = { malla: crearModeloAuto('patrullero', 0), x: v.x, z: v.z, yaw: v.yaw }; escena.add(a.malla); patrullas.set(v.id, a); }
    a.srv = { ...v, t: performance.now() };
  }
  for (const [id, a] of patrullas) if (!ps.has(id)) { a.malla.removeFromParent(); patrullas.delete(id); }
  // jugadores
  const online = new Set();
  for (const j of e.jugadores) {
    if (j.id === YO || !j.online) continue;
    online.add(j.id);
    const personaje = identidad(j.id);
    let r = remotos.get(j.id);
    if (!r || r.personaje.id !== personaje.id || r.personaje.look?.estiloNpc !== personaje.look?.estiloNpc) {
      if (r) { r.cuerpo.dispose(); r.nombre.removeFromParent(); }
      const c = new Cuerpo(personaje, { sombras: g.sombras > 0 }); escena.add(c.grupo);
      const nombre = cartelNombre(j.nombre, '#ed62a6'); escena.add(nombre);
      const sp = e.poses?.[j.id] || { x: 0, z: 0, y: 0 };
      r = { cuerpo: c, nombre, personaje, pos: { x: sp.x, y: sp.y || 0, z: sp.z }, yaw: 0, ultimaN: 0, arma: null, nombreTxt: j.nombre };
      remotos.set(j.id, r);
    }
    r.vivo = (e.vida?.[j.id] ?? 100) > 0;
    r.srvPose = e.poses?.[j.id];
  }
  for (const [id, r] of remotos) if (!online.has(id)) { r.cuerpo.dispose(); r.nombre.removeFromParent(); r.arma?.removeFromParent(); remotos.delete(id); }
  red.sincronizar([...online]);
  // misiones
  const m = e.mision?.[YO], ma = antes.mision?.[YO];
  if (m && ma && m.paso !== ma.paso) { sonar.checkpoint(); hud.suma(`${m.paso}/${m.puntos?.length || ''}`, '#ffd21f'); }
  if (m?.id === 'taxi' && ma?.id === 'taxi' && m.fase !== ma.fase) { sonar.checkpoint(); hud.aviso(m.fase === 'llevar' ? 'Llevalo al destino marcado.' : 'Buscá al próximo pasajero.'); }
  if (m?.id === 'caos' && ma?.id === 'caos' && m.cuenta !== ma.cuenta) hud.suma(`${m.cuenta}/${MISIONES.caos.meta}`, '#ffd21f');
  // armas que ya no tengo
  if (!misArmas().includes(arma)) arma = 'punos';
}
club.actualizar = (x) => { try { actualizar(x); } catch (err) { console.error(err); } };

function evento(ev) {
  if (ev.k === 'senal') return red.senal(ev.de, ev.data);
  if (ev.k === 'msg') return recibirMensaje(ev.de, ev.datos);
  if (ev.k === 'chat') return hud.chat(ev.nombre || 'Sala', ev.texto);
  if (ev.k === 'plata') {
    sonar.plata(); fx.plata(p.x, p.y + 1.5, p.z);
    if (ev.motivo === 'ficha') hud.grande('FICHA DORADA', `+$${ev.monto} · ${(e.fichas?.[YO] || []).length}/16`, '#ffcf3a');
    else if (ev.motivo === 'todas') hud.grande('¡TODAS LAS FICHAS!', `+$${ev.monto.toLocaleString('es-AR')}`, '#ffcf3a', 5000);
    else if (ev.motivo === 'salto') hud.grande('SALTO ÚNICO', `+$${ev.monto}`, '#51cbd2');
    else hud.suma(`+$${ev.monto}`);
  }
  if (ev.k === 'mision') {
    const def = MISIONES[ev.mision];
    if (ev.fin === 'ok') { hud.grande('MISIÓN CUMPLIDA', `${def?.nombre || ''}${ev.pago ? ' · +$' + ev.pago.toLocaleString('es-AR') : ''}`, '#c8f449', 4200); sonar.mision(); }
    else { hud.grande('MISIÓN FALLIDA', ev.motivo || '', '#ff5a5a', 3600); sonar.fallo(); }
  }
  if (ev.k === 'muerte') { if (ev.quien === YO) muertePierde = ev.pierde || 0; }
  if (ev.k === 'boom') { const d = Math.hypot(ev.x - p.x, ev.z - p.z); fx.explosion(ev.x, alturaSuelo(ev.x, ev.z), ev.z, ev.radio); sonar.explosion(d); camGolpe = Math.max(camGolpe, Math.max(0, .6 - d / 60)); }
  if (ev.k === 'empujon' && !manejo) { const dx = p.x - ev.x, dz = p.z - ev.z, l = Math.hypot(dx, dz) || 1; volarYo(dx / l * 9 * ev.f, 5 + 5 * ev.f, dz / l * 9 * ev.f); }
  if (ev.k === 'atropello' && !manejo) volarYo(ev.vx * .7, 4 + ev.v * .2, ev.vz * .7);
  if (ev.k === 'aviso' && ev.texto === 'sin-armas') hud.aviso('En la pelea clandestina, solo piñas.');
  if (ev.k === 'ronda') { hud.grande(`RONDA ${ev.ronda}`, 'A las piñas', '#ffd21f', 2400); sonar.checkpoint(); }
}
club.evento = (ev) => { try { evento(ev); } catch (err) { console.error(err); } };

function volarYo(vx, vy, vz) { p.volando = { vx, vy, vz }; p.enSuelo = false; poner('vuela'); }
function morirme() {
  p.vivo = false; muertoDesde = performance.now(); soltarControles(); hud.abrirMapa(false);
  if (chat) abrirChat(false);
  if (manejo) { manejo = null; yoCuerpo.pose.auto = null; }
  poner(Math.random() < .5 ? 'muerto' : 'muerto2');
  cartelMuerte(true);
  sonar.muerte?.();
  setTimeout(() => { if (!p.vivo) { document.exitPointerLock?.(); paneles.muerte(muertePierde, reaparecer); } }, 2300);
}
async function reaparecer() {
  if (reapareciendo) return;
  reapareciendo = true;
  try {
    const r = await enviar({ t: 'reaparecer' });
    if (!r || r.error) return;
    if (!p.vivo) revivir();
    moverServidor(true);
  } finally { reapareciendo = false; }
}
function revivir() {
  const pos = e.poses?.[YO];
  if (pos) {
    p.x = pos.x; p.z = pos.z; p.y = alturaSuelo(pos.x, pos.z); p.yaw = pos.yaw;
    camYaw = p.yaw;
  }
  p.vivo = true; p.volando = null;
  p.vx = p.vz = p.vy = p.aire = 0;
  p.enSuelo = true;
  poner('levanta'); cartelMuerte(false);
  if (paneles.actual === 'muerte') paneles.cerrar();
}
// el cartel al morir: la pantalla pasa a blanco y negro, la cámara se acerca y cruza una franja con "wasted"
function cartelMuerte(si) {
  document.body.classList.toggle('muriendo', si);
  document.querySelector('#cd-bajaron')?.remove();
  if (!si) return;
  const c = document.createElement('div'); c.id = 'cd-bajaron'; c.setAttribute('role', 'alert');
  c.innerHTML = '<b>wasted</b>';
  document.body.append(c);
}

// ------------------------------------------------------------------ disparos de los NPC (visual)
function tiroNpc(x, n) {
  const blanco = n.tiro.a === YO ? { x: p.x, y: p.y + 1.2, z: p.z } : (() => { const r = remotos.get(n.tiro.a); return r ? { x: r.pos.x, y: r.pos.y + 1.2, z: r.pos.z } : null; })();
  if (!blanco) return;
  const desde = new T.Vector3(x.pos.x, x.pos.y + 1.4, x.pos.z);
  const hasta = new T.Vector3(blanco.x + (n.tiro.pega ? 0 : (Math.random() - .5) * 3), blanco.y + (n.tiro.pega ? 0 : Math.random()), blanco.z + (n.tiro.pega ? 0 : (Math.random() - .5) * 3));
  fx.disparo(desde, hasta); sonar.disparo('pistola', d2(x.pos, p));
  if (!n.tiro.pega) fx.impacto(hasta.x, hasta.y, hasta.z);
}

// ------------------------------------------------------------------ cámara
const camPos = new T.Vector3(p.x, p.y + 3, p.z + 5), mira = new T.Vector3();
function ubicarCamara(dt) {
  let objetivo, dist, alto, fov = 62;
  if (manejo) {
    const a = manejo.a, s = tipoDe(a.tipo);
    // la cámara vuelve sola detrás del auto (si no la movés con el mouse)
    if (!arrastre || Math.abs(a.speed) > 3) { let d = a.yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * Math.min(1, dt * (Math.abs(a.speed) > 3 ? 3 : 1)); camPitch += (.18 - camPitch) * Math.min(1, dt * 2); }
    dist = (camLejos ? 10 : 6.5) + s.l * .4 + Math.min(4, Math.abs(a.speed) * .06); alto = 1.6 + s.h; objetivo = new T.Vector3(a.x, manejo.y + 1.2, a.z);
    fov = 62 + Math.min(14, Math.abs(a.speed) * .3);
  } else {
    const aim = apunta && p.vivo && ARMAS[arma].tipo !== 'cuerpo';
    dist = aim ? 2.4 : camLejos ? 6.5 : 4.2; alto = aim ? .25 : .6;
    objetivo = new T.Vector3(p.x, p.y + 1.55, p.z);
    if (aim) { objetivo.x += -Math.cos(camYaw) * .55; objetivo.z += Math.sin(camYaw) * .55; fov = 50; }
  }
  arrastre = false;
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const dx = -Math.sin(camYaw) * cp, dz = -Math.cos(camYaw) * cp, dy = sp;
  // que la cámara no atraviese edificios
  const libreD = distanciaRayo(objetivo.x, objetivo.z, dx, dz, dist + .5, Math.max(1.3, objetivo.y + dy * dist - .2)) - .4;
  const dd = Math.max(1, Math.min(dist, libreD / Math.max(.3, cp)));
  const quiero = new T.Vector3(objetivo.x + dx * dd, Math.max(alturaSuelo(objetivo.x, objetivo.z) + .4, objetivo.y + dy * dd + alto * .3), objetivo.z + dz * dd);
  camPos.lerp(quiero, manejo ? Math.min(1, dt * 10) : 1);
  camara.position.copy(camPos);
  if (camGolpe > 0 && !reducido) { camara.position.x += (Math.random() - .5) * camGolpe; camara.position.y += (Math.random() - .5) * camGolpe; camGolpe = Math.max(0, camGolpe - dt * 1.5); }
  mira.set(objetivo.x - dx * 10, objetivo.y - dy * 10 + (manejo ? .6 : 0), objetivo.z - dz * 10);
  camara.lookAt(mira);
  if (mareo > 0 && !reducido) { camara.rotation.z += Math.sin(performance.now() / 500) * .06 * Math.min(1, mareo / 3); mareo -= dt; }
  if (Math.abs(camara.fov - fov) > .1) { camara.fov += (fov - camara.fov) * Math.min(1, dt * 8); camara.updateProjectionMatrix(); }
}

// ------------------------------------------------------------------ jugador a pie
function pasoAPie(dt) {
  const suelo = alturaSuelo(p.x, p.z);
  if (p.volando) {
    const v = p.volando; v.vy -= 20 * dt;
    if (mover(p, v.vx * dt, v.vz * dt, .4, p.y + .5)) { v.vx *= -.3; v.vz *= -.3; }
    p.y += v.vy * dt;
    if (p.y <= suelo && v.vy < 0) { p.y = suelo; p.volando = null; p.enSuelo = true; fx.polvo(p.x, p.y, p.z, 8); if (p.vivo) { poner('tumba'); setTimeout(() => p.vivo && !manejo && poner('levanta'), 1300); } }
    return;
  }
  if (!p.vivo) { p.y = suelo; p.vx = p.vz = 0; return; }
  const bloqueado = performance.now() < ataqueHasta - 120 || ['tumba', 'levanta', 'granada'].includes(p.anim) && !yoCuerpo.terminado() || bailando;
  let ix = 0, iz = 0;
  if (enJuego() && !bloqueado) { if (teclas.has('KeyW') || teclas.has('ArrowUp')) iz += 1; if (teclas.has('KeyS') || teclas.has('ArrowDown')) iz -= 1; if (teclas.has('KeyA') || teclas.has('ArrowLeft')) ix -= 1; if (teclas.has('KeyD') || teclas.has('ArrowRight')) ix += 1; }
  const aim = apunta && ARMAS[arma].tipo !== 'cuerpo';
  const corre = teclas.has('ShiftLeft') || teclas.has('ShiftRight');
  const vel = !ix && !iz ? 0 : aim ? 2.3 : corre ? 7.4 : 4.6;
  const fx_ = Math.sin(camYaw), fz_ = Math.cos(camYaw), rx = -Math.cos(camYaw), rz = Math.sin(camYaw);
  let mx = fx_ * iz + rx * ix, mz = fz_ * iz + rz * ix; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
  const k = p.enSuelo ? Math.min(1, dt * 12) : Math.min(1, dt * 2);
  p.vx += (mx * vel - p.vx) * k; p.vz += (mz * vel - p.vz) * k;
  mover(p, p.vx * dt, p.vz * dt, .4, p.enSuelo ? 0 : p.y + .2);
  // mirar: al apuntar, para donde mira la cámara; si no, para donde camina
  const quiere = aim || (clic && ARMAS[arma].tipo === 'bala') ? camYaw : vel ? Math.atan2(mx, mz) : p.yaw;
  let d = quiere - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * (aim ? 20 : 10));
  // salto y caída
  if (!p.enSuelo) { p.vy -= 20 * dt; p.y += p.vy * dt; p.aire += dt; if (p.y <= suelo) { p.y = suelo; p.enSuelo = true; p.vy = 0; if (p.aire > .7) fx.polvo(p.x, p.y, p.z, 5); p.aire = 0; } }
  else if (suelo < p.y - .4) { p.enSuelo = false; p.vy = 0; } else p.y += (suelo - p.y) * Math.min(1, dt * 15);
  // animación
  const v = Math.hypot(p.vx, p.vz);
  if (bailando) { if (!p.anim.startsWith('baila')) poner(['baila', 'baila2', 'baila3'][Math.floor(Math.random() * 3)]); }
  else if (UNA_VEZ.has(p.anim) && !yoCuerpo.terminado() && !(p.anim === 'salto' && p.enSuelo && performance.now() - p.animDesde > 300)) { /* deja terminar */ }
  else if (!p.enSuelo && p.aire > .45) { if (p.anim !== 'cae') poner('cae'); }
  else if (v > 5.8) { if (p.anim !== 'sprint') poner('sprint'); yoCuerpo.poner('sprint', { velocidad: v / 7 }); }
  else if (v > 3.2) { if (p.anim !== 'corre') poner('corre'); yoCuerpo.poner('corre', { velocidad: v / 4.6 }); }
  else if (v > .4) { if (p.anim !== 'camina') poner('camina'); yoCuerpo.poner('camina', { velocidad: Math.max(.7, v / 1.6) }); }
  else if (p.anim !== 'quieto') poner('quieto');
  yoCuerpo.pose.apunta = aim && p.vivo ? (camara.getWorldDirection(new T.Vector3())) : null;
  yoCuerpo.pose.rifle = ['escopeta', 'rifle', 'uzi'].includes(arma);
}

// ------------------------------------------------------------------ manejar
const atropellados = new Map();
function pasoManejo(dt) {
  const a = manejo.a;
  const inp = enJuego() && p.vivo && !autoOcupado ? {
    acel: teclas.has('KeyW') || teclas.has('ArrowUp'), freno: teclas.has('KeyS') || teclas.has('ArrowDown'),
    giro: (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0) - (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0),
    mano: teclas.has('Space'), nitro: teclas.has('ShiftLeft') || teclas.has('ShiftRight'),
  } : {};
  const obst = [];
  for (const [id, o] of autos) if (id !== a.id) obst.push({ x: o.x, z: o.z, r: tipoDe(o.datos.tipo).w * .55 });
  for (const o of patrullas.values()) obst.push({ x: o.x, z: o.z, r: 1.1 });
  const ev = manejo.paso(dt, inp, obst);
  // chocar con el tránsito: los dos se frenan
  for (const t of transito.autos) {
    const d = Math.hypot(t.x - a.x, t.z - a.z);
    if (d < 2.6) {
      const v = Math.abs(a.speed);
      if (v > 3) { transito.chocado(t, a.vx, a.vz); ev.choque = Math.max(ev.choque || 0, v * .6); a.speed *= .45; fx.chispas((t.x + a.x) / 2, .8, (t.z + a.z) / 2, 10); }
      const l = d || 1; a.x += (a.x - t.x) / l * (2.6 - d) * .5; a.z += (a.z - t.z) / l * (2.6 - d) * .5;
    }
  }
  if (ev.choque > 4) {
    sonar.choque(ev.choque); camGolpe = Math.min(.4, ev.choque * .02); fx.chispas(a.x + Math.sin(a.yaw) * 2, .7, a.z + Math.cos(a.yaw) * 2, 8);
    if (ev.choque > 7) enviar({ t: 'chocar', dano: Math.min(40, (ev.choque - 6) * 1.4 / tipoDe(a.tipo).peso) });
  }
  if (ev.aterrizo) {
    fx.polvo(a.x, manejo.y, a.z, 12);
    const sp = ev.aterrizo;
    if (sp.rampa != null && sp.dist >= 18 && !(e.saltos?.[YO] || []).includes(sp.rampa)) enviar({ t: 'salto', id: sp.rampa, dist: sp.dist });
    else if (sp.dist > 12) hud.suma(`Salto ${Math.round(sp.dist)} m`, '#51cbd2');
  }
  // atropellar peatones y jugadores
  const v = Math.hypot(a.vx, a.vz), s = tipoDe(a.tipo);
  if (v > 5) {
    for (const x of npcs.values()) {
      if (x.n.e === 'vuela' || x.n.e === 'muerto' || x.vuela || Math.abs(x.pos.y - manejo.y) > 1.5) continue;
      const rx = x.pos.x - a.x, rz = x.pos.z - a.z, fw = rx * Math.sin(a.yaw) + rz * Math.cos(a.yaw), lado = Math.abs(rx * Math.cos(a.yaw) - rz * Math.sin(a.yaw));
      if (Math.abs(fw) < s.l / 2 + .4 && lado < s.w / 2 + .35) {
        const t = performance.now();
        if (t - (atropellados.get(x.n.id) || 0) < 1500) continue;
        atropellados.set(x.n.id, t);
        enviar({ t: 'atropellar', id: x.n.id, vx: a.vx, vz: a.vz });
        x.vuela = { x: x.pos.x, y: x.pos.y + .2, z: x.pos.z, vx: a.vx * .85, vy: 3.5 + v * .28, vz: a.vz * .85 };
        sonar.pina(); sonar.grito(); fx.golpe(x.pos.x, x.pos.y + 1, x.pos.z); camGolpe = .15;
        a.speed *= .9;
      }
    }
    for (const [id, r] of remotos) {
      if (!r.pose || r.pose.car != null || !e.fuegoAmigo) continue;
      if (Math.hypot(r.pos.x - a.x, r.pos.z - a.z) < s.l / 2 + .3) {
        const t = performance.now(); if (t - (atropellados.get('j' + id) || 0) < 2000) continue;
        atropellados.set('j' + id, t);
        enviar({ t: 'atropellarJugador', id, v, vx: a.vx, vz: a.vz });
      }
    }
  }
  // efectos del auto
  const fwx = Math.sin(a.yaw), fwz = Math.cos(a.yaw);
  if (ev.derrape && !manejo.aire) for (const sgn of [-1, 1]) fx.goma(a.x - fwx * s.l * .35 + Math.cos(a.yaw) * sgn * s.w * .45, a.z - fwz * s.l * .35 - Math.sin(a.yaw) * sgn * s.w * .45, manejo.y);
  if (ev.nitro) fx.nitro(a.x - fwx * s.l * .5, manejo.y + .4, a.z - fwz * s.l * .5);
  if ((a.hp ?? 100) < 40) fx.humoAuto(a.x + fwx * s.l * .35, manejo.y + 1.1, a.z + fwz * s.l * .35, a.hp < 20);
  if ((a.hp ?? 100) < 15) fx.fuego(a.x + fwx * s.l * .35, manejo.y + 1, a.z + fwz * s.l * .35, .8);
  motor.actualizar(true, a.speed, inp.acel, a.tipo);
  // el cuerpo sigue al auto
  p.x = a.x; p.z = a.z; p.y = manejo.y; p.yaw = a.yaw; p.vx = a.vx; p.vz = a.vz;
  // disparar desde el auto (pistola o uzi)
}
const motor = new Motor(), sirena = new Sirena();

// ------------------------------------------------------------------ dibujar a los demás
function interpolar(o, x, z, k) { o.x += (x - o.x) * k; o.z += (z - o.z) * k; }
function anguloHacia(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }
const ANIM_NPC = { pasea: 'camina', huye: 'huye', golpe: 'golpe', enojado: 'enojado', tirado: 'tumba', levanta: 'levanta', vuela: 'vuela' };
function dibujarNpcs(dt, t) {
  // solo los más cercanos tienen cuerpo (el resto queda como punto en el mapa)
  const lista = [...npcs.values()].sort((a, b) => d2(a.pos, p) - d2(b.pos, p));
  lista.forEach((x, i) => {
    const n = x.n, visible = i < g.peatones && d2(x.pos, p) < g.distancia;
    // posición
    if (x.vuela) {
      const v = x.vuela; v.vy -= 22 * dt;
      const suelo = alturaSuelo(v.x, v.z);
      if (mover(v, v.vx * dt, v.vz * dt, .35, v.y - suelo > 2 ? v.y : 0)) { v.vx *= -.25; v.vz *= -.25; }
      v.y += v.vy * dt;
      if (v.y <= suelo && v.vy < 0) { v.y = suelo; if (Math.hypot(v.vx, v.vz) > 4 && v.vy < -6) { v.vy = -v.vy * .25; v.vx *= .5; v.vz *= .5; fx.polvo(v.x, v.y, v.z, 6); } else { v.vx = v.vz = v.vy = 0; v.quieto = (v.quieto || 0) + dt; } }
      x.pos.x = v.x; x.pos.y = v.y; x.pos.z = v.z;
      if (v.quieto > 3 && n.e !== 'vuela') x.vuela = null;
    } else {
      const edad = Math.min(.6, (performance.now() - x.srv.t) / 1000);
      const quieto = ['charla', 'golpe', 'tirado', 'levanta', 'muerto', 'enojado'].includes(n.e);
      const tx = x.srv.x + (quieto ? 0 : x.vel.x * edad), tz = x.srv.z + (quieto ? 0 : x.vel.z * edad);
      const lejos = Math.hypot(tx - x.pos.x, tz - x.pos.z);
      if (lejos > 8) { x.pos.x = tx; x.pos.z = tz; } else interpolar(x.pos, tx, tz, Math.min(1, dt * 6));
      x.pos.y += (alturaSuelo(x.pos.x, x.pos.z) - x.pos.y) * Math.min(1, dt * 10);
    }
    if (!visible) { if (x.cuerpo) { x.cuerpo.dispose(); x.cuerpo = null; x.barra?.removeFromParent(); x.barra = null; x.arma?.removeFromParent(); x.arma = null; } return; }
    if (!x.cuerpo) { x.cuerpo = cuerpoNpc(n); x.yaw = n.yaw; }
    const c = x.cuerpo;
    c.grupo.position.set(x.pos.x, x.pos.y, x.pos.z);
    // a dónde mira: el servidor, o hacia donde se mueve
    const vel = Math.hypot(x.vel.x, x.vel.z);
    x.yaw = anguloHacia(x.yaw, n.e === 'pasea' || n.e === 'huye' ? (vel > .3 ? Math.atan2(x.vel.x, x.vel.z) : n.yaw) : n.yaw, Math.min(1, dt * 8));
    if (!x.vuela) c.grupo.rotation.y = x.yaw;
    // animación
    let anim = ANIM_NPC[n.e] || 'quieto', velAnim = 1;
    if (x.vuela || n.e === 'vuela') anim = 'vuela';
    else if (n.e === 'charla') anim = n.v === 1 ? 'quieto' : 'habla';
    else if (n.e === 'muerto') anim = n.v % 2 ? 'muerto2' : 'muerto';
    else if (n.e === 'pelea') anim = vel > 3 ? 'corre' : vel > .5 ? 'camina' : n.ap ? 'quieto' : 'enojado';
    else if (n.e === 'pasea') { velAnim = Math.max(.7, vel / 1.4); if (x.susto > 0) { anim = 'huye'; x.susto -= dt; } }
    else if (n.e === 'huye') velAnim = 1.1;
    if (x.local && performance.now() < x.local.hasta && !x.vuela && n.e !== 'muerto') anim = x.local.e;
    if (x.pinaN && x.pinaN !== x.pinaVista) { x.pinaVista = x.pinaN; x.unaVez = { anim: ['pina', 'pina2', 'patada'][x.pinaN % 3], hasta: performance.now() + 600 }; sonar.pina(d2(x.pos, p)); }
    if (x.unaVez && performance.now() < x.unaVez.hasta && n.e === 'pelea') { if (c.estado !== x.unaVez.anim) c.poner(x.unaVez.anim, { reiniciar: true, velocidad: 1.3 }); }
    else c.poner(anim, { velocidad: velAnim });
    // apuntar con pistola
    if (n.ap && n.obj && n.e === 'pelea') {
      const blanco = n.obj === YO ? p : remotos.get(n.obj)?.pos;
      c.pose.apunta = blanco ? new T.Vector3(blanco.x - x.pos.x, (blanco.y || 0) + 1.2 - (x.pos.y + 1.4), blanco.z - x.pos.z).normalize() : null;
      if (blanco) c.grupo.rotation.y = Math.atan2(blanco.x - x.pos.x, blanco.z - x.pos.z);
    } else c.pose.apunta = null;
    c.actualizar(dt);
    // arma en la mano
    if (n.arma && n.e !== 'muerto' && n.e !== 'vuela' && n.e !== 'tirado') {
      if (!x.arma) { x.arma = modeloArma(n.arma); if (x.arma) escena.add(x.arma); }
      if (x.arma) ponerEnMano(x.arma, c, c.pose.apunta);
    } else if (x.arma) { x.arma.removeFromParent(); x.arma = null; }
    // barra de vida si lo lastimaron hace poco (o si es el blanco de una misión)
    const flash = n.f && ahora() - n.f < 4000, mision = n.tipo === 'mision' && n.duenio === YO && n.rol !== 'pasajero';
    if ((flash || mision) && n.hp > 0) {
      if (!x.barra) { x.barra = barraVida(); escena.add(x.barra); }
      x.barra.position.set(x.pos.x, x.pos.y + 2.15, x.pos.z); x.barra.quaternion.copy(camara.quaternion);
      x.barra.userData.poner(n.hp / (n.max || 80));
    } else if (x.barra) { x.barra.removeFromParent(); x.barra = null; }
  });
}
function dibujarRemotos(dt) {
  for (const [id, r] of remotos) {
    const pose = r.pose && performance.now() - r.pose.t < 3000 ? r.pose : r.srvPose ? { ...r.srvPose, anim: r.vivo ? 'camina' : 'muerto', car: r.srvPose.car, viejo: true } : null;
    if (!pose) { r.cuerpo.grupo.visible = false; r.nombre.visible = false; continue; }
    r.cuerpo.grupo.visible = true; r.nombre.visible = true;
    const k = Math.min(1, dt * 14);
    if (Math.hypot(pose.x - r.pos.x, pose.z - r.pos.z) > 10) { r.pos.x = pose.x; r.pos.z = pose.z; } else interpolar(r.pos, pose.x, pose.z, k);
    r.pos.y += ((pose.y || 0) - r.pos.y) * k;
    r.yaw = anguloHacia(r.yaw, pose.yaw || 0, k);
    const c = r.cuerpo;
    c.grupo.position.set(r.pos.x, r.pos.y, r.pos.z); c.grupo.rotation.y = r.yaw;
    // en auto: el auto se mueve con la pose de su conductor
    if (pose.car != null && !pose.viejo) {
      const au = autos.get(pose.car);
      if (au) {
        au.remoto = performance.now();
        if (Math.hypot(pose.cx - au.x, pose.cz - au.z) > 12) { au.x = pose.cx; au.z = pose.cz; } else { au.x += (pose.cx - au.x) * k; au.z += (pose.cz - au.z) * k; }
        au.yaw = anguloHacia(au.yaw, pose.cyaw, k); au.speed = pose.cs; au.y = pose.cy;
        const s = au.malla.userData.conductor;
        c.grupo.position.set(au.x + Math.cos(au.yaw) * s[0] + Math.sin(au.yaw) * s[2], au.y, au.z - Math.sin(au.yaw) * s[0] + Math.cos(au.yaw) * s[2]);
        c.grupo.rotation.y = au.yaw;
        c.pose.auto = { asiento: au.malla.userData.asiento + .35 };
      }
    } else c.pose.auto = null;
    if (!r.vivo) c.poner(c.estado === 'muerto2' ? 'muerto2' : 'muerto');
    else if (UNA_VEZ.has(pose.anim)) { if (pose.n !== r.ultimaN) { r.ultimaN = pose.n; c.poner(pose.anim, { reiniciar: true, velocidad: ['pina', 'pina2', 'patada', 'batazo'].includes(pose.anim) ? 1.35 : 1 }); } }
    else c.poner(pose.anim || 'quieto');
    c.pose.apunta = pose.apunta && pose.car == null ? new T.Vector3(pose.ax, pose.ay, pose.az).normalize() : null;
    c.pose.rifle = ['escopeta', 'rifle', 'uzi'].includes(pose.arma);
    c.actualizar(dt);
    // arma
    const quiere = pose.car == null && r.vivo && pose.arma && pose.arma !== 'punos' ? pose.arma : null;
    if ((r.arma?.userData.id || null) !== quiere) { r.arma?.removeFromParent(); r.arma = quiere ? modeloArma(quiere) : null; if (r.arma) { r.arma.userData.id = quiere; escena.add(r.arma); } }
    if (r.arma) ponerEnMano(r.arma, c, c.pose.apunta);
    r.nombre.position.set(c.grupo.position.x, c.grupo.position.y + (pose.car != null ? 2.2 : 2.3), c.grupo.position.z);
  }
}
function dibujarAutos(dt, t) {
  for (const [id, a] of autos) {
    const v = a.datos;
    if (manejo && manejo.a.id === id) {
      const m = manejo.a;
      a.x = m.x; a.z = m.z; a.yaw = m.yaw; a.speed = m.speed; a.y = manejo.y;
      a.malla.position.set(m.x, manejo.y, m.z); a.malla.rotation.set(0, m.yaw, 0); a.malla.rotateX(-manejo.pitch);
      animarAuto(a.malla, m.speed, manejo.giro, dt, t);
      continue;
    }
    const conductorRemoto = a.remoto && performance.now() - a.remoto < 600;
    if (!conductorRemoto) {
      const localReciente = a.local && performance.now() - a.local < 1500;
      if (!localReciente) {
        if (Math.hypot(v.x - a.x, v.z - a.z) > 15) { a.x = v.x; a.z = v.z; a.yaw = v.yaw; }
        else { interpolar(a, v.x, v.z, Math.min(1, dt * 4)); a.yaw = anguloHacia(a.yaw, v.yaw, Math.min(1, dt * 4)); }
        a.speed = v.owner ? v.speed : 0;
      }
      a.y = alturaSuelo(a.x, a.z);
    }
    a.malla.position.set(a.x, a.y, a.z); a.malla.rotation.set(0, a.yaw, 0);
    animarAuto(a.malla, a.speed, 0, dt, t);
    if (v.roto) { fx.humoAuto(a.x, a.y + 1.2, a.z, true); if (ahora() % 25000 < 9000) fx.fuego(a.x, a.y + .9, a.z, 1.2); }
    else if ((v.hp ?? 100) < 40) fx.humoAuto(a.x + Math.sin(a.yaw) * 1.6, a.y + 1, a.z + Math.cos(a.yaw) * 1.6, v.hp < 20);
  }
  for (const a of patrullas.values()) {
    const s = a.srv, edad = Math.min(1, (performance.now() - s.t) / 1000);
    const tx = s.x + Math.sin(s.yaw) * s.s * edad, tz = s.z + Math.cos(s.yaw) * s.s * edad;
    if (Math.hypot(tx - a.x, tz - a.z) > 15) { a.x = tx; a.z = tz; } else interpolar(a, tx, tz, Math.min(1, dt * 5));
    a.yaw = anguloHacia(a.yaw, s.yaw, Math.min(1, dt * 5));
    a.malla.position.set(a.x, alturaSuelo(a.x, a.z), a.z); a.malla.rotation.y = a.yaw;
    animarAuto(a.malla, s.s, 0, dt, t);
  }
}

// ------------------------------------------------------------------ marcadores de misión y objetivo
function metasMision() {
  const m = e.mision?.[YO]; if (!m) return [];
  const metas = [];
  if (m.id === 'delivery' || m.id === 'carrera') { const pt = m.puntos?.[m.paso]; if (pt) metas.push({ ...pt, tipo: 'meta' }); }
  if (m.id === 'taxi') {
    if (m.fase === 'buscar') { const n = npcs.get(m.pasajero); if (n) metas.push({ x: n.pos.x, z: n.pos.z, tipo: 'blanco' }); }
    else if (m.destino) metas.push({ ...m.destino, tipo: 'meta' });
  }
  if (m.id === 'ajuste') { const n = npcs.get(m.blanco); metas.push(n ? { x: n.pos.x, z: n.pos.z, tipo: 'blanco', c: '#ff5a5a' } : { ...m.puntos[0], tipo: 'meta' }); }
  if (m.id === 'robado') { const pt = manejo?.a.id === m.auto ? TALLER() : m.puntos?.[0]; if (pt) metas.push({ ...pt, tipo: manejo?.a.id === m.auto ? 'meta' : 'blanco' }); }
  if (m.id === 'pelea') { if (m.fase === 'ir') metas.push({ ...ZONA_PELEA, tipo: 'meta' }); else { const n = npcs.get(m.rival); if (n) metas.push({ x: n.pos.x, z: n.pos.z, tipo: 'blanco', c: '#ff5a5a' }); } }
  return metas;
}
let ultimoPaso = 0;
function revisarMision() {
  const m = e.mision?.[YO]; if (!m) return hud.objetivo('');
  const def = MISIONES[m.id];
  const falta = m.hasta ? Math.max(0, Math.ceil((m.hasta - ahora()) / 1000)) : null;
  const reloj = falta != null ? ` · <b class="${falta < 15 ? 'g-apurado' : ''}">${Math.floor(falta / 60)}:${String(falta % 60).padStart(2, '0')}</b>` : '';
  const meta = metasMision()[0];
  const requiereVehiculo = (def.requiere === 'auto' && !manejo)
    || (def.requiere === 'taxi' && manejo?.a.tipo !== 'taxi');
  const txt = requiereVehiculo ? (def.requiere === 'taxi' ? 'Volvé al taxi' : 'Subite a un auto para seguir') : {
    delivery: `Pizzas ${m.paso}/${m.puntos?.length || 3}`, carrera: `Control ${m.paso + 1}/${m.puntos?.length}`,
    taxi: m.fase === 'buscar' ? `Buscá al pasajero · viaje ${m.viajes + 1}/${def.viajes}` : `Llevalo · $${m.ganado}`,
    ajuste: 'Bajá al buchón', robado: manejo?.a.id === m.auto ? 'Llevalo al taller' : 'Robá el auto marcado',
    escape: `Perdé a la policía`, caos: `Caos ${m.cuenta}/${def.meta}`, pelea: m.fase === 'ir' ? 'Andá a la cancha' : `Ronda ${m.ronda}/${def.rondas} · solo piñas`,
  }[m.id] || '';
  const distancia = meta && !requiereVehiculo ? ` · ${Math.round(d2(meta, p))} m` : '';
  hud.objetivo(`<small>${def.nombre.toUpperCase()}</small><span>${txt}${distancia}${reloj}</span><kbd>Q</kbd>`);
  if (requiereVehiculo || !p.vivo || performance.now() - ultimoPaso < 700) return;
  const radio = m.id === 'carrera' ? 15 : m.id === 'taxi' ? 10 : 8;
  const cerca = meta && d2(meta, p) < radio;
  const mismoAuto = m.id === 'robado' && manejo?.a.id === m.auto;
  if (cerca || mismoAuto && m.puntos?.[0]?.x !== TALLER().x) {
    ultimoPaso = performance.now();
    moverServidor(true).then((r) => {
      if (r && !r.error && p.vivo && e.mision?.[YO]?.desde === m.desde) enviar({ t: 'misionPaso' });
    });
  }
}

// ------------------------------------------------------------------ fichas
const fichasEnCurso = new Set();
const reintentarFicha = new Map();
async function recogerFicha(f) {
  fichasEnCurso.add(f.id);
  try {
    const mov = await moverServidor(true);
    if (mov && !mov.error && p.vivo && d2(f, p) <= 3) await enviar({ t: 'recoger', id: f.id });
  } finally {
    fichasEnCurso.delete(f.id);
    if (!(e.fichas?.[YO] || []).includes(f.id)) reintentarFicha.set(f.id, performance.now() + 1000);
    else reintentarFicha.delete(f.id);
  }
}
function fichasPendientes() { const mias = new Set(e.fichas?.[YO] || []); return FICHAS.filter((f) => !mias.has(f.id)); }

// ------------------------------------------------------------------ loop
let ultimoMapa = -Infinity;
let ultimo = performance.now(), cuadros = 0, tFps = performance.now(), fpsVista = null, lentos = 0, ultimaPose = 0;
const reloj = { t: 0 };
await terminarCarga();
if (!e.mision?.[YO]) hud.grande('FERCHUS CITY 6', 'E para hablar · F para manejar · Esc para el menú', '#c8f449', 4200);
renderer.setAnimationLoop(cuadro);
function cuadro() {
  if (perdido) return;
  const ahoraMs = performance.now();
  const dt = Math.min(.05, (ahoraMs - ultimo) / 1000); ultimo = ahoraMs;
  const t = ahora(); reloj.t += dt;
  uniformes.tiempo.value = reloj.t;
  try {
    // ataque continuo (armas automáticas)
    if (clic && enJuego() && p.vivo) atacar(false);
    if (manejo) pasoManejo(dt); else { pasoAPie(dt); motor.actualizar(false); }
    // cuerpo propio
    if (manejo) {
      const au = autos.get(manejo.a.id), s = au?.malla.userData.conductor || [0, 0, 0], a = manejo.a;
      yoCuerpo.grupo.position.set(a.x + Math.cos(a.yaw) * s[0] + Math.sin(a.yaw) * s[2], manejo.y, a.z - Math.sin(a.yaw) * s[0] + Math.cos(a.yaw) * s[2]);
      yoCuerpo.grupo.rotation.set(0, a.yaw, 0);
    } else { yoCuerpo.grupo.position.set(p.x, p.y, p.z); yoCuerpo.grupo.rotation.set(0, p.yaw, 0); }
    yoCuerpo.actualizar(dt);
    // arma en mi mano
    const quiero = !manejo && p.vivo && arma !== 'punos' && !bailando ? arma : null;
    if ((miArma?.userData.id || null) !== quiero) { miArma?.removeFromParent(); miArma = quiero ? armaDe(quiero) : null; if (miArma) escena.add(miArma); }
    if (miArma) ponerEnMano(miArma, yoCuerpo, yoCuerpo.pose.apunta);
    ubicarCamara(dt);
    // el mundo
    const cielito = cielo.actualizar(t, camara.position, g);
    ciudad.actualizar(t, cielito.noche);
    lucesAutos(cielito.noche);
    transito.ajustar(g.transito, p);
    const obstTransito = [{ x: p.x, z: p.z, r: 1 }];
    for (const r of remotos.values()) obstTransito.push({ x: r.pos.x, z: r.pos.z, r: 1 });
    for (const a of autos.values()) if (a.datos.owner || Math.abs(a.speed) > 1) obstTransito.push({ x: a.x, z: a.z, r: 1.5 });
    for (const x of npcs.values()) if (x.pos && Math.abs(x.pos.x) < 230) { const enCalle = alturaSuelo(x.pos.x, x.pos.z) === 0; if (enCalle) obstTransito.push({ x: x.pos.x, z: x.pos.z, r: .8 }); }
    transito.actualizar(dt, t, p, obstTransito);
    dibujarAutos(dt, reloj.t);
    dibujarNpcs(dt, t);
    dibujarRemotos(dt);
    for (const f of fijos) { f.c.actualizar(dt); if (f.dador) f.c.grupo.rotation.y = anguloHacia(f.c.grupo.rotation.y, Math.atan2(p.x - f.dador.x, p.z - f.dador.z), Math.min(1, dt * 3)); }
    // granadas
    for (let i = granadas.length - 1; i >= 0; i--) {
      const gr = granadas[i]; gr.t += dt; gr.vel.y -= 18 * dt;
      const sig = gr.pos.clone().addScaledVector(gr.vel, dt);
      if (!libre(sig.x, sig.z, .1, sig.y)) { gr.vel.x *= -.4; gr.vel.z *= -.4; } else gr.pos.copy(sig);
      const suelo = alturaSuelo(gr.pos.x, gr.pos.z);
      if (gr.pos.y < suelo + .08) { gr.pos.y = suelo + .08; gr.vel.y = Math.abs(gr.vel.y) * .35; gr.vel.x *= .6; gr.vel.z *= .6; }
      gr.malla.position.copy(gr.pos); gr.malla.rotation.x += dt * 8;
      if (gr.t > 1.6) { if (gr.mia) enviar({ t: 'granada', x: gr.pos.x, z: gr.pos.z }); gr.malla.removeFromParent(); granadas.splice(i, 1); }
    }
    // fichas y billetes
    const pendientes = fichasPendientes();
    recolectables.actualizar(pendientes, e.billetes || [], reloj.t, alturaSuelo);
    if (p.vivo) for (const f of pendientes) {
      if (fichasEnCurso.has(f.id) || (reintentarFicha.get(f.id) || 0) > ahoraMs) continue;
      if (d2(f, p) < 2.2 && Math.abs(p.y - alturaSuelo(f.x, f.z)) < 2) recogerFicha(f);
    }
    // marcadores: misión, dadores (si no estoy en una) y locales
    const metas = metasMision(), vivos = new Set();
    metas.forEach((m, i) => { fx.marcador('meta' + i, m.x, m.z, m.tipo, m.c || '#ffd21f'); vivos.add('meta' + i); });
    if (!e.mision?.[YO]) for (const dd of DADORES) { fx.marcador('dador' + dd.id, dd.x, dd.z, 'dador', '#ffd21f'); vivos.add('dador' + dd.id); }
    for (const tt of TIENDAS) { fx.marcador('tienda' + tt.id, tt.puerta.x, tt.puerta.z, 'tienda', tt.color); vivos.add('tienda' + tt.id); }
    fx.limpiarMarcadores(vivos);
    fx.actualizar(dt, reloj.t);
    revisarMision();
    // acción cercana
    const c = cercaDeAlgo();
    let accion = c?.tienda ? `<kbd>E</kbd> ${c.tienda.nombre}` : c?.dador ? `<kbd>E</kbd> ${MISIONES[c.dador.id].nombre} · ${MISIONES[c.dador.id].dador}` : '';
    if (!accion && !manejo && p.vivo) {
      let cerca = false; for (const a of autos.values()) if (d2(a, p) < 5.2 && !a.datos.roto && (!a.datos.owner || a.datos.owner === YO)) cerca = true;
      if (cerca) accion = '<kbd>F</kbd> Subir'; else if (transito.cercano(p, 5.5)) accion = '<kbd>F</kbd> Robar el auto';
    }
    if (manejo && !accion && Math.abs(manejo.a.speed) < 14) accion = '<kbd>F</kbd> Bajar';
    hud.accion(p.vivo && enJuego() ? accion : '');
    // sirena: patrullero o policía cerca
    let dp = 999; for (const a of patrullas.values()) dp = Math.min(dp, d2(a, p));
    sirena.actualizar((e.calor?.[YO] || 0) > 0 ? dp : 999);
    // red: mi pose a los demás (~15 por segundo) y al servidor (~3 por segundo)
    if (ahoraMs - ultimaPose > 66) {
      ultimaPose = ahoraMs;
      const a = manejo?.a, ap = yoCuerpo.pose.apunta;
      const r2 = (v) => Math.round(v * 100) / 100;
      red.enviar([r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), p.anim, arma, ap ? 1 : 0, ap ? r2(ap.x) : 0, ap ? r2(ap.y) : 0, ap ? r2(ap.z) : 0, a ? a.id : '', a ? r2(a.x) : 0, a ? r2(a.z) : 0, a ? r2(a.yaw) : 0, a ? r2(a.speed) : 0, a ? r2(manejo.y) : 0, p.n].join(','));
    }
    if (p.vivo && ahoraMs - ultimoMover > (manejo ? 250 : 320)) moverServidor();
    // HUD
    hud.estado({
      plata: e.plata?.[YO] ?? 0, vida: e.vida?.[YO] ?? 100, chaleco: e.chaleco?.[YO] || 0, arma, balas: municion() - (lote.arma === arma ? lote.gastadas : 0),
      calor: e.calor?.[YO] || 0, hora: cielito.hora, mira: !manejo && p.vivo && (apunta || ARMAS[arma].tipo === 'bala') && enJuego(),
      auto: manejo ? { speed: manejo.a.speed, nitro: manejo.nitro, hp: manejo.a.hp } : null, fps: g.fps ? fpsVista : null,
    });
    if (ahoraMs - ultimoMapa >= 50) {
      ultimoMapa = ahoraMs;
      const puntos = [];
      for (const x of npcs.values()) if (x.n.e !== 'muerto') puntos.push({ x: x.pos.x, z: x.pos.z, c: x.n.tipo === 'poli' ? '#3c7be0' : x.n.tipo === 'mision' ? '#ff5a5a' : '#ed62a688', r: x.n.tipo === 'civil' ? 1.6 : 2.6 });
      for (const a of patrullas.values()) puntos.push({ x: a.x, z: a.z, c: '#3c7be0', r: 3.5 });
      for (const [id, r] of remotos) puntos.push({ x: r.pos.x, z: r.pos.z, c: '#ed62a6', r: 3.5, jugador: true });
      for (const tt of TIENDAS) puntos.push({ x: tt.puerta.x, z: tt.puerta.z, c: tt.color, letra: { armeria: 'A', farmacia: '+', pizzeria: 'P', taller: 'T', concesionaria: '$', bar: 'B' }[tt.id] });
      if (!e.mision?.[YO]) for (const dd of DADORES) puntos.push({ x: dd.x, z: dd.z, c: '#ffd21f', r: 3.5 });
      hud.minimapa({ x: p.x, z: p.z, yaw: manejo ? manejo.a.yaw : p.yaw, auto: !!manejo }, camYaw, puntos, metas);
      hud.mapaGrande({ x: p.x, z: p.z, yaw: manejo ? manejo.a.yaw : p.yaw }, puntos, metas);
    }
    renderer.render(escena, camara);
  } catch (err) {
    console.error(err);
  }
  // cuadros por segundo y baja automática de calidad
  cuadros++;
  if (ahoraMs - tFps > 2000) {
    const fps = cuadros * 1000 / (ahoraMs - tFps); fpsVista = Math.round(fps); cuadros = 0; tFps = ahoraMs;
    if (g.auto && fps < 26 && !document.hidden) { if (++lentos >= 2) { lentos = 0; const que = bajarUno(g); if (que) { aplicarGraficos(); guardarGraficos(g); hud.aviso('Bajé la calidad gráfica para que ande más fluido (Esc para cambiarla).', 3500); } } }
    else lentos = 0;
  }
}
window.__gta = { p, camara, get cam() { return { camYaw, camPitch, apunta, clic }; }, mirar(y, pi = camPitch) { camYaw = y; camPitch = pi; }, get e() { return e; }, npcs, autos, transito, g, hud, paneles, get manejo() { return manejo; }, escena, Cuerpo };
