// El robo del saco: juego navideño para un jugador.
// Elidiprimio le roba el saco a Ferchus Papá Noel en los boxes y se escapa hacia el palacio de hielo.
// Papá Noel lo persigue con su trineo de seis renos por tres actos (el pueblo, el valle de los gigantes y
// el glaciar de la aurora), juntando los regalos que se le caen al ladrón. Para frenarlo hacen falta
// regalos (el mínimo depende de la dificultad); si llega al palacio con el saco, se escapó.
//
// Armas y peligros: bolas de nieve (E) que frenan un instante a a Elidiprimio, el vuelo de los renos (Q) cuando se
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
  impactoNieve, regalosDelGolpe, crearEstrellas, crearMontones, estrellasDe, cualAtajo, DIFICULTADES, ACTOS, NOMBRES_ATAJO,
} from './ruta.js';
import {
  crearGigantes, moverGigante, tocaPinchos, moverRoca, dondeRoca, tocaRoca, puntoGigante, sGranGigante,
  piesGranGigante, lanzarBola, moverBola, dondeBola, bolaPegaLadron, bolaPegaCosa, bolaPegaGigante, aturdirGigante, MAX_BOLAS, R_GOLPE, R_PIE, R_PISOTON,
} from './peligros.js';
import { sonido } from './sonido.js';
import { atarRenos } from './renos.js';
import { conducir, ataqueGalleta, capturaHabilitada } from './manejo.js';
import { crearGalleta } from './galleta.js';
import { montarTrineo } from './trineo.js';

// este juego es navideño siempre (los pinos, las luces y los modelos navideños dependen de esta marca)
document.documentElement.dataset.temporada = 'navidad';
const PARAMS = new URLSearchParams(location.search);
const DEMO = PARAMS.has('demo');
const es = (PARAMS.get('lang') || (DEMO ? 'en' : navigator.language)).startsWith('es');
const tr = (en, esp) => es ? esp : en;
const motor = { paso, DT, VMAX };
const ACTO_INICIO = Math.max(0, Math.min(2, (parseInt(PARAMS.get('acto'), 10) || 1) - 1));
const COLOR = '#c0392b';
document.documentElement.lang = es ? 'es-AR' : 'en';
await marco({ juego: tr('The Sack Heist','El robo del saco'), color: COLOR, volver: '/' });
document.body.classList.add('en-carrera');

