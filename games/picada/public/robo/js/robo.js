// El robo del saco: modo navideño de La Carrera de Elidiprimio, para un jugador.
// Elidiprimio le roba el saco a Ferchus Papá Noel en los boxes y se escapa por el pueblo nevado soltando
// regalos. Ferchus lo persigue en kart: puede ir por la ruta larga juntando regalos o cortar por la laguna.
// Se gana alcanzándolo con REGALOS_MIN regalos recuperados; si llega al túnel, se escapó.
//
// Reutiliza de los karts la física (kart.js), la escena y los pilotos (escena.js) y los controles.
// ?demo=1 maneja solo (para grabar la presentación).
import * as THREE from '/comun/vendor/three.module.min.js';
import { marco } from '/comun/sala.js';
import { POR_ID } from '/comun/npcs.js';
import { crearPersona } from '/comun/persona3d.js';
import { crearKart, paso, DT, VMAX } from '../../js/kart.js';
import { EscenaPueblo, crearSaco } from './pueblo.js';
import { crearRecorrido, crearLadron, moverLadron, moverRegalo, dondeRegalo, tocaRegalo, tocaLadron, ATAJO, REGALOS_MIN } from './ruta.js';
import { sonido } from './sonido.js';
import { ponerAdornos } from './adornos.js';
import { atarRenos } from './renos.js';

// cámara más alta y mirando más adelante, para que se vean los seis renos delante de Papá Noel
const CAMARA_TRINEO = { lejos: -1.5, alto: 5.4, adelante: 11 };

// este modo es navideño siempre (los pinos, las luces y los modelos navideños dependen de esta marca)
document.documentElement.dataset.temporada = 'navidad';
const DEMO = new URLSearchParams(location.search).has('demo');
const COLOR = '#c0392b';
await marco({ juego: 'El robo del saco', color: COLOR, volver: '/picada/' });
document.body.classList.add('en-carrera');

// los dos protagonistas, con sus modelos navideños hechos en Meshy (sin travesuras: acá actúan)
const sinTravesuras = (id) => {
  const { travesuras, alBailar, alGesto, contagia, ...look } = POR_ID[id].look;
  return { ...look, estiloNpc: 'navidad' };
};
const LOOK_FERCHUS = sinTravesuras('ferchus');
const LOOK_ELIDI = sinTravesuras('elidiprimio');

const app = document.querySelector('#app');
const tactil = matchMedia('(pointer: coarse)').matches;
const REGALO_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="12" width="24" height="17" rx="2" fill="#d8343f"/><rect x="2" y="8" width="28" height="6" rx="2" fill="#e8474f"/><rect x="14" y="8" width="4" height="21" fill="#f4d27a"/><path d="M16 8c-3-6-10-6-8-1 1 2 5 2 8 1zm0 0c3-6 10-6 8-1-1 2-5 2-8 1z" fill="#f4d27a"/></svg>';
app.innerHTML = `
<div class="juego robo">
  <canvas data-lienzo></canvas>
  <div class="capa hud-arriba robo-hud hidden" data-hud>
    <div class="hud-chip robo-regalos" data-regalos-chip>${REGALO_SVG}<b data-regalos>0</b><small>/ ${REGALOS_MIN}</small></div>
    <div class="hud-centro"><div class="robo-dist" data-dist>—</div><div class="cronometro" data-crono>0:00.0</div></div>
    <div class="hud-chip robo-camino" data-camino>Ruta larga</div>
  </div>
  <canvas class="capa pk-mapa hidden" data-mapa width="200" height="200"></canvas>
  <div class="capa pk-velo hidden" data-velo><b>0</b><small>km/h</small><i data-carga></i></div>
  <div class="capa aviso" data-aviso></div>
  <div class="capa pk-banda hidden" data-banda></div>
  <div class="capa robo-subtitulo hidden" data-sub></div>
  <button class="capa robo-saltar hidden" data-saltar>Saltar ▸</button>
  <div class="capa robo-panel" data-inicio>
    <span class="etq">Modo navideño · un jugador</span>
    <h1>El robo del <em>saco.</em></h1>
    <p>En los boxes del taller, Elidiprimio le roba el saco a <b>Ferchus Papá Noel</b> y se escapa por el pueblo nevado. Con el apuro, <b>se le caen regalos</b>. Perseguilo y alcanzalo antes de que llegue al túnel, con al menos <b>${REGALOS_MIN} regalos</b> recuperados.</p>
    <p>En la bifurcación elegís: la <b>ruta larga</b>, por donde se le caen los regalos, o el <b>atajo por la laguna</b>, más corto pero vacío.</p>
    <div class="teclas"><kbd>↑ W</kbd><span>Acelerar</span><kbd>↓ S</kbd><span>Frenar</span><kbd>← → A D</kbd><span>Doblar</span><kbd>Espacio</kbd><span>Derrapar: mantené y soltá para el mini-turbo</span><kbd>Enter</kbd><span>Reintentar al terminar</span></div>
    <button class="btn btn-lima btn-grande" data-empezar disabled>Cargando…</button>
  </div>
  <div class="capa robo-panel robo-final hidden" data-final></div>
  <div class="capa tactil ${tactil ? '' : 'hidden'}" data-tactil>
    <div class="pk-t-izq"><button data-t="izq" aria-label="Izquierda">&#9664;</button><button data-t="der" aria-label="Derecha">&#9654;</button></div>
    <div class="pk-t-der"><button data-t="derrape" class="chico">DERRAPE</button><button data-t="freno" class="chico">FRENO</button><button data-t="acel">ACELERAR</button></div>
  </div>
</div>`;
const $ = (s) => app.querySelector(s);

