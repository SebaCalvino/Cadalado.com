// La Carrera de Elidiprimio: cómo se maneja un kart. Puro (sin navegador): lo usan el juego, los bots y los tests.
// Paso fijo de 1/60 s. Estado en metros y segundos; el frente del kart es -Z (rumbo h, como los personajes).
import { BANQUINA } from './pista.js';

export const DT = 1 / 60;
export const VMAX = 31; // ~112 km/h
export const VTURBO = 40;
export const VPASTO = 12;
export const MAX_FICHAS = 10; // cada ficha sube un poquito la velocidad máxima
export const RADIO = 1.15; // para los choques entre karts
const ACEL = 17;
const FRENO = 26;
const VATRAS = 8;
const GRAVEDAD = 20;
const GRAVEDAD_PLANEO = 6.2; // con el barrilete se cae despacio
// ski (pistas de bajada): la pendiente empuja, el aire y la nieve frenan
const G_SKI = 24; // exagerada: así la bajada se siente rápida
const ROCE_SKI = 0.4;
const AIRE_SKI = 0.0016;
// la montaña del modelo es bastante plana: se suma una pendiente "de juego" para que siempre se sienta bajada
const PENDIENTE_EXTRA = 0.06;
const EMPUJE_SKI = 10; // con los bastones (acelerar) se empuja, pero solo sirve despacio
const V_EMPUJE = 17;
const VMAX_SKI = 40;
// cuánto hay que derrapar para cada nivel de mini-turbo, y cuánto dura
export const NIVELES = [0.8, 1.8, 2.9];
const TURBO_NIVEL = [0.55, 1.0, 1.5];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function crearKart(pista, lugar = 0) {
  const p = pista.largada(lugar);
  return {
    x: p.x, z: p.z, y: p.y, vy: 0,
    h: p.rumbo, // rumbo (hacia dónde mira)
    v: 0, // velocidad hacia adelante
    lat: 0, // deslizamiento de costado (derrapes y golpes)
    giro: 0, // volante (suavizado)
    s: ((p.s % pista.L) + pista.L) % pista.L,
    d: 0,
    w0: p.w,
    i: null, // muestra de pista más cercana
    cruces: 0, // veces que pasó la línea (1 = primera vuelta)
    marca: 3, // controles de la vuelta que ya pasó (0..3)
    aire: false,
    derrape: 0, // -1 izquierda, 1 derecha, 0 no
    carga: 0,
    nivel: 0,
    turbo: 0,
    trompo: 0, // vueltas por un golpe
    aturdido: 0,
    wooop: 0,
    invencible: 0,
    pasto: 0,
    golpeMuro: 0,
    truco: false,
    llego: false,
    salto: 0, // saltito al empezar a derrapar (visual)
    fichas: 0,
    planea: false, // va con el barrilete abierto
    incl: 0, // inclinación de costado por el peralte
  };
}