// ---------------------------------------------------------------- guardado (opciones, récords, logros)
const leer = (k, def) => { try { return { ...def, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...def }; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const opciones = leer('saco.opciones', { dif: 'normal', camara: 'trineo', musica: true, nieve: true });
const records = leer('saco.records', {});
const logros = leer('saco.logros', {});
const LOGROS = [
  { id: 'primer', nombre: tr('Christmas Saved', 'Navidad a salvo'), desc: tr('Get the sack back', 'Recuperá el saco') },
  { id: 'tormenta', nombre: tr('Eye of the Storm', 'Ojo de la tormenta'), desc: tr('Win on Hard', 'Ganá en Difícil') },
  { id: 'intocable', nombre: tr('Untouchable', 'Intocable'), desc: tr('Win without a single hit', 'Ganá sin recibir golpes') },
  { id: 'punteria', nombre: tr('Elf Sniper', 'Puntería de duende'), desc: tr('3 snowball hits in one run', 'Acertá 3 bolas en una carrera') },
  { id: 'atajos', nombre: tr('Shortcut King', 'Rey del atajo'), desc: tr('Win using both shortcuts', 'Ganá tomando los dos atajos') },
  { id: 'largo', nombre: tr('The Long Way', 'Camino largo'), desc: tr('Win without shortcuts', 'Ganá sin usar atajos') },
  { id: 'avaro', nombre: tr('Full Sack', 'Saco lleno'), desc: tr('Finish with 40+ gifts', 'Terminá con 40 regalos o más') },
  { id: 'aviador', nombre: tr('Flying Reindeer', 'Renos voladores'), desc: tr('Fly 3 times in one run', 'Volá 3 veces en una carrera') },
  { id: 'perfecto', nombre: tr('Three Stars', 'Tres estrellas'), desc: tr('3 stars on Normal or Hard', 'Lográ 3 estrellas en Normal o Difícil') },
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
const lugares = es ? ['Calle Mayor', 'Plaza Helada', 'Colina del Castillo'] : ACTOS.map(a => a.nombre);
const NIVEL = { facil: tr('Easy','Fácil'), normal: 'Normal', dificil: tr('Hard','Difícil') };
const RETO = {
  facil: tr('Slower thief, no trap gifts', 'Ladrón más lento, sin regalos trampa'),
  normal: tr('Dodge purple gifts and coal', 'Esquivá los regalos violetas y el carbón'),
  dificil: tr('Fast thief, fog and more traps', 'Ladrón veloz, niebla y más trampas'),
};
// las teclas de "cómo se juega": teclas dibujadas y la acción en dos o tres palabras
const TECLAS = [
  [['W', '↑'], tr('Accelerate', 'Acelerá')], [['S', '↓'], tr('Brake', 'Frená')], [['A', 'D'], tr('Steer', 'Girá')], [['Shift'], tr('Drift · mini boost', 'Derrapá para ganar turbo')],
  [['E', 'J'], tr('Throw snowball', 'Tirá una bola')], [['Q', 'K'], tr('Reindeer flight', 'Volá')], [['P', 'Esc'], tr('Pause', 'Pausa')],
];
const TOQUES = [[['◀', '▶'], tr('Steer', 'Girá')], [['GO'], tr('Accelerate', 'Acelerá')], [[tr('BRAKE','FRENO')], tr('Brake', 'Frená')], [[tr('DRIFT','DERRAPE')], tr('Drift · mini boost', 'Derrapá para ganar turbo')], [[tr('BALL','BOLA')], tr('Throw snowball', 'Tirá una bola')], [[tr('FLY','VOLAR')], tr('Reindeer flight', 'Volá')]];
const PISTAS = [
  [REGALO_SVG, tr('Drive through gifts','Pasá sobre los regalos'), tr('Meet the target. Catch him in Act III.', 'Completá la meta. Atrapalo en el acto III.')],
  ['<i class="saco-pi-monton"></i>', tr('Snowballs','Bolas de nieve'), tr('Blue piles reload. Hits drop 3 gifts.', 'Recargá en la nieve azul. Cada acierto suelta 3 regalos.')],
  [ESTRELLA_SVG, tr('Gold stars','Estrellas'), tr('Fill the bar to fly and attract gifts.', 'Llená la barra para volar y atraer regalos.')],
  ['<i class="saco-pi-circulo"></i>', tr('Red circle','Círculo rojo'), tr('Steer clear of giants and cookies.', 'Salí del círculo para esquivar gigantes y galletitas.')],
  ['<i class="saco-pi-trampa"></i>' + REGALO_SVG, tr('Purple glow','Brillo violeta'), tr('Trap! Hits cost you gifts.', '¡Trampa! Si te pega, perdés regalos.')],
];
const teclasHtml = (lista) => lista.map(([ks, txt]) => `<div class="saco-tecla">${ks.map((k) => `<kbd>${k}</kbd>`).join('')}<span>${txt}</span></div>`).join('');
app.innerHTML = `
<div class="juego saco" data-juego>
  <canvas data-lienzo></canvas>
  <div class="capa saco-vineta"></div>
  <div class="capa saco-helado" data-helado></div>
  <div class="capa saco-rayas" data-rayas></div>
  <div class="capa saco-golpe" data-golpe></div>
  <div class="capa saco-gesto" data-gesto aria-hidden="true"></div>
  <div class="capa saco-cine" data-cine><i></i><i></i></div>
  <div class="capa saco-hud hidden" data-hud>
    <div class="saco-h-regalos" data-regalos-chip>
      <span class="saco-h-ico">${REGALO_SVG}</span>
      <div><div class="saco-h-num"><b data-regalos>0</b><small data-min></small></div><i class="saco-h-barra"><b data-regalos-barra></b></i></div>
      <em class="saco-h-listo" data-meta aria-live="polite"></em>
    </div>
    <div class="saco-h-centro">
      <span class="saco-acto-mini" data-acto-mini>${tr('Act','Acto')} I</span>
      <div class="saco-dist" data-dist><span class="saco-dist-ico">${IC.ladron}</span><b data-dist-n>0</b><small>m</small></div>
      <div class="saco-dist-lbl" data-dist-lbl>Elidiprimio</div>
      <div class="cronometro" data-crono>0:00.0</div>
    </div>
    <div class="saco-h-der">
      <span class="saco-camino" data-camino>Main Street</span>
      <button class="saco-h-pausa" data-pausar aria-label="${tr('Pause','Pausa')}" title="Pause (P)">${IC.pausa}</button>
    </div>
  </div>
  <div class="capa saco-guia" data-guia role="status"></div>
  <canvas class="capa saco-mapa hidden" data-mapa width="150" height="300"></canvas>
  <div class="capa saco-poderes hidden" data-poderes>
    <div class="saco-polvo" data-polvo title="${tr('Reindeer flight','Volar')}"><span class="saco-p-ico">${ESTRELLA_SVG}</span><i><b></b></i><kbd>Q</kbd></div>
    <div class="saco-bolas" data-bolas title="${tr('Snowballs','Bolas de nieve')}"><span class="saco-p-ico saco-p-bola"></span><em></em><em></em><em></em><kbd>E</kbd></div>
  </div>
  <div class="capa saco-velo hidden" data-velo><i class="saco-velo-aro"></i><b>0</b><small>km/h</small><i class="saco-velo-carga" data-carga></i></div>
  <div class="capa aviso saco-aviso" data-aviso></div>
  <div class="capa saco-banner hidden" data-banner></div>
  <div class="capa saco-cuenta hidden" data-cuenta></div>
  <div class="capa saco-tarjeta hidden" data-tarjeta></div>
  <div class="capa saco-subtitulo hidden" data-sub></div>
  <button class="capa saco-saltar hidden" data-saltar>${tr('Skip','Saltar')} <kbd>Enter</kbd></button>
  <div class="capa saco-menu" data-inicio>
    <div class="saco-logo"><small>${tr('Christmas Eve','Nochebuena')}</small>
      <h1><span>${tr('The Sack','El robo')}</span><em>${tr('Heist','del saco')}</em></h1>
    </div>
    <div class="saco-menu-caja">
      <p class="saco-objetivo" data-objetivo></p>
      <div class="saco-difs" data-difs role="group" aria-label="${tr('Difficulty','Dificultad')}">
        ${Object.values(DIFICULTADES).map((d) => `<button class="saco-dif" data-dif="${d.id}"><span class="saco-dif-ico">${DIF_ICONO[d.id]}</span><b>${NIVEL[d.id]}</b><span class="saco-dif-min">${REGALO_SVG}${d.min} ${tr('gifts','regalos')}</span><span class="saco-dif-rec" data-rec="${d.id}"></span></button>`).join('')}
      </div>
      <div class="saco-reto" data-reto aria-live="polite"></div>
      <button class="saco-btn saco-btn-oro saco-empezar" data-empezar disabled><span data-empezar-txt>${tr('Loading…','Cargando…')}</span><kbd>Enter</kbd></button>
      <div class="saco-iconos">
        <button data-abrir="como" title="${tr('How to play','Cómo jugar')}">${IC.ayuda}<span>${tr('How to play','Cómo jugar')}</span></button>
        <button data-abrir="logros" title="${tr('Trophies','Trofeos')}">${IC.copa}<span data-logros-n>0/9</span></button>
        <span class="saco-iconos-sep"></span>
        <button data-op="camara" title="${tr('Camera','Cámara')}">${IC.camara}<span></span></button>
        <button data-op="musica" title="${tr('Music','Música')}">${IC.musica}<span></span></button>
        <button data-op="nieve" title="${tr('Snowfall','Nieve')}">${IC.copo}<span></span></button>
      </div>
    </div>
  </div>
  <div class="capa saco-panel saco-como hidden" data-como>
    <button class="saco-cerrar" data-cerrar aria-label="${tr('Close','Cerrar')}">${IC.cerrar}</button>
    <h2>${tr('How to play','Cómo jugar')}</h2>
    <div class="saco-teclas">${teclasHtml(tactil ? TOQUES : TECLAS)}</div>
    <div class="saco-pistas">${PISTAS.map(([i, b, t]) => `<div><span class="saco-pi-ico">${i}</span><b>${b}</b><small>${t}</small></div>`).join('')}</div>
    <section class="saco-actos">
      <h3>${tr('The three acts','Los tres actos')}</h3>
      <ol>
        <li><b>${lugares[0]}:</b> ${tr('learn the sleigh and collect the gifts Elidiprimio drops. Watch for gingerbread cookies and coal bags.', 'aprendé a manejar el trineo y juntá los regalos que se le caen a Elidiprimio. Ojo con las galletitas y las bolsas de carbón.')}</li>
        <li><b>${lugares[1]}:</b> ${tr('ice giants appear. Leave the red circle before they strike; some throw ice rocks that stay on the road.', 'aparecen los gigantes de hielo. Salí del círculo rojo antes del golpe; algunos tiran rocas de hielo que quedan en la calle.')}</li>
        <li><b>${lugares[2]}:</b> ${tr('get past the great giant without being stomped. With enough gifts, bump the thief’s kart before he reaches the castle.', 'pasá al gran gigante sin que te pise. Con los regalos necesarios, tocá el kart del ladrón antes de que llegue al castillo.')}</li>
      </ol>
      <div class="saco-actos-pie">
        <a href="/saco/como-jugar/">${tr('Full guide (in Spanish)','Guía completa de El robo del saco')}</a>
        <button class="saco-btn" data-cerrar>${tr('Close','Cerrar')}</button>
      </div>
    </section>
  </div>
  <div class="capa saco-panel saco-logros hidden" data-logros>
    <button class="saco-cerrar" data-cerrar aria-label="${tr('Close','Cerrar')}">${IC.cerrar}</button>
    <h2>${tr('Trophies','Trofeos')} <small data-logros-cuenta></small></h2>
    <div class="saco-medallas" data-medallas></div>
  </div>
  <div class="capa saco-panel saco-pausa hidden" data-pausa>
    <h2>${tr('Paused','Pausa')}</h2>
    <div class="saco-botones">
      <button class="saco-btn saco-btn-oro" data-seguir>${IC.play}<span>${tr('Resume','Seguir')}</span><kbd>P</kbd></button>
      <button class="saco-btn" data-repetir>${IC.otra}<span>${tr('Restart','Reiniciar')}</span></button>
      <button class="saco-btn" data-al-menu>${IC.menu}<span>${tr('Main menu','Menú')}</span></button>
    </div>
    <div class="saco-iconos"><button data-op="camara" title="${tr('Camera','Cámara')}">${IC.camara}<span></span></button><button data-op="musica" title="${tr('Music','Música')}">${IC.musica}<span></span></button><button data-op="nieve" title="${tr('Snowfall','Nieve')}">${IC.copo}<span></span></button></div>
  </div>
  <div class="capa saco-panel saco-final hidden" data-final></div>
  <div class="capa tactil saco-tactil ${tactil ? '' : 'hidden'}" data-tactil>
    <div class="saco-t-izq"><button data-t="izq" aria-label="${tr('Steer left','Girar a la izquierda')}">&#9664;</button><button data-t="der" aria-label="${tr('Steer right','Girar a la derecha')}">&#9654;</button></div>
    <div class="saco-t-der">
      <button data-t="bola" class="saco-t-bola" aria-label="${tr('Throw snowball','Tirar bola de nieve')}"><span class="saco-t-orbes" data-t-orbes><em></em><em></em><em></em></span><small>${tr('Ball','Bola')}</small></button>
      <button data-t="vuelo" class="saco-t-vuelo" aria-label="${tr('Reindeer flight','Volar')}">${ESTRELLA_SVG}<small>${tr('Fly','Volar')}</small></button>
      <button data-t="derrape" class="saco-t-derrape"><small>${tr('Drift','Derrape')}</small></button>
      <button data-t="freno" class="saco-t-freno"><small>${tr('Brake','Freno')}</small></button>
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
escena.construirMundo(rec, { nieve: 'alta', niebla: 1, es });
addEventListener('resize', () => escena.redimensionar());
const efectos = crearEfectos(escena);
const sacudida = crearSacudida();

// karts: Ferchus en el trineo (el modelo de Meshy reemplaza lo que se ve del kart) y Elidiprimio en el kart
escena.kart('ferchus', { color: '#c0392b', look: LOOK_FERCHUS, nombre: '', esYo: true, vehiculo: 'clasico' });
escena.kart('elidi', { color: '#1f6b45', look: LOOK_ELIDI, nombre: 'Elidiprimio', vehiculo: 'kart' });
const kF = escena.karts.get('ferchus'), kE = escena.karts.get('elidi');
const trineo = montarTrineo(THREE, escena, 'ferchus', { frente: 1.5 });
kF.piloto.grupo.position.set(0, 0.26, 0.28);
kF.piloto.grupo.scale.setScalar(1.02);
kE.grupo.scale.setScalar(1.24);
const dibujarGalleta = crearGalleta(escena, trineo.interior);
const renos = atarRenos(THREE, escena, 'ferchus', { frente: 1.5, ancla: trineo.punta });
// los actores que se bajan del kart (el robo y el salto final)
const actor = (look) => {
  const p = crearPersona(THREE, look, { nombre: '', sombras: false, tamCartel: 0.55, tamGlobo: 0.55 });
  p.grupo.visible = false;
  escena.scene.add(p.grupo);
  return p;
};
const aE = actor(LOOK_ELIDI);
const aF = actor(LOOK_FERCHUS);
const saco = crearSaco(0.9);
escena.scene.add(saco);
// un brillo dorado alrededor del saco: se ve de lejos dónde va
const listos = Promise.all([kF.piloto.listo, kE.piloto.listo, aE.listo, aF.listo, renos?.listo, trineo?.listo].map((p) => Promise.resolve(p).catch(() => null)));

// los gigantes de hielo (uno por lugar), con su marca de golpe y sus pinchos
const gigantes3d = new Map();
function armarGigantes(lista) {
  for (const g of lista) {
    const anterior = gigantes3d.get(g.id);
    if (anterior) {
      anterior.marca.grupo.visible = anterior.pinchos.grupo.visible = false;
      continue;
    }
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
let dif = DIFICULTADES[opciones.dif] || DIFICULTADES.normal;

function nueva(conIntro) {
  escena.limpiarSueltas();
  efectos.limpiar();
  const k = crearKart(rec, 1);
  k.d = 2.6;
  acum = 0;
  escena.fps = { cuadros: 0, desde: performance.now() };
  k.derrapeSuave = 0.3; // en el trineo el derrape entra y sale de a poco (en Karts sigue de golpe)
  const L = crearLadron(rec, dif);
  if (ACTO_INICIO > 0 && !conIntro) {
    // para probar: empieza en otro acto
    const s = rec.actos[ACTO_INICIO] + 12, p = rec.ruta.punto(s);
    Object.assign(k, { s, d: 0, x: p.x, z: p.z, h: p.rumbo, i: null });
    const sl = s + 36, pl = rec.ruta.punto(sl);
    Object.assign(L, { s: sl, x: pl.x, z: pl.z, h: pl.rumbo, proximo: sl + 8 });
  }
  const gigantes = crearGigantes(rec);
  armarGigantes(gigantes);
  const estrellas = crearEstrellas(rec), montones = crearMontones(rec);
  escena.ponerEstrellas(estrellas);
  escena.ponerMontones(montones);
  est = {
    k, L, gigantes, estrellas, montones, anteriorK: {}, anteriorL: {},
    regalos: [], bolsas: [], rocas: [], bolas: [],
    junto: ACTO_INICIO > 0 && !conIntro ? Math.round(dif.min * 0.5 * ACTO_INICIO) : 0,
    t: 0, fase: 'intro', intro: conIntro ? 'larga' : 'corta', zafo: 0, final: null, finalT: 0,
    avisos: new Set(), atajos: new Set(), maxDist: 1e9,
    polvo: 0, vuelo: 0, alto: 0, vuelos: 0, bolasN: dif.bolas, golpes: 0, perdidos: 0, punteria: 0, estrellasN: 0,
    acto: -1, granT: 0, pausa: false, frase: 6, camb: 0,
    esperaGalleta: 7.5, galleta: null, rumboCam: k.h, giro: 0, choque: null, contra: 0, contraOn: false,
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
  escena.camara.fov = escena.camara.aspect < .95 ? 67 : 61;
  escena.camara.updateProjectionMatrix();
  cine(conIntro);
  mostrarHud(false);
  cerrarPaneles();
  $('[data-aviso]').replaceChildren();
  for (const sel of ['[data-tarjeta]', '[data-cuenta]', '[data-banner]', '[data-sub]']) $(sel).classList.add('hidden');
  if (conIntro) subtitulo(tr('Christmas Eve. Santa Ferchus fell asleep…','Nochebuena. Papá Noel Ferchus se quedó dormido…'), 3.5);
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
  return capturaHabilitada(rec, est.k.s, est.junto, dif);
}
function ponerSacoEn(donde) {
  saco.removeFromParent();
  if (donde === 'ferchus') { trineo.interior.add(saco); saco.position.set(0, 0.95, 1.2); saco.rotation.set(-0.2, 0.4, 0); saco.scale.setScalar(0.8); }
  else if (donde === 'elidi') { kE.cuerpo.add(saco); saco.position.set(0, 0.55, 1.25); saco.rotation.set(-0.15, 0, 0); saco.scale.setScalar(0.85); }
  else if (donde === 'actorE') { aE.grupo.add(saco); saco.position.set(0.12, .83, .20); saco.rotation.set(.23, 0, .26); saco.scale.setScalar(0.72); }
  else if (donde === 'actorF') { aF.grupo.add(saco); saco.position.set(.48, .81, .06); saco.rotation.set(.22, 0, -.29); saco.scale.setScalar(.68); }
}

// ---------------------------------------------------------------- HUD y textos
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
function subtitulo(txt, seg = 2.4) { const s = $('[data-sub]'); s.textContent = txt; s.classList.remove('hidden'); subHasta = seg * 1000; }
function mostrarHud(si) { for (const s of ['[data-hud]', '[data-mapa]', '[data-velo]', '[data-poderes]']) $(s).classList.toggle('hidden', !si); $('[data-tactil]').classList.toggle('apagado', !si); }
const cine = (si) => $('[data-cine]').classList.toggle('on', si);
const reloj = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function tarjetaActo(n) {
  const a = ACTOS[n], t = $('[data-tarjeta]');
  const lema = es ? ['Recuperá los regalos','Esquivá a los gigantes','Frenalo antes del castillo'][n] : a.lema;
  t.innerHTML = `<small>${tr('Act','Acto')} ${a.n}</small><b>${lugares[n]}</b><span>${lema}</span>`;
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
  camara: (v) => (v === 'trineo' ? tr('Far', 'Lejos') : tr('Close', 'Cerca')),
  musica: (v) => (v ? tr('On', 'Sí') : tr('Off', 'No')),
  nieve: (v) => (v ? tr('On', 'Sí') : tr('Off', 'No')),
};
const estrellitas = (n) => [0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${ESTRELLA_SVG}</i>`).join('');
function pintarMenu() {
  for (const b of app.querySelectorAll('[data-dif]')) {
    b.classList.toggle('elegida', b.dataset.dif === dif.id);
    b.setAttribute('aria-pressed', String(b.dataset.dif === dif.id));
  }
  $('[data-objetivo]').innerHTML = tr(
    `Recover <strong>${dif.min} gifts</strong> on the road. In Act III, catch Elidiprimio before he reaches the castle.`,
    `Juntá <strong>${dif.min} regalos</strong> en la calle. En el acto III, atrapá a Elidiprimio antes de que llegue al castillo.`);
  $('[data-reto]').textContent = `${RETO[dif.id]} · −${dif.pierde} ${tr('per hit','por golpe')}`;
  for (const b of app.querySelectorAll('[data-op]')) {
    const op = b.dataset.op, v = opciones[op];
    b.querySelector('span').textContent = NOMBRES_OP[op](v);
    b.classList.toggle('apagada', op !== 'camara' && !v);
  }
  for (const r of app.querySelectorAll('[data-rec]')) {
    const x = records[r.dataset.rec];
    r.innerHTML = !x?.t ? '' : `<span class="saco-mini-estrellas">${estrellitas(x?.estrellas || 0)}</span>${x?.t ? `<small>${reloj(x.t)}</small>` : ''}`;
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
    if (e.target.closest?.('button:not(.hidden), a[href]') && e.target.getClientRects().length && !e.target.closest('[data-dif]')) return;
    e.preventDefault();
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
  b.setPointerCapture(e.pointerId);
  toques.set(e.pointerId, b.dataset.t);
});
const soltar = (e) => toques.delete(e.pointerId);
$('[data-tactil]').addEventListener('pointerup', soltar);
$('[data-tactil]').addEventListener('pointercancel', soltar);
$('[data-tactil]').addEventListener('lostpointercapture', soltar);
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
    if (est.galleta?.fase === 'aire') {
      const carril = est.galleta.carril;
      p = rec.punto(k.s + 15, carril > 0 ? carril - 3.7 : carril + 3.7);
    }
    const ventaja = L.s - k.s;
    if (est.bolasN > 0 && ventaja > 8 && ventaja < 45 && L.inmune <= 0) tirarBola();
    if (est.polvo >= 1 && (junto < dif.min || (k.s < rec.actos[2] - 320 && ventaja > 30) || puedeFrenar())) volar();
  } else {
    const a = rec.atajos[j];
    p = s - a.off > a.c.L ? rec.ruta.punto(a.sB + (s - a.off - a.c.L)) : rec.punto(s, 0);
  }
  const giro = Math.max(-1, Math.min(1, -angulo(Math.atan2(-(p.x - k.x), -(p.z - k.z)) - k.h) * 2.6));
  if (k.vuela) vMax = 38;
  const vObj = vMax * (Math.abs(giro) > 0.7 ? 0.8 : 1);
  return { acel: k.v < vObj, freno: k.v > vObj + 3, giro, derrape: false };
}