const rec = crearRecorrido();
const escena = new EscenaPueblo($('[data-lienzo]'));
escena.construirPueblo(rec);
const adornos = ponerAdornos(THREE, escena, rec);
addEventListener('resize', () => escena.redimensionar());

// karts: Ferchus en el cohete de caramelo y Elidiprimio en el kart rojo (los dos vehículos son de Meshy)
escena.kart('ferchus', { color: '#c0392b', look: LOOK_FERCHUS, nombre: 'Ferchus Papá Noel', esYo: true, vehiculo: 'caramelo' });
escena.kart('elidi', { color: '#1f6b45', look: LOOK_ELIDI, nombre: 'Elidiprimio', vehiculo: 'kart' });
const kF = escena.karts.get('ferchus'), kE = escena.karts.get('elidi');
// los seis renos de Papá Noel, atados adelante del vehículo de Ferchus
const renos = atarRenos(THREE, escena, 'ferchus', { frente: 1.5 });
// los actores que se bajan del kart (el robo y el salto final)
const actor = (look, nombre) => {
  const p = crearPersona(THREE, look, { nombre, sombras: false, tamCartel: 0.55, tamGlobo: 0.55 });
  p.grupo.visible = false;
  escena.scene.add(p.grupo);
  return p;
};
const aE = actor(LOOK_ELIDI, 'Elidiprimio');
const aF = actor(LOOK_FERCHUS, 'Ferchus Papá Noel');
const saco = crearSaco(0.9);
escena.scene.add(saco);
const listos = Promise.all([kF.piloto.listo, kE.piloto.listo, aE.listo, aF.listo].map((p) => Promise.resolve(p).catch(() => null)));

