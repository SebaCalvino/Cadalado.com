// El escape de Jeffrey: Jeffrey se quedó encerrado en la dirección del colegio y de noche la escuela se llena
// de presidentes. Aguantá de 00:00 a 06:00 (cuando el portero abre) con dos puertas, dos luces, las
// cámaras del colegio y una batería que no alcanza para todo.
import { crearEscena, CAMARAS } from './escena.js?v=3';
import * as son from './sonido.js?v=3';

const $ = (s) => document.querySelector(s);
const GIRO = 1.22; // cuánto se gira para ver cada puerta (radianes)
const SEG_HORA = 50; // cada hora del juego dura 50 segundos (la noche entera, 5 minutos)
const PROGRESO = 'cadalado.despacho.noche';
const leerNoche = () => { try { return Math.max(1, Math.min(6, Number(localStorage.getItem(PROGRESO)) || 1)); } catch { return 1; } };
const guardarNoche = (n) => { try { if (n > leerNoche()) localStorage.setItem(PROGRESO, String(Math.min(6, n))); } catch {} };

// Qué tan activo está cada uno cada noche (0 = quieto, 20 = imparable)
// Noche 2 se suma Charlie Kirk, noche 3 el Olcho por los ductos y noche 4 Dobro, que te roba batería.
const NIVELES = [
  { milei: 3, vicky: 2, netanyahu: 1, trump: 0, charliekirk: 0, olcho: 0, dobro: 0 },
  { milei: 7, vicky: 6, netanyahu: 5, trump: 2, charliekirk: 4, olcho: 0, dobro: 0 },
  { milei: 10, vicky: 9, netanyahu: 8, trump: 4, charliekirk: 7, olcho: 5, dobro: 0 },
  { milei: 13, vicky: 12, netanyahu: 11, trump: 8, charliekirk: 10, olcho: 9, dobro: 7 },
  { milei: 16, vicky: 15, netanyahu: 14, trump: 12, charliekirk: 14, olcho: 13, dobro: 12 },
  { milei: 20, vicky: 20, netanyahu: 20, trump: 20, charliekirk: 20, olcho: 20, dobro: 20 },
];
const CADA = { milei: 4.6, vicky: 4.8, netanyahu: 4.7, trump: 3.0, charliekirk: 4.2, olcho: 4.0, dobro: 4.5 }; // segundos entre intentos de moverse
const NOMBRES = { milei: 'Milei', vicky: 'Vicky', netanyahu: 'Netanyahu', trump: 'Trump', charliekirk: 'Charlie Kirk', olcho: 'el Olcho', dobro: 'Dobro' };
const FRASE_FINAL = {
  milei: 'Milei te gritó “¡Viva la libertad, carajo!” en la cara. Andá a dormir.',
  vicky: 'Vicky te cobró la noche. Solo tarjeta o efectivo.',
  netanyahu: 'Netanyahu te dio un discurso de cuarenta minutos. Y pidió el bis.',
  trump: 'Trump te dijo “You’re fired!”. Y cerrá la puerta al salir.',
  charliekirk: 'Charlie Kirk te ganó el debate. Con cronómetro y todo.',
  olcho: 'El Olcho salió por la rejilla. Hola, soy la rata. Jaja.',
  dobro: 'Dobro se quedó con todo. La casa siempre gana.',
};

// Los caminos: de cada lugar, a dónde puede ir
const CAMINOS = {
  milei: { profes: ['patio', 'biblio'], patio: ['biblio', 'pasOeste:lejos'], biblio: ['patio', 'pasOeste:lejos'], 'pasOeste:lejos': ['pasOeste:cerca', 'patio'], 'pasOeste:cerca': ['puertaIzq'] },
  vicky: { profes: ['comedor'], comedor: ['cocina', 'banos'], cocina: ['banos', 'comedor'], banos: ['pasEste:lejos', 'comedor'], 'pasEste:lejos': ['pasEste:cerca', 'cocina'], 'pasEste:cerca': ['puertaDer'] },
  trump: { profes: ['comedor'], comedor: ['banos'], banos: ['pasEste:lejos'], 'pasEste:lejos': ['pasEste:cerca'], 'pasEste:cerca': ['puertaDer'] },
  // Charlie Kirk: de la sala de profes a la biblioteca y derecho por el pasillo oeste (no da vueltas)
  charliekirk: { profes: ['biblio'], biblio: ['pasOeste:lejos'], 'pasOeste:lejos': ['pasOeste:cerca'], 'pasOeste:cerca': ['puertaIzq'] },
  // Dobro: viene por el comedor; si la puerta este está abierta no te mata: te saca batería y se va
  dobro: { profes: ['comedor'], comedor: ['pasEste:lejos', 'banos'], banos: ['pasEste:lejos'], 'pasEste:lejos': ['pasEste:cerca'], 'pasEste:cerca': ['puertaDer'] },
};
const VUELTA = { milei: 'patio', vicky: 'comedor', trump: 'banos', charliekirk: 'biblio', dobro: 'comedor' }; // a dónde vuelven si encuentran la puerta cerrada
const CAMINANTES = ['milei', 'vicky', 'trump', 'charliekirk', 'dobro'];
const LADO = { puertaIzq: 'izq', puertaDer: 'der' };
const camDe = (lugar) => String(lugar).split(':')[0];