// Paso de física. e = { acel, freno, giro (-1..1, + es a la derecha), derrape (mantener) }.
// Devuelve una lista de cosas que pasaron (para sonidos, frases y efectos).
export function paso(k, e, pista, dt = DT) {
  const ev = [];
  const controla = k.trompo <= 0;
  const g = controla ? clamp(e.giro || 0, -1, 1) : 0;
  k.giro += (g - k.giro) * Math.min(1, dt * 10);

  // --------------------------------------------------- velocidad
  const enPasto = !k.aire && Math.abs(k.d) > k.w0 + 0.3;
  k.pasto = enPasto ? k.pasto + dt : 0;
  let vmax = VMAX * (k.potencia || 1) * (1 + 0.015 * Math.min(MAX_FICHAS, k.fichas || 0));
  if (k.turbo > 0 || k.wooop > 0) vmax = k.wooop > 0 ? VTURBO + 3 : VTURBO;
  else if (enPasto) vmax = VPASTO;
  if (k.aturdido > 0) vmax *= 0.55;
  if (pista.bajada) {
    // la pendiente a lo largo de la pista, según para dónde mira la tabla
    const pend = (pista.punto(k.s + 3).y - pista.punto(k.s - 3).y) / 6;
    const p0 = pista.punto(k.s);
    const alinea = Math.cos(angulo(k.h - p0.rumbo));
    let a = k.aire ? 0 : G_SKI * (PENDIENTE_EXTRA - pend) * alinea - ROCE_SKI * Math.sign(k.v) - AIRE_SKI * k.v * Math.abs(k.v);
    if (k.llego) a = -Math.sign(k.v) * 14; // pasó la meta: frena de costado
    else if (!controla) a -= k.v * 2;
    else if (e.freno) a -= k.v > 0.5 ? 16 : 3; // cuña
    else if (e.acel) a += EMPUJE_SKI * (1 - clamp(k.v / V_EMPUJE, 0, 1));
    if (k.turbo > 0 || k.wooop > 0) a += ACEL * 1.6;
    k.v += a * dt;
    if (k.llego && Math.abs(k.v) < 0.5) k.v = 0;
    // la meta está al borde del mapa: pasándola un poco, se clava
    if (k.llego && k.s > pista.sMeta + 14 && k.s < pista.sMeta + 300) k.v = Math.min(k.v, 0);
    vmax = k.turbo > 0 || k.wooop > 0 ? VMAX_SKI + 6 : enPasto ? VPASTO + 6 : VMAX_SKI * (1 + 0.015 * Math.min(MAX_FICHAS, k.fichas || 0));
    if (k.aturdido > 0) vmax *= 0.55;
  } else if (!controla) {
    k.v *= Math.pow(0.18, dt);
  } else if (e.acel && !e.freno) {
    const empuje = k.turbo > 0 || k.wooop > 0 ? ACEL * 2.2 : ACEL * (1 - 0.55 * clamp(k.v / vmax, 0, 1));
    k.v += empuje * dt;
  } else if (e.freno) {
    k.v -= (k.v > 0.5 ? FRENO : ACEL * 0.6) * dt;
  } else {
    k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 5 * dt); // se va frenando solo
  }
  if (k.v > vmax) k.v = Math.max(vmax, k.v - (enPasto ? 30 : pista.bajada ? 30 : 12) * dt);
  k.v = clamp(k.v, -VATRAS, pista.bajada ? VMAX_SKI + 8 : VTURBO + 3);

  // --------------------------------------------------- derrape
  if (controla && !k.aire && e.derrape && !k.derrape && Math.abs(g) > 0.25 && k.v > 11) {
    k.derrape = Math.sign(g);
    k.carga = 0;
    k.nivel = 0;
    k.salto = 0.18;
    ev.push('derrape');
  }
  if (k.derrape) {
    const adentro = Math.max(0, g * k.derrape);
    k.carga += dt * (0.75 + 0.9 * adentro);
    const nuevo = k.carga >= NIVELES[2] ? 3 : k.carga >= NIVELES[1] ? 2 : k.carga >= NIVELES[0] ? 1 : 0;
    if (nuevo > k.nivel) ev.push('nivel' + nuevo);
    k.nivel = nuevo;
    if (!e.derrape || k.v < 8 || enPasto || !controla) {
      if (k.nivel && !e.derrape && controla && !enPasto) {
        k.turbo = Math.max(k.turbo, TURBO_NIVEL[k.nivel - 1]);
        ev.push('miniturbo' + k.nivel);
      }
      k.derrape = 0;
      k.carga = 0;
      k.nivel = 0;
    }
  }
  if (k.salto > 0) k.salto -= dt;

  // --------------------------------------------------- volante
  const rapidez = clamp(Math.abs(k.v) / 9, 0, 1) * (1 - 0.3 * clamp((Math.abs(k.v) - 18) / 14, 0, 1));
  let giroRad;
  // derrapando: contravolante abre la curva, volante adentro la cierra
  if (k.derrape) giroRad = k.derrape * (0.35 + 0.85 * (g * k.derrape + 1) / 2) * clamp(k.v / 12, 0, 1);
  else giroRad = k.giro * 2.05 * rapidez * Math.sign(k.v || 1);
  if (k.aire) giroRad *= k.planea ? 0.7 : 0.35;
  if (k.trompo > 0) {
    k.h += dt * 13; // da vueltas
    k.trompo -= dt;
    if (k.trompo <= 0) ev.push('recupera');
  } else k.h -= giroRad * dt; // + a la derecha = rumbo baja (el frente es -Z)
  k.h = angulo(k.h);

  // derrapando, el kart se va de costado hacia afuera de la curva
  const latObj = k.derrape ? -k.derrape * Math.min(2.2, k.v * 0.09) : 0;
  k.lat += (latObj - k.lat) * Math.min(1, dt * (k.derrape ? 3 : 6));

  // --------------------------------------------------- moverse
  const fx = -Math.sin(k.h), fz = -Math.cos(k.h); // adelante
  const rx = Math.cos(k.h), rz = -Math.sin(k.h); // derecha
  k.x += (fx * k.v + rx * k.lat) * dt;
  k.z += (fz * k.v + rz * k.lat) * dt;

  // --------------------------------------------------- pista: muros, altura, vueltas
  const antes = k.s;
  const q = pista.proyectar(k.x, k.z, k.i);
  k.i = q.i;
  k.s = q.s;
  k.d = q.d;
  k.w0 = q.w;
  const muro = q.w + BANQUINA - 0.9;
  if (Math.abs(q.d) > muro) {
    // vuelve adentro y pierde velocidad; si venía de frente rebota un poco
    const dentro = Math.sign(q.d) * muro;
    const p = pista.punto(q.s, dentro);
    k.x = p.x;
    k.z = p.z;
    const choque = Math.abs(angulo(k.h - p.rumbo));
    if (k.golpeMuro <= 0 && Math.abs(k.v) > 8) {
      ev.push('muro');
      k.golpeMuro = 0.5;
    }
    k.v *= choque > 0.5 ? 0.55 : 0.93;
    // endereza el kart contra el muro
    k.h = angulo(k.h + angulo(p.rumbo - k.h) * Math.min(1, dt * 8));
    k.lat = 0;
  }
  if (k.golpeMuro > 0) k.golpeMuro -= dt;

  // salto en la rampa
  const sR = pista.sRampa;
  if (!k.aire && antes < sR && k.s >= sR && k.s - antes < 20 && k.v > 12) {
    k.aire = true;
    k.truco = false;
    if (pista.planeo) {
      // sale planeando con el barrilete
      k.planea = true;
      k.vy = 3.2 + k.v * 0.07;
      ev.push('planea');
    } else k.vy = 5.5 + k.v * 0.16;
    ev.push('salto');
  } else if (!k.aire && q.y < k.y - (pista.bajada ? 2.5 : 0.8)) {
    // se terminó el piso (cornisa): cae
    k.aire = true;
    k.vy = 0;
    k.truco = false;
  }
  k.incl += ((q.pe || 0) - k.incl) * Math.min(1, dt * 6);
  if (k.aire) {
    k.vy -= (k.planea ? GRAVEDAD_PLANEO : GRAVEDAD) * dt;
    k.y += k.vy * dt;
    if (e.derrape && !k.truco && k.vy < 3) k.truco = true; // pirueta en el aire: turbo al caer
    if (k.y <= q.y) {
      k.y = q.y;
      k.aire = false;
      k.planea = false;
      k.vy = 0;
      ev.push('aterriza');
      if (k.truco) {
        k.turbo = Math.max(k.turbo, 0.8);
        ev.push('truco');
      }
    }
  } else {
    // el piso: sube y baja con la loma (en la nieve va pegado: la bajada es larga y empinada)
    k.y += (q.y - k.y) * (pista.bajada ? 1 : Math.min(1, dt * 14));
  }

  // controles a lo largo de la vuelta: hay que pasar por los tres para que cuente la vuelta
  const L = pista.L;
  if (pista.bajada) {
    // una sola bajada: la largada (cruces 0 -> 1) y después la bandera a cuadros de abajo
    const sM = pista.sMeta;
    if (k.cruces === 0 && (k.s < sM * 0.5) && (antes > L - 80 || antes < 0)) { k.cruces = 1; k.marca = 0; }
    if (k.marca === 0 && k.s > sM * 0.5 && k.s < sM) k.marca = 1;
    if (k.cruces >= 1 && k.marca === 1 && antes < sM && k.s >= sM && k.s - antes < 20) {
      k.cruces += 1;
      k.marca = 2;
      ev.push('vuelta');
    }
  } else for (let c = 1; c <= 3; c++) if (k.marca === c - 1 && k.s > (L * c) / 4 && k.s < (L * c) / 4 + 60) k.marca = c;
  if (pista.bajada) { /* ya está */ } else if (antes > L - 80 && k.s < 80) {
    // cruzó la línea hacia adelante
    if (k.marca >= 3) {
      k.cruces += 1;
      k.marca = 0;
      ev.push('vuelta');
    }
  } else if (antes < 80 && k.s > L - 80) {
    // la cruzó marcha atrás: esa vuelta no cuenta
    if (k.marca === 0 && k.cruces > 0) {
      k.cruces -= 1;
      k.marca = 3;
    }
  }

  // tiempos de los efectos
  if (k.turbo > 0) k.turbo -= dt;
  if (k.aturdido > 0) k.aturdido -= dt;
  if (k.wooop > 0) k.wooop -= dt;
  if (k.invencible > 0) k.invencible -= dt;
  return ev;
}