// ---------------------------------------------------------------- flujo
listos.then(() => {
  const b = $('[data-empezar]');
  b.disabled = false;
  $('[data-empezar-txt]').textContent = tr('Start chase', 'Iniciar persecución');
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
  nueva(ACTO_INICIO === 0);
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
  $('[data-gesto]').textContent = $('[data-guia]').textContent = '';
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
  toques.clear();
  escena.fps.desde = performance.now();
  escena.fps.cuadros = 0;
}

// Las escenas del robo (la intro larga), en segundos
const ROBO = { corre1: [1.65, 3.45], agarra: 3.55, corre2: [4.25, 6.2], sube: 6.28, arranca: 6.52, control: 7.72 };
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
  const kartE = lugar(L.s, L.d);
  const puerta = lugar(k.s - 7, -.8);
  const atrasF = local(k, -2.24, .68, 0);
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
        subtitulo(tr('Elidiprimio stole the sack!', '¡Elidiprimio le robó el saco!'), 2.1);
        efectos.estallido(atrasF.x, 1.2, atrasF.z, { n: 24, colores: ['#ffe07a', '#ff6b5e'], fuerza: 3 });
      }
      aE.grupo.rotation.y = Math.atan2(-(kartE.x - atrasF.x), -(kartE.z - atrasF.z));
      const u = suave((t - ROBO.agarra) / .55);
      saco.position.y = .83 + .26 * Math.sin(u*Math.PI);
      saco.rotation.x = .23 + .29 * Math.sin(u*Math.PI);
      aE.animar('quieto', dt);
    } else {
      const u = corre(atrasF, kartE, ROBO.corre2);
      // Rodea la cola del trineo y toma impulso para saltar al kart.
      const desvio = .82 * Math.sin(Math.PI * Math.min(1, u * 1.45));
      aE.grupo.position.x += Math.cos(k.h) * desvio;
      aE.grupo.position.z -= Math.sin(k.h) * desvio;
      aE.grupo.position.y = Math.sin(Math.max(0, u - .73) / .27 * Math.PI * .78) * 1.33;
      aE.animar('corre', dt);
    }
  }
  if (t > ROBO.agarra + 0.25 && !est.avisos.has('ehh')) {
    est.avisos.add('ehh');
    escena.decir('ferchus', tr('My sack!', '¡Mi saco!'), 1.2);
    sonido.ehh();

  }
  if (t >= ROBO.sube && !kE.piloto.grupo.visible) {
    aE.grupo.visible = false;
    kE.piloto.grupo.visible = true;
    ponerSacoEn('elidi');
  }
  if (t >= ROBO.arranca && !L.arranco) { L.arranco = true; sonido.turbo(); }
  if (t >= 5.7 && !est.avisos.has('titulo')) {
    est.avisos.add('titulo');
    subtitulo(mision(), 3.6);
    sonido.acto();
  }
  if (t >= ROBO.control) arrancarPersecucion();
}