let esc = null; // la escena 3D
let J = null;   // la partida en curso

function nuevaPartida(noche) {
  return {
    noche, t: 0, energia: 100, golpes: 0, pausa: false, fin: null,
    puertas: { izq: false, der: false }, luces: { izq: false, der: false, rejilla: false },
    tablet: false, cam: 'profes', yaw: 0, yawMeta: 0,
    p: {
      milei: { lugar: 'profes', reloj: 0 },
      vicky: { lugar: 'profes', reloj: 0 },
      trump: { lugar: 'profes', reloj: 0 },
      charliekirk: { lugar: 'profes', reloj: 0 },
      dobro: { lugar: 'profes', reloj: 0 },
      netanyahu: { etapa: 0, reloj: 0, corriendo: 0, sale: null },
      // el Olcho avanza por el ducto (0 lejos, 1, 2 cerca, 3 en la rejilla del despacho)
      olcho: { etapa: 0, reloj: 0, enRejilla: 0, alumbrado: 0 },
    },
    eventos: { relampago: 6 + Math.random() * 10, susurro: 30 + Math.random() * 40, parpadeo: 12 + Math.random() * 20, latido: 0 },
    adentro: null, // { id, lado, t }
    apagon: null,  // { t, fase }
    visto: new Set(),
  };
}
const nivel = (id) => {
  const base = NIVELES[J.noche - 1][id];
  const h = Math.floor(J.t / SEG_HORA);
  if (!base) return 0; // el que no juega esta noche, no aparece
  return Math.min(20, base + (h >= 2 ? 1 : 0) + (h >= 3 ? 1 : 0) + (h >= 4 ? 2 : 0) + (h >= 5 ? 2 : 0));
};
const tira = (id) => Math.random() * 20 < nivel(id);
const ocupado = (lugar, menos) => Object.entries(J.p).some(([k, v]) => k !== menos && v.lugar && v.lugar === lugar);
const mirando = (camId) => J.tablet && J.cam === camId;

