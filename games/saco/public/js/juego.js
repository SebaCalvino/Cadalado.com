// El robo del saco: juego navideño para un jugador.
// Elidiprimio le roba el saco a Ferchus Papá Noel en los boxes y se escapa hacia el palacio de hielo.
// Papá Noel lo persigue con su trineo de seis renos por tres actos (el pueblo, el valle de los gigantes y
// el glaciar de la aurora), juntando los regalos que se le caen al ladrón. Para frenarlo hacen falta
// regalos (el mínimo depende de la dificultad); si llega al palacio con el saco, se escapó.
//
// Armas y peligros: bolas de nieve (E) que aturden a Elidiprimio, el vuelo de los renos (Q) cuando se
// llena el polvo de estrellas, bolsas de carbón, regalos trampa, gigantes de hielo que golpean la calle,
// rocas de hielo y el gran gigante del glaciar que cruza la calle.
//
// ?demo=1 maneja solo (para grabar el tráiler). ?acto=2 empieza en el acto II (o 3), para probar.
import * as THREE from '/comun/vendor/three.module.min.js';
import { marco } from '/comun/sala.js';
import { POR_ID } from '/comun/npcs.js';
import { crearPersona } from '/comun/persona3d.js';
import { crearKart, paso, golpear, DT, VMAX } from '/picada/js/kart.js';
import { EscenaSaco, crearSaco } from './mundo.js';
import { crearGigante, crearGranGigante, crearMarca, crearPinchos } from './gigantes.js';
import { crearEfectos, crearSacudida } from './efectos.js';
import {
  crearRecorrido, crearLadron, moverLadron, soltarRegalo, moverRegalo, dondeRegalo, tocaRegalo, tocaLadron,
  regalosDelGolpe, crearEstrellas, crearMontones, estrellasDe, cualAtajo, DIFICULTADES, ACTOS, NOMBRES_ATAJO,
} from './ruta.js';
import {
  crearGigantes, moverGigante, tocaPinchos, moverRoca, dondeRoca, tocaRoca, puntoGigante, sGranGigante,
  piesGranGigante, lanzarBola, moverBola, dondeBola, bolaPegaLadron, bolaPegaCosa, bolaPegaGigante, aturdirGigante, MAX_BOLAS, R_GOLPE, R_PIE, R_PISOTON,
} from './peligros.js';
import { sonido } from './sonido.js';
import { atarRenos } from './renos.js';
import { montarTrineo } from './trineo.js';

// este juego es navideño siempre (los pinos, las luces y los modelos navideños dependen de esta marca)
document.documentElement.dataset.temporada = 'navidad';
const PARAMS = new URLSearchParams(location.search);
const DEMO = PARAMS.has('demo');
const ACTO_INICIO = Math.max(0, Math.min(2, (parseInt(PARAMS.get('acto'), 10) || 1) - 1));
const COLOR = '#c0392b';
await marco({ juego: 'The Sack Heist', color: COLOR, volver: '/' });
document.body.classList.add('en-carrera');