function arrancarPersecucion() {
  est.fase = 'juego';
  if (est.intro === 'corta') subtitulo(mision(), 2.5);
  est.t = 0;
  $('[data-saltar]').classList.add('hidden');
  cine(false);
  mostrarHud(true);
  pintarCuenta(0);
  sonido.arranca();
  sonido.musica(rec.acto(est.k.s), opciones.musica);
}

function mision() {
  return tr(`Collect ${dif.min} gifts, then catch him before the castle!`, `¡Juntá ${dif.min} regalos y atrapalo antes del castillo!`);
}

function suave(u) {
  u = Math.min(1, Math.max(0, u));
  return u * u * (3 - 2 * u);
}

// El encuadre se mide a partir del trineo. También sirve en los atajos.
function local(k, adelante, lado, altura) {
  return new V3(k.x - Math.sin(k.h) * adelante + Math.cos(k.h) * lado, altura,
    k.z - Math.cos(k.h) * adelante - Math.sin(k.h) * lado);
}

function camaraIntro() {
  const { k, t } = est;
  if (est.intro === 'corta') return perseguir(k, 0);
  const vertical = escena.camara.aspect < .95;
  const u = suave((t - 1.1) / 1.85);
  const sigue = suave((t - ROBO.corre2[0]) / 2.1);
  const abre = suave((t - 5.95) / (ROBO.control - 5.95));
  const ojo = local(k, 1.85 - t*.1, vertical ? 3.65 : 2.65, 1.9)
    .lerp(local(k, -2.5, vertical ? 7 : 5.1, 1.95), u)
    .lerp(local(k, -5.5, 4.6, 3.1), sigue);
  const mira = local(k, -.1, 0, 1.48)
    .lerp(local(k, -1.65, .18, 1.22), u)
    .lerp(local(k, 7, 2, 1.2), sigue);
  escena.mirar(ojo.lerp(local(k, vertical ? -7 : -6.4, 0, 4.1), abre),
    mira.lerp(local(k, 10, 0, vertical ? -.95 : .45), abre));
}

// Amortiguar sólo el ángulo, no la posición. Con un resorte sobre la posición
// el encuadre cambiaba varios metros según la velocidad y la tasa de cuadros.
function perseguir(k, dt) {
  const cerca = opciones.camara === 'cerca';
  const turbo = k.turbo > 0;
  const a = 1 - Math.exp(-dt * 7);
  const h = est.rumboCam += angulo(k.h - est.rumboCam) * a;
  const pose = { x: k.x, z: k.z, h };
  const altura = k.y + est.alto;
  const cam = escena.camara;
  const fov = (turbo ? 69 : 61) + (cam.aspect < .9 ? 8 : 0);
  cam.fov += (fov - cam.fov) * (dt ? a : 1);
  cam.updateProjectionMatrix();
  const vertical = cam.aspect < .9;
  escena.mirar(local(pose, (cerca ? -4.4 : -6) - (vertical ? 1 : .4), 0, altura + (cerca ? 3.1 : 4.1)),
    local(pose, cerca ? 8 : 10, est.giro * 1.3, altura * .6 + (vertical ? -.95 : .45)));
  camaraEnLaCalle(k);
  cam.rotateZ(est.giro * -.035);
}