// ---------------------------------------------------------------- la inteligencia (simple, como corresponde)
function moverA(id, dt) {
  const P = J.p[id];
  P.reloj += dt;
  if (P.reloj < CADA[id]) return;
  P.reloj = 0;
  if (!tira(id)) return;
  // Trump no se mueve si lo estás mirando
  if (id === 'trump' && mirando(camDe(P.lugar))) return;
  if (P.lugar === 'puertaIzq' || P.lugar === 'puertaDer') {
    const lado = LADO[P.lugar];
    if (J.puertas[lado]) { // puerta cerrada: se va
      P.lugar = VUELTA[id]; son.pasos(lado === 'izq' ? -0.6 : 0.6, 3);
      if (id === 'trump') son.risa(0.5);
    } else if (id === 'dobro') { // Dobro no entra: mete la mano y se lleva batería ("la casa siempre gana")
      const roba = 4 + J.noche * 1.5;
      J.energia = Math.max(0, J.energia - roba);
      son.monedas(); esc.temblar(0.02);
      aviso(`Dobro te cobró −${Math.round(roba)}% de batería. La casa siempre gana.`);
      P.lugar = VUELTA.dobro;
    } else if (!J.adentro) { // puerta abierta: entra
      J.adentro = { id, lado, t: 0 };
      P.lugar = 'oculto';
    }
    return;
  }
  const opciones = (CAMINOS[id][P.lugar] || []).filter((l) => !ocupado(l, id));
  if (!opciones.length) return;
  const antes = P.lugar;
  P.lugar = opciones[Math.floor(Math.random() * opciones.length)];
  // ruido: pasos cerca, ollas en la cocina, la risa de Trump
  if (/cerca|puerta/.test(P.lugar)) son.pasos(/Oeste|Izq/.test(P.lugar) ? -0.7 : 0.7);
  if (P.lugar === 'cocina' && mirando('cocina')) son.ollas();
  if (id === 'trump') son.risa(0.4);
  // si justo estabas mirando esa cámara, se corta un segundo
  if (J.tablet && (camDe(antes) === J.cam || camDe(P.lugar) === J.cam)) cortarCamara(0.7);
}
// Netanyahu prepara su discurso en el laboratorio; cuando termina, sale corriendo por el pasillo oeste
function netanyahu(dt) {
  const G = J.p.netanyahu;
  if (G.corriendo) {
    G.corriendo += dt;
    // si lo ves en el pasillo, acelera
    const llega = 24.5 - (J.noche - 1) * 1.6; // las últimas noches corre más rápido
    if (mirando('pasOeste') && G.corriendo < llega - 2.5) G.corriendo = llega - 2.5;
    if (G.corriendo >= llega) llegaNetanyahu();
    return;
  }
  G.reloj += dt;
  if (G.reloj < CADA.netanyahu) return;
  G.reloj = 0;
  if (mirando('lab') || !tira('netanyahu')) return;
  G.etapa += 1;
  if (G.etapa >= 3) { G.corriendo = 0.001; son.pasos(-0.4, 6); }
}
// El Olcho (la rata) se mete por el ducto de ventilación. Las puertas no lo frenan: cuando llega a la rejilla
// del despacho hay que alumbrarlo con la linterna de la rejilla (W) hasta que se vaya chillando. Si no, sale.
function olcho(dt) {
  const O = J.p.olcho;
  if (O.etapa >= 3) {
    O.enRejilla += dt;
    if (J.luces.rejilla) {
      O.alumbrado += dt;
      if (O.alumbrado > 1.1) { son.chillido(); son.rasguno(0.2); O.etapa = Math.random() < 0.5 ? 0 : 1; O.enRejilla = 0; O.alumbrado = 0; O.reloj = 0; aviso('El Olcho volvió al ducto chillando'); }
    } else O.alumbrado = 0;
    // cuánto te da antes de salir (menos las últimas noches)
    if (O.enRejilla > Math.max(3.2, 9 - J.noche)) return perder('olcho');
    if (Math.random() < dt * 0.8) son.rasguno(1);
    return;
  }
  O.reloj += dt;
  if (O.reloj < CADA.olcho) return;
  O.reloj = 0;
  if (!tira('olcho')) return;
  O.etapa += 1;
  son.rasguno(O.etapa / 3);
  if (J.tablet && J.cam === 'ducto') cortarCamara(0.6);
}
// Sustos que no matan pero ponen nervioso: relámpagos, la lámpara que tartamudea, susurros y el latido
function ambienteNoche(dt) {
  const E = J.eventos;
  E.relampago -= dt;
  if (E.relampago <= 0) { E.relampago = 18 + Math.random() * 30; esc.relampago(); son.trueno(Math.random()); }
  E.parpadeo -= dt;
  if (E.parpadeo <= 0) { E.parpadeo = Math.max(6, 26 - J.noche * 3) + Math.random() * 18; esc.parpadear(0.6 + Math.random() * 0.4); son.estatica(0.2, 0.05); }
  if (J.noche >= 2) { E.susurro -= dt; if (E.susurro <= 0) { E.susurro = 40 + Math.random() * 50; son.susurro(); } }
  // alguien en una puerta (o la rata en la rejilla): se te acelera el corazón
  const cerca = CAMINANTES.some((id) => /^puerta/.test(J.p[id].lugar)) || J.p.olcho.etapa >= 3 || J.p.netanyahu.corriendo > 0;
  E.latido -= dt;
  if (cerca && E.latido <= 0) { E.latido = 0.95; son.latido(J.p.olcho.etapa >= 3 || J.p.netanyahu.corriendo ? 0.9 : 0.5); }
  // los ojos del retrato: se prenden cuando Trump anda cerca de la puerta este (o, a veces, porque sí)
  const trumpCerca = /pasEste:cerca|puertaDer/.test(J.p.trump.lugar);
  esc.ojosRetrato(trumpCerca ? 1 : J.noche >= 3 && Math.sin(J.t * 0.37) > 0.985 ? 0.6 : 0);
}
function llegaNetanyahu() {
  const G = J.p.netanyahu;
  G.corriendo = 0;
  if (J.puertas.izq) {
    son.golpes(3); esc.temblar(0.04);
    const pierde = [1, 6, 11, 16][Math.min(3, J.golpes)];
    J.golpes += 1; J.energia = Math.max(0, J.energia - pierde);
    G.etapa = Math.random() < 0.5 ? 0 : 1;
    aviso(`Netanyahu golpeó la puerta: −${pierde}% de batería`);
  } else perder('netanyahu');
}