// ---------------------------------------------------------------- guardado (opciones, récords, logros)
const leer = (k, def) => { try { return { ...def, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...def }; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const opciones = leer('saco.opciones', { dif: 'normal', camara: 'trineo', musica: true, nieve: true });
const records = leer('saco.records', {});
const logros = leer('saco.logros', {});
const LOGROS = [
  { id: 'primer', nombre: 'Christmas Saved', desc: 'Get the sack back' },
  { id: 'tormenta', nombre: 'Eye of the Storm', desc: 'Win on Blizzard' },
  { id: 'intocable', nombre: 'Untouchable', desc: 'Win without a single hit' },
  { id: 'punteria', nombre: 'Elf Sniper', desc: '3 snowball hits in one run' },
  { id: 'atajos', nombre: 'Shortcut King', desc: 'Win using both shortcuts' },
  { id: 'largo', nombre: 'The Long Way', desc: 'Win without shortcuts' },
  { id: 'avaro', nombre: 'Full Sack', desc: 'Finish with 40+ gifts' },
  { id: 'aviador', nombre: 'Flying Reindeer', desc: 'Fly 3 times in one run' },
  { id: 'perfecto', nombre: 'Three Stars', desc: '3 stars on Santa or Blizzard' },
];

// los dos protagonistas, con sus modelos navideños hechos en Meshy (sin travesuras: acá actúan)
const sinTravesuras = (id) => {
  const { travesuras, alBailar, alGesto, contagia, ...look } = POR_ID[id].look;
  return { ...look, estiloNpc: 'navidad' };
};
const LOOK_FERCHUS = sinTravesuras('ferchus');
const LOOK_ELIDI = sinTravesuras('elidiprimio');

// ---------------------------------------------------------------- pantalla
const app = document.querySelector('#app');
const tactil = matchMedia('(pointer: coarse)').matches;
const REGALO_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="12" width="24" height="17" rx="2" fill="#d8343f"/><rect x="2" y="8" width="28" height="6" rx="2" fill="#e8474f"/><rect x="14" y="8" width="4" height="21" fill="#f4d27a"/><path d="M16 8c-3-6-10-6-8-1 1 2 5 2 8 1zm0 0c3-6 10-6 8-1-1 2-5 2-8 1z" fill="#f4d27a"/></svg>';
const ESTRELLA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.2l7.1-.6z"/></svg>';
// íconos de línea para la interfaz (heredan el color del texto)
const ico = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const IC = {
  copo: ico('<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2.5L15 4M9 20l3-2.5 3 2.5M4 10.5l3.7-.7-1.2-3.5M20 13.5l-3.7.7 1.2 3.5M4 13.5l3.7.7-1.2 3.5M20 10.5l-3.7-.7 1.2-3.5"/>'),
  estrella: ico('<path d="M12 2.8l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 17l-5.8 3.3 1.4-6.4L2.7 9.5l6.5-.7z"/>'),
  rayo: ico('<path d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12z"/>'),
  ayuda: ico('<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9.3a2.9 2.9 0 1 1 3.9 2.7c-.7.3-1.1.9-1.1 1.6v.7"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>'),
  copa: ico('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8 21h8M9.5 18h5"/>'),
  camara: ico('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>'),
  musica: ico('<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  play: ico('<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>'),
  otra: ico('<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/>'),
  menu: ico('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  salir: ico('<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>'),
  pausa: ico('<path d="M8 5v14M16 5v14"/>', 'stroke-width="3.2"'),
  cerrar: ico('<path d="M6 6l12 12M18 6L6 18"/>'),
  golpe: ico('<path d="M12 2l2 6 6-2-4 5 5 4-6 .5L14 22l-3-5-4 4 .5-6L2 13l5-2-3-5 6 2z"/>'),
  reloj: ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'),
  bola: ico('<circle cx="12" cy="12" r="8.5"/><path d="M6 9.5c2 .8 4 .6 5.5-.8M13 17c.8-1.8 2.6-2.8 4.8-2.6"/>'),
  ala: ico('<path d="M2 15c4-1 7-4 9-9 1 4 0 7-2 9 3-1 6-1 8 1-3 0-5 1-6 3-3-2-6-3-9-4zM16 8l5-3"/>'),
  atajo: ico('<path d="M4 20V10a6 6 0 0 1 6-6h10M16 1l4 3-4 3M4 20h4"/>'),
  candado: ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  ladron: ico('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.3-7 8-7s7 2.5 8 7M7.5 7.5h9"/>'),
};
const DIF_ICONO = { facil: IC.copo, normal: IC.estrella, dificil: IC.rayo };
const DIF_LEMA = { facil: 'Easy ride', normal: 'The real chase', dificil: 'Storm night' };
// las teclas de "cómo se juega": teclas dibujadas y la acción en dos o tres palabras
const TECLAS = [
  [['W', '↑'], 'Accelerate'], [['S', '↓'], 'Brake'], [['A', 'D'], 'Steer'], [['Shift'], 'Drift · mini boost'],
  [['E', 'J'], 'Throw snowball'], [['Q', 'K'], 'Reindeer flight'], [['P', 'Esc'], 'Pause'],
];
const TOQUES = [[['◀', '▶'], 'Steer'], [['GO'], 'Accelerate'], [['BRAKE'], 'Brake'], [['DRIFT'], 'Drift · mini boost'], [['BALL'], 'Throw snowball'], [['FLY'], 'Reindeer flight']];
const PISTAS = [
  [REGALO_SVG, 'Grab gifts', 'Enough gifts lets you stop him'],
  ['<i class="saco-pi-monton"></i>', 'Blue snow piles', 'Snowballs: he drops 3 gifts'],
  [ESTRELLA_SVG, 'Gold stars', 'Fill the bar, then fly'],
  ['<i class="saco-pi-circulo"></i>', 'Red circle', 'Get out before it hits'],
  ['<i class="saco-pi-trampa"></i>' + REGALO_SVG, 'Purple glow', 'Trap gift · avoid it'],
];
const teclasHtml = (lista) => lista.map(([ks, txt]) => `<div class="saco-tecla">${ks.map((k) => `<kbd>${k}</kbd>`).join('')}<span>${txt}</span></div>`).join('');
app.innerHTML = `
<div class="juego saco" data-juego>
  <canvas data-lienzo></canvas>
  <div class="capa saco-vineta"></div>
  <div class="capa saco-helado" data-helado></div>
  <div class="capa saco-rayas" data-rayas></div>
  <div class="capa saco-golpe" data-golpe></div>
  <div class="capa saco-cine" data-cine><i></i><i></i></div>
  <div class="capa saco-hud hidden" data-hud>
    <div class="saco-h-regalos" data-regalos-chip>
      <span class="saco-h-ico">${REGALO_SVG}</span>
      <div><div class="saco-h-num"><b data-regalos>0</b><small data-min>/18</small></div><i class="saco-h-barra"><b data-regalos-barra></b></i></div>
      <em class="saco-h-listo">Ready</em>
    </div>
    <div class="saco-h-centro">
      <span class="saco-acto-mini" data-acto-mini>Act I</span>
      <div class="saco-dist" data-dist><span class="saco-dist-ico">${IC.ladron}</span><b data-dist-n>0</b><small>m</small></div>
      <div class="saco-dist-lbl" data-dist-lbl>Elidiprimio</div>
      <div class="cronometro" data-crono>0:00.0</div>
    </div>
    <div class="saco-h-der">
      <span class="saco-camino" data-camino>Main Street</span>
      <button class="saco-h-pausa" data-pausar aria-label="Pause" title="Pause (P)">${IC.pausa}</button>
    </div>
  </div>
  <canvas class="capa saco-mapa hidden" data-mapa width="150" height="300"></canvas>
  <div class="capa saco-poderes hidden" data-poderes>
    <div class="saco-polvo" data-polvo title="Reindeer flight"><span class="saco-p-ico">${ESTRELLA_SVG}</span><i><b></b></i><kbd>Q</kbd></div>
    <div class="saco-bolas" data-bolas title="Snowballs"><span class="saco-p-ico saco-p-bola"></span><em></em><em></em><em></em><kbd>E</kbd></div>
  </div>
  <div class="capa saco-velo hidden" data-velo><i class="saco-velo-aro"></i><b>0</b><small>km/h</small><i class="saco-velo-carga" data-carga></i></div>
  <div class="capa aviso saco-aviso" data-aviso></div>
  <div class="capa pk-banda saco-banda hidden" data-banda></div>
  <div class="capa saco-banner hidden" data-banner></div>
  <div class="capa saco-cuenta hidden" data-cuenta></div>
  <div class="capa saco-tarjeta hidden" data-tarjeta></div>
  <div class="capa saco-subtitulo hidden" data-sub></div>
  <button class="capa saco-saltar hidden" data-saltar>Skip <kbd>Enter</kbd></button>
  <div class="capa saco-menu" data-inicio>
    <div class="saco-logo"><small>A Christmas chase</small><h1><span>The Sack</span><em>Heist</em></h1></div>
    <div class="saco-menu-caja">
      <div class="saco-difs" data-difs>
        ${Object.values(DIFICULTADES).map((d) => `<button class="saco-dif" data-dif="${d.id}"><span class="saco-dif-ico">${DIF_ICONO[d.id]}</span><b>${d.nombre}</b><span class="saco-dif-lema">${DIF_LEMA[d.id]}</span><span class="saco-dif-min">${REGALO_SVG}${d.min}</span><span class="saco-dif-rec" data-rec="${d.id}"></span></button>`).join('')}
      </div>
      <button class="saco-btn saco-btn-oro saco-empezar" data-empezar disabled><span data-empezar-txt>Loading…</span><kbd>Enter</kbd></button>
      <div class="saco-iconos">
        <button data-abrir="como" title="How to play">${IC.ayuda}<span>How to play</span></button>
        <button data-abrir="logros" title="Trophies">${IC.copa}<span data-logros-n>0/9</span></button>
        <span class="saco-iconos-sep"></span>
        <button data-op="camara" title="Camera">${IC.camara}<span></span></button>
        <button data-op="musica" title="Music">${IC.musica}<span></span></button>
        <button data-op="nieve" title="Snowfall">${IC.copo}<span></span></button>
      </div>
    </div>
  </div>
  <div class="capa saco-panel saco-como hidden" data-como>
    <button class="saco-cerrar" data-cerrar aria-label="Close">${IC.cerrar}</button>
    <h2>How to play</h2>
    <div class="saco-teclas">${teclasHtml(tactil ? TOQUES : TECLAS)}</div>
    <div class="saco-pistas">${PISTAS.map(([i, b, t]) => `<div><span class="saco-pi-ico">${i}</span><b>${b}</b><small>${t}</small></div>`).join('')}</div>
  </div>
  <div class="capa saco-panel saco-logros hidden" data-logros>
    <button class="saco-cerrar" data-cerrar aria-label="Close">${IC.cerrar}</button>
    <h2>Trophies <small data-logros-cuenta></small></h2>
    <div class="saco-medallas" data-medallas></div>
  </div>
  <div class="capa saco-panel saco-pausa hidden" data-pausa>
    <h2>Paused</h2>
    <div class="saco-botones">
      <button class="saco-btn saco-btn-oro" data-seguir>${IC.play}<span>Resume</span><kbd>P</kbd></button>
      <button class="saco-btn" data-repetir>${IC.otra}<span>Restart</span></button>
      <button class="saco-btn" data-al-menu>${IC.menu}<span>Main menu</span></button>
    </div>
    <div class="saco-iconos"><button data-op="camara" title="Camera">${IC.camara}<span></span></button><button data-op="musica" title="Music">${IC.musica}<span></span></button><button data-op="nieve" title="Snowfall">${IC.copo}<span></span></button></div>
  </div>
  <div class="capa saco-panel saco-final hidden" data-final></div>
  <div class="capa tactil saco-tactil ${tactil ? '' : 'hidden'}" data-tactil>
    <div class="saco-t-izq"><button data-t="izq" aria-label="Steer left">&#9664;</button><button data-t="der" aria-label="Steer right">&#9654;</button></div>
    <div class="saco-t-der">
      <button data-t="bola" class="saco-t-bola" aria-label="Throw snowball"><span class="saco-t-orbes" data-t-orbes><em></em><em></em><em></em></span><small>Ball</small></button>
      <button data-t="vuelo" class="saco-t-vuelo" aria-label="Reindeer flight">${ESTRELLA_SVG}<small>Fly</small></button>
      <button data-t="derrape" class="saco-t-derrape"><small>Drift</small></button>
      <button data-t="freno" class="saco-t-freno"><small>Brake</small></button>
      <button data-t="acel" class="saco-t-acel"><b>GO</b></button>
    </div>
  </div>
</div>`;
const $ = (s) => app.querySelector(s);
// los banners grandes del manejo (contramano) y el destello de los golpes: estilos propios en manejo.css
{
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('../css/manejo.css', import.meta.url).href;
  document.head.append(css);
  const flash = document.createElement('div');
  flash.className = 'capa saco-flash';
  flash.dataset.flash = '';
  const cm = document.createElement('div');
  cm.className = 'capa saco-banner saco-contramano';
  cm.dataset.contramano = '';
  cm.setAttribute('role', 'alert');
  cm.innerHTML = '<div class="saco-cm-caja"><svg class="saco-cm-flecha" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6 56 34H41v24H23V34H8z"/></svg><b>WRONG WAY</b><small>Turn around · follow the arrow</small></div>';
  $('.juego').append(flash, cm);
}

// ---------------------------------------------------------------- el mundo
const rec = crearRecorrido();
const escena = new EscenaSaco($('[data-lienzo]'));
escena.construirMundo(rec, { nieve: 'alta', niebla: 1 });
addEventListener('resize', () => escena.redimensionar());
const efectos = crearEfectos(escena);
const sacudida = crearSacudida();

// karts: Ferchus en el trineo (el modelo de Meshy reemplaza lo que se ve del kart) y Elidiprimio en el kart
escena.kart('ferchus', { color: '#c0392b', look: LOOK_FERCHUS, nombre: 'Santa Ferchus', esYo: true, vehiculo: 'clasico' });
escena.kart('elidi', { color: '#1f6b45', look: LOOK_ELIDI, nombre: 'Elidiprimio', vehiculo: 'kart' });
const kF = escena.karts.get('ferchus'), kE = escena.karts.get('elidi');
const trineo = montarTrineo(THREE, escena, 'ferchus', { frente: 1.5 });
kF.piloto.grupo.position.set(0, 0.26, 0.28);
kF.piloto.grupo.scale.setScalar(0.8);
const renos = atarRenos(THREE, escena, 'ferchus', { frente: 1.5, ancla: trineo.punta });
// los actores que se bajan del kart (el robo y el salto final)
const actor = (look, nombre) => {
  const p = crearPersona(THREE, look, { nombre, sombras: false, tamCartel: 0.55, tamGlobo: 0.55 });
  p.grupo.visible = false;
  escena.scene.add(p.grupo);
  return p;
};
const aE = actor(LOOK_ELIDI, 'Elidiprimio');
const aF = actor(LOOK_FERCHUS, 'Santa Ferchus');
const saco = crearSaco(0.9);
escena.scene.add(saco);
// un brillo dorado alrededor del saco: se ve de lejos dónde va
const listos = Promise.all([kF.piloto.listo, kE.piloto.listo, aE.listo, aF.listo, renos?.listo, trineo?.listo].map((p) => Promise.resolve(p).catch(() => null)));

// los gigantes de hielo (uno por lugar), con su marca de golpe y sus pinchos
const gigantes3d = new Map();
function armarGigantes(lista) {
  for (const g3 of gigantes3d.values()) { escena.scene.remove(g3.cuerpo.grupo, g3.marca.grupo, g3.pinchos.grupo); }
  gigantes3d.clear();
  for (const g of lista) {
    const cuerpo = crearGigante(g.tipo === 'roca' ? 1 : 1.18);
    const p = puntoGigante(rec, g);
    cuerpo.grupo.position.set(p.x, 0, p.z);
    cuerpo.grupo.rotation.y = Math.atan2(-g.lado, 0) + p.rumbo;
    const marca = crearMarca(R_GOLPE), pinchos = crearPinchos(R_GOLPE);
    marca.grupo.visible = pinchos.grupo.visible = false;
    escena.scene.add(cuerpo.grupo, marca.grupo, pinchos.grupo);
    gigantes3d.set(g.id, { cuerpo, marca, pinchos, p });
  }
}
const gran = crearGranGigante();
escena.scene.add(gran.grupo);
const S_GRAN = sGranGigante(rec);

// ---------------------------------------------------------------- estado de la partida
let est = null;
let primera = true;
let dif = DIFICULTADES[opciones.dif] || DIFICULTADES.normal;

function nueva(conIntro) {
  escena.limpiarSueltas();
  efectos.limpiar();
  const k = crearKart(rec, 1);
  k.derrapeSuave = 0.3; // en el trineo el derrape entra y sale de a poco (en Karts sigue de golpe)
  const L = crearLadron(rec, dif);
  if (ACTO_INICIO > 0 && !conIntro) {
    // para probar: empieza en otro acto
    const s = rec.actos[ACTO_INICIO] + 12, p = rec.ruta.punto(s);
    Object.assign(k, { s, x: p.x, z: p.z, h: p.rumbo, i: null });
    const sl = s + 36, pl = rec.ruta.punto(sl);
    Object.assign(L, { s: sl, x: pl.x, z: pl.z, h: pl.rumbo, proximo: sl + 8 });
  }
  const gigantes = crearGigantes(rec);
  armarGigantes(gigantes);
  const estrellas = crearEstrellas(rec), montones = crearMontones(rec);
  escena.ponerEstrellas(estrellas);
  escena.ponerMontones(montones);
  est = {
    k, L, gigantes, estrellas, montones,
    regalos: [], bolsas: [], rocas: [], bolas: [],
    junto: ACTO_INICIO > 0 && !conIntro ? Math.round(dif.min * 0.5 * ACTO_INICIO) : 0,
    t: 0, fase: 'intro', intro: conIntro ? 'larga' : 'corta', zafo: 0, final: null, finalT: 0,
    avisos: new Set(), atajos: new Set(), maxDist: 1e9,
    polvo: 0, vuelo: 0, alto: 0, vuelos: 0, bolasN: dif.bolas, golpes: 0, perdidos: 0, punteria: 0, estrellasN: 0,
    acto: -1, granT: 0, pausa: false, frase: 6, camb: 0,
    choque: null, contra: 0, contraOn: false,
  };
  contramano(false);
  escena.palacio && escena.palacio.hojas.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * 1.45; });
  escena.factorNiebla = dif.niebla;
  escena.velNieve = dif.id === 'dificil' ? 2.2 : 1;
  if (escena.copos) escena.copos.visible = opciones.nieve;
  $('[data-helado]').classList.toggle('tormenta', dif.id === 'dificil');
  ponerSacoEn(conIntro ? 'ferchus' : 'elidi');
  kE.piloto.grupo.visible = !conIntro;
  kE.grupo.visible = true;
  aE.grupo.visible = aF.grupo.visible = false;
  kF.piloto.grupo.visible = true;
  for (const s of ['[data-final]', '[data-pausa]', '[data-inicio]']) $(s).classList.add('hidden');
  $('[data-saltar]').classList.toggle('hidden', !conIntro);
  $('[data-min]').textContent = `/${dif.min}`;
  $('[data-juego]').classList.add('jugando');
  cine(conIntro);
  mostrarHud(false);
  cerrarPaneles();
  // sin intro: cuenta 3-2-1 y Elidiprimio arranca con la misma ventaja de siempre (1,2 s antes del GO)
  if (!conIntro) cuentaRegresiva();
}
// Con los regalos que hacen falta, Papá Noel lo puede frenar, pero recién en el tercer acto: antes,
// Elidiprimio se le escapa con el turbo de caramelo (el final es siempre en Castle Hill, después del
// gran gigante).
// En las esquinas cerradas la cámara de atrás puede quedar adentro de una casa: la acerca al trineo
// (y la sube un poco) hasta que vuelva a estar sobre la calle.
function camaraEnLaCalle(k) {
  const c = escena.camPos;
  if (escena.adentro(c.x, c.z, -0.4)) return;
  for (let f = 0.85; f > 0.05; f -= 0.1) {
    const x = k.x + (c.x - k.x) * f, z = k.z + (c.z - k.z) * f;
    if (escena.adentro(x, z, -0.4) || f < 0.2) {
      c.x = x; c.z = z; c.y += (1 - f) * 1.6;
      escena.camara.position.copy(c);
      escena.camara.lookAt(escena.camMira);
      return;
    }
  }
}
function puedeFrenar() {
  return est.junto >= dif.min && rec.equivalente(est.k.s) >= S_GRAN - 50;
}
function ponerSacoEn(donde) {
  saco.removeFromParent();
  if (donde === 'ferchus') { trineo.interior.add(saco); saco.position.set(0, 0.95, 1.2); saco.rotation.set(-0.2, 0.4, 0); saco.scale.setScalar(0.8); }
  else if (donde === 'elidi') { kE.cuerpo.add(saco); saco.position.set(0, 0.55, 1.25); saco.rotation.set(-0.15, 0, 0); saco.scale.setScalar(0.85); }
  else if (donde === 'actorE') { aE.grupo.add(saco); saco.position.set(0.15, 1.15, 0.35); saco.rotation.set(0.5, 0, 0.3); saco.scale.setScalar(0.72); }
  else if (donde === 'actorF') { aF.grupo.add(saco); saco.position.set(0, 1.85, 0.1); saco.rotation.set(0, 0, 0.1); saco.scale.setScalar(0.75); }
}

// ---------------------------------------------------------------- HUD y textos
const banda = (txt) => { const b = $('[data-banda]'); b.classList.add('hidden'); void b.offsetWidth; b.textContent = txt; b.classList.remove('hidden'); };
const aviso = (txt, malo = false) => { $('[data-aviso]').innerHTML = `<span class="${malo ? 'malo' : ''}">${txt}</span>`; clearTimeout(aviso.t); aviso.t = setTimeout(() => { $('[data-aviso]').innerHTML = ''; }, 2200); };
// Cartel grande en el centro (para "WRONG WAY", golpes fuertes, etc.): bannerGrande('WRONG WAY', { tipo: 'malo', seg: 1.6 }).
// tipo: '' (dorado), 'malo' (rojo, titila) o 'hielo' (celeste). seg: 0 lo deja fijo hasta bannerGrande('').
function bannerGrande(txt, { tipo = '', seg = 1.8, chico = '' } = {}) {
  const b = $('[data-banner]');
  clearTimeout(bannerGrande.t);
  if (!txt) { b.classList.add('hidden'); return; }
  b.className = `capa saco-banner ${tipo}`;
  b.innerHTML = `<div>${chico ? `<small>${chico}</small>` : ''}<b>${txt}</b></div>`;
  void b.offsetWidth;
  if (seg > 0) bannerGrande.t = setTimeout(() => b.classList.add('hidden'), seg * 1000);
}
// 3, 2, 1, GO! grande en el centro. Elidiprimio arranca 1,2 s antes del GO (la misma ventaja que antes).
const CUENTA = 3;
function cuentaRegresiva() {
  est.cuenta = CUENTA;
  est.L.arranco = false;
  pintarCuenta(3);
}
function pintarCuenta(n) {
  const c = $('[data-cuenta]');
  c.innerHTML = `<span class="${n === 0 ? 'go' : ''}">${n === 0 ? 'GO!' : n}</span>`;
  c.classList.remove('hidden');
  clearTimeout(pintarCuenta.t);
  if (n === 0) pintarCuenta.t = setTimeout(() => c.classList.add('hidden'), 900);
  if (n > 0) sonido.cuenta();
}
let subHasta = 0;
function subtitulo(txt, seg = 2.4) { const s = $('[data-sub]'); s.textContent = txt; s.classList.remove('hidden'); subHasta = performance.now() + seg * 1000; }
function mostrarHud(si) { for (const s of ['[data-hud]', '[data-mapa]', '[data-velo]', '[data-poderes]']) $(s).classList.toggle('hidden', !si); $('[data-tactil]').classList.toggle('apagado', !si); }
const cine = (si) => $('[data-cine]').classList.toggle('on', si);
const reloj = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function tarjetaActo(n) {
  const a = ACTOS[n], t = $('[data-tarjeta]');
  t.innerHTML = `<small>Act ${a.n}</small><b>${a.nombre}</b><span>${a.lema}</span>`;
  t.classList.add('hidden'); void t.offsetWidth; t.classList.remove('hidden');
  clearTimeout(tarjetaActo.t);
  tarjetaActo.t = setTimeout(() => t.classList.add('hidden'), 3600);
}
const golpeVisual = () => { const g = $('[data-golpe]'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on'); };
const pulso = (sel) => { const c = $(sel); c.classList.remove('suma'); void c.offsetWidth; c.classList.add('suma'); };

// ---------------------------------------------------------------- minimapa (alto: el recorrido es largo)
const mapa = $('[data-mapa]'), mctx = mapa.getContext('2d');
const fondoMapa = document.createElement('canvas');
fondoMapa.width = 150; fondoMapa.height = 300;
const todos = [rec.ruta, ...rec.atajos.map((a) => a.c)];
const xs = todos.flatMap((c) => [...c.x]), zs = todos.flatMap((c) => [...c.z]);
const mx = Math.min(...xs), Mx = Math.max(...xs), mz = Math.min(...zs), Mz = Math.max(...zs);
const km = Math.min(130 / (Mx - mx), 280 / (Mz - mz));
const aMapa = (x, z) => [75 + (x - (mx + Mx) / 2) * km, 150 + (z - (mz + Mz) / 2) * km];
{
  const g = fondoMapa.getContext('2d');
  const trazo = (c, color, ancho, desde = 0, hasta = c.cant) => { g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = desde; i < hasta; i += 3) g.lineTo(...aMapa(c.x[i], c.z[i])); g.stroke(); };
  trazo(rec.ruta, 'rgba(10,16,30,.7)', 8);
  const colores = ['#f4f7fb', '#bfe6ff', '#e5d4ff'];
  const i1 = Math.round(rec.actos[1] / rec.ruta.paso), i2 = Math.round(rec.actos[2] / rec.ruta.paso);
  trazo(rec.ruta, colores[0], 4, 0, i1 + 2);
  trazo(rec.ruta, colores[1], 4, i1, i2 + 2);
  trazo(rec.ruta, colores[2], 4, i2);
  for (const a of rec.atajos) { trazo(a.c, 'rgba(10,16,30,.7)', 6); trazo(a.c, '#ffd84a', 2.5); }
  const m = rec.ruta.punto(rec.sMeta);
  const [a, b] = aMapa(m.x, m.z);
  g.fillStyle = '#c8b4ff'; g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill();
  g.fillStyle = '#241a5a'; g.font = '900 9px sans-serif'; g.textAlign = 'center'; g.fillText('♛', a, b + 3);
}
function pintarMapa() {
  mctx.clearRect(0, 0, 150, 300);
  mctx.drawImage(fondoMapa, 0, 0);
  for (const g of est.regalos) {
    if (g.tomado || g.trampa) continue;
    const p = dondeRegalo(g, rec);
    mctx.fillStyle = '#ffd84a';
    mctx.fillRect(...aMapa(p.x, p.z).map((v) => v - 1.5), 3, 3);
  }
  for (const g of est.gigantes) {
    const p = gigantes3d.get(g.id)?.p;
    if (!p) continue;
    mctx.fillStyle = g.estado === 'alza' || g.estado === 'pinchos' ? '#ff4a5c' : '#6ec8ff';
    const [x, y] = aMapa(p.x, p.z);
    mctx.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  {
    const p = rec.ruta.punto(S_GRAN);
    const [x, y] = aMapa(p.x, p.z);
    mctx.fillStyle = '#ff7ad9'; mctx.fillRect(x - 4, y - 4, 8, 8);
  }
  const punto = (x, z, color, r) => { mctx.fillStyle = color; mctx.strokeStyle = '#0a0f1c'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(...aMapa(x, z), r, 0, 7); mctx.fill(); mctx.stroke(); };
  punto(est.L.x, est.L.z, '#2ecc71', 5);
  punto(est.k.x, est.k.z, '#ff4a3d', 5);
}

// ---------------------------------------------------------------- menú y opciones
const NOMBRES_OP = {
  camara: (v) => (v === 'trineo' ? 'Far' : 'Close'),
  musica: (v) => (v ? 'On' : 'Off'),
  nieve: (v) => (v ? 'On' : 'Off'),
};
const estrellitas = (n) => [0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${ESTRELLA_SVG}</i>`).join('');
function pintarMenu() {
  for (const b of app.querySelectorAll('[data-dif]')) b.classList.toggle('elegida', b.dataset.dif === dif.id);
  for (const b of app.querySelectorAll('[data-op]')) {
    const op = b.dataset.op, v = opciones[op];
    b.querySelector('span').textContent = NOMBRES_OP[op](v);
    b.classList.toggle('apagada', op !== 'camara' && !v);
  }
  for (const r of app.querySelectorAll('[data-rec]')) {
    const x = records[r.dataset.rec];
    r.innerHTML = `<span class="saco-mini-estrellas">${estrellitas(x?.estrellas || 0)}</span>${x?.t ? `<small>${reloj(x.t)}</small>` : ''}`;
  }
  const n = LOGROS.filter((l) => logros[l.id]).length;
  $('[data-logros-n]').textContent = `${n}/${LOGROS.length}`;
  $('[data-logros-cuenta]').textContent = `${n}/${LOGROS.length}`;
  $('[data-medallas]').innerHTML = LOGROS.map((l) => `<div class="${logros[l.id] ? 'ok' : ''}"><span>${logros[l.id] ? IC.copa : IC.candado}</span><b>${l.nombre}</b><small>${l.desc}</small></div>`).join('');
}
// paneles aparte del menú: cómo se juega y logros
function abrirPanel(cual) {
  cerrarPaneles();
  $(`[data-${cual}]`).classList.remove('hidden');
  sonido.cuenta();
}
function cerrarPaneles() { for (const s of ['[data-como]', '[data-logros]']) $(s).classList.add('hidden'); }
const panelAbierto = () => !$('[data-como]').classList.contains('hidden') || !$('[data-logros]').classList.contains('hidden');
app.querySelector('[data-difs]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dif]');
  if (!b) return;
  dif = DIFICULTADES[b.dataset.dif];
  opciones.dif = dif.id;
  guardar('saco.opciones', opciones);
  sonido.cuenta();
  pintarMenu();
});
app.addEventListener('click', (e) => {
  const ab = e.target.closest('[data-abrir]');
  if (ab) return abrirPanel(ab.dataset.abrir);
  if (e.target.closest('[data-cerrar]')) return cerrarPaneles();
  const b = e.target.closest('[data-op]');
  if (!b) return;
  const op = b.dataset.op;
  opciones[op] = op === 'camara' ? (opciones.camara === 'trineo' ? 'cerca' : 'trineo') : !opciones[op];
  guardar('saco.opciones', opciones);
  if (op === 'musica') { if (opciones.musica && est?.fase === 'juego') sonido.musica(est.acto, true); else if (!opciones.musica) sonido.callarMusica(); }
  if (op === 'nieve' && escena.copos) escena.copos.visible = opciones.nieve;
  pintarMenu();
});
pintarMenu();

// ---------------------------------------------------------------- teclado y táctil
const teclas = new Set();
const toques = new Map();
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  const k = e.key.toLowerCase();
  teclas.add(k);
  sonido.encender();
  if (e.repeat) return;
  if (k === 'enter') {
    if (panelAbierto()) cerrarPaneles();
    else if (est?.fase === 'resultado') reintentar();
    else if (est?.fase === 'intro' && est.intro === 'larga') saltar();
    else if ((!est || est.fase === 'menu') && !$('[data-empezar]').disabled) empezar();
  } else if (k === 'e' || k === 'j') tirarBola();
  else if (k === 'q' || k === 'k') volar();
  else if (k === 'p') pausar(!est?.pausa);
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
// Esc: en carrera abre nuestra pausa (y no el menú del sitio); con un panel abierto, lo cierra
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat) return;
  if (panelAbierto()) { e.preventDefault(); cerrarPaneles(); }
  else if (est?.fase === 'juego') { e.preventDefault(); pausar(!est.pausa); }
}, true);
addEventListener('blur', () => { teclas.clear(); toques.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && est?.fase === 'juego' && !DEMO) pausar(true); });
$('[data-tactil]').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  e.preventDefault();
  sonido.encender();
  if (b.dataset.t === 'bola') return tirarBola();
  if (b.dataset.t === 'vuelo') return volar();
  toques.set(e.pointerId, b.dataset.t);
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

// piloto automático para la demo: junta regalos, esquiva los círculos de los gigantes, tira bolas y vuela
const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function piloto() {
  const { k, L, regalos, junto } = est;
  // si quedó trabado contra una pared, retrocede un momento girando para el otro lado
  const ahora = performance.now();
  if (piloto.retro && ahora < piloto.retro.hasta) return { acel: false, freno: true, giro: piloto.retro.giro, derrape: false };
  // (trabado: en un segundo avanzó menos de dos metros por la ruta)
  if (est.fase !== 'juego' || est.t < 2) piloto.marca = null;
  else if (!piloto.marca || ahora - piloto.marca.t > 1000) {
    const trabado = piloto.marca && Math.abs(k.s - piloto.marca.s) < 2 && !k.vuela && k.trompo <= 0;
    piloto.marca = { t: ahora, s: k.s };
    if (trabado) { piloto.retro = { hasta: ahora + 800, giro: (k.d || 0) > 0 ? -1 : 1 }; piloto.marca = { t: ahora + 1400, s: k.s }; }
  }
  const j = cualAtajo(k.s);
  let s = k.s + 8 + Math.abs(k.v) * 0.5, d = 0;
  let p, vMax = VMAX;
  if (j < 0 && junto >= dif.min && L.s - k.s < -3) {
    // lo pasó por un atajo: afloja y le cierra el paso por donde viene
    p = rec.punto(k.s + 8, L.d);
    vMax = 15;
  } else if (j < 0) {
    const g = junto <= dif.min && regalos.filter((g) => !g.tomado && !g.trampa && g.s > k.s + 4 && g.s < k.s + 40).sort((a, b) => a.s - b.s)[0];
    if (g) { d = g.d; s = Math.max(s, g.s); } else if (junto > dif.min) { d = L.d; s = Math.max(s, L.s); }
    // esquiva los círculos rojos
    const wAca = rec.ruta.punto(k.s).w;
    for (const gg of est.gigantes) if (gg.estado === 'alza' && gg.objetivo && Math.abs(gg.objetivo.s - k.s) < 45) d = gg.objetivo.d > 0 ? -(wAca - 0.5) : wAca - 0.5;
    p = junto >= dif.min && Math.abs(L.s - k.s) < 25 ? { x: L.x, z: L.z } : rec.punto(s, d);
    // esquiva los regalos trampa que tira Elidiprimio
    const dVa = rec.ruta.proyectar(p.x, p.z).d;
    const trampa = regalos.find((g) => !g.tomado && g.trampa && g.s > k.s && g.s < k.s + 22 && Math.abs(g.d - (k.d + dVa) / 2) < 3.2);
    if (trampa) p = rec.punto(trampa.s + 5, trampa.d + (trampa.d > 0 ? -4.5 : 4.5));
    // y las rocas de hielo que quedaron en la calle
    const roca = est.rocas.find((r) => r.suelo && r.vida > 0 && r.s > k.s - 2 && r.s < k.s + 28 && Math.abs(r.d - (k.d + dVa) / 2) < 3.6);
    if (roca) p = rec.punto(roca.s + 5, Math.max(-(wAca - 0.8), Math.min(wAca - 0.8, roca.d + (roca.d > 0 ? -4.2 : 4.2))));
    const ventaja = L.s - k.s;
    if (est.bolasN > 0 && ventaja > 8 && ventaja < 45) tirarBola();
    if (est.polvo >= 1 && (junto < dif.min || ventaja > 30)) volar();
  } else {
    const a = rec.atajos[j];
    p = s - a.off > a.c.L ? rec.ruta.punto(a.sB + (s - a.off - a.c.L)) : rec.punto(s, 0);
  }
  const giro = Math.max(-1, Math.min(1, -angulo(Math.atan2(-(p.x - k.x), -(p.z - k.z)) - k.h) * 2.6));
  const vObj = vMax * (Math.abs(giro) > 0.7 ? 0.8 : 1);
  return { acel: k.v < vObj, freno: k.v > vObj + 3, giro, derrape: false };
}

// ---------------------------------------------------------------- flujo
listos.then(() => {
  const b = $('[data-empezar]');
  b.disabled = false;
  $('[data-empezar-txt]').textContent = 'Start chase';
  if (DEMO) setTimeout(empezar, 600);
});
$('[data-empezar]').onclick = empezar;
$('[data-saltar]').onclick = saltar;
$('[data-seguir]').onclick = () => pausar(false);
$('[data-pausar]').onclick = () => pausar(true);
$('[data-repetir]').onclick = () => { pausar(false); reintentar(); };
$('[data-al-menu]').onclick = () => { pausar(false); alMenu(); };
function empezar() {
  sonido.encender();
  const intro = primera && ACTO_INICIO === 0;
  nueva(intro);
  primera = false;
}
function saltar() { if (est?.fase === 'intro') nueva(false); }
function reintentar() { nueva(false); }
function alMenu() {
  sonido.callarMusica();
  escena.limpiarSueltas();
  est = null;
  mostrarHud(false);
  cine(false);
  for (const s of ['[data-final]', '[data-pausa]', '[data-saltar]', '[data-cuenta]', '[data-banner]', '[data-sub]']) $(s).classList.add('hidden');
  $('[data-juego]').classList.remove('jugando');
  pintarMenu();
  $('[data-inicio]').classList.remove('hidden');
  ponerSacoEn('ferchus');
}
function pausar(si) {
  if (!est || (est.fase !== 'juego' && si)) return;
  est.pausa = si;
  $('[data-pausa]').classList.toggle('hidden', !si);
  sonido.pausa(si);
  teclas.clear();
}

// Las escenas del robo (la intro larga), en segundos
const ROBO = { corre1: [0.4, 1.9], agarra: 2.05, corre2: [2.3, 3.5], sube: 3.6, arranca: 3.9, control: 6.2 };
const V3 = THREE.Vector3;
const lugar = (s, d = 0) => { const p = rec.ruta.punto(s, d); return new V3(p.x, 0, p.z); };

function intro(dt) {
  const { k, L } = est;
  est.t += dt;
  const t = est.t;
  if (est.intro === 'corta') {
    // cuenta regresiva: 3, 2, 1 (un número por segundo) y GO
    const n = CUENTA - Math.floor(t);
    if (n !== est.cuenta && n > 0) { est.cuenta = n; pintarCuenta(n); }
    if (t > CUENTA - 1.2) L.arranco = true;
    if (t > CUENTA) arrancarPersecucion();
    return;
  }
  const kartF = lugar(k.s, k.d), kartE = lugar(L.s, L.d);
  const puerta = new V3(escena.lugarBoxes.x, 0, escena.lugarBoxes.z).lerp(kartF, 0.45);
  const atrasF = kartF.clone().add(new V3(Math.sin(k.h) * 1.8, 0, Math.cos(k.h) * 1.8));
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
      if (saco.parent !== aE.grupo) {
        ponerSacoEn('actorE');
        sonido.robo();
        aE.decir('This is mine now!', 2.2);
        efectos.estallido(atrasF.x, 1.2, atrasF.z, { n: 24, colores: ['#ffe07a', '#ff6b5e'], fuerza: 3 });
      }
      aE.grupo.rotation.y = Math.atan2(-(kartE.x - atrasF.x), -(kartE.z - atrasF.z));
      aE.animar('quieto', dt);
    } else { corre(atrasF, kartE.clone().add(new V3(1.6, 0, 0)), ROBO.corre2); aE.animar('corre', dt); }
  }
  if (t > ROBO.agarra + 0.25 && !est.avisos.has('ehh')) {
    est.avisos.add('ehh');
    escena.decir('ferchus', 'Hey! My sack!', 2.6);
    sonido.ehh();
    subtitulo('Elidiprimio stole Santa’s sack!', 3);
  }
  if (t >= ROBO.sube && !kE.piloto.grupo.visible) {
    aE.grupo.visible = false;
    kE.piloto.grupo.visible = true;
    ponerSacoEn('elidi');
  }
  if (t >= ROBO.arranca && !L.arranco) { L.arranco = true; escena.decir('elidi', 'Bye, old man! See you at the castle!', 2.4); sonido.turbo(); }
  if (t >= ROBO.arranca + 0.8 && !est.avisos.has('titulo')) {
    est.avisos.add('titulo');
    const tj = $('[data-tarjeta]');
    tj.innerHTML = '<small>A Christmas chase</small><b class="grande">The Sack Heist</b><span>Santa Ferchus vs. Elidiprimio</span>';
    tj.classList.add('hidden'); void tj.offsetWidth; tj.classList.remove('hidden');
    sonido.acto();
  }
  if (t >= ROBO.control) arrancarPersecucion();
}

function arrancarPersecucion() {
  est.fase = 'juego';
  est.t = 0;
  $('[data-saltar]').classList.add('hidden');
  cine(false);
  mostrarHud(true);
  pintarCuenta(0);
  sonido.arranca();
  sonido.musica(rec.acto(est.k.s), opciones.musica);
}

// cámara de la intro: mira el taller desde la calle, sube y se pone atrás del trineo
function camaraIntro(dt) {
  const { k } = est;
  const t = est.t;
  if (est.intro === 'larga' && t < ROBO.arranca + 0.3) {
    // desde la calle (no desde adentro de las casas, que ahora están pegadas): se acerca despacio al robo
    const u = Math.min(1, t / ROBO.arranca), suave = u * u * (3 - 2 * u);
    const ojo = lugar(k.s + 9, -2.5).setY(3).lerp(lugar(k.s + 7, -1.5).setY(2.2), suave);
    const mira = lugar(k.s + 1, 3).setY(1.2).lerp(lugar(k.s, 2).setY(1.1), suave);
    escena.mirar(ojo, mira);
  } else if (est.intro === 'larga' && t < ROBO.control - 0.6) {
    // vista alta: se ve a Elidiprimio escapándose con el saco
    const u = Math.min(1, (t - ROBO.arranca - 0.3) / 1.4);
    const ojo = lugar(k.s - 10, 0).setY(4 + u * 10), mira = new V3(est.L.x, 1, est.L.z);
    escena.camPos.lerp(ojo, Math.min(1, dt * 2.5));
    escena.mirar(escena.camPos.clone(), mira);
  } else escena.seguir({ x: k.x, y: k.y, z: k.z, h: k.h, v: 0 }, dt, camaraOpc());
}
const camaraOpc = () => (opciones.camara === 'trineo' ? { lejos: -1.5, alto: 5.4 + est.alto, adelante: 11 } : { lejos: -2.6, alto: 3.6 + est.alto, adelante: 8 });

// ---------------------------------------------------------------- poderes
function tirarBola() {
  if (est?.fase !== 'juego' || est.pausa) return;
  if (est.bolasN <= 0) { if (!est.avisos.has('sinbolas')) { est.avisos.add('sinbolas'); aviso('No snowballs · grab a blue snow pile', true); } return; }
  est.bolasN--;
  const b = lanzarBola(est.k, rec);
  est.bolas.push(b);
  escena.ponerCosa(b.id, 'bola');
  sonido.bola();
}
function volar() {
  if (est?.fase !== 'juego' || est.pausa || est.vuelo > 0) return;
  if (est.polvo < 1) { if (!DEMO) aviso(`Stardust ${Math.round(est.polvo * 100)}%`, true); return; }
  est.polvo = 0;
  est.vuelo = 4;
  est.vuelos++;
  sonido.vuelo();
  banda('FLY!');
  escena.decir('ferchus', 'Up, reindeer! Ho ho ho!', 2.2);
  efectos.estallido(est.k.x, 1, est.k.z, { n: 60, colores: ['#ffe07a', '#ffffff', '#ffb84a'], fuerza: 7, tam: 0.7 });
}
function sumarPolvo(x) {
  if (est.polvo >= 1) return;
  est.polvo = Math.min(1, est.polvo + x);
  if (est.polvo >= 1) { sonido.polvoLleno(); aviso(tactil ? 'Stardust full · tap FLY' : 'Stardust full · press Q to fly'); }
}

// Un golpe al trineo: rebota, se sacude y coletea, pero sigue mirando para adelante (no hay trompo: el
// rumbo real nunca cambia, así nadie queda de contramano por un golpe). Se caen regalos que se pueden
// volver a juntar.
function golpe(motivo, fuerte = 1, x = est.k.x, z = est.k.z) {
  const { k } = est;
  const vAntes = k.v;
  if (est.vuelo > 0 || !golpear(k, fuerte)) return false;
  k.trompo = 0;
  k.v = Math.max(0, vAntes) * 0.45;
  k.aturdido = Math.max(k.aturdido, 0.85);
  // lo empuja hacia el costado contrario al golpe (si el golpe es justo abajo, a cualquier lado)
  const rx = Math.cos(k.h), rz = -Math.sin(k.h);
  const lado = Math.sign((k.x - x) * rx + (k.z - z) * rz) || (Math.random() < 0.5 ? -1 : 1);
  k.lat += lado * 3.2;
  est.choque = { t: 0, dur: 1.1, f: Math.min(1.3, fuerte), lado };
  efectos.choque(k.x, k.y + 0.8, k.z, motivo);
  escena.onda(k.x, 0, k.z, motivo === 'trampa' ? '#d06aff' : '#e8f6ff', 6);
  escena.camara.fov += 9 * Math.min(1.2, fuerte);
  escena.camara.updateProjectionMatrix();
  flash(motivo === 'trampa' ? 'violeta' : motivo === 'carbon' ? 'humo' : 'blanco');
  est.golpes++;
  // el gran gigante pisa seguido: después de un pisotón hay más tiempo para salir de abajo
  if (motivo === 'pie') k.invencible = Math.max(k.invencible, 2.6);
  const n = Math.min(est.junto, dif.pierde);
  if (n > 0) {
    est.junto -= n;
    est.perdidos += n;
    if (cualAtajo(k.s) < 0) for (const g of regalosDelGolpe(k, rec, n)) { est.regalos.push(g); escena.ponerRegalo(g); }
  }
  sacudida.golpe(0.42 * fuerte);
  golpeVisual();
  sonido.golpe();
  const textos = { carbon: 'Coal!', trampa: 'It’s a trap!', gigante: 'Giant smash!', roca: 'Ice rock!', pie: 'Stomped!', pinchos: 'Ice spikes!' };
  aviso(`${textos[motivo] || 'Ouch!'}${n ? ` · −${n} gift${n > 1 ? 's' : ''}` : ''}`, true);
  if (Math.random() < 0.5) escena.decir('ferchus', ['My presents!', 'Oh no no no!', 'That’s not on the list!'][Math.floor(Math.random() * 3)], 1.8);
  pulso('[data-regalos-chip]');
  return true;
}

// ---------------------------------------------------------------- la persecución
const FRASES_ELIDI = ['This sack is mine!', 'Not even reindeer can catch me!', 'Merry Christmas to me!', 'Is that all, old man?', 'Ho ho... no!', 'Here, have a gift!'];
function juego(dt) {
  const { k, L } = est;
  est.t += dt;
  const e = entradas();
  // el vuelo de los renos: turbo, invencible y un poco más alto (solo se ve: la física sigue en el piso)
  if (est.vuelo > 0) {
    est.vuelo -= dt;
    k.turbo = Math.max(k.turbo, 0.12);
    k.invencible = Math.max(k.invencible, 0.12);
    if (est.vuelo <= 0) { aviso('Landing'); sonido.turbo(); }
  }
  k.vuela = est.vuelo > 0;
  est.alto += ((k.vuela ? 3.2 : 0) - est.alto) * Math.min(1, dt * 3);
  // recién golpeado: un instante sin volante ni derrape (el trineo se está acomodando)
  if (est.choque) {
    est.choque.t += dt;
    if (est.choque.t < 0.35) { e.giro *= 0.25; e.derrape = false; }
    if (est.choque.t >= est.choque.dur) est.choque = null;
  }
  vigilarContramano(dt);
  for (const x of paso(k, e, rec)) {
    if (x.startsWith('miniturbo')) sonido.turbo();
    else if (x === 'muro') sonido.muro();
  }
  // en qué acto y camino va
  const j = cualAtajo(k.s);
  if (j >= 0 && !est.atajos.has(j)) { est.atajos.add(j); aviso(j === 0 ? `${NOMBRES_ATAJO[0]} · stars, no gifts` : `${NOMBRES_ATAJO[1]} · watch the rocks`); }
  const acto = rec.acto(k.s);
  if (acto !== est.acto) {
    const antes = est.acto;
    est.acto = acto;
    if (antes >= 0 || ACTO_INICIO > 0) { tarjetaActo(acto); sonido.acto(); }
    else tarjetaActo(0);
    sonido.musica(acto, opciones.musica);
    if (acto === 1) escena.decir('elidi', 'Mind the giants, old man!', 2.6);
    if (acto === 2) escena.decir('elidi', 'I can see the castle!', 2.4);
  }
  for (const a of rec.atajos) {
    const id = 'bif' + a.j;
    if (!est.avisos.has(id) && j < 0 && k.s > a.sA - 110 && k.s < a.sA) {
      est.avisos.add(id);
      subtitulo(a.j === 0 ? `Fork ahead · main road: gifts · ${NOMBRES_ATAJO[0]}: shortcut, stars only` : `Fork ahead · main road: gifts · ${NOMBRES_ATAJO[1]}: shortcut, falling rocks`, 4);
    }
  }
  if (!est.avisos.has('paso') && puedeFrenar() && L.s - rec.equivalente(k.s) < -8) {
    est.avisos.add('paso');
    subtitulo('You passed him! Slow down and block his way', 3.5);
  }
  ladron(dt);
  if (est.fase !== 'juego') return;
  peligros(dt);
  if (est.fase !== 'juego') return;
  recoger(dt);
  if (tocaLadron(L, k)) {
    if (puedeFrenar()) return terminar('atrapado');
    if (est.zafo <= 0) {
      est.zafo = 3;
      L.turbo = 0.9;
      k.v *= 0.6;
      sonido.zafa();
      escena.decir('elidi', 'Ha! Too slow, old man!', 2);
      aviso(est.junto < dif.min ? `He slipped away · ${dif.min - est.junto} gifts to go` : 'He slipped away · catch him on Castle Hill', true);
    }
  }
  est.zafo -= dt;
  // de vez en cuando se burla (si está cerca)
  est.frase -= dt;
  if (est.frase <= 0) {
    est.frase = 7 + Math.random() * 6;
    if (Math.hypot(L.x - k.x, L.z - k.z) < 70) escena.decir('elidi', FRASES_ELIDI[Math.floor(Math.random() * FRASES_ELIDI.length)], 2);
  }
}

// Elidiprimio, sus regalos y sus bolsas de carbón
function ladron(dt) {
  const { k, L } = est;
  const ventaja = L.s - rec.equivalente(k.s);
  for (const ev of moverLadron(L, rec, ventaja, dt, !!L.arranco, puedeFrenar())) {
    if (ev.tipo === 'regalo') {
      est.regalos.push(ev.regalo);
      escena.ponerRegalo(ev.regalo);
      if (est.fase === 'juego' && Math.abs(ventaja) < 90) sonido.cae();
    } else if (ev.tipo === 'carbon') {
      est.bolsas.push(ev.bolsa);
      escena.ponerCosa(ev.bolsa.id, 'carbon');
      sonido.tira();
      if (Math.random() < 0.4) escena.decir('elidi', 'Have some coal!', 1.6);
    } else if (ev.tipo === 'meta' && est.fase === 'juego') terminar('escapo');
  }
  for (const g of est.regalos) {
    if (g.tomado) continue;
    moverRegalo(g, rec, dt);
    escena.moverRegalo(g, dondeRegalo(g, rec), escena.reloj);
  }
  // se borran los que quedaron muy atrás
  if (est.regalos.length > 140) est.regalos = est.regalos.filter((g) => { const viejo = g.tomado || g.s < rec.equivalente(k.s) - 160; if (viejo && !g.tomado) escena.quitarRegalo(g.id); return !viejo; });
}

function recoger(dt) {
  const { k } = est;
  const j = cualAtajo(k.s);
  const iman = est.vuelo > 0;
  // regalos (en el vuelo los atrae de lejos y no agarra trampas)
  if (j < 0) {
    for (const g of est.regalos) {
      if (g.tomado) continue;
      let toca;
      if (iman) {
        if (g.trampa || g.espera > 0) continue;
        const p = dondeRegalo(g, rec);
        toca = Math.hypot(p.x - k.x, p.z - k.z) < 7.5;
      } else toca = tocaRegalo(g, k, rec);
      if (!toca) continue;
      g.tomado = true;
      escena.quitarRegalo(g.id);
      const p = dondeRegalo(g, rec);
      if (g.trampa) {
        efectos.trampa(p.x, p.z);
        sonido.trampa();
        golpe('trampa', 0.8);
        escena.decir('elidi', 'Hahaha! Gotcha!', 1.6);
        continue;
      }
      est.junto++;
      efectos.regalo(p.x, p.z);
      sonido.regalo(est.junto);
      sumarPolvo(0.04);
      pulso('[data-regalos-chip]');
      if (est.junto === dif.min) { banda('ENOUGH GIFTS!'); escena.decir('ferchus', 'That’s it! Now give it back!', 2.4); }
    }
  }
  // estrellas de polvo mágico
  for (const s of est.estrellas) {
    if (s.tomada || cualAtajo(s.s) !== j || Math.abs(s.s - k.s) > 8) continue;
    const p = rec.punto(s.s, s.d);
    if (Math.hypot(p.x - k.x, p.z - k.z) < (iman ? 6 : 2.7)) {
      s.tomada = true;
      est.estrellasN++;
      efectos.estrella(p.x, p.z);
      sonido.estrella(est.estrellasN);
      sumarPolvo(0.12);
    }
  }
  // montones de nieve: una bola cada uno
  if (j < 0) {
    for (const m of est.montones) {
      if (m.tomado || Math.abs(m.s - k.s) > 6) continue;
      const p = rec.ruta.punto(m.s, m.d);
      if (Math.hypot(p.x - k.x, p.z - k.z) < 3.4) {
        if (est.bolasN >= MAX_BOLAS) { if (!est.avisos.has('lleno' + m.id)) { est.avisos.add('lleno' + m.id); aviso('Snowballs full'); } continue; }
        m.tomado = true;
        est.bolasN++;
        escena.tomarMonton(m.id);
        efectos.nieve(p.x, p.z);
        sonido.monton();
        pulso('[data-bolas]');
        if (!est.avisos.has('bola1')) { est.avisos.add('bola1'); aviso(tactil ? 'Snowball! Tap BALL to throw' : 'Snowball! Press E to throw'); }
      }
    }
  }
}

function peligros(dt) {
  const { k, L } = est;
  // bolsas de carbón
  for (const b of est.bolsas) {
    if (b.fuera) continue;
    moverRegalo(b, rec, dt);
    const p = dondeRegalo(b, rec);
    escena.moverCosa(b.id, p.x, p.y, p.z, b.t * 3);
    if (b.suelo && !k.vuela && Math.hypot(p.x - k.x, p.z - k.z) < b.r + 1.1) {
      b.fuera = true;
      escena.quitarCosa(b.id);
      efectos.carbon(p.x, p.z);
      sonido.carbon();
      golpe('carbon', 0.9);
    } else if (b.s < rec.equivalente(k.s) - 60) { b.fuera = true; escena.quitarCosa(b.id); }
  }
  est.bolsas = est.bolsas.filter((b) => !b.fuera);
  // gigantes
  const kk = { s: k.s, d: k.d, v: k.v, x: k.x, z: k.z, vuela: k.vuela };
  for (const g of est.gigantes) {
    for (const ev of moverGigante(g, kk, rec, dif, dt, k.invencible > 0)) {
      const dist = Math.hypot(gigantes3d.get(g.id).p.x - k.x, gigantes3d.get(g.id).p.z - k.z);
      if (ev.tipo === 'alza') { sonido.alza(); if (!est.avisos.has('gig')) { est.avisos.add('gig'); subtitulo('Ice giant! Get out of the red circle', 3); } }
      else if (ev.tipo === 'golpe') {
        sonido.hielo();
        efectos.hielo(ev.x, ev.z);
        efectos.nieve(ev.x, ev.z, 50);
        escena.onda(ev.x, 0, ev.z, '#bff0ff', R_GOLPE * 2.2);
        sacudida.golpe(Math.max(0.08, 0.55 - dist / 110));
        if (ev.pega) golpe('gigante', 1.1);
      } else if (ev.tipo === 'tira') {
        est.rocas.push(ev.roca);
        const m = escena.ponerCosa(ev.roca.id, 'roca');
        if (m.sombra) m.sombra.position.set(ev.roca.x, 0.06, ev.roca.z);
        sonido.tira();
      }
    }
    if (tocaPinchos(g, kk)) golpe('pinchos', 0.9);
  }
  // rocas de hielo
  for (const r of est.rocas) {
    if (moverRoca(r, dt) === 'cae') {
      efectos.hielo(r.x, r.z);
      escena.onda(r.x, 0, r.z, '#9fe0ff', 7);
      sonido.pisoton(Math.max(0.2, 1 - Math.hypot(r.x - k.x, r.z - k.z) / 80));
      sacudida.golpe(0.2);
    }
    const p = dondeRoca(r);
    escena.moverCosa(r.id, p.x, p.y, p.z, r.t * (r.suelo ? 0 : 7));
    const m = escena.cosasSueltas.get(r.id);
    if (m && !r.suelo) { m.rotation.x = r.t * 9; m.rotation.z = r.t * 5; efectos.estelaRoca(p.x, p.y, p.z); }
    else if (m) m.rotation.x = m.rotation.z = 0;
    if (m?.sombra) { const u = Math.min(1, r.t / r.vuelo); m.sombra.scale.setScalar(0.3 + u * 0.7); }
    if (tocaRoca(r, kk)) { r.vida = 0; efectos.hielo(r.x, r.z); golpe('roca', 0.9); }
  }
  est.rocas = est.rocas.filter((r) => { if (r.vida > 0) return true; escena.quitarCosa(r.id); return false; });
  // el gran gigante del glaciar
  const e = rec.equivalente(k.s);
  if (e > S_GRAN - 260 && e < S_GRAN + 40) {
    const w = rec.ruta.punto(S_GRAN).w;
    const t0 = est.granT, t1 = (est.granT += dt);
    const antes = piesGranGigante(t0, w), ahora = piesGranGigante(t1, w);
    const dCentro = Math.hypot(rec.ruta.punto(S_GRAN).x - k.x, rec.ruta.punto(S_GRAN).z - k.z);
    if (!est.avisos.has('gran') && dCentro < 170) { est.avisos.add('gran'); sonido.rugido(); gran.rugir(); sacudida.golpe(0.25); subtitulo('The great giant! Drive between its feet', 3); est.granRuge = 7; }
    est.granRuge = (est.granRuge ?? 7) - dt;
    if (est.granRuge <= 0 && dCentro < 140) { est.granRuge = 6 + Math.random() * 3; gran.rugir(); sonido.rugido(); sacudida.golpe(0.15); }
    ahora.pies.forEach((pie, i) => {
      const P = rec.ruta.punto(S_GRAN, pie.d);
      const distPie = Math.hypot(P.x - k.x, P.z - k.z);
      if (pie.apoyado && !antes.pies[i].apoyado) {
        sonido.pisoton(Math.max(0.15, 1 - dCentro / 140));
        sacudida.golpe(Math.max(0.05, 0.6 - dCentro / 140));
        efectos.nieve(P.x, P.z, 70);
        efectos.hielo(P.x, P.z);
        escena.onda(P.x, 0, P.z, '#e0c8ff', R_PISOTON * 2.2);
        if (distPie < R_PISOTON && !k.vuela) golpe('pie', 1);
      } else if (pie.apoyado && distPie < R_PIE && !k.vuela) golpe('pie', 1);
      // el pie apoyado es sólido: empuja el trineo afuera para que no quede trabado recibiendo golpes
      const solido = R_PIE + 1.2;
      if (pie.apoyado && !k.vuela && distPie < solido) {
        const nx = distPie > 0.01 ? (k.x - P.x) / distPie : 1, nz = distPie > 0.01 ? (k.z - P.z) / distPie : 0;
        k.x = P.x + nx * solido;
        k.z = P.z + nz * solido;
        k.i = null;
      }
    });
  }
  // bolas de nieve
  for (const b of est.bolas) {
    if (!moverBola(b, rec, L, dt)) { b.fuera = true; continue; }
    const p = dondeBola(b, rec);
    escena.moverCosa(b.id, p.x, p.y, p.z);
    efectos.bola(p.x, p.y, p.z);
    if (bolaPegaLadron(b, L)) {
      b.fuera = true;
      L.aturdido = 1.6;
      est.punteria++;
      efectos.nieve(L.x, L.z, 60);
      sonido.bolaPega();
      escena.decir('elidi', ['Ow! My gifts!', 'That’s cheating!', 'Cold, cold, cold!'][est.punteria % 3], 1.8);
      for (let i = 0; i < 3; i++) { const g = soltarRegalo(L, rec, false); est.regalos.push(g); escena.ponerRegalo(g); }
      aviso('Hit! He dropped 3 gifts');
      continue;
    }
    if (!b.fuera) for (const g of est.gigantes) {
      if (!bolaPegaGigante(b, g, rec)) continue;
      b.fuera = true;
      aturdirGigante(g);
      const g3 = gigantes3d.get(g.id);
      const rx = Math.cos(k.h), rz = -Math.sin(k.h);
      g3.cuerpo.pegado(Math.sign((g3.p.x - k.x) * rx + (g3.p.z - k.z) * rz) || 1);
      // la bola vuela hasta la cara del gigante y revienta
      const alto = 9.5 * (g.tipo === 'roca' ? 1 : 1.18);
      for (let i = 0; i <= 8; i++) { const u = i / 8; efectos.bola(p.x + (g3.p.x - p.x) * u, p.y + (alto - p.y) * u, p.z + (g3.p.z - p.z) * u); }
      efectos.estallido(g3.p.x, alto, g3.p.z, { n: 70, colores: ['#ffffff', '#d8f0ff', '#9ff4ff'], fuerza: 8, tam: 1.1, dura: 1.2, grav: 8 });
      sonido.gigantePega();
      aviso('Snowball to the face! The giant is stunned');
      break;
    }
    for (const x of est.bolsas) if (x.suelo && bolaPegaCosa(b, rec, ...xz(dondeRegalo(x, rec)), 1.2)) { x.fuera = true; b.fuera = true; escena.quitarCosa(x.id); efectos.carbon(...xz(dondeRegalo(x, rec))); }
    for (const r of est.rocas) if (r.suelo && bolaPegaCosa(b, rec, r.x, r.z, r.r)) { r.vida = 0; b.fuera = true; efectos.hielo(r.x, r.z); sonido.hielo(); }
  }
  est.bolas = est.bolas.filter((b) => { if (!b.fuera) return true; escena.quitarCosa(b.id); return false; });
}
const xz = (p) => [p.x, p.z];

// ---------------------------------------------------------------- el final
function terminar(como) {
  contramano(false);
  est.fase = 'final';
  est.final = como;
  est.finalT = 0;
  est.vuelo = 0;
  mostrarHud(false);
  cine(true);
  sonido.bajarMusica(0.12);
  if (como === 'atrapado') {
    sonido.salto();
    est.salto = { desde: new V3(est.k.x, est.k.y + 0.6 + est.alto, est.k.z) };
    kF.piloto.grupo.visible = false;
    aF.grupo.visible = true;
    aF.clip(['Jump_Over_Obstacle_2', 'Jump_Over_Obstacle', 'Run_and_Leap', 'Run_and_Jump'], { dur: 0.9 }) || aF.animar('salto', 0);
    subtitulo('Santa jumps!', 1.4);
  } else {
    sonido.pierde();
    escena.decir('elidi', 'Merry Christmas, old man!', 3);
    subtitulo('Elidiprimio made it into the castle', 2.6);
  }
}

function final(dt) {
  const { k, L } = est;
  est.finalT += dt;
  const t = est.finalT;
  paso(k, { freno: true }, rec);
  est.alto += (0 - est.alto) * Math.min(1, dt * 3);
  if (est.final === 'atrapado') {
    L.v = Math.max(0, L.v - 22 * dt);
    L.s += L.v * dt;
    const p = rec.ruta.punto(L.s, L.d);
    L.x = p.x; L.z = p.z;
    const s = est.salto;
    const destino = new V3(L.x, 0.9, L.z);
    if (t < 0.9) {
      const u = t / 0.9;
      aF.grupo.position.copy(s.desde.clone().lerp(destino, u)).setY(s.desde.y + (destino.y - s.desde.y) * u + Math.sin(u * Math.PI) * 3.2);
      aF.grupo.rotation.y = Math.atan2(-(destino.x - s.desde.x), -(destino.z - s.desde.z));
      aF.animar('clip', dt);
    } else {
      if (!s.cayo) {
        s.cayo = true;
        sonido.atrapa();
        sacudida.golpe(0.4);
        kE.piloto.grupo.visible = false;
        aE.grupo.visible = true;
        aE.grupo.position.set(L.x + Math.cos(L.h) * 1.8, 0, L.z - Math.sin(L.h) * 1.8);
        aE.grupo.rotation.y = L.h + Math.PI / 2;
        aE.clip(['dying_backwards', 'Knock_Down', 'Fall1'], {}) || aE.animar('muerto', 0);
        ponerSacoEn('actorF');
        aF.decir('Give that back! Ho ho ho!', 3);
        escena.onda(L.x, 0, L.z, '#ffe07a', 10);
        efectos.estallido(L.x, 1.5, L.z, { n: 90, colores: ['#ffe07a', '#ffffff', '#ff6b5e', '#8affc8'], fuerza: 9, tam: 0.8 });
        sonido.gana();
      }
      aF.grupo.position.set(L.x, 0, L.z);
      aF.animar(t < 1.3 ? 'quieto' : 'festeja', dt);
      aE.animar('clip', dt);
      // fuegos artificiales arriba
      est.fuego = (est.fuego || 0) - dt;
      if (est.fuego <= 0 && t < 6) {
        est.fuego = 0.35 + Math.random() * 0.3;
        efectos.fuegos(L.x + (Math.random() - 0.5) * 40, 18 + Math.random() * 12, L.z + (Math.random() - 0.5) * 40);
        sonido.fuegos();
      }
    }
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h, v: L.v, incl: 0 }, dt, escena.camara.position);
    if (s.cayo) kE.piloto.grupo.visible = false;
    // cámara del final: en el salto, de costado y adelante, cerca de los dos; después gira alrededor
    const enCalle = (base, dir, largos) => { for (const l of largos) { const p = base.clone().addScaledVector(dir, l); if (escena.adentro(p.x, p.z, -0.6)) return p; } return base.clone(); };
    const frente = new V3(-Math.sin(L.h), 0, -Math.cos(L.h)), lado = new V3(Math.cos(L.h), 0, -Math.sin(L.h));
    let ojo, centro;
    if (t < 0.9) {
      // sigue a Papá Noel en el aire, de costado y un poco adelante, con los dos en cuadro
      const medio = s.desde.clone().lerp(destino, 0.6);
      ojo = enCalle(medio.clone().addScaledVector(frente, 6).setY(0), lado, [5.5, 4, 2.5, 1]).setY(3);
      centro = aF.grupo.position.clone().lerp(destino, 0.45).setY(Math.max(1.2, aF.grupo.position.y * 0.75));
      escena.camPos.lerp(ojo, Math.min(1, dt * (t < 0.15 ? 20 : 6)));
    } else {
      // después gira alrededor de los dos, cerca
      const a = 0.9 + (t - 0.9) * 0.35;
      centro = new V3(L.x, 1.1, L.z).lerp(aF.grupo.position.clone().setY(1.1), 0.5);
      const dir = new V3(Math.sin(L.h + a), 0, Math.cos(L.h + a));
      ojo = enCalle(centro.clone().setY(0), dir, [5, 4, 3, 2]).setY(2 + Math.min(2.2, (t - 0.9) * 0.6));
      escena.camPos.lerp(ojo, Math.min(1, dt * 3));
    }
    escena.mirar(escena.camPos.clone(), centro);
    if (t > 4.6 && est.fase === 'final') resultado();
  } else {
    // entra al palacio y las puertas se cierran
    const sigue = L.s < rec.ruta.L - 12;
    if (sigue) { L.s += Math.max(14, L.v) * dt; const p = rec.ruta.punto(L.s, L.d * 0.6); L.x = p.x; L.z = p.z; L.h = p.rumbo; }
    kE.grupo.visible = sigue && L.s < rec.sMeta + 16;
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h, v: 20, incl: 0 }, dt, escena.camara.position);
    if (t > 1.2 && escena.palacio) {
      const u = Math.min(1, (t - 1.2) / 1.2);
      if (!est.avisos.has('puerta')) { est.avisos.add('puerta'); sonido.puerta(); }
      escena.palacio.hojas.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * 1.45 * (1 - u); });
      if (u >= 1 && !est.avisos.has('cerro')) { est.avisos.add('cerro'); sacudida.golpe(0.25); efectos.hielo(escena.lugarMeta.x, escena.lugarMeta.z); }
    }
    const m = escena.lugarMeta;
    escena.mirar(new V3(m.x + Math.sin(m.rumbo) * 34 + Math.cos(m.rumbo) * 10, 7, m.z + Math.cos(m.rumbo) * 34 - Math.sin(m.rumbo) * 10), new V3(m.x, 4, m.z));
    if (t > 3.4 && est.fase === 'final') resultado();
  }
}

function resultado() {
  est.fase = 'resultado';
  cine(false);
  const gano = est.final === 'atrapado';
  const faltan = dif.min - est.junto;
  const nota = estrellasDe({ gano, t: est.t, regalos: est.junto }, dif);
  const motivo = gano
    ? 'Christmas is saved'
    : faltan > 0 && est.maxDist < 8
      ? `So close · ${faltan} gift${faltan > 1 ? 's' : ''} short`
      : faltan > 0
        ? `${faltan} gift${faltan > 1 ? 's' : ''} short`
        : 'Too slow to the castle';
  // récords y logros
  const r = records[dif.id] || {};
  let nuevoRecord = false;
  if (gano && (!r.t || est.t < r.t)) { r.t = est.t; nuevoRecord = true; }
  r.estrellas = Math.max(r.estrellas || 0, nota);
  r.regalos = Math.max(r.regalos || 0, est.junto);
  r.jugadas = (r.jugadas || 0) + 1;
  records[dif.id] = r;
  guardar('saco.records', records);
  const nuevos = [];
  const logro = (id, si) => { if (si && !logros[id]) { logros[id] = Date.now(); nuevos.push(LOGROS.find((l) => l.id === id)); } };
  logro('primer', gano);
  logro('tormenta', gano && dif.id === 'dificil');
  logro('intocable', gano && est.golpes === 0);
  logro('punteria', est.punteria >= 3);
  logro('atajos', gano && est.atajos.size >= 2);
  logro('largo', gano && est.atajos.size === 0);
  logro('avaro', est.junto >= 40);
  logro('aviador', est.vuelos >= 3);
  logro('perfecto', nota === 3 && dif.id !== 'facil');
  guardar('saco.logros', logros);
  if (!gano) sonido.callarMusica();
  const p = $('[data-final]');
  p.classList.toggle('gano', gano);
  const pista = gano
    ? (nota < 3 ? (est.t > dif.par ? `Next star: finish under ${reloj(dif.par)}` : `Next star: ${dif.min + 10}+ gifts`) : 'Perfect! Try a harder mode')
    : (faltan > 0 ? 'Tip: snowballs make him drop 3 gifts' : 'Tip: save stardust to fly at the end');
  const dato = (icono, n, txt, extra = '') => `<div><span>${icono}</span><b>${n}</b><small>${txt}</small>${extra}</div>`;
  p.innerHTML = `
    <div class="saco-final-cab"><small>${dif.nombre}</small><h2>${gano ? 'Sack <em>recovered!</em>' : 'He got <em>away</em>'}</h2><p>${motivo}</p></div>
    ${gano ? `<div class="saco-nota">${[0, 1, 2].map((i) => `<span class="${i < nota ? 'on' : ''}" style="--i:${i}">${ESTRELLA_SVG}</span>`).join('')}</div>` : ''}
    <div class="saco-datos">
      ${dato(REGALO_SVG, `${est.junto}<small>/${dif.min}</small>`, 'Gifts', est.junto >= dif.min ? '' : '<em class="malo">Short</em>')}
      ${dato(IC.reloj, reloj(est.t), 'Time', nuevoRecord ? '<em>Best</em>' : '')}
      ${dato(IC.golpe, est.golpes, 'Hits')}
      ${dato(IC.bola, est.punteria, 'Snowballs')}
      ${dato(IC.ala, est.vuelos, 'Flights')}
      ${dato(IC.atajo, est.atajos.size, 'Shortcuts')}
    </div>
    <p class="saco-pista">${pista}</p>
    ${nuevos.length ? `<div class="saco-nuevos">${nuevos.map((l, i) => `<div style="--i:${i}"><span>${IC.copa}</span><small>Trophy unlocked</small><b>${l.nombre}</b></div>`).join('')}</div>` : ''}
    <div class="saco-botones saco-botones-fila"><button class="saco-btn saco-btn-oro" data-otra>${IC.otra}<span>Retry</span><kbd>Enter</kbd></button><button class="saco-btn" data-cambiar>${IC.menu}<span>Menu</span></button><a class="saco-btn saco-btn-icono" href="/" title="Back to cadalado" aria-label="Back to cadalado">${IC.salir}</a></div>`;
  p.classList.remove('hidden');
  p.querySelector('[data-otra]').onclick = reintentar;
  p.querySelector('[data-cambiar]').onclick = alMenu;
  if (DEMO) setTimeout(() => { window.__demoTerminada = true; }, 1500);
}

// ---------------------------------------------------------------- bucle
let antes = performance.now(), acum = 0;
const k0 = crearKart(rec, 1), L0 = crearLadron(rec);
function bucle(ahora) {
  const dt = Math.min(0.1, (ahora - antes) / 1000);
  antes = ahora;
  if (est && !est.pausa) {
    // cámara lenta en el salto final
    const escala = est.fase === 'final' && est.final === 'atrapado' && est.finalT < 0.9 ? 0.4 : 1;
    acum += dt * escala;
    while (acum >= DT) {
      acum -= DT;
      if (est.fase === 'intro') { intro(DT); ladron(DT); }
      else if (est.fase === 'juego') juego(DT);
      else if (est.fase === 'final' || est.fase === 'resultado') final(DT);
    }
    dibujar(dt * escala);
  } else if (!est) {
    // pantalla de inicio: el taller con el trineo, los renos y el saco; la cámara gira despacio
    escena.moverKart('ferchus', { ...k0, incl: 0 }, dt, escena.camara.position);
    const pl = rec.ruta.punto(L0.s);
    escena.moverKart('elidi', { x: pl.x, y: 0, z: pl.z, h: pl.rumbo, v: 0, incl: 0 }, dt, escena.camara.position);
    kE.piloto.grupo.visible = false;
    if (!saco.parent || saco.parent === escena.scene) ponerSacoEn('ferchus');
    const a = escena.reloj * 0.12;
    const c = lugar(k0.s, 0);
    escena.mirar(new V3(c.x + Math.sin(a) * 13, 4.5 + Math.sin(a * 0.7), c.z + Math.cos(a) * 13), c.clone().setY(1.2));
    escena.ponerAmbiente(0);
  }
  if (est && !est.pausa) animarGigantes(dt);
  efectos.animar(dt);
  renos?.animar(est ? est.k.v + (est.vuelo > 0 ? 8 : 0) : 0, dt);
  escena.animarEstrellas(escena.reloj, est?.k);
  sacudida.aplicar(escena.camara, dt);
  escena.render(dt);
  if (subHasta && performance.now() > subHasta) { $('[data-sub]').classList.add('hidden'); subHasta = 0; }
  requestAnimationFrame(bucle);
}

function animarGigantes(dt) {
  const { k } = est;
  const cam = escena.camara.position;
  for (const g of est.gigantes) {
    const g3 = gigantes3d.get(g.id);
    const lejos = Math.hypot(g3.p.x - cam.x, g3.p.z - cam.z) > 280;
    g3.cuerpo.grupo.visible = !lejos;
    if (lejos) continue;
    const dur = g.estado === 'alza' ? dif.aviso : g.estado === 'pinchos' ? 1 : g.estado === 'descansa' ? g.espera || 1 : 1;
    const dist = Math.hypot(g3.p.x - k.x, g3.p.z - k.z);
    const cerca = Math.max(0, Math.min(1, (95 - dist) / 55));
    if (g3.cuerpo.animar(g.estado, Math.min(1, g.t / dur), escena.reloj, dt, { x: k.x, z: k.z }, g.tipo, cerca) === 'ruge' && est.fase === 'juego') sonido.asoma(Math.max(0.3, 1 - dist / 100));
    const o = g.objetivo;
    g3.marca.grupo.visible = g.estado === 'alza' && g.tipo === 'golpe' || (g.estado === 'alza' && g.tipo === 'roca');
    if (g3.marca.grupo.visible && o) { g3.marca.grupo.position.set(o.x, 0, o.z); g3.marca.poner(Math.min(1, g.t / dif.aviso), escena.reloj); }
    g3.pinchos.grupo.visible = g.estado === 'pinchos';
    if (g3.pinchos.grupo.visible && o) { g3.pinchos.grupo.position.set(o.x, 0, o.z); g3.pinchos.poner(Math.min(1, g.t)); }
  }
  // el gran gigante: cruza la calle de lado a lado
  const w = rec.ruta.punto(S_GRAN).w;
  const { centro, pies } = piesGranGigante(est.granT, w);
  const pc = rec.ruta.punto(S_GRAN, centro);
  const piesW = pies.map((pie) => { const p = rec.ruta.punto(S_GRAN, pie.d); return { x: p.x, z: p.z, alto: pie.alto }; });
  gran.grupo.visible = Math.hypot(pc.x - cam.x, pc.z - cam.z) < 420;
  if (gran.grupo.visible) gran.animar({ x: pc.x, z: pc.z }, [piesW[1], piesW[0]], escena.reloj, pc.rumbo, { mirar: { x: k.x, z: k.z }, dt });
}

// ---------------------------------------------------------------- el trineo: derrape, golpes y contramano
// derrape visible: dirección (-1, 0, 1) y cuánto (0..1), con la curva suave que usa la física
function derrapeVisible(k) {
  const m = k.mezDer || 0;
  return { dir: k.derDir || 0, m: m * m * (3 - 2 * m) };
}
// el carro gira desde la punta (donde tiran los renos): en el derrape la cola se abre; en un golpe salta,
// coletea y se sacude, y vuelve solo al rumbo
function animarTrineo(der) {
  const c = trineo.carro;
  let ry = -der.dir * der.m * 0.2, rz = der.dir * der.m * 0.07, rx = 0, py = 0;
  const ch = est.choque;
  if (ch) {
    const u = Math.min(1, ch.t / ch.dur), f = ch.f;
    const brinco = u < 0.4 ? Math.sin((u / 0.4) * Math.PI) : u < 0.65 ? Math.sin(((u - 0.4) / 0.25) * Math.PI) * 0.28 : 0;
    const calma = (1 - u) * (1 - u);
    py += brinco * 0.85 * f;
    rx -= brinco * 0.2 * f;
    ry += ch.lado * 0.7 * f * Math.sin(u * Math.PI * 3) * calma;
    rz += ch.lado * 0.38 * f * Math.sin(u * Math.PI * 2.2 + 0.4) * calma;
  }
  c.position.y = py;
  c.rotation.set(rx, ry, rz);
}
// la cámara se ladea un instante con el golpe (la sacudida y el zoom se suman aparte)
function camaraGolpe() {
  const ch = est.choque;
  if (!ch) return;
  const u = Math.min(1, ch.t / ch.dur);
  escena.camara.rotateZ(ch.lado * 0.06 * ch.f * Math.sin(u * Math.PI) * (1 - u));
}
// contramano: va (o mira) al revés de la ruta más de un segundo
function vigilarContramano(dt) {
  const { k } = est;
  const rumbo = rec.punto(k.s).rumbo;
  const mira = Math.abs(angulo(k.h - rumbo));
  const mal = est.choque == null && ((mira > 1.85 && k.v > 2.5) || (mira < 1.3 && k.v < -3.5));
  est.contra = mal ? est.contra + dt : Math.max(0, est.contra - dt * 3);
  if (!est.contraOn && est.contra > 1) contramano(true);
  else if (est.contraOn && est.contra < 0.4) contramano(false);
  if (est.contraOn) {
    // la flecha apunta hacia dónde está el camino, visto desde atrás del trineo (arriba = adelante)
    const a = angulo(rumbo - k.h);
    $('[data-contramano] .saco-cm-flecha').style.transform = `rotate(${(-a * 180) / Math.PI}deg)`;
  }
}
function contramano(si) {
  if (est) est.contraOn = si;
  const b = $('[data-contramano]');
  if (b.classList.contains('on') === si) return;
  b.classList.toggle('on', si);
  if (si) sonido.contramano?.();
}
function flash(tipo) {
  const f = $('[data-flash]');
  f.className = `capa saco-flash ${tipo}`;
  void f.offsetWidth;
  f.classList.add('on');
}

function dibujar(dt) {
  const { k, L } = est;
  const camPos = escena.camara.position;
  const der = derrapeVisible(k);
  const vuelo = { ...k, y: k.y + est.alto, incl: 0, aire: est.alto > 0.4, planea: false, derrape: der.dir * der.m, nivel: k.derrape ? k.nivel : 0 };
  escena.moverKart('ferchus', vuelo, dt, camPos);
  animarTrineo(der);
  if (est.fase !== 'final' && est.fase !== 'resultado') {
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h + (L.aturdido > 0 ? L.aturdido * 9 : 0), v: L.v, giro: 0, incl: 0, turbo: L.turbo > 0 ? 1 : 0 }, dt, camPos);
    if (est.fase === 'intro' && est.intro === 'larga' && est.t < ROBO.sube) kE.piloto.grupo.visible = false;
  } else if (est.final === 'atrapado') kF.piloto.grupo.visible = false;
  if (est.vuelo > 0) efectos.estela(k.x + Math.sin(k.h) * 1.5, k.y + est.alto + 0.6, k.z + Math.cos(k.h) * 1.5);
  // el cielo y la niebla según por dónde va
  const e = rec.equivalente(k.s), [, b1, b2] = rec.actos;
  const amb = Math.min(1, Math.max(0, (e - (b1 - 80)) / 160)) + Math.min(1, Math.max(0, (e - (b2 - 80)) / 160));
  if (Math.abs(amb - (est.amb ?? -1)) > 0.004) { est.amb = amb; escena.ponerAmbiente(amb); }
  $('[data-helado]').classList.toggle('on', amb > 1.4);
  if (est.fase === 'intro') camaraIntro(dt);
  else if (est.fase === 'juego') {
    // en el derrape la cámara acompaña: gira un poco hacia afuera para que se vea el trineo cruzado
    escena.seguir({ ...k, y: k.y, h: k.h + der.dir * der.m * 0.14 }, dt, { turbo: k.turbo > 0, ...camaraOpc() });
    camaraEnLaCalle(k);
    camaraGolpe();
  }
  $('[data-rayas]').classList.toggle('on', est.fase === 'juego' && (est.vuelo > 0 || k.turbo > 0));
  sonido.motor(k.v, est.fase === 'juego' || est.fase === 'intro');
  if (est.fase !== 'juego') return;
  // HUD
  const ventaja = L.s - rec.equivalente(k.s);
  const dist = Math.hypot(L.x - k.x, L.z - k.z);
  est.maxDist = Math.min(est.maxDist, dist);
  $('[data-regalos]').textContent = est.junto;
  $('[data-regalos-barra]').style.width = `${Math.min(100, (est.junto / dif.min) * 100)}%`;
  $('[data-regalos-chip]').classList.toggle('listo', est.junto >= dif.min);
  const d = $('[data-dist]');
  const loPaso = ventaja < -6;
  $('[data-dist-n]').textContent = Math.round(loPaso ? dist : Math.max(0, ventaja));
  $('[data-dist-lbl]').textContent = loPaso ? 'Passed him' : 'Elidiprimio';
  d.classList.toggle('cerca', ventaja < 25);
  d.classList.toggle('paso', loPaso);
  const falta = Math.max(0, rec.sMeta - L.s);
  d.parentElement.classList.toggle('urgente', falta < 250);
  $('[data-crono]').textContent = falta < 250 ? `Castle ${Math.round(falta)} m` : reloj(est.t);
  $('[data-acto-mini]').textContent = `Act ${ACTOS[est.acto]?.n || 'I'}`;
  const j = cualAtajo(k.s);
  $('[data-camino]').textContent = j >= 0 ? NOMBRES_ATAJO[j] : ACTOS[est.acto]?.nombre || '';
  const v = $('[data-velo]');
  v.querySelector('b').textContent = Math.round(Math.abs(k.v) * 3.6);
  v.style.setProperty('--v', Math.min(1, Math.abs(k.v) / VMAX));
  const carga = v.querySelector('[data-carga]');
  carga.classList.toggle('on', !!k.derrape);
  carga.style.setProperty('--n', k.nivel || 0);
  const polvo = $('[data-polvo]');
  polvo.style.setProperty('--p', est.vuelo > 0 ? est.vuelo / 4 : est.polvo);
  polvo.classList.toggle('lleno', est.polvo >= 1);
  polvo.classList.toggle('volando', est.vuelo > 0);
  app.querySelectorAll('[data-bolas] em, [data-t-orbes] em').forEach((x, i) => x.classList.toggle('on', i % 3 < est.bolasN));
  const tac = $('[data-tactil]');
  tac.classList.toggle('con-polvo', est.polvo >= 1);
  tac.classList.toggle('con-bolas', est.bolasN > 0);
  tac.style.setProperty('--p', est.vuelo > 0 ? est.vuelo / 4 : est.polvo);
  pintarMapa();
}

requestAnimationFrame(bucle);
// para las pruebas automáticas y la grabación del tráiler
window.__saco = {
  bannerGrande, terminar, resultado,
  get est() { return est; }, S_GRAN, rec, escena, THREE, aE, aF, kF, kE, renos, saco, trineo, golpe, ponerSacoEn, empezar, reintentar, saltar, alMenu, pausar, tirarBola, volar, teclas, dibujar, animarGigantes, efectos, sonido,
  get dif() { return dif; }, set dif(id) { dif = DIFICULTADES[id]; pintarMenu(); },
};