// Las poses aditivas se quitan antes de avanzar el mixer, incluso en huesos
// sin pista de animación. Así la inclinación nunca se acumula entre cuadros.
const reposo = new Map();
function restaurarPose() {
  for (const [obj, q] of reposo) obj.quaternion.copy(q);
  reposo.clear();
}
function actuar() {
  const { fase, t, galleta: g, finalT } = est;
  const guia = $('[data-guia]');
  let texto = '';
  if (fase === 'juego') {
    if (g?.fase === 'aire') texto = tr('Gingerbread! Steer out of the ring', '¡Galletita! Salí del círculo');
    else if (g?.fase === 'sale') texto = tr('Cookie KO!', '¡Chau, galletita!');
    else if (!DEMO && est.k.s < 26 && est.k.v < 1) texto = tactil ? tr('Hold GO to accelerate','Mantené GO para acelerar') : tr('Hold W or ↑ to accelerate','Mantené W o ↑ para acelerar');
    else if (t > 2 && t < 6 && est.junto === 0) texto = tr('Drive through the gifts!', '¡Pasá por encima de los regalos!');
  }
  if (guia.textContent !== texto) guia.textContent = texto;
  guia.classList.toggle('peligro', g?.fase === 'aire');
  const piloto = kF.piloto.grupo;
  const posar = (nombre, x, y, z) => {
    const o = nombre ? piloto.getObjectByName('mixamorig' + nombre) : piloto;
    if (!o) return;
    reposo.set(o, o.quaternion.clone());
    o.rotateX(x); o.rotateY(y); o.rotateZ(z);
  };
  const duerme = fase === 'intro' && est.intro === 'larga' && t < 4.6;
  const gesto = duerme && t < ROBO.agarra ? 'z Z Z' : '';
  if ($('[data-gesto]').textContent !== gesto) $('[data-gesto]').textContent = gesto;
  if (duerme) {
    const u = 1 - suave((t-3.72)/.22);
    const respiro = Math.sin(t * 3) * .05;
    const salto = t > 3.72 ? Math.sin(suave((t - 3.72)/.65)*Math.PI) : 0;
    posar('', (-.29 + respiro) * u + salto * .38, -.48 * salto, u * .08);
    for (const [lado, signo] of [['Left', -1], ['Right', 1]]) {
      posar(lado + 'Arm', 0, .24 * signo * u, .45 * signo * u);
      posar(lado + 'ForeArm', 0, .4 * signo * u, 0);
    }
    posar('Head', .42 * u, 0, -.14 * u);
  } else if (fase === 'final' && est.final === 'escapo' && finalT > FUGA.portazo - .3) {
    // Se para en el trineo mirando el portón, niega con la cabeza y se desinfla.
    const r = finalT - (FUGA.portazo - .3);
    const susto = Math.sin(suave(r / .35) * Math.PI) * (1 - suave((r - .35) / .4));
    const r2 = finalT - FUGA.reaccion;
    const niega = r2 > 0 ? Math.sin(suave(r2 / 1.5) * Math.PI * 3) * (1 - suave((r2 - 1.1) / .5)) : 0;
    const baja = suave((r2 - 1.2) / .9);
    const suspiro = Math.sin(suave((r2 - 1.4) / 1.2) * Math.PI);
    posar('', -.12 * susto + .2 * baja + .05 * suspiro, 0, 0);
    posar('Head', -.3 * susto - .18 * (1 - baja) * suave(r / .5) + .42 * baja, .38 * niega, 0);
    for (const [lado, signo] of [['Left', -1], ['Right', 1]]) {
      posar(lado + 'Arm', 0, .2 * signo * baja, signo * (.45 * baja - .7 * susto));
      posar(lado + 'ForeArm', 0, signo * (.35 * baja - .6 * susto), 0);
    }
  } else if (fase === 'juego' && g && g.fase !== 'aire') {
    const u = g.fase === 'sale' ? 2 + g.t : g.t;
    const gira = suave(u/.4) * (1 - suave((u-2.08)/.5));
    const golpe = suave((u-1.81)/.19) * (1 - suave((u-2)/.25));
    const lado = g.lado > 0 ? 'Right' : 'Left';
    posar('', .16 * gira - .28 * golpe, -g.lado * (1.53 * gira + golpe * .55), .14 * Math.sin(15*u) * gira);
    posar(lado + 'Arm', 0, g.lado * golpe, g.lado * (.72*gira + .4*golpe));
    posar(lado + 'ForeArm', 0, g.lado * (gira - golpe) * .8, 0);
  }
}

// ---------------------------------------------------------------- poderes
function tirarBola() {
  if (est?.fase !== 'juego' || est.pausa) return;
  if (est.bolasN <= 0) { if (!est.avisos.has('sinbolas')) { est.avisos.add('sinbolas'); aviso(tr('No snowballs · grab a blue snow pile', 'Buscá nieve azul para recargar'), true); } return; }
  est.bolasN--;
  const b = lanzarBola(est.k, rec);
  est.bolas.push(b);
  escena.ponerCosa(b.id, 'bola');
  sonido.bola();
}
function volar() {
  if (est?.fase !== 'juego' || est.pausa || est.vuelo > 0) return;
  if (est.polvo < 1) { if (!DEMO) aviso(`${tr('Stardust','Polvo de estrellas')} ${Math.round(est.polvo * 100)}%`, true); return; }
  est.polvo = 0;
  est.vuelo = 4;
  est.vuelos++;
  sonido.vuelo();
  aviso(tr('Flying · Gift magnet', 'Volando · Imán de regalos'));
  efectos.estallido(est.k.x, 1, est.k.z, { n: 60, colores: ['#ffe07a', '#ffffff', '#ffb84a'], fuerza: 7, tam: 0.7 });
}
function sumarPolvo(x) {
  if (est.polvo >= 1) return;
  est.polvo = Math.min(1, est.polvo + x);
  if (est.polvo >= 1) { sonido.polvoLleno(); aviso(tactil ? tr('Stardust full · tap FLY', 'Tocá VOLAR') : tr('Stardust full · press Q to fly', 'Apretá Q para volar')); }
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
  const textos = { galleta: tr('Cookie bite!', '¡Mordisco!'), carbon: tr('Coal!', '¡Carbón!'), trampa: tr('It’s a trap!', '¡Trampa!'), gigante: tr('Giant smash!', '¡Golpe del gigante!'), roca: tr('Ice rock!', '¡Roca de hielo!'), pie: tr('Stomped!', '¡Pisotón!'), pinchos: tr('Ice spikes!', '¡Pinchos!') };
  aviso(`${textos[motivo] || 'Ouch!'}${n ? ` · −${n} ${tr('gift','regalo')}${n > 1 ? 's' : ''}` : ''}`, true);
  if (!tactil && motivo !== 'galleta' && Math.random() < 0.5) escena.decir('ferchus', es ? '¡Mis regalos!' : ['My presents!', 'Oh no no no!', 'That’s not on the list!'][Math.floor(Math.random() * 3)], 1.8);
  pulso('[data-regalos-chip]');
  return true;
}

// ---------------------------------------------------------------- la persecución
const FRASES_ELIDI = es ? ['¡El saco es mío!', '¡Ni los renos me alcanzan!', '¡Feliz Navidad para mí!', '¿Eso es todo, viejo?', '¡Jo, jo… no!', '¡Tomá un regalo!'] : ['This sack is mine!', 'Not even reindeer can catch me!', 'Merry Christmas to me!', 'Is that all, old man?', 'Ho ho... no!', 'Here, have a gift!'];
function juego(dt) {
  const { k, L } = est;
  est.t += dt;
  const e = entradas();
  // el vuelo de los renos: turbo, invencible y un poco más alto (solo se ve: la física sigue en el piso)
  if (est.vuelo > 0) {
    est.vuelo -= dt;
    k.turbo = Math.max(k.turbo, 0.12);
    k.invencible = Math.max(k.invencible, 0.12);
    if (est.vuelo <= 0) { aviso(tr('Landing', 'Aterrizando')); sonido.turbo(); }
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
  for (const x of conducir(k, e, rec, dif, motor)) {
    if (x.startsWith('miniturbo')) sonido.turbo();
    else if (x === 'muro') sonido.muro();
  }
  // en qué acto y camino va
  const j = cualAtajo(k.s);
  if (j >= 0 && !est.atajos.has(j)) { est.atajos.add(j); aviso(j === 0 ? `${NOMBRES_ATAJO[0]} · ${tr('stars, no gifts','estrellas, sin regalos')}` : `${NOMBRES_ATAJO[1]} · ${tr('watch the rocks','ojo con las rocas')}`); }
  const acto = rec.acto(k.s);
  if (acto !== est.acto) {
    const antes = est.acto;
    est.acto = acto;
    if (antes >= 0 || ACTO_INICIO > 0) { tarjetaActo(acto); sonido.acto(); }

    sonido.musica(acto, opciones.musica);
    if (!tactil && acto === 1) escena.decir('elidi', tr('Mind the giants, old man!', '¡Ojo con los gigantes!'), 2.6);
    if (!tactil && acto === 2) escena.decir('elidi', tr('I can see the castle!', '¡Ya veo el castillo!'), 2.4);
  }
  for (const a of rec.atajos) {
    const id = 'bif' + a.j;
    if (!est.avisos.has(id) && j < 0 && k.s > a.sA - 110 && k.s < a.sA) {
      est.avisos.add(id);
      subtitulo(tr(`Main road · gifts   /   ${NOMBRES_ATAJO[a.j]} · shortcut`,
        `Calle principal · regalos   /   ${NOMBRES_ATAJO[a.j]} · atajo`), 3);
    }
  }
  if (puedeFrenar() && !est.avisos.has('alcance')) {
    est.avisos.add('alcance');
    subtitulo(tr('Get close and bump his kart!', '¡Acercate y tocá su kart para recuperar el saco!'), 3.2);
  }
  if (!est.avisos.has('paso') && puedeFrenar() && L.s - rec.equivalente(k.s) < -8) {
    est.avisos.add('paso');
    subtitulo(tr('You passed him! Slow down and block his way', '¡Lo pasaste! Frená y cerrale el paso'), 3.5);
  }
  ladron(dt);
  if (est.fase !== 'juego') return;
  switch (ataqueGalleta(est, rec, dt)) {
    case 'lanza':
      sonido.tira();
      escena.decir('elidi', tr('Sic ’em, Ginger!', '¡Al ataque, Jengibre!'), 1);
      break;
    case 'muerde':
      golpe('galleta', .7);
      break;
    case 'esquiva':
      aviso(tr('Cookie dodged!', '¡Esquivaste la galletita!'));
      break;
    case 'fuera':
      efectos.estallido(k.x, k.y + est.alto + 1.6, k.z, { n: 26, colores: ['#ffcc70','#fff3cc','#cf632a'], fuerza: 5 });
      sonido.bolaPega();
      sacudida.golpe(.1);
      break;
  }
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
      escena.decir('elidi', tr('Ha! Too slow, old man!', '¡Muy lento, viejo!'), 2);
      aviso(es ? (est.junto < dif.min ? 'Faltan regalos para frenarlo' : 'Atrapalo al llegar al gigante') : est.junto < dif.min ? `He slipped away · ${dif.min - est.junto} gifts to go` : 'He slipped away · catch him on Castle Hill', true);
    }
  }
  est.zafo -= dt;
  // de vez en cuando se burla (si está cerca)
  est.frase -= dt;
  if (est.frase <= 0) {
    est.frase = 7 + Math.random() * 6;
    if (!tactil && Math.hypot(L.x - k.x, L.z - k.z) < 70) escena.decir('elidi', FRASES_ELIDI[Math.floor(Math.random() * FRASES_ELIDI.length)], 2);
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
      if (Math.random() < 0.4) escena.decir('elidi', tr('Have some coal!', '¡Tomá carbón!'), 1.6);
    } else if (ev.tipo === 'meta' && est.fase === 'juego') terminar('escapo');
  }
  for (const g of est.regalos) {
    if (g.tomado) continue;
    moverRegalo(g, rec, dt);
    escena.moverRegalo(g, dondeRegalo(g, rec), escena.reloj);
  }
  // se borran los que quedaron muy atrás
  if (est.regalos.length > 22) est.regalos = est.regalos.filter((g) => { const viejo = g.tomado || g.s < rec.equivalente(k.s) - 160; if (viejo && !g.tomado) escena.quitarRegalo(g.id); return !viejo; });
}