// ---------------------------------------------------------------- energía, hora, apagón
function consumo() { return 1 + J.puertas.izq + J.puertas.der + J.luces.izq + J.luces.der + J.luces.rejilla + (J.tablet ? 1 : 0); }
function paso(dt) {
  if (J.fin || J.pausa) return;
  J.t += dt;
  if (J.t >= SEG_HORA * 6) return ganar();
  if (!J.apagon) {
    J.energia -= dt * (0.1 * consumo() + 0.03 * (J.noche - 1));
    if (J.energia <= 0) return empezarApagon();
    for (const id of CAMINANTES) if (nivel(id) > 0) moverA(id, dt);
    if (nivel('netanyahu') > 0) netanyahu(dt);
    if (nivel('olcho') > 0) { olcho(dt); if (J.fin) return; }
    ambienteNoche(dt);
    // alguien entró al despacho: te agarra cuando bajás la tablet (o a los pocos segundos)
    if (J.adentro) {
      J.adentro.t += dt;
      if ((!J.tablet && J.adentro.t > 2.5) || J.adentro.t > 9) return perder(J.adentro.id);
    }
  } else apagonPaso(dt);
}
function empezarApagon() {
  J.energia = 0; J.apagon = { t: 0, aparece: 3 + Math.random() * 6, canta: 0, oscuro: 0 };
  J.puertas = { izq: false, der: false }; J.luces = { izq: false, der: false, rejilla: false };
  if (J.tablet) bajarTablet();
  son.cortarTodo(); son.apagon(); esc.luzDespacho(false);
  document.body.classList.add('sin-luz');
}
function apagonPaso(dt) {
  const A = J.apagon; A.t += dt;
  if (!A.canta && A.t > A.aparece) { // Trump aparece en la puerta oeste, con su linterna
    A.canta = A.t; A.dura = 5 + Math.random() * 12; son.melodia(true);
    esc.ubicar('trump', 'puertaIzq');
  }
  if (A.canta) {
    const luzOn = A.t - A.canta < A.dura && Math.sin(A.t * 9) > 0.2;
    esc.despacho.puertas.izq.luz.intensity = luzOn ? 3 : 0;
    if (!A.oscuro && A.t - A.canta > A.dura) { A.oscuro = A.t; A.espera = 2 + Math.random() * 3; son.melodia(false); esc.ubicar('trump', 'oculto'); }
    if (A.oscuro && A.t - A.oscuro > A.espera) perder('trump');
  }
}

// ---------------------------------------------------------------- final de la noche
function ganar() {
  J.fin = 'gano'; son.cortarTodo(); son.campana(); esc.luzDespacho(true);
  guardarNoche(J.noche + 1);
  document.body.classList.remove('sin-luz');
  const p = $('[data-fin]');
  p.innerHTML = `<div class="dp-seis"><div class="dp-reloj-grande"><span data-flip>05:59</span></div><p>${J.noche >= 5 ? '¡Jeffrey escapó! El portero abrió y saliste corriendo.' : `Noche ${J.noche} superada. El portero abrió el colegio.`}</p>
    <div class="dp-botones">${J.noche < 6 ? `<button class="dp-boton lima" data-seguir>${J.noche >= 5 ? 'Noche 6: pesadilla' : `Noche ${J.noche + 1}`}</button>` : ''}<button class="dp-boton" data-menu>Menú</button></div></div>`;
  p.hidden = false;
  setTimeout(() => { const f = p.querySelector('[data-flip]'); if (f) { f.textContent = '06:00'; f.classList.add('listo'); } }, 1400);
  p.querySelector('[data-seguir]')?.addEventListener('click', () => empezar(J.noche + 1));
  p.querySelector('[data-menu]').addEventListener('click', menu);
}
function perder(id) {
  if (J.fin) return;
  J.fin = 'perdio'; J.tablet = false; esc.verCamara(null);
  document.body.classList.remove('tablet-arriba');
  son.cortarTodo(); son.susto(); esc.luzDespacho(true);
  esc.ubicar(id, 'oculto'); esc.asustar(id);
  document.body.classList.add('susto');
  const esta = J;
  setTimeout(() => {
    if (J !== esta) return; // ya empezó otra noche o volvió al menú
    document.body.classList.remove('susto', 'sin-luz');
    const p = $('[data-fin]');
    p.innerHTML = `<div class="dp-perdiste"><small>Noche ${J.noche} · ${reloj()}</small><h2>Te agarró ${NOMBRES[id]}</h2><p>${FRASE_FINAL[id]}</p>
      <div class="dp-botones"><button class="dp-boton lima" data-otra>Probar de nuevo</button><button class="dp-boton" data-menu>Menú</button></div></div>`;
    p.hidden = false;
    p.querySelector('[data-otra]').addEventListener('click', () => empezar(J.noche));
    p.querySelector('[data-menu]').addEventListener('click', menu);
  }, 1500);
}