// ---------------------------------------------------------------- estado de la partida
let est = null;
let primera = true;
function nueva(conIntro) {
  for (const g of est?.regalos || []) escena.quitarRegalo(g.id);
  const k = crearKart(rec, 1);
  const L = crearLadron(rec);
  est = { k, L, regalos: [], junto: 0, t: 0, reloj: 0, fase: 'intro', intro: conIntro ? 'larga' : 'corta', zafo: 0, final: null, finalT: 0, avisos: new Set(), usoAtajo: false, maxDist: 0 };
  // Elidiprimio sale con el saco: en la intro larga primero lo roba del kart de Ferchus
  ponerSacoEn(conIntro ? 'ferchus' : 'elidi');
  kE.piloto.grupo.visible = !conIntro;
  aE.grupo.visible = false;
  aF.grupo.visible = false;
  kF.piloto.grupo.visible = true;
  $('[data-final]').classList.add('hidden');
  $('[data-saltar]').classList.toggle('hidden', !conIntro);
  mostrarHud(false);
  if (!conIntro) {
    est.L.arranco = true;
    subtitulo('¡Otra vez! Que no se escape.', 1.6);
  }
}
function ponerSacoEn(donde) {
  saco.removeFromParent();
  if (donde === 'ferchus') { kF.cuerpo.add(saco); saco.position.set(0, 0.55, 1.35); saco.rotation.set(0, 0.4, 0); saco.scale.setScalar(0.85); }
  else if (donde === 'elidi') { kE.cuerpo.add(saco); saco.position.set(0, 0.55, 1.25); saco.rotation.set(-0.15, 0, 0); saco.scale.setScalar(0.85); }
  else if (donde === 'actorE') { aE.grupo.add(saco); saco.position.set(0.15, 1.15, 0.35); saco.rotation.set(0.5, 0, 0.3); saco.scale.setScalar(0.72); }
  else if (donde === 'actorF') { aF.grupo.add(saco); saco.position.set(0, 1.85, 0.1); saco.rotation.set(0, 0, 0.1); saco.scale.setScalar(0.75); }
}

// ---------------------------------------------------------------- HUD
const banda = (txt) => { const b = $('[data-banda]'); b.classList.add('hidden'); void b.offsetWidth; b.textContent = txt; b.classList.remove('hidden'); };
const aviso = (txt, malo = false) => { $('[data-aviso]').innerHTML = `<span class="${malo ? 'malo' : ''}">${txt}</span>`; clearTimeout(aviso.t); aviso.t = setTimeout(() => { $('[data-aviso]').innerHTML = ''; }, 2200); };
let subHasta = 0;
function subtitulo(txt, seg = 2.4) { const s = $('[data-sub]'); s.textContent = txt; s.classList.remove('hidden'); subHasta = performance.now() + seg * 1000; }
function mostrarHud(si) {
  for (const s of ['[data-hud]', '[data-mapa]', '[data-velo]']) $(s).classList.toggle('hidden', !si);
}
const reloj = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// minimapa: la ruta, el atajo, la meta, los regalos, Elidiprimio y Ferchus
const mapa = $('[data-mapa]'), mctx = mapa.getContext('2d');
const fondoMapa = document.createElement('canvas');
fondoMapa.width = fondoMapa.height = 200;
const xs = [...rec.ruta.x, ...rec.atajo.x], zs = [...rec.ruta.z, ...rec.atajo.z];
const mx = Math.min(...xs), Mx = Math.max(...xs), mz = Math.min(...zs), Mz = Math.max(...zs);
const km = 176 / Math.max(Mx - mx, Mz - mz);
const aMapa = (x, z) => [100 + (x - (mx + Mx) / 2) * km, 100 + (z - (mz + Mz) / 2) * km];
{
  const g = fondoMapa.getContext('2d');
  const trazo = (c, color, ancho) => { g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < c.cant; i += 3) g.lineTo(...aMapa(c.x[i], c.z[i])); g.stroke(); };
  trazo(rec.ruta, 'rgba(20,20,19,.65)', 9); trazo(rec.ruta, '#f4f7fb', 5);
  trazo(rec.atajo, 'rgba(20,20,19,.65)', 7); trazo(rec.atajo, '#8fd0f0', 3.5);
  const m = rec.ruta.punto(rec.sMeta);
  const [a, b] = aMapa(m.x, m.z);
  g.fillStyle = '#141413'; g.fillRect(a - 7, b - 7, 14, 14);
  g.fillStyle = '#f4f1ea'; g.fillRect(a - 7, b - 7, 7, 7); g.fillRect(a, b, 7, 7);
}
function pintarMapa() {
  mctx.clearRect(0, 0, 200, 200);
  mctx.drawImage(fondoMapa, 0, 0);
  for (const g of est.regalos) {
    if (g.tomado) continue;
    const p = dondeRegalo(g, rec);
    mctx.fillStyle = '#ffd84a';
    mctx.fillRect(...aMapa(p.x, p.z).map((v) => v - 2), 4, 4);
  }
  const punto = (x, z, color, r) => { mctx.fillStyle = color; mctx.strokeStyle = '#141413'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(...aMapa(x, z), r, 0, 7); mctx.fill(); mctx.stroke(); };
  punto(est.L.x, est.L.z, '#2ecc71', 6);
  punto(est.k.x, est.k.z, '#ff4a3d', 6);
}