// El regalo recorre en pantalla el último tramo hasta el contador.
const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
function animarPremio(p) {
  if (movimientoReducido.matches) return;
  const pantalla = $('[data-juego]');
  const punto = new V3(p.x, p.y + 1, p.z).project(escena.camara);
  const caja = pantalla.getBoundingClientRect();
  const destino = $('.saco-h-ico').getBoundingClientRect();
  const x = (punto.x + 1) * caja.width / 2, y = (1 - punto.y) * caja.height / 2;
  const icono = document.createElement('span');
  icono.className = 'saco-premio';
  icono.innerHTML = REGALO_SVG;
  pantalla.append(icono);
  const finX = destino.left - caja.left + destino.width / 2;
  const finY = destino.top - caja.top + destino.height / 2;
  const vuelo = icono.animate([
    { transform: `translate(${x}px,${y}px) rotate(20deg) scale(1.1)` },
    { transform: `translate(${x*.71}px,${y*.42}px) rotate(-15deg)`, offset: .45 },
    { transform: `translate(${finX}px,${finY}px) scale(.48)`, opacity: .6 },
  ], {duration: 470, easing: 'ease-out'});
  vuelo.onfinish = vuelo.oncancel = () => icono.remove();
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
        escena.decir('elidi', tr('Hahaha! Gotcha!', '¡Ja! ¡Caíste!'), 1.6);
        continue;
      }
      est.junto++;
      animarPremio(p);
      efectos.regalo(p.x, p.z);
      sonido.regalo(est.junto);
      sumarPolvo(0.04);
      pulso('[data-regalos-chip]');
      if (est.junto === dif.min && !puedeFrenar()) {
        aviso(tr('Target met · Catch him in Act III', 'Meta lista · Atrapalo en el acto III'));
      }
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
        if (est.bolasN >= MAX_BOLAS) { if (!est.avisos.has('lleno' + m.id)) { est.avisos.add('lleno' + m.id); aviso(tr('Snowballs full', 'Bolas al máximo')); } continue; }
        m.tomado = true;
        est.bolasN++;
        escena.tomarMonton(m.id);
        efectos.nieve(p.x, p.z);
        sonido.monton();
        pulso('[data-bolas]');
        if (!est.avisos.has('bola1')) { est.avisos.add('bola1'); aviso(tactil ? tr('Snowball! Tap BALL to throw', 'Tocá BOLA para lanzar') : tr('Snowball! Press E to throw', 'Apretá E para lanzar')); }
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
      if (ev.tipo === 'alza') { sonido.alza(); if (!est.avisos.has('gig')) { est.avisos.add('gig'); subtitulo(tr('Ice giant! Get out of the red circle', '¡Gigante! Salí del círculo rojo'), 3); } }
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
    if (!est.avisos.has('gran') && dCentro < 170) { est.avisos.add('gran'); sonido.rugido(); gran.rugir(); sacudida.golpe(0.25); subtitulo(tr('The great giant! Drive between its feet', '¡El gran gigante! Pasá entre sus pies'), 3); est.granRuge = 7; }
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
      if (!impactoNieve(L)) continue;
      est.punteria++;
      efectos.nieve(L.x, L.z, 60);
      sonido.bolaPega();
      escena.decir('elidi', [tr('Ow! My gifts!', '¡Mis regalos!'), tr('That’s cheating!', '¡Eso es trampa!'), tr('Cold, cold, cold!', '¡Qué frío!')][est.punteria % 3], 1.8);
      for (let i = 0; i < 3; i++) { const g = soltarRegalo(L, rec, false); est.regalos.push(g); escena.ponerRegalo(g); }
      aviso(tr('Hit! He dropped 3 gifts', '¡Acierto! Soltó 3 regalos'));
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
      aviso(tr('Snowball to the face! The giant is stunned', '¡Gigante aturdido!'));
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
  $('[data-tarjeta]').classList.add('hidden');
  $('[data-aviso]').replaceChildren();
  if (como === 'atrapado') {
    sonido.salto();
    est.salto = { desde: new V3(est.k.x, est.k.y + 0.6 + est.alto, est.k.z) };
    kF.piloto.grupo.visible = false;
    aF.grupo.visible = true;
    aF.clip(['Jump_Over_Obstacle_2', 'Jump_Over_Obstacle', 'Run_and_Leap', 'Run_and_Jump'], { dur: 0.9 }) || aF.animar('salto', 0);
    subtitulo(tr('Santa jumps!', '¡Ferchus al rescate!'), 1.4);
  } else {
    est.fuga = null;
    subtitulo(tr('Elidiprimio reached the castle!', '¡Elidiprimio llegó al castillo!'), 1.4);
  }
}

function final(dt) {
  const { k, L } = est;
  est.finalT += dt;
  const t = est.finalT;
  conducir(k, { freno: true }, rec, dif, motor);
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
        aF.decir(tr('Give that back! Ho ho ho!', '¡Devolveme eso! ¡Jo, jo, jo!'), 3);
        escena.onda(L.x, 0, L.z, '#ffe07a', 10);
        efectos.estallido(L.x, 1.5, L.z, { n: 90, colores: ['#ffe07a', '#ffffff', '#ff6b5e', '#8affc8'], fuerza: 9, tam: 0.8 });
        sonido.gana();
      }
      const apoyo = suave((t - .9) / .23);
      aF.grupo.position.set(L.x, .9 - .22 * apoyo, L.z);
      saco.position.y = .81 + Math.sin((t - .9) * 6) * .06;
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
      centro = new V3(L.x, 1.53, L.z);
      const dir = new V3(Math.sin(L.h + a), 0, Math.cos(L.h + a));
      ojo = enCalle(centro.clone().setY(0), dir, [5, 4, 3, 2]).setY(2 + Math.min(2.2, (t - 0.9) * 0.6));
      escena.camPos.lerp(ojo, Math.min(1, dt * 3));
    }
    escena.mirar(escena.camPos.clone(), centro);
    if (s.cayo) {
      const mira = Math.atan2(L.x - ojo.x, L.z - ojo.z);
      aF.grupo.rotation.y += angulo(mira - aF.grupo.rotation.y) * (1 - Math.exp(-12 * dt));
    }
    if (t > 4.6 && est.fase === 'final') resultado();
  } else finalFuga(t, dt);
}