// ---------------------------------------------------------------- interfaz
const reloj = () => { const h = Math.min(6, Math.floor(J.t / SEG_HORA)); const m = Math.floor(((J.t % SEG_HORA) / SEG_HORA) * 60); return `0${h}:${String(m).padStart(2, '0')}`; };
let avisoT = 0;
function aviso(t) { const a = $('[data-aviso]'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('ver'), 2600); }
function pintarHud() {
  $('[data-hora]').textContent = reloj();
  $('[data-noche]').textContent = `Noche ${J.noche}`;
  $('[data-bateria]').textContent = `${Math.max(0, Math.ceil(J.energia))}%`;
  $('[data-bateria]').classList.toggle('poca', J.energia < 20);
  const c = J.apagon ? 0 : consumo();
  $('[data-consumo]').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < c ? 'on' : ''} ${i >= 3 ? 'rojo' : ''}"></i>`).join('');
  for (const lado of ['izq', 'der']) {
    $(`[data-puerta="${lado}"]`).classList.toggle('on', J.puertas[lado]);
    $(`[data-luz="${lado}"]`).classList.toggle('on', J.luces[lado]);
  }
  $('[data-luz="rejilla"]').classList.toggle('on', J.luces.rejilla);
  $('[data-luz="rejilla"]').classList.toggle('alerta', J.p.olcho.etapa >= 3);
  // qué lado del despacho estás mirando: ahí aparecen los botones grandes
  document.body.classList.toggle('mira-izq', J.yaw > 0.45);
  document.body.classList.toggle('mira-der', J.yaw < -0.45);
}
function pintarTablet() {
  const c = CAMARAS.find((x) => x.id === J.cam);
  $('[data-cam-nombre]').textContent = `CAM ${c.num} · ${c.nombre}`;
  $('[data-sin-video]').hidden = !c.soloAudio;
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === J.cam));
}
let corte = 0;
function cortarCamara(seg = 0.35) { corte = Math.max(corte, seg); son.estatica(seg, 0.08); }

// en la escena: dónde se ve cada uno (en la cámara que mirás o en la puerta con la luz)
function ubicarTodos() {
  for (const id of CAMINANTES) {
    const l = J.p[id].lugar;
    if (J.apagon && id === 'trump') continue;
    if (l === 'puertaIzq' || l === 'puertaDer') esc.ubicar(id, J.luces[LADO[l]] && !J.tablet ? l : 'oculto');
    else if (J.tablet && camDe(l) === J.cam && !CAMARAS.find((c) => c.id === J.cam)?.soloAudio) esc.ubicar(id, l);
    else esc.ubicar(id, 'oculto');
  }
  const G = J.p.netanyahu;
  if (G.corriendo && J.tablet && J.cam === 'pasOeste') {
    const llega = 24.5 - (J.noche - 1) * 1.6;
    const k = Math.min(1, Math.max(0, (G.corriendo - (llega - 2.5)) / 2.5));
    esc.ubicar('netanyahu', 'pasOeste:lejos', { anim: 'corre' });
    const c = esc.cuartos.pasOeste, gr = esc.pjs.netanyahu.grupo;
    gr.position.z = c.g.position.z + (-6 + k * 9.5); gr.rotation.y = Math.PI; // corriendo hacia la cámara
  } else if (!G.corriendo && J.tablet && J.cam === 'lab') esc.ubicar('netanyahu', `lab:netanyahu${Math.min(2, G.etapa)}`);
  else esc.ubicar('netanyahu', 'oculto');
  // la rata: en la cámara del ducto (arrastrándose) y, cuando llega, detrás de la rejilla del despacho
  const O = J.p.olcho;
  if (J.tablet && J.cam === 'ducto' && O.etapa < 3 && nivel('olcho') > 0) esc.ubicar('olcho', `ducto:olcho${O.etapa}`, { anim: 'tirado' });
  else esc.ubicar('olcho', 'oculto');
  esc.rejilla(J.luces.rejilla && !J.tablet, O.etapa >= 3);
}
// la primera vez que la luz muestra a alguien en la puerta, un golpe de susto
function revisarPuertas() {
  for (const [l, lado] of Object.entries(LADO)) {
    const quien = Object.entries(J.p).find(([, v]) => v.lugar === l)?.[0];
    const clave = l + quien;
    if (quien && J.luces[lado] && !J.visto.has(clave)) { J.visto.add(clave); son.estatica(0.4, 0.25); esc.temblar(0.03); }
    if (!quien) for (const k of [...J.visto]) if (k.startsWith(l)) J.visto.delete(k);
  }
}

