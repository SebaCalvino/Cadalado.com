// El robo del saco: los peligros y las armas, en lógica pura (sin navegador). Lo usan el juego y los tests.
//
//  · Gigantes de hielo al costado de la calle. Cuando Papá Noel se acerca levantan los brazos y marcan
//    en la calle dónde van a pegar (un círculo que se llena). Si al golpear está adentro: trompo y se le
//    caen regalos. Los "rocas" en vez de pegar tiran una roca de hielo que queda en la calle un rato.
//  · El gran gigante del glaciar cruza la calle de lado a lado: hay que pasar entre sus pies.
//  · Bolas de nieve: Papá Noel las tira para adelante. Si le pegan a Elidiprimio lo aturden y se le
//    caen tres regalos de golpe; también rompen las bolsas de carbón y las rocas.
import { cualAtajo } from './ruta.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let nId = 0;

export const R_GOLPE = 3.8; // radio del golpe de un gigante
export const R_ROCA = 1.7; // radio de una roca de hielo en la calle
export const R_PIE = 2.5; // radio de un pie del gran gigante
export const R_PISOTON = 4.6; // la onda cuando apoya un pie
export const V_BOLA = 58; // qué tan rápido va una bola de nieve (además de la velocidad del trineo)
export const MAX_BOLAS = 3;
export const MAX_ATAQUES = 6; // cuántas veces ataca cada gigante como mucho

// dónde va cada gigante: camino (-1 la ruta, j el atajo j), s en ese camino, de qué lado y qué hace
export function crearGigantes(rec) {
  const [, a1, a2] = rec.actos;
  const [t1, t2] = rec.atajos;
  const fin = rec.sMeta;
  // se asoman entre las casas: en cada lugar queda un hueco (un patio) para que se los vea
  const lista = [
    // Main Street
    { cam: -1, s: 190, lado: 1, tipo: 'golpe' },
    { cam: -1, s: t1.sA + 95, lado: -1, tipo: 'roca' },
    { cam: -1, s: t1.sA + 200, lado: 1, tipo: 'golpe' },
    { cam: 0, s: 105, lado: -1, tipo: 'golpe' },
    // Frozen Square
    { cam: -1, s: a1 + 45, lado: 1, tipo: 'golpe' },
    { cam: -1, s: a1 + 120, lado: -1, tipo: 'roca' },
    { cam: -1, s: t2.sA + 55, lado: 1, tipo: 'golpe' },
    { cam: -1, s: t2.sA + 125, lado: -1, tipo: 'golpe' },
    { cam: -1, s: t2.sA + 195, lado: 1, tipo: 'roca' },
    { cam: 1, s: 65, lado: -1, tipo: 'roca' },
    { cam: 1, s: 140, lado: 1, tipo: 'golpe' },
    { cam: -1, s: a2 - 30, lado: -1, tipo: 'golpe' },
    // Castle Hill
    { cam: -1, s: a2 + 60, lado: 1, tipo: 'roca' },
    { cam: -1, s: a2 + 125, lado: -1, tipo: 'golpe' },
    { cam: -1, s: fin - 110, lado: 1, tipo: 'golpe' },
    { cam: -1, s: fin - 55, lado: -1, tipo: 'roca' },
  ];
  // Los puestos son fijos. El render reutiliza su modelo al reiniciar la carrera.
  return lista.map((g, i) => ({ id: 'gigante-' + i, ...g, estado: 'duerme', t: 0, espera: 0, objetivo: null, golpes: 0 }));
}

// el gran gigante del glaciar: cruza la calle en este punto de la ruta
export const sGranGigante = (rec) => rec.actos[2] + 190;

// el camino en el que está una distancia corrida, y la distancia dentro de ese camino
export function enCamino(rec, s) {
  const j = cualAtajo(s);
  return j < 0 ? { cam: -1, s } : { cam: j, s: s - rec.atajos[j].off };
}
const corrida = (rec, cam, s) => (cam < 0 ? s : s + rec.atajos[cam].off);
export const puntoGigante = (rec, g) => {
  const c = g.cam < 0 ? rec.ruta : rec.atajos[g.cam].c;
  const w = c.punto(g.s).w;
  return c.punto(g.s, g.lado * (w + 9.5)); // en el patio entre las casas, pegado a la vereda
};

// Avanza un gigante. k: el trineo (en coordenadas del recorrido), dif: la dificultad.
// Devuelve eventos: { tipo: 'alza' } empieza a avisar, { tipo: 'golpe', x, z, pega } pegó (pega: si le
// dio al trineo), { tipo: 'tira', roca } tiró una roca.
export function moverGigante(g, k, rec, dif, dt, inmune = false) {
  const ev = [];
  g.t += dt;
  const yo = enCamino(rec, k.s);
  const cerca = yo.cam === g.cam && yo.s > g.s - 85 && yo.s < g.s + 14;
  if (g.estado === 'duerme' || g.estado === 'descansa') {
    if (g.estado === 'descansa' && g.t >= g.espera) { g.estado = 'duerme'; g.t = 0; }
    if (g.estado === 'duerme' && cerca && g.golpes < MAX_ATAQUES) {
      // apunta adelante del trineo, donde va a estar cuando baje los brazos
      const c = g.cam < 0 ? rec.ruta : rec.atajos[g.cam].c;
      const sObj = clamp(yo.s + Math.max(6, k.v) * dif.aviso * 0.92, 0, c.L);
      const w = c.punto(sObj).w;
      const dObj = clamp(k.d * 0.7, -(w - 2.5), w - 2.5);
      const p = c.punto(sObj, dObj);
      g.objetivo = { s: corrida(rec, g.cam, sObj), d: dObj, x: p.x, z: p.z };
      g.estado = 'alza';
      g.t = 0;
      ev.push({ tipo: 'alza' });
    }
  } else if (g.estado === 'alza' && g.t >= dif.aviso) {
    g.golpes++;
    g.t = 0;
    const o = g.objetivo;
    if (g.tipo === 'golpe') {
      g.estado = 'pinchos';
      ev.push({ tipo: 'golpe', x: o.x, z: o.z, pega: !inmune && !k.vuela && Math.hypot(k.x - o.x, k.z - o.z) < R_GOLPE });
    } else {
      g.estado = 'descansa';
      g.espera = 2.4;
      const desde = puntoGigante(rec, g);
      ev.push({ tipo: 'tira', roca: { id: ++nId, x0: desde.x, z0: desde.z, x: o.x, z: o.z, s: o.s, d: o.d, t: 0, vuelo: 1.05, suelo: false, vida: 9, r: R_ROCA } });
    }
  } else if (g.estado === 'pinchos') {
    // los pinchos de hielo quedan un segundo: entrar ahí también pega
    if (g.t >= 1) { g.estado = 'descansa'; g.t = 0; g.espera = 2.2; }
  }
  return ev;
}