// La fuga, en tres planos: Elidiprimio frena en el umbral y se burla, mete el turbo de caramelo y
// entra al castillo; el portón se cierra de un golpe; Ferchus se queda afuera con los renos.
const FUGA = { frena: .55, turbo: 1.15, entra: 1.55, portazo: 2.2, reaccion: 2.85, fin: 6.4 };
const PARA_AFUERA = 15; // los seis renos van adelante: el trineo frena bien antes del portón
function finalFuga(t, dt) {
  const { k, L } = est;
  const m = { ...escena.lugarMeta, h: escena.lugarMeta.rumbo };
  const vertical = escena.camara.aspect < .95;
  if (!est.fuga) {
    est.fuga = { s: L.s, d: L.d, v: Math.max(10, L.v) };
    escena.limpiarSueltas();
    est.choque = null;
  }
  const { s: s0, d: d0, v: v0 } = est.fuga;
  // cuánto avanzó desde la línea: frenada en seco, pausa y turbo hacia la luz del portón
  const fr = Math.min(1, t / FUGA.frena);
  let metros = Math.min(1.3, v0 * FUGA.frena * .5) * (1 - (1 - fr) ** 2);
  if (t > FUGA.turbo) metros += 18 * (t - FUGA.turbo) ** 2 * 2.2;
  const s = s0 + metros, d = d0 * (1 - suave(metros / 1.2));
  const p = rec.ruta.punto(s, d);
  L.v = t < FUGA.frena ? v0 * (1 - fr) : t > FUGA.turbo ? 30 : 0;
  Object.assign(L, { s, d, x: p.x, z: p.z, h: p.rumbo });
  const adentro = t >= FUGA.entra;
  kE.grupo.visible = !adentro;
  escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h, v: L.v, incl: 0 }, dt, escena.camara.position);
  const av = est.avisos;
  const una = (id, f) => { if (!av.has(id)) { av.add(id); f(); } };
  if (t < FUGA.frena) {
    est.fuego = (est.fuego || 0) - dt;
    if (est.fuego <= 0) { est.fuego = .06; const q = local(L, -1, 0, 0); efectos.nieve(q.x, q.z, 8); }
  }
  una('burla', () => escena.decir('elidi', tr('So long, Santa!', '¡Chau, Papá Noel!'), 1.6));
  if (t > FUGA.turbo) una('turbo', () => {
    sonido.turbo();
    const q = local(L, -1.2, 0, .5);
    efectos.estallido(q.x, .5, q.z, { n: 40, colores: ['#ff4d5e', '#ffffff', '#ffd36e'], fuerza: 6, tam: .55, dura: .6, arriba: 2 });
  });
  if (adentro) una('entra', () => {
    sonido.puerta();
    escena.onda(m.x, 0, m.z, '#ffd7a0', 6);
  });
  // el portón: arranca despacio y se acelera hasta el golpe
  const u = adentro ? Math.min(1, ((t - FUGA.entra) / (FUGA.portazo - FUGA.entra)) ** 2.2) : 0;
  escena.palacio.hojas.forEach((h, i) => { h.rotation.y = (i ? 1 : -1) * 1.45 * (1 - u); });
  if (u >= 1) una('portazo', () => {
    sonido.portazo();
    if (!movimientoReducido.matches) sacudida.golpe(.35);
    for (const l of [-1, 1]) { const q = local(m, -.6, l * 3.4, 0); efectos.nieve(q.x, q.z, 45); }
    const q = local(m, -.8, 0, 0);
    efectos.estallido(q.x, 9, q.z, { n: 70, colores: ['#ffffff', '#d8f0ff'], fuerza: 4, tam: .7, dura: 1.4, grav: 4, arriba: 0 });
    efectos.estallido(q.x, 4, q.z, { n: 50, colores: ['#ffd36e', '#ffbc63'], fuerza: 7, tam: .5, dura: .7 });
    escena.onda(q.x, 0, q.z, '#ffffff', 12);
    subtitulo(tr('Elidiprimio escaped with the sack!', '¡Elidiprimio se escapó con el saco!'), 2.4);
  });
  // los renos no pasan por el portón: el trineo frena afuera (si venía pegado, aparece ya frenado)
  const tope = rec.sMeta - PARA_AFUERA;
  const enLaCalle = cualAtajo(k.s) < 0;
  if (enLaCalle && k.s > tope) {
    const q = rec.punto(tope);
    Object.assign(k, { s: tope, x: q.x, z: q.z, d: 0, h: q.rumbo, i: null, lat: 0, v: 0 });
  }
  const cerca = enLaCalle && Math.hypot(k.x - m.x, k.z - m.z) < 45;
  // primer plano: de costado y adelante del umbral, con Elidiprimio y la luz del portón
  if (t < FUGA.entra) {
    // bajo y detrás de Elidiprimio, con el arco encendido de fondo; se acerca despacio
    const w = suave(t / FUGA.entra);
    const lado = d0 > 0 ? 1 : -1;
    // si el trineo llegó pegado, la cámara va por delante de los renos
    const desde = cerca ? -6.5 : -11;
    // en pantalla vertical, tan cerca, el arco encendido llenaba todo el cuadro: ahí va más atrás y por
    // encima de los renos, para que entren Elidiprimio, el portón y la fachada del castillo
    if (vertical) escena.mirar(local(m, -20 + 3 * w, lado * 2, 6.2 - 1.2 * w), local(m, 0, 0, 3));
    else escena.mirar(local(m, desde + 2.2 * w, lado * 1.3, 1.6 + .6 * w), local(m, 2, 0, 2.6 + .6 * w));
  } else if (t < FUGA.reaccion) {
    // el portazo: por encima del hombro de Ferchus si llegó cerca; si no, de frente al castillo
    const w = suave((t - FUGA.entra) / (FUGA.reaccion - FUGA.entra));
    if (cerca) escena.mirar(local(k, -4.5 - w, 1.4, 3.3 + .4 * w), local(m, 1, 0, 5));
    else escena.mirar(local(m, -12 - 5 * w, 1.5, 3.5 + w), local(m, 1, 0, 5.5));
  } else {
    // la reacción: un tres cuartos que se acerca despacio
    una('triste', () => {
      sonido.pierde();
      escena.decir('ferchus', tr('Ho… ho… no.', 'Jo… jo… no.'), 2.6);
    });
    const w = suave((t - FUGA.reaccion) / 3);
    const lado = k.d < 0 ? 1 : -1;
    const dist = (vertical ? 3.6 : 2.8) - w * .8;
    escena.mirar(local(k, 2.3 - w * .5, lado * dist, 1.95 - w * .3), local(k, -.1, 0, 1.4 - w * .12));
  }
  if (t > FUGA.fin && est.fase === 'final') resultado();
}
// el punto más alejado hacia un costado que siga sobre la calle
function calle(base, ref, lado, largos) {
  for (const l of largos) {
    const q = base.clone().add(new V3(Math.cos(ref.rumbo) * l * lado, 0, -Math.sin(ref.rumbo) * l * lado));
    if (escena.adentro(q.x, q.z, -.6)) return q;
  }
  return base.clone();
}