// ---------------------------------------------------------------- teclado y táctil
const teclas = new Set();
const toques = new Map();
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  teclas.add(e.key.toLowerCase());
  sonido.encender();
  if (e.key === 'Enter' && !e.repeat) {
    if (est?.fase === 'resultado') reintentar();
    else if (est?.fase === 'intro' && est.intro === 'larga') saltar();
    else if (!est && !$('[data-empezar]').disabled) empezar();
  }
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => { teclas.clear(); toques.clear(); });
$('[data-tactil]').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  e.preventDefault();
  toques.set(e.pointerId, b.dataset.t);
  sonido.encender();
});
const soltar = (e) => toques.delete(e.pointerId);
$('[data-tactil]').addEventListener('pointerup', soltar);
$('[data-tactil]').addEventListener('pointercancel', soltar);
const tocando = (q) => [...toques.values()].includes(q);
function entradas() {
  if (DEMO) return piloto();
  const t = (...ks) => ks.some((k) => teclas.has(k));
  const izq = t('arrowleft', 'a') || tocando('izq');
  const der = t('arrowright', 'd') || tocando('der');
  return { acel: t('arrowup', 'w') || tocando('acel'), freno: t('arrowdown', 's') || tocando('freno'), giro: (der ? 1 : 0) - (izq ? 1 : 0), derrape: t(' ', 'shift') || tocando('derrape') };
}
// piloto automático para la demo: ruta larga, junta regalos y después va por Elidiprimio
const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function piloto() {
  const { k, L, regalos, junto } = est;
  const enAt = rec.enAtajo(k.s);
  let s = k.s + 8 + Math.abs(k.v) * 0.5, d = 0;
  if (!enAt) {
    const g = junto <= REGALOS_MIN && regalos.filter((g) => !g.tomado && g.s > k.s + 4 && g.s < k.s + 40).sort((a, b) => a.s - b.s)[0];
    if (g) { d = g.d; s = Math.max(s, g.s); } else if (junto > REGALOS_MIN) { d = L.d; s = Math.max(s, L.s); }
  }
  const p = rec.punto(s, d);
  const giro = Math.max(-1, Math.min(1, -angulo(Math.atan2(-(p.x - k.x), -(p.z - k.z)) - k.h) * 2.6));
  const vObj = VMAX * (Math.abs(giro) > 0.7 ? 0.8 : 1);
  return { acel: k.v < vObj, freno: k.v > vObj + 3, giro, derrape: false };
}

// ---------------------------------------------------------------- flujo
listos.then(() => {
  const b = $('[data-empezar]');
  b.disabled = false;
  b.textContent = 'Empezar';
  if (DEMO) setTimeout(empezar, 600);
});
$('[data-empezar]').onclick = empezar;
$('[data-saltar]').onclick = saltar;
function empezar() {
  $('[data-inicio]').classList.add('hidden');
  sonido.encender();
  nueva(primera);
  primera = false;
}
function saltar() {
  if (est?.fase !== 'intro') return;
  nueva(false);
}
function reintentar() {
  nueva(false);
}

// Las escenas de la intro larga (el robo), en segundos
const ROBO = { corre1: [0.4, 1.9], agarra: 2.05, corre2: [2.3, 3.5], sube: 3.6, arranca: 3.9, control: 5.6 };
const V3 = THREE.Vector3;
function lugar(s, d = 0) { const p = rec.ruta.punto(s, d); return new V3(p.x, 0, p.z); }