// Cuánto avanzó en toda la carrera (para ordenar las posiciones).
export const avance = (k, L) => (k.cruces - 1) * L + k.s;

// Un golpe (tiza, resumen, medialuna): da vueltas y frena. Con el WOOOP no le pasa nada.
export function golpear(k, fuerte = 1) {
  if (k.invencible > 0 || k.wooop > 0) return false;
  k.trompo = 0.85 + 0.35 * fuerte;
  k.v *= 0.35;
  k.fichas = Math.max(0, (k.fichas || 0) - 3); // se le caen fichas
  k.planea = false;
  k.derrape = 0;
  k.carga = 0;
  k.nivel = 0;
  k.turbo = 0;
  k.invencible = k.trompo + 0.9;
  return true;
}

// Choque entre dos karts: se empujan para afuera. Devuelve true si se tocaron.
export function choque(a, b, soloA = false) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d >= RADIO * 2 || d < 1e-4 || Math.abs(a.y - b.y) > 1.5) return false;
  const nx = dx / d, nz = dz / d, mete = RADIO * 2 - d;
  const pa = soloA ? 1 : 0.5;
  a.x -= nx * mete * pa;
  a.z -= nz * mete * pa;
  if (!soloA) {
    b.x += nx * mete * 0.5;
    b.z += nz * mete * 0.5;
  }
  // un toque de costado
  const rx = Math.cos(a.h), rz = -Math.sin(a.h);
  a.lat -= (nx * rx + nz * rz) * 2.5;
  if (!soloA) {
    const bx = Math.cos(b.h), bz = -Math.sin(b.h);
    b.lat += (nx * bx + nz * bz) * 2.5;
  }
  return true;
}