function subirTablet() {
  if (J.fin || J.apagon) return;
  J.tablet = true; son.blip(true); cortarCamara(0.3);
  document.body.classList.add('tablet-arriba');
  for (const lado of ['izq', 'der', 'rejilla']) J.luces[lado] = false;
  son.luz(false);
  esc.verCamara(J.cam);
  pintarTablet();
}
function bajarTablet() {
  J.tablet = false; son.blip(false);
  document.body.classList.remove('tablet-arriba');
  esc.verCamara(null);
}
const alternarTablet = () => (J.tablet ? bajarTablet() : subirTablet());
function verCam(id) { if (!J.tablet || J.cam === id) return; J.cam = id; cortarCamara(0.3); esc.verCamara(id); pintarTablet(); if (id === 'cocina' && J.p.vicky.lugar === 'cocina') son.ollas(); }
function puerta(lado) {
  if (J.fin || J.apagon || J.tablet) return;
  if (J.adentro?.lado === lado) { aviso('El botón no responde…'); return; }
  J.puertas[lado] = !J.puertas[lado]; son.puerta(lado === 'izq' ? -0.7 : 0.7);
}
function luz(lado, on) {
  if (!J || J.fin || J.apagon || J.tablet) return;
  if (J.adentro?.lado === lado) on = false;
  J.luces[lado] = on;
  son.luz(J.luces.izq || J.luces.der || J.luces.rejilla);
}

// ---------------------------------------------------------------- llamada de la primera noche
const LLAMADA = [
  'Hola, ¿hola? Habla Raúl, el portero. Si escuchás esto, sos Jeffrey y te quedaste encerrado en la dirección. Mala suerte.',
  'Yo abro a las seis de la mañana. Hasta entonces, tranquilo. Bueno, más o menos tranquilo.',
  'De noche el colegio no está vacío. Milei anda por el patio y la biblioteca, Vicky da vueltas por el comedor y Netanyahu prepara su discurso en el laboratorio. Nadie sabe por qué.',
  'Si alguno llega a una puerta del despacho, cerrala. Para saber si hay alguien, prendé la luz del pasillo.',
  'Pero ojo: puertas, luces y cámaras gastan batería, y la batería no se recarga. Si se acaba, se apaga todo.',
  'Mirá seguido la cámara del laboratorio. Netanyahu odia que lo miren, y cuando termina su discurso sale corriendo por el pasillo oeste.',
  'Y a Trump, mejor ni nombrarlo. Si lo escuchás reírse cerca, cerrá la puerta derecha. Bueno, me voy a dormir. Suerte.',
];
const LLAMADAS = {
  1: LLAMADA,
  2: ['Hola, soy Raúl otra vez. ¿Sobreviviste? Bien. Malas noticias: Charlie Kirk se quedó a preparar un debate.', 'Viene derecho desde la biblioteca por el pasillo oeste. No da vueltas: cuando lo ves en el pasillo, cerrá la izquierda.'],
  3: ['Raúl de nuevo. Escuché rasguños en los ductos. Es el Olcho, la rata.', 'Las puertas no lo frenan. Cuando llegue a la rejilla del despacho, alumbralo con la linterna de la rejilla: mantené W hasta que se vaya chillando.', 'Mirá la cámara 10, la de los ductos, para saber cuándo viene.'],
  4: ['Raúl. Dobro anda suelto por el comedor contando fichas.', 'Si la puerta este está abierta cuando llega, no te mata: te cobra batería. Y la batería no vuelve.', 'A partir de hoy todos se mueven más rápido. Suerte, la vas a necesitar.'],
  5: ['…', 'No me llames más. Yo ya me fui a casa.'],
};
let llamadaT = 0;
function llamada(noche = 1) {
  const lineas = LLAMADAS[noche]; if (!lineas) return;
  const c = $('[data-llamada]'); let i = 0;
  const mostrar = () => { if (i >= lineas.length) return cerrar(); c.querySelector('p').textContent = lineas[i]; c.querySelector('small').textContent = `Llamada entrante · ${i + 1}/${lineas.length}`; };
  const cerrar = () => { c.hidden = true; clearInterval(t); };
  clearInterval(llamadaT);
  const t = llamadaT = setInterval(() => { if (!J || J.pausa) return; i++; mostrar(); }, 7000);
  c.hidden = false; mostrar();
  c.querySelector('[data-cortar]').onclick = cerrar;
}