function intro(dt) {
  const { k, L } = est;
  est.t += dt;
  const t = est.t;
  if (est.intro === 'corta') {
    // Elidiprimio ya salió: un segundo y medio para ubicarse
    if (t > 1.2) arrancarPersecucion();
    return;
  }
  const kartF = lugar(k.s, k.d), kartE = lugar(L.s, L.d);
  const puerta = new V3(escena.lugarBoxes.x, 0, escena.lugarBoxes.z).lerp(kartF, 0.45);
  const atrasF = kartF.clone().add(new V3(-Math.sin(k.h) * -1.8, 0, -Math.cos(k.h) * -1.8)); // detrás del kart de Ferchus
  // Elidiprimio sale del taller, agarra el saco, corre a su kart y arranca
  const corre = (desde, hasta, [a, b]) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    aE.grupo.position.copy(desde.clone().lerp(hasta, u));
    aE.grupo.rotation.y = Math.atan2(-(hasta.x - desde.x), -(hasta.z - desde.z));
    return u;
  };
  if (t >= ROBO.corre1[0] && t < ROBO.sube) {
    aE.grupo.visible = true;
    if (t < ROBO.agarra) { corre(puerta, atrasF, ROBO.corre1); aE.animar('corre', dt); }
    else if (t < ROBO.corre2[0]) {
      if (saco.parent !== aE.grupo) { ponerSacoEn('actorE'); sonido.robo(); escena.decir('elidi', '¡Gracias, Papá Noel!', 2.5); aE.decir('¡Esto me lo llevo!', 2.2); }
      aE.grupo.rotation.y = Math.atan2(-(kartE.x - atrasF.x), -(kartE.z - atrasF.z));
      aE.animar('quieto', dt);
    } else { corre(atrasF, kartE.clone().add(new V3(1.6, 0, 0)), ROBO.corre2); aE.animar('corre', dt); }
  }
  if (t > ROBO.agarra + 0.25 && !est.avisos.has('ehh')) {
    est.avisos.add('ehh');
    escena.decir('ferchus', '¡Eh! ¡Mi saco!', 2.6);
    sonido.ehh();
    subtitulo('Elidiprimio le robó el saco a Papá Noel', 3);
  }
  if (t >= ROBO.sube && !kE.piloto.grupo.visible) {
    aE.grupo.visible = false;
    kE.piloto.grupo.visible = true;
    ponerSacoEn('elidi');
  }
  if (t >= ROBO.arranca && !L.arranco) { L.arranco = true; escena.decir('elidi', '¡Chau, gordo!', 2); }
  if (t >= ROBO.control) arrancarPersecucion();
}

function arrancarPersecucion() {
  est.fase = 'juego';
  est.t = 0;
  $('[data-saltar]').classList.add('hidden');
  mostrarHud(true);
  banda('¡PERSEGUILO!');
  sonido.arranca();
}

// cámara de la intro: mira el taller desde la calle y después se pone atrás de Ferchus
function camaraIntro(dt) {
  const { k } = est;
  const t = est.t;
  const ojo = lugar(k.s + 12, -7).setY(4.2), mira = lugar(k.s + 2, 4.5).setY(1.2);
  if (est.intro === 'larga' && t < ROBO.arranca + 0.3) {
    escena.mirar(ojo.lerp(lugar(k.s + 14, -6).setY(3.6), Math.min(1, t / ROBO.arranca)), mira);
  } else escena.seguir({ x: k.x, y: k.y, z: k.z, h: k.h, v: 0 }, dt);
}

// ---------------------------------------------------------------- la persecución
function juego(dt) {
  const { k, L } = est;
  est.t += dt;
  const e = entradas();
  for (const x of paso(k, e, rec)) {
    if (x.startsWith('miniturbo')) sonido.turbo();
    else if (x === 'muro') sonido.muro();
  }
  const enAt = rec.enAtajo(k.s);
  if (enAt && !est.usoAtajo) { est.usoAtajo = true; aviso('Atajo por la laguna: acá no se cae ningún regalo'); }
  // la bifurcación: se avisa una vez antes de llegar
  if (!est.avisos.has('bifurca') && !enAt && k.s > rec.sA - 120) {
    est.avisos.add('bifurca');
    subtitulo('Se viene la bifurcación: a la izquierda la ruta larga con regalos, derecho el atajo por la laguna', 4);
  }
  ladron(dt);
  if (est.fase !== 'juego') return;
  if (tocaLadron(L, k)) {
    if (est.junto >= REGALOS_MIN) return terminar('atrapado');
    if (est.zafo <= 0) {
      est.zafo = 3;
      L.turbo = 0.9;
      k.v *= 0.6;
      sonido.zafa();
      escena.decir('elidi', '¡Ja! ¡No me agarrás!', 2);
      aviso(`¡Se zafó! Te faltan ${REGALOS_MIN - est.junto} regalos para poder frenarlo`, true);
    }
  }
  est.zafo -= dt;
}