// ¿El trineo se metió en los pinchos de un gigante que acaba de pegar?
export function tocaPinchos(g, k) {
  return g.estado === 'pinchos' && g.t > 0.05 && !k.vuela && Math.hypot(k.x - g.objetivo.x, k.z - g.objetivo.z) < R_GOLPE * 0.85;
}

// Avanza una roca de hielo: vuela en arco y queda en la calle. Devuelve 'cae' al apoyarse.
export function moverRoca(r, dt) {
  r.t += dt;
  if (!r.suelo && r.t >= r.vuelo) { r.suelo = true; return 'cae'; }
  if (r.suelo) r.vida -= dt;
  return null;
}
export function dondeRoca(r) {
  if (r.suelo) return { x: r.x, y: 0, z: r.z };
  const u = Math.min(1, r.t / r.vuelo);
  return { x: r.x0 + (r.x - r.x0) * u, y: 9 * (1 - u) + Math.sin(u * Math.PI) * 10, z: r.z0 + (r.z - r.z0) * u };
}
export const tocaRoca = (r, k) => r.suelo && r.vida > 0 && !k.vuela && Math.hypot(k.x - r.x, k.z - r.z) < r.r + 1.1;

// ------------------------------------------------------------------ el gran gigante
// Camina de un lado al otro de la calle. Cada pie: d (corrido de la calle), alto (0 apoyado) y si
// acaba de apoyar en este paso.
export const PERIODO_GRAN = 8; // segundos para ir y volver
const PASO_GRAN = 0.9; // cada cuánto apoya un pie
export function piesGranGigante(t, w) {
  const amp = w + 4;
  const centro = Math.sin((t / PERIODO_GRAN) * Math.PI * 2) * amp;
  const pies = [];
  for (const [i, lado] of [[0, -1], [1, 1]]) {
    // cada pie da un paso cada 2 PASO_GRAN, alternados
    const fase = ((t / PASO_GRAN + i) % 2) / 2; // 0..1: en la primera mitad está en el aire
    const enAire = fase < 0.5;
    const alto = enAire ? Math.sin(fase * 2 * Math.PI) * 4 : 0;
    pies.push({ d: centro + lado * 3, alto, apoyado: !enAire });
  }
  return { centro, pies };
}
// eventos del gran gigante entre t0 y t1: los pisotones
export function pisotones(t0, t1) {
  const out = [];
  for (let n = Math.ceil(t0 / PASO_GRAN); n * PASO_GRAN <= t1; n++) if (n * PASO_GRAN > t0) out.push(n % 2); // qué pie apoyó
  return out;
}

// ------------------------------------------------------------------ bolas de nieve
export function lanzarBola(k, rec) {
  return { id: ++nId, s: k.s + 1.5, d: k.d || 0, v: Math.max(0, k.v) + V_BOLA, vida: 1.7, h: 1.4 };
}
// avanza la bola (por el mismo camino del trineo) y la va llevando hacia Elidiprimio si está adelante
export function moverBola(b, rec, L, dt) {
  b.vida -= dt;
  b.s += b.v * dt;
  if (cualAtajo(b.s) < 0 && L && !L.escapo) {
    const adelante = L.s - b.s;
    if (adelante > 0 && adelante < 90) b.d += clamp(L.d - b.d, -9 * dt, 9 * dt);
  }
  const c = rec.punto(b.s);
  b.d = clamp(b.d, -(c.w - 0.8), c.w - 0.8);
  return b.vida > 0;
}
export const dondeBola = (b, rec) => { const p = rec.punto(b.s, b.d); return { x: p.x, y: b.h, z: p.z }; };
export function bolaPegaLadron(b, L) {
  return cualAtajo(b.s) < 0 && !L.escapo && Math.abs(b.s - L.s) < 2.4 && Math.abs(b.d - L.d) < 2.2;
}
// Una bola de nieve que pasa al lado de un gigante que está avisando le pega en la cara: el ataque se
// corta y el gigante queda un rato tambaleándose.
export function bolaPegaGigante(b, g, rec) {
  if (g.estado !== 'alza') return false;
  const e = enCamino(rec, b.s);
  return e.cam === g.cam && Math.abs(e.s - g.s) < 7;
}
export function aturdirGigante(g) {
  g.estado = 'descansa';
  g.t = 0;
  g.espera = 2.8;
  g.golpes++;
}
export function bolaPegaCosa(b, rec, x, z, r = 1.6) {
  const p = dondeBola(b, rec);
  return Math.hypot(p.x - x, p.z - z) < r + 0.6;
}