// ---------------------------------------------------------------- arranque, menú, pausa
function empezar(noche) {
  son.iniciar(); son.cortarTodo();
  J = nuevaPartida(noche);
  clearInterval(llamadaT); $('[data-llamada]').hidden = true; corte = 0;
  esc.calmar(); esc.verCamara(null);
  esc.luzDespacho(true); esc.pizarra(0);
  for (const id of ['milei', 'vicky', 'trump', 'netanyahu', 'charliekirk', 'dobro', 'olcho']) esc.ubicar(id, 'oculto');
  esc.ojosRetrato(0); esc.rejilla(false, false);
  $('[data-fin]').hidden = true; $('[data-menu-principal]').hidden = true; $('[data-pausa]').hidden = true;
  document.body.classList.remove('sin-luz', 'susto', 'tablet-arriba', 'en-menu');
  const intro = $('[data-intro]');
  intro.innerHTML = `<b>00:00</b><span>Noche ${noche}${noche === 6 ? ' · pesadilla' : ''}</span>`; intro.hidden = false;
  J.pausa = true;
  const esta = J;
  setTimeout(() => { if (J !== esta) return; intro.hidden = true; J.pausa = false; son.ambiente(true); son.lluvia(true); llamada(noche); }, 2600);
}
function menu() {
  J = null; son.cortarTodo(); esc.calmar(); clearInterval(llamadaT);
  for (const id of ['milei', 'vicky', 'netanyahu', 'charliekirk', 'dobro', 'olcho']) esc.ubicar(id, 'oculto');
  esc.ubicar('trump', 'puertaDer'); esc.ojosRetrato(1); esc.despacho.puertas.der.luz.intensity = 4; esc.luzDespacho(true);
  $('[data-fin]').hidden = true; $('[data-pausa]').hidden = true; $('[data-llamada]').hidden = true;
  document.body.classList.remove('sin-luz', 'susto', 'tablet-arriba');
  document.body.classList.add('en-menu');
  const n = leerNoche();
  $('[data-continuar]').hidden = n <= 1;
  $('[data-continuar]').querySelector('small').textContent = `Noche ${n}`;
  $('[data-menu-principal]').hidden = false;
}
function pausar(v) {
  if (!J || J.fin) return;
  J.pausa = v; $('[data-pausa]').hidden = !v;
  if (v) son.cortarTodo(); else { son.ambiente(true); son.lluvia(true); }
}

// ---------------------------------------------------------------- controles
function controles() {
  // mirar a los costados con el mouse cerca de los bordes (o con las flechas)
  addEventListener('pointermove', (e) => {
    if (!J || J.tablet || e.pointerType === 'touch') return;
    const x = e.clientX / innerWidth;
    J.yawMeta = x < 0.3 ? GIRO : x > 0.7 ? -GIRO : ((0.5 - x) / 0.2) * 0.5;
  });
  addEventListener('keydown', (e) => {
    if (!J) return;
    if (e.key === 'Escape') { e.preventDefault(); return pausar(!J.pausa); }
    if (J.pausa || J.fin) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 's') { e.preventDefault(); alternarTablet(); }
    else if (k === 'q') puerta('izq');
    else if (k === 'e') puerta('der');
    else if (k === 'a' && !e.repeat) luz('izq', true);
    else if (k === 'd' && !e.repeat) luz('der', true);
    else if (k === 'w' && !e.repeat) luz('rejilla', true);
    else if (k === '0' && J.tablet) verCam('ducto');
    else if (k === 'arrowleft') J.yawMeta = GIRO;
    else if (k === 'arrowright') J.yawMeta = -GIRO;
    else if (/^[1-9]$/.test(k) && J.tablet) verCam(CAMARAS[Number(k) - 1].id);
  });
  addEventListener('keyup', (e) => {
    if (!J) return;
    const k = e.key.toLowerCase();
    if (k === 'a') luz('izq', false);
    if (k === 'd') luz('der', false);
    if (k === 'w') luz('rejilla', false);
    if (k === 'arrowleft' || k === 'arrowright') J.yawMeta = 0;
  });
  for (const lado of ['izq', 'der']) {
    $(`[data-puerta="${lado}"]`).addEventListener('click', () => puerta(lado));
    const b = $(`[data-luz="${lado}"]`);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); luz(lado, true); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => J && luz(lado, false));
    $(`[data-girar="${lado}"]`)?.addEventListener('click', () => { if (J) J.yawMeta = J.yawMeta === (lado === 'izq' ? GIRO : -GIRO) ? 0 : lado === 'izq' ? GIRO : -GIRO; });
  }
  const bR = $('[data-luz="rejilla"]');
  bR.addEventListener('pointerdown', (e) => { e.preventDefault(); luz('rejilla', true); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) bR.addEventListener(ev, () => J && luz('rejilla', false));
  $('[data-tablet]').addEventListener('click', () => J && !J.pausa && alternarTablet());
  $('[data-tablet]').addEventListener('pointerenter', (e) => { if (J && !J.pausa && e.pointerType === 'mouse' && !J.tablet) subirTablet(); });
  $('[data-bajar]').addEventListener('click', () => J && bajarTablet());
  $('[data-mapa]').innerHTML = MAPA;
  document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => verCam(b.dataset.cam)));
  $('[data-nueva]').addEventListener('click', () => empezar(1));
  $('[data-continuar]').addEventListener('click', () => empezar(leerNoche()));
  $('[data-seguir-pausa]').addEventListener('click', () => pausar(false));
  $('[data-reiniciar]').addEventListener('click', () => empezar(J?.noche || 1));
  $('[data-salir-menu]').addEventListener('click', menu);
}