// Elidiprimio y sus regalos (corre en la intro y durante el juego)
function ladron(dt) {
  const { k, L } = est;
  const ventaja = L.s - rec.equivalente(k.s);
  for (const ev of moverLadron(L, rec, ventaja, dt, !!L.arranco)) {
    if (ev.tipo === 'regalo') {
      est.regalos.push(ev.regalo);
      escena.ponerRegalo(ev.regalo);
      if (est.fase === 'juego' && Math.abs(ventaja) < 90) sonido.cae();
    } else if (ev.tipo === 'meta' && est.fase === 'juego') terminar('escapo');
  }
  for (const g of est.regalos) {
    if (g.tomado) continue;
    moverRegalo(g, rec, dt);
    if (est.fase === 'juego' && tocaRegalo(g, k, rec)) {
      g.tomado = true;
      est.junto++;
      escena.quitarRegalo(g.id);
      const p = dondeRegalo(g, rec);
      escena.onda(p.x, 0, p.z, '#ffe07a', 4);
      sonido.regalo(est.junto);
      const chip = $('[data-regalos-chip]');
      chip.classList.remove('suma'); void chip.offsetWidth; chip.classList.add('suma');
      if (est.junto === REGALOS_MIN) { banda('¡YA PODÉS FRENARLO!'); escena.decir('ferchus', '¡Ya está casi todo! ¡Ahora vos!', 2.4); }
    } else escena.moverRegalo(g, dondeRegalo(g, rec), escena.reloj);
  }
}

// ---------------------------------------------------------------- el final
function terminar(como) {
  est.fase = 'final';
  est.final = como;
  est.finalT = 0;
  mostrarHud(false);
  $('[data-saltar]').classList.add('hidden');
  if (como === 'atrapado') {
    sonido.salto();
    // Ferchus salta del kart al de Elidiprimio
    est.salto = { desde: new V3(est.k.x, est.k.y + 0.6, est.k.z), h: est.L.h };
    kF.piloto.grupo.visible = false;
    aF.grupo.visible = true;
    aF.clip(['Jump_Over_Obstacle_2', 'Jump_Over_Obstacle', 'Run_and_Leap', 'Run_and_Jump'], { dur: 0.9 }) || aF.animar('salto', 0);
    subtitulo('¡Papá Noel salta!', 1.4);
  } else {
    sonido.pierde();
    escena.decir('elidi', '¡Feliz Navidad, gordo!', 3);
    subtitulo('Elidiprimio se metió en el túnel con el saco', 2.6);
  }
}