function resultado() {
  est.fase = 'resultado';
  cine(false);
  const gano = est.final === 'atrapado';
  const faltan = dif.min - est.junto;
  const nota = estrellasDe({ gano, t: est.t, regalos: est.junto }, dif);
  const motivo = es ? (gano ? 'Salvaste la Navidad' : faltan > 0 ? `Faltaron ${faltan} regalos` : 'Elidiprimio llegó al castillo') : gano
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
  const pista = es ? (gano ? 'Para las tres estrellas, mejorá el tiempo y juntá 10 regalos extra.' :
    faltan > 0 ? 'Pegale con una bola de nieve para que suelte tres regalos.' : 'Guardá el vuelo para alcanzarlo en la última recta.') : gano
    ? (nota < 3 ? (est.t > dif.par ? `Next star: finish under ${reloj(dif.par)}` : `Next star: ${dif.min + 10}+ gifts`) : 'Perfect! Try a harder mode')
    : (faltan > 0 ? 'Tip: snowballs make him drop 3 gifts' : 'Tip: save stardust to fly at the end');
  const dato = (icono, n, txt, extra = '') => `<div><span>${icono}</span><b>${n}</b><small>${txt}</small>${extra}</div>`;
  p.innerHTML = `
    <div class="saco-final-cab"><small>${NIVEL[dif.id]}</small><h2>${gano ? tr('Sack <em>recovered!</em>','¡Saco <em>recuperado!</em>') : tr('He got <em>away</em>','¡Se <em>escapó!</em>')}</h2><p>${motivo}</p></div>
    ${gano ? `<div class="saco-nota">${[0, 1, 2].map((i) => `<span class="${i < nota ? 'on' : ''}" style="--i:${i}">${ESTRELLA_SVG}</span>`).join('')}</div>` : ''}
    <div class="saco-datos">
      ${dato(REGALO_SVG, `${est.junto}<small>/${dif.min}</small>`, tr('Gifts', 'Regalos'), est.junto >= dif.min ? '' : es ? '<em class="malo">Faltan</em>' : '<em class="malo">Short</em>')}
      ${dato(IC.reloj, reloj(est.t), tr('Time', 'Tiempo'), nuevoRecord ? (es ? '<em>Récord</em>' : '<em>Best</em>') : '')}
      ${dato(IC.golpe, est.golpes, tr('Hits', 'Golpes'))}
      ${dato(IC.bola, est.punteria, tr('Snowballs', 'Bolas'))}
      ${dato(IC.ala, est.vuelos, tr('Flights', 'Vuelos'))}
      ${dato(IC.atajo, est.atajos.size, tr('Shortcuts', 'Atajos'))}
    </div>
    <p class="saco-pista">${pista}</p>
    ${nuevos.length ? `<div class="saco-nuevos">${nuevos.map((l, i) => `<div style="--i:${i}"><span>${IC.copa}</span><small>${tr('Trophy unlocked','Trofeo desbloqueado')}</small><b>${l.nombre}</b></div>`).join('')}</div>` : ''}
    <div class="saco-botones saco-botones-fila"><button class="saco-btn saco-btn-oro" data-otra>${IC.otra}<span>${tr('Retry','Reintentar')}</span><kbd>Enter</kbd></button><button class="saco-btn" data-cambiar>${IC.menu}<span>${tr('Menu','Menú')}</span></button><a class="saco-btn saco-btn-icono" href="/" title="${tr('Back to cadalado','Volver a cadalado')}" aria-label="${tr('Back to cadalado','Volver a cadalado')}">${IC.salir}</a></div>`;
  p.classList.remove('hidden');
  p.querySelector('[data-otra]').onclick = reintentar;
  p.querySelector('[data-cambiar]').onclick = alMenu;
  if (DEMO) setTimeout(() => { window.__demoTerminada = true; }, 1500);
}

// ---------------------------------------------------------------- bucle
let antes = performance.now(), acum = 0;

function bucle(ahora) {
  const dt = Math.min(0.1, (ahora - antes) / 1000);
  antes = ahora;
  if (!est || est.pausa || est.fase === 'resultado') {
    requestAnimationFrame(bucle);
    return;
  }
  {
    // cámara lenta en el salto final
    const escala = est.fase === 'final' && est.final === 'atrapado' && est.finalT < 0.9 ? 0.4 : 1;
    acum += dt * escala;
    while (acum >= DT) {
      acum -= DT;
      if (est.fase === 'intro') { intro(DT); ladron(DT); }
      else if (est.fase === 'juego') {
        copiarPose(est.anteriorK, est.k);
        copiarPose(est.anteriorL, est.L);
        juego(DT);
      }
      else if (est.fase === 'final') final(DT);
    }
    dibujar(dt * escala);
  }
  animarGigantes(dt);
  efectos.animar(dt);
  renos?.animar(est.k.v, dt, est.k.giro, est.alto / 3.2);
  escena.animarEstrellas(escena.reloj, est?.k);
  sacudida.aplicar(escena.camara, dt);
  escena.render(dt);
  if (subHasta && (subHasta -= dt * 1000) <= 0) { $('[data-sub]').classList.add('hidden'); subHasta = 0; }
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
  const mov = Math.min(1, est.k.v / 12);
  ry += est.giro * .19;
  rz += est.giro * .085;
  py += mov * .025 * (1 + Math.sin(escena.reloj * 9));
  kF.cuerpo.rotation.x = -.03 * est.alto;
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

// La física va a 60 Hz. Interpolar sólo el dibujo evita repetir cuadros en
// pantallas de 90/120/144 Hz, sin alterar la detección de choques.
function copiarPose(destino, obj) {
  destino.x = obj.x;
  destino.z = obj.z;
  destino.h = obj.h;
}
function poseVisual(obj, anterior) {
  if (est.fase !== 'juego' || anterior.x == null) return obj;
  const u = acum / DT;
  return { ...obj,
    x: anterior.x + (obj.x - anterior.x) * u,
    z: anterior.z + (obj.z - anterior.z) * u,
    h: anterior.h + angulo(obj.h - anterior.h) * u,
  };
}
function dibujar(dt) {
  const k = poseVisual(est.k, est.anteriorK), L = poseVisual(est.L, est.anteriorL);
  const camPos = escena.camara.position;
  const der = derrapeVisible(k);
  restaurarPose();
  const vuelo = { ...k, y: k.y + est.alto, incl: 0, aire: est.alto > 0.4, planea: false, derrape: der.dir * der.m, nivel: k.derrape ? k.nivel : 0 };
  escena.moverKart('ferchus', vuelo, dt, camPos);
  est.giro += (k.giro * Math.min(1, k.v / 9) - est.giro) * (1 - Math.exp(-7 * dt));
  animarTrineo(der);
  dibujarGalleta(est);
  actuar();
  if (est.fase !== 'final' && est.fase !== 'resultado') {
    escena.moverKart('elidi', { x: L.x, y: 0, z: L.z, h: L.h + (L.aturdido > 0 ? Math.sin(L.aturdido * 14) * .22 : 0), v: L.v, giro: 0, incl: 0, turbo: L.turbo > 0 ? 1 : 0 }, dt, camPos);
    kE.piloto.grupo.rotation.y = -1.85 * Math.sin(Math.PI * Math.min(1, Math.max(0,L.tira/.6)));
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
    perseguir(k, dt);
    camaraGolpe();
  }
  $('[data-rayas]').classList.toggle('on', est.fase === 'juego' && (est.vuelo > 0 || k.turbo > 0));
  sonido.motor(k.v, est.fase === 'juego' || est.fase === 'intro');
  if (est.fase !== 'juego') return;
  // HUD
  const ventaja = L.s - rec.equivalente(k.s);
  const dist = Math.hypot(L.x - k.x, L.z - k.z);
  est.maxDist = Math.min(est.maxDist, dist);
  const meta = $('[data-meta]');
  let objetivo = tr('Collect gifts', 'Juntá regalos');
  if (puedeFrenar()) objetivo = tr('Catch him!', '¡Atrapalo!');
  else if (est.junto >= dif.min) objetivo = est.acto === 2
    ? tr('Reach the giant', 'Llegá al gigante') : tr('Race to Act III', 'Seguí al acto III');
  if (meta.textContent !== objetivo) meta.textContent = objetivo;
  $('[data-regalos]').textContent = est.junto;
  $('[data-regalos-barra]').style.width = `${Math.min(100, (est.junto / dif.min) * 100)}%`;
  $('[data-regalos-chip]').classList.toggle('listo', est.junto >= dif.min);
  const d = $('[data-dist]');
  const loPaso = ventaja < -6;
  $('[data-dist-n]').textContent = Math.round(loPaso ? dist : Math.max(0, ventaja));
  $('[data-dist-lbl]').textContent = loPaso ? tr('Passed him', 'Lo pasaste') : 'Elidiprimio';
  d.classList.toggle('cerca', ventaja < 25);
  d.classList.toggle('paso', loPaso);
  const falta = Math.max(0, rec.sMeta - L.s);
  d.parentElement.classList.toggle('urgente', falta < 250);
  $('[data-crono]').textContent = `${tr('Castle','Castillo')} · ${Math.round(falta)} m`;
  $('[data-acto-mini]').textContent = `${tr('Act','Acto')} ${ACTOS[est.acto]?.n || 'I'}`;
  const j = cualAtajo(k.s);
  $('[data-camino]').textContent = j >= 0 ? NOMBRES_ATAJO[j] : lugares[est.acto] || '';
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