// El plano del colegio (las cámaras se tocan para verlas). El despacho queda abajo, entre los dos pasillos.
const sala = (id, x, y, w, h, n) => `<g class="dp-sala"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/><text x="${x + w / 2}" y="${y + h / 2 + 4}">${n}</text><g class="dp-camb" data-cam="${id}" transform="translate(${x + w - 22},${y + 4})"><rect width="24" height="14" rx="3"/><text x="12" y="11">${CAMARAS.find((c) => c.id === id).num}</text></g></g>`;
const MAPA = `<svg viewBox="0 0 300 230" aria-label="Plano del colegio">
  ${sala('profes', 100, 6, 100, 40, 'Profes')}
  ${sala('patio', 6, 56, 88, 48, 'Patio')}
  ${sala('biblio', 6, 112, 88, 40, 'Biblio')}
  ${sala('lab', 6, 160, 70, 40, 'Lab')}
  ${sala('comedor', 206, 56, 88, 48, 'Comedor')}
  ${sala('cocina', 206, 112, 88, 34, 'Cocina')}
  ${sala('banos', 224, 154, 70, 40, 'Baños')}
  ${sala('pasOeste', 100, 56, 30, 130, '')}
  ${sala('pasEste', 170, 56, 30, 130, '')}
  <path class="dp-ducto" d="M84 200 H120"/>${sala('ducto', 6, 204, 70, 22, 'Ducto')}
  <g class="dp-yo"><rect x="122" y="190" width="56" height="34" rx="4"/><text x="150" y="211">VOS</text></g>
</svg>`;

// ---------------------------------------------------------------- ciclo
async function arrancar() {
  esc = await crearEscena($('[data-lienzo]'));
  document.body.classList.remove('cargando');
  controles();
  menu();
  const ruido = $('[data-ruido]'), gR = ruido.getContext('2d');
  const img = gR.createImageData(160, 90);
  let ultimo = performance.now();
  const cuadro = (ahora) => {
    requestAnimationFrame(cuadro);
    const dt = Math.min(0.1, (ahora - ultimo) / 1000); ultimo = ahora;
    let puertas = { izq: false, der: false }, luces = { izq: false, der: false };
    if (J) {
      paso(dt);
      if (!J.fin) {
        J.yaw += (J.yawMeta - J.yaw) * Math.min(1, dt * 4);
        esc.mirar(J.yaw);
        ubicarTodos(); revisarPuertas();
        esc.pizarra(Math.min(3, J.p.netanyahu.corriendo ? 3 : J.p.netanyahu.etapa));
        pintarHud();
      }
      puertas = J.puertas; luces = J.luces;
    } else { esc.mirar(Math.sin(ahora / 4000) * 0.35 - 0.55); }
    esc.cuadro(dt, { puertas, luces });
    // ruido de las cámaras
    corte = Math.max(0, corte - dt);
    if (J?.tablet) {
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
      gR.putImageData(img, 0, 0);
      ruido.style.opacity = corte > 0 ? 0.95 : 0.13 + Math.random() * 0.05;
    }
  };
  requestAnimationFrame(cuadro);
}
arrancar().catch((e) => { console.error(e); $('[data-cargando]').textContent = 'No se pudo cargar el juego. Recargá la página.'; });
// para las pruebas automáticas (solo con ?prueba en la dirección)
if (new URLSearchParams(location.search).has('prueba')) window.__dp = { estado: () => J, esc: () => esc, empezar, ganar: () => ganar(), perder: (id) => perder(id), verCam, subirTablet, bajarTablet, puerta, luz, apagon: () => empezarApagon() };