function final(dt) {
  const { k, L } = est;
  est.finalT += dt;
  const t = est.finalT;
  // los karts se van frenando (el de Papá Noel sigue con sus renos hasta parar)
  paso(k, { freno: true }, rec);
  escena.moverKart('ferchus', { ...k, incl: 0 }, dt, escena.camara.position);
  if (est.final === 'atrapado') {
    L.v = Math.max(0, L.v - 22 * dt);
    L.s += L.v * dt;
    const p = rec.ruta.punto(L.s, L.d);
    L.x = p.x; L.z = p.z;
    const s = est.salto;
    const destino = new V3(L.x, 0.9, L.z);
    if (t < 0.9) {
      // el salto: una parábola del kart de Ferchus al de Elidiprimio
      const u = t / 0.9;
      aF.grupo.position.copy(s.desde.clone().lerp(destino, u)).setY(s.desde.y + (destino.y - s.desde.y) * u + Math.sin(u * Math.PI) * 3.2);
      aF.grupo.rotation.y = Math.atan2(-(destino.x - s.desde.x), -(destino.z - s.desde.z));
      aF.animar('clip', dt);
    } else {
      if (!s.cayo) {
        s.cayo = true;
        sonido.atrapa();
        kE.piloto.grupo.visible = false;
        aE.grupo.visible = true;
        aE.grupo.position.set(L.x + Math.cos(L.h) * 1.8, 0, L.z - Math.sin(L.h) * 1.8);
        aE.grupo.rotation.y = L.h + Math.PI / 2;
        aE.clip(['dying_backwards', 'Knock_Down', 'Fall1'], {}) || aE.animar('muerto', 0);
        ponerSacoEn('actorF');
        aF.decir('¡Devolvé eso! ¡Jo jo jo!', 3);
        escena.onda(L.x, 0, L.z, '#ffe07a', 10);
      }
      aF.grupo.position.set(L.x, 0, L.z);
      aF.animar(t < 1.3 ? 'quieto' : 'festeja', dt);
      aE.animar('clip', dt);
    }
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h, v: L.v, incl: 0 }, dt, escena.camara.position);
    if (s.cayo) kE.piloto.grupo.visible = false;
    // cámara: gira alrededor del final
    const a = 0.6 + t * 0.45, centro = new V3(L.x, 1.4, L.z);
    escena.camPos.lerp(new V3(L.x + Math.sin(L.h + a) * 7.5, 3.4, L.z + Math.cos(L.h + a) * 7.5), Math.min(1, dt * 3));
    escena.mirar(escena.camPos.clone(), centro);
    if (t > 4.2 && est.fase === 'final') resultado();
  } else {
    // se escapa por el túnel: la cámara lo mira entrar
    const sigue = L.s < rec.ruta.L - 4;
    if (sigue) { L.s += Math.max(12, L.v) * dt; const p = rec.ruta.punto(L.s, L.d * 0.9); L.x = p.x; L.z = p.z; L.h = p.rumbo; }
    kE.grupo.visible = sigue;
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h, v: 20, incl: 0 }, dt, escena.camara.position);
    const m = escena.lugarMeta;
    escena.mirar(new V3(m.x + Math.sin(m.rumbo) * 26 + Math.cos(m.rumbo) * 8, 5, m.z + Math.cos(m.rumbo) * 26 - Math.sin(m.rumbo) * 8), new V3(L.x, 1.5, L.z));
    if (t > 3 && est.fase === 'final') resultado();
  }
}

function resultado() {
  est.fase = 'resultado';
  const gano = est.final === 'atrapado';
  const faltan = REGALOS_MIN - est.junto;
  const motivo = gano
    ? `Lo alcanzaste con ${est.junto} regalos recuperados. Papá Noel puede repartir.`
    : faltan > 0 && est.maxDist < 8
      ? `Lo tuviste cerca, pero te faltaron ${faltan} regalos para poder frenarlo.`
      : faltan > 0
        ? `Llegó al túnel. Recuperaste ${est.junto} de los ${REGALOS_MIN} regalos que hacían falta.`
        : `Tenías los regalos (${est.junto}), pero no lo alcanzaste antes del túnel.`;
  if (gano) sonido.gana();
  const p = $('[data-final]');
  p.classList.toggle('gano', gano);
  p.innerHTML = `
    <span class="etq">${gano ? 'Robo frustrado' : 'Se escapó'}</span>
    <h2>${gano ? '¡Saco recuperado!' : 'Elidiprimio se llevó el saco'}</h2>
    <p>${motivo}</p>
    <div class="robo-datos">
      <div><small>Regalos</small><b>${est.junto} / ${REGALOS_MIN}</b></div>
      <div><small>Tiempo</small><b>${reloj(est.t)}</b></div>
      <div><small>Camino</small><b>${est.usoAtajo ? 'Atajo' : 'Ruta larga'}</b></div>
    </div>
    <div class="robo-botones"><button class="btn btn-lima btn-grande" data-otra>Reintentar <kbd>Enter</kbd></button><a class="btn btn-borde" href="/picada/">Volver a Karts</a></div>`;
  p.classList.remove('hidden');
  p.querySelector('[data-otra]').onclick = reintentar;
  if (DEMO) setTimeout(() => { window.__demoTerminada = true; }, 1500);
}

// ---------------------------------------------------------------- bucle
let antes = performance.now(), acum = 0;
function bucle(ahora) {
  const dt = Math.min(0.1, (ahora - antes) / 1000);
  antes = ahora;
  if (est) {
    acum += dt;
    while (acum >= DT) {
      acum -= DT;
      if (est.fase === 'intro') { intro(DT); ladron(DT); }
      else if (est.fase === 'juego') juego(DT);
      else if (est.fase === 'final') final(DT);
      else if (est.fase === 'resultado') final(DT);
    }
    dibujar(dt);
  } else {
    // pantalla de inicio: el taller con los dos karts quietos
    const k = crearKart(rec, 1), L = crearLadron(rec);
    escena.moverKart('ferchus', { ...k, incl: 0 }, dt, escena.camara.position);
    escena.moverKart('elidi', { x: L.x || rec.ruta.punto(L.s).x, y: 0, z: L.z || rec.ruta.punto(L.s).z, h: L.h, v: 0, incl: 0 }, dt, escena.camara.position);
    kE.piloto.grupo.visible = false;
    ponerSacoEnInicio();
    escena.mirar(lugar(k.s + 14, -9).setY(5), lugar(k.s, 6).setY(1.5));
  }
  adornos.animar?.(dt, est);
  renos?.animar(est?.k?.v || 0, dt);
  escena.render(dt);
  if (subHasta && performance.now() > subHasta) { $('[data-sub]').classList.add('hidden'); subHasta = 0; }
  requestAnimationFrame(bucle);
}
let sacoInicio = false;
function ponerSacoEnInicio() { if (!sacoInicio) { sacoInicio = true; ponerSacoEn('ferchus'); } }

function dibujar(dt) {
  const { k, L } = est;
  const camPos = escena.camara.position;
  if (est.fase !== 'final' && est.fase !== 'resultado') {
    escena.moverKart('ferchus', { ...k, incl: 0 }, dt, camPos);
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h, v: L.v, giro: 0, incl: 0, turbo: L.turbo > 0 ? 1 : 0 }, dt, camPos);
    if (est.fase === 'intro' && est.intro === 'larga' && est.t < ROBO.sube) kE.piloto.grupo.visible = false;
  } else {
    escena.moverKart('ferchus', { ...k, incl: 0 }, dt, camPos);
    if (est.final === 'atrapado') kF.piloto.grupo.visible = false;
  }
  if (est.fase === 'intro') camaraIntro(dt);
  else if (est.fase === 'juego') escena.seguir(k, dt, { turbo: k.turbo > 0, ...CAMARA_TRINEO });
  sonido.motor(k.v, est.fase === 'juego' || est.fase === 'intro');
  if (est.fase !== 'juego') return;
  // HUD
  const ventaja = L.s - rec.equivalente(k.s);
  const dist = Math.hypot(L.x - k.x, L.z - k.z);
  est.maxDist = Math.min(est.maxDist || 1e9, dist);
  $('[data-regalos]').textContent = est.junto;
  $('[data-regalos-chip]').classList.toggle('listo', est.junto >= REGALOS_MIN);
  const d = $('[data-dist]');
  d.textContent = ventaja < -6 ? `Lo pasaste · ${Math.round(dist)} m` : `Elidiprimio a ${Math.round(Math.max(0, ventaja))} m`;
  d.classList.toggle('cerca', ventaja < 25);
  $('[data-crono]').textContent = reloj(est.t);
  $('[data-camino]').textContent = rec.enAtajo(k.s) ? 'Atajo · laguna' : k.s > rec.sB ? 'Recta final' : k.s > rec.sA ? 'Ruta larga' : 'Pueblo';
  const v = $('[data-velo]');
  v.querySelector('b').textContent = Math.round(Math.abs(k.v) * 3.6);
  const carga = v.querySelector('[data-carga]');
  carga.classList.toggle('on', !!k.derrape);
  carga.style.setProperty('--n', k.nivel || 0);
  pintarMapa();
}

requestAnimationFrame(bucle);
// para las pruebas automáticas
window.__robo = { get est() { return est; }, rec, escena, empezar, reintentar, saltar, REGALOS_MIN, teclas };
