// El mundo de Ferchus City 6: lo comparten el servidor (peatones, policía, misiones) y el cliente (dibujo,
// física de autos y personajes). Todo sale de una semilla fija, así cada navegador arma la misma ciudad.
// Ejes: x hacia el este, z hacia el sur. Metros.

export const PASO = 80;          // de una manzana a la siguiente
export const MEDIA = 32;          // media manzana (con vereda)
export const VEREDA = 4;          // ancho de la vereda
export const CALLE = 16;          // ancho de la calle (dos carriles y estacionamiento)
export const CENTROS = [-160, -80, 0, 80, 160];
export const CALLES = [-200, -120, -40, 40, 120, 200];
export const LIMITE = 236;
export const COSTA = 214;          // al sur de la avenida costanera empieza la arena
export const CARRIL = 3.4;         // distancia del eje de la calle al centro del carril
export const ESTACIONAR = 6.4;     // distancia del eje al auto estacionado

export function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Barrios por manzana: filas de norte a sur, columnas de oeste a este.
export const BARRIOS = [
  ['casas', 'parque', 'parque', 'cancha', 'industria'],
  ['casas', 'torres', 'edificios', 'torres', 'industria'],
  ['casas', 'comercio', 'plaza', 'comercio', 'industria'],
  ['casas', 'comercio', 'torres', 'edificios', 'industria'],
  ['casas', 'edificios', 'comercio', 'edificios', 'industria'],
];
export const barrioEn = (x, z) => {
  const bx = Math.round((x + 160) / PASO), bz = Math.round((z + 160) / PASO);
  if (bx < 0 || bz < 0 || bx > 4 || bz > 4) return z > COSTA - 6 ? 'playa' : 'borde';
  return BARRIOS[bz][bx];
};

// ------------------------------------------------------------------ tiendas y gente que las atiende
// frente: hacia dónde mira la vidriera (n: -z, s: +z, e: +x, o: -x)
export const TIENDAS = [
  { id: 'armeria', nombre: 'Armería Big Jeff', npc: 'bigjeff', color: '#d6453d', manzana: [1, 2], lote: [-1, 1], frente: 'o' },
  { id: 'farmacia', nombre: 'Farmacia Paloma', npc: 'paloma', color: '#3fb27f', manzana: [3, 2], lote: [1, -1], frente: 'e' },
  { id: 'pizzeria', nombre: 'Pizzería Batata', npc: 'batata', color: '#f0a33c', manzana: [1, 3], lote: [1, 1], frente: 's' },
  { id: 'taller', nombre: 'Taller Volcho', npc: 'volcho', color: '#4f8fd6', manzana: [2, 4], lote: [-1, -1], frente: 'n', auto: true },
  { id: 'concesionaria', nombre: 'Autos Trump', npc: 'trump', color: '#e8c04a', manzana: [3, 2], lote: [1, 1], frente: 'e', auto: true },
  { id: 'bar', nombre: 'Bar El Olcho', npc: 'olcho', color: '#a05ad6', manzana: [2, 4], lote: [1, -1], frente: 'n' },
];

// Quienes dan misiones (parados en la vereda, con un círculo amarillo en el piso)
export const DADORES = [
  { id: 'delivery', npc: 'batata', x: -74, z: 109.8 },
  { id: 'taxi', npc: 'milei', x: 20, z: 29.8 },
  { id: 'carrera', npc: 'ferchus', x: 109.8, z: -30 },
  { id: 'ajuste', npc: 'glinsky', x: -109.8, z: -60 },
  { id: 'robado', npc: 'volcho', x: 20, z: 130.2 },
  { id: 'escape', npc: 'netanyahu', x: 130.2, z: 70 },
  { id: 'caos', npc: 'mati', x: -20, z: -29.8 },
  { id: 'pelea', npc: 'olcho', x: 150, z: -109.8 },
];

export const PLAZA = { x: 0, z: 0 };
export const APARECER = [{ x: 0, z: 22 }, { x: -22, z: 0 }, { x: 22, z: 0 }, { x: 0, z: -22 }, { x: 14, z: 14 }, { x: -14, z: 14 }, { x: 14, z: -14 }, { x: -14, z: -14 }];

// ------------------------------------------------------------------ construcción determinista
const R = azar(20261203);
export const EDIFICIOS = [];   // { x, z, w, d, h, tipo, color, piso, semilla, tienda?, frente? }
export const CAJAS = [];       // colisiones: { x, z, w, d, h, y? }
export const DECO = [];        // { tipo, x, z, r?, s? }  (solo dibujo; algunos también suman caja)
export const RAMPAS = [];      // { x, z, w, d, alto, dir }  dir: 'n' | 's' | 'e' | 'o' (hacia donde sube)
export const AGUA = [];        // lagos: { x, z, w, d }
export const ZONAS = [];       // pisos especiales: { x, z, w, d, y, tipo }

const caja = (x, z, w, d, h, extra = {}) => { const c = { x, z, w, d, h, ...extra }; CAJAS.push(c); return c; };
const FRENTE = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] };

function edificio(e) {
  EDIFICIOS.push(e);
  if (e.tienda) {
    // vidriera abierta: el local ocupa el fondo, el frente queda libre para entrar
    const [fx, fz] = FRENTE[e.frente], hondo = 8;
    const largo = fx ? e.w : e.d, ancho = fx ? e.d : e.w;
    // caja del fondo
    const cx = e.x - fx * hondo / 2, cz = e.z - fz * hondo / 2;
    caja(cx, cz, fx ? e.w - hondo : e.w, fz ? e.d - hondo : e.d, e.h, { edificio: e });
    // paredes laterales del local
    const px = e.x + fx * (largo / 2 - hondo / 2), pz = e.z + fz * (largo / 2 - hondo / 2);
    for (const s of [-1, 1]) {
      if (fx) caja(px, e.z + s * (ancho / 2 - .4), hondo, .8, e.h, { edificio: e });
      else caja(e.x + s * (ancho / 2 - .4), pz, .8, hondo, e.h, { edificio: e });
    }
    // mostrador (bajo: no tapa los tiros)
    const mx = e.x + fx * (largo / 2 - hondo + 2.2), mz = e.z + fz * (largo / 2 - hondo + 2.2);
    if (!e.tienda.auto) caja(mx, mz, fx ? 1.1 : ancho - 6, fz ? 1.1 : ancho - 6, 1.1);
    // donde se para el cliente y donde atiende el NPC
    e.tienda.puerta = { x: e.x + fx * (largo / 2 - 3), z: e.z + fz * (largo / 2 - 3) };
    e.tienda.npcPos = { x: e.x + fx * (largo / 2 - hondo + .9), z: e.z + fz * (largo / 2 - hondo + .9), yaw: Math.atan2(fx, fz) };
    if (e.tienda.auto) e.tienda.npcPos = { x: e.x + fx * (largo / 2 - hondo + .9) + (fx ? 0 : ancho / 2 - 3), z: e.z + fz * (largo / 2 - hondo + .9) + (fz ? 0 : ancho / 2 - 3), yaw: Math.atan2(fx, fz) };
  } else caja(e.x, e.z, e.w, e.d, e.h, { edificio: e });
}

const COLORES = ['#e9a38f', '#a9c3e3', '#c9b2dd', '#f1cd83', '#86c3b5', '#e9bccc', '#d9d0c1', '#b9c98e', '#f0b27a', '#9fb4c7'];
const lindero = (cx, cz) => {
  // árboles y faroles en la vereda, alrededor de la manzana
  for (const s of [-1, 1]) for (let t = -24; t <= 24; t += 12) {
    const lado = MEDIA - 1.3;
    DECO.push({ tipo: (t / 12) % 2 ? 'farol' : 'arbol', x: cx + t, z: cz + s * lado, r: s > 0 ? 0 : Math.PI });
    DECO.push({ tipo: (t / 12) % 2 ? 'farol' : 'arbol', x: cx + s * lado, z: cz + t, r: s > 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) DECO.push({ tipo: 'semaforo', x: cx + sx * (MEDIA - .6), z: cz + sz * (MEDIA - .6), r: Math.atan2(sx, sz) });
};

for (let bz = 0; bz < 5; bz++) for (let bx = 0; bx < 5; bx++) {
  const cx = CENTROS[bx], cz = CENTROS[bz], tipo = BARRIOS[bz][bx];
  const semilla = (bx * 7 + bz * 13 + 1) * 977;
  if (tipo !== 'parque' && tipo !== 'plaza') lindero(cx, cz);
  if (tipo === 'torres') {
    const doble = R() < .5;
    if (doble) for (const s of [-1, 1]) edificio({ x: cx + s * 13, z: cz, w: 22, d: 46, h: 46 + Math.floor(R() * 40), tipo: 'torre', color: COLORES[Math.floor(R() * 10)], semilla: semilla + s });
    else edificio({ x: cx, z: cz, w: 40, d: 40, h: 70 + Math.floor(R() * 35), tipo: 'torre', color: COLORES[Math.floor(R() * 10)], semilla });
    DECO.push({ tipo: 'banco', x: cx + 22, z: cz + 25, r: 0 }, { tipo: 'banco', x: cx - 22, z: cz - 25, r: Math.PI });
  } else if (tipo === 'edificios' || tipo === 'comercio') {
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const t = TIENDAS.find((t) => t.manzana[0] === bx && t.manzana[1] === bz && t.lote[0] === i && t.lote[1] === j);
      const e = { x: cx + i * 14.5, z: cz + j * 14.5, w: 25, d: 25, h: tipo === 'comercio' ? 10 + Math.floor(R() * 14) : 16 + Math.floor(R() * 24), tipo: tipo === 'comercio' ? 'local' : 'edificio', color: COLORES[Math.floor(R() * 10)], semilla: semilla + i * 3 + j };
      if (t) { e.tienda = t; e.frente = t.frente; e.tipo = 'tienda'; e.h = Math.max(e.h, 12); t.edificio = e; }
      else if (tipo === 'comercio') e.frente = R() < .5 ? (j > 0 ? 's' : 'n') : (i > 0 ? 'e' : 'o');
      edificio(e);
    }
    // callejón en cruz con tachos y cajas
    DECO.push({ tipo: 'contenedor', x: cx + 1, z: cz - 8, r: Math.PI / 2 }, { tipo: 'tacho', x: cx - 1, z: cz + 6 }, { tipo: 'cajas', x: cx + 7, z: cz + 1 });
    caja(cx + 1, cz - 8, 1.6, 3.2, 1.6);
  } else if (tipo === 'casas') {
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      if (!i && !j) { DECO.push({ tipo: 'pileta', x: cx, z: cz }); AGUA.push({ x: cx, z: cz, w: 9, d: 6, pileta: true }); caja(cx, cz, 9.6, 6.6, .5); continue; }
      const w = 11 + Math.floor(R() * 3), d = 10 + Math.floor(R() * 3);
      edificio({ x: cx + i * 18, z: cz + j * 18, w, d, h: 5 + Math.floor(R() * 4), tipo: 'casa', color: COLORES[Math.floor(R() * 10)], techo: ['#b04a3a', '#5a5f6e', '#3f6b52', '#7a4d2f'][Math.floor(R() * 4)], semilla: semilla + i * 5 + j });
      if (R() < .55) DECO.push({ tipo: 'arbol', x: cx + i * 18 + (R() < .5 ? -1 : 1) * 7.5, z: cz + j * 18 + 6.5, s: .8 + R() * .4 });
    }
  } else if (tipo === 'industria') {
    for (const j of [-1, 1]) edificio({ x: cx + 4, z: cz + j * 15, w: 44, d: 22, h: 11 + Math.floor(R() * 5), tipo: 'galpon', color: ['#8d9aa4', '#b48a5a', '#7f8d76', '#a07070'][Math.floor(R() * 4)], semilla: semilla + j });
    // contenedores apilados contra la vereda oeste
    for (let k = 0; k < 4; k++) {
      const z = cz - 18 + k * 12, alto = R() < .5 ? 2 : 1;
      DECO.push({ tipo: 'container', x: cx - 24, z, alto, color: ['#c0392b', '#2471a3', '#d68910', '#1e8449', '#6c3483'][Math.floor(R() * 5)], r: 0 });
      caja(cx - 24, z, 3, 7.5, 2.7 * alto);
    }
  } else if (tipo === 'parque') {
    ZONAS.push({ x: cx, z: cz, w: 64, d: 64, y: .2, tipo: 'pasto' });
    if (bx === 2) { AGUA.push({ x: cx - 4, z: cz + 2, w: 30, d: 20 }); caja(cx - 4, cz + 2, 30, 20, .4, { agua: true }); DECO.push({ tipo: 'muelle', x: cx - 4, z: cz + 13.5 }); }
    for (let k = 0; k < 22; k++) {
      const x = cx + (R() - .5) * 56, z = cz + (R() - .5) * 56;
      if (bx === 2 && Math.abs(x - (cx - 4)) < 19 && Math.abs(z - (cz + 2)) < 14) continue;
      if (Math.abs(x - cx) < 3 || Math.abs(z - cz) < 3) continue; // senderos
      DECO.push({ tipo: R() < .25 ? 'pino' : 'arbol', x, z, s: .8 + R() * .7 });
      caja(x, z, 1, 1, 4);
    }
    for (const s of [-1, 1]) DECO.push({ tipo: 'banco', x: cx + s * 6, z: cz - 3, r: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
    if (bx === 1) RAMPAS.push({ x: cx + 18, z: cz - 18, w: 6, d: 12, alto: 2.4, dir: 'n' });
  } else if (tipo === 'cancha') {
    ZONAS.push({ x: cx, z: cz, w: 44, d: 30, y: .2, tipo: 'cancha' });
    for (const s of [-1, 1]) { DECO.push({ tipo: 'tribuna', x: cx, z: cz + s * 21, r: s > 0 ? 0 : Math.PI }); caja(cx, cz + s * 21, 40, 5, 3.5); }
    for (const s of [-1, 1]) DECO.push({ tipo: 'arco', x: cx + s * 21, z: cz, r: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  } else if (tipo === 'plaza') {
    ZONAS.push({ x: cx, z: cz, w: 64, d: 64, y: .3, tipo: 'plaza' });
    DECO.push({ tipo: 'fuente', x: cx, z: cz }); caja(cx, cz, 9, 9, 1.2, { fuente: true });
    DECO.push({ tipo: 'estatua', x: cx, z: cz });
    for (const [x, z] of [[-18, -18], [18, -18], [18, 18], [-18, 18]]) { DECO.push({ tipo: 'arbol', x: cx + x, z: cz + z, s: 1.4 }); caja(cx + x, cz + z, 1.2, 1.2, 4); }
    for (const [x, z, r] of [[-8, -14, 0], [8, -14, 0], [-8, 14, Math.PI], [8, 14, Math.PI], [-14, -8, Math.PI / 2], [-14, 8, Math.PI / 2], [14, -8, -Math.PI / 2], [14, 8, -Math.PI / 2]]) DECO.push({ tipo: 'banco', x: cx + x, z: cz + z, r });
    DECO.push({ tipo: 'kiosco', x: cx + 24, z: cz - 24, r: Math.PI / 4 }); caja(cx + 24, cz - 24, 3.4, 3.4, 3);
    for (const [x, z] of [[-27, -27], [27, 27], [-27, 27]]) DECO.push({ tipo: 'farol', x: cx + x, z: cz + z });
  }
}

// Avenida costanera: playa con palmeras, muelle y rampa al mar.
ZONAS.push({ x: 0, z: (COSTA + LIMITE + 4) / 2, w: 2 * LIMITE + 8, d: LIMITE + 4 - COSTA, y: .1, tipo: 'arena' });
for (let x = -220; x <= 220; x += 14) {
  if (Math.abs(x - 60) < 10) continue;
  DECO.push({ tipo: 'palmera', x: x + (R() - .5) * 4, z: COSTA + 4 + R() * 6, s: .9 + R() * .5 });
}
for (let x = -200; x <= 200; x += 40) DECO.push({ tipo: 'sombrilla', x: x + 12, z: COSTA + 15, color: ['#ec589e', '#c8f449', '#51cbd2', '#ffc76e'][Math.abs(x / 40) % 4] });
DECO.push({ tipo: 'muelle', x: 60, z: LIMITE - 4, largo: true });
RAMPAS.push({ x: -150, z: COSTA + 12, w: 7, d: 14, alto: 3, dir: 'o' });
// rampas de la zona industrial y del borde
RAMPAS.push({ x: 160 + 4, z: -1, w: 8, d: 14, alto: 3.2, dir: 'e' });
RAMPAS.push({ x: 200, z: -160 + 20, w: 7, d: 12, alto: 2.6, dir: 'n' });
for (const rp of RAMPAS) ZONAS.push({ x: rp.x, z: rp.z, w: rp.w, d: rp.d, y: 0, tipo: 'rampa', rampa: rp });

// Bordes: muro bajo al norte, este y oeste; el mar al sur.
for (const [x, z, w, d] of [[0, -LIMITE - 1, 2 * LIMITE + 4, 2], [-LIMITE - 1, 0, 2, 2 * LIMITE + 4], [LIMITE + 1, 0, 2, 2 * LIMITE + 4], [0, LIMITE + 1, 2 * LIMITE + 4, 2]]) caja(x, z, w, d, 1.4, { borde: true });
for (let t = -220; t <= 220; t += 16) for (const [x, z] of [[t, -224], [-224, t], [224, t]]) {
  if (Math.abs(x) > 230 || Math.abs(z) > 230) continue;
  DECO.push({ tipo: R() < .4 ? 'pino' : 'arbol', x: x + (R() - .5) * 6, z: z + (R() - .5) * 6, s: 1 + R() * .6 });
}

// Postes y árboles de las veredas también chocan (chiquitos).
for (const d of DECO) if (d.tipo === 'arbol' || d.tipo === 'palmera' || d.tipo === 'pino') { if (!CAJAS.some((c) => c.x === d.x && c.z === d.z)) caja(d.x, d.z, .8, .8, 4, { poste: true }); }
  else if (d.tipo === 'farol' || d.tipo === 'semaforo') caja(d.x, d.z, .35, .35, 4, { poste: true });

// ------------------------------------------------------------------ grilla para consultas rápidas
const CELDA = 16, grilla = new Map();
const clave = (i, j) => i * 4096 + j;
for (const c of CAJAS) {
  const i0 = Math.floor((c.x - c.w / 2) / CELDA), i1 = Math.floor((c.x + c.w / 2) / CELDA);
  const j0 = Math.floor((c.z - c.d / 2) / CELDA), j1 = Math.floor((c.z + c.d / 2) / CELDA);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const k = clave(i, j);
    if (!grilla.has(k)) grilla.set(k, []);
    grilla.get(k).push(c);
  }
}
const VACIO = [];
export function cajasCerca(x, z) { return grilla.get(clave(Math.floor(x / CELDA), Math.floor(z / CELDA))) || VACIO; }

// ¿Hay lugar para un círculo de radio r? (los autos usan r más grande)
export function libre(x, z, r = .45, alto = 0) {
  if (Math.abs(x) > LIMITE - r || Math.abs(z) > LIMITE - r) return false;
  const i0 = Math.floor((x - r) / CELDA), i1 = Math.floor((x + r) / CELDA), j0 = Math.floor((z - r) / CELDA), j1 = Math.floor((z + r) / CELDA);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const lista = grilla.get(clave(i, j));
    if (lista) for (const c of lista) {
      if (alto && c.h + (c.y || 0) < alto) continue; // lo bajito se salta (en el aire)
      if (Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r) return false;
    }
  }
  return true;
}

// Mueve con subpasos: nunca atraviesa paredes y se desliza por los bordes. Devuelve si chocó.
export function mover(p, dx, dz, r = .45, alto = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .25));
  let choco = false;
  for (let i = 0; i < n; i++) {
    if (libre(p.x + dx / n, p.z, r, alto)) p.x += dx / n; else choco = true;
    if (libre(p.x, p.z + dz / n, r, alto)) p.z += dz / n; else choco = true;
  }
  return choco;
}

// Distancia hasta la primera pared en esa dirección (para tiros, cámara y vista de la policía).
// altura: lo que mide menos que eso no tapa (mostradores, bancos, el agua del lago).
export function distanciaRayo(ox, oz, dx, dz, max = 80, altura = 1.2) {
  const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
  let hit = max;
  const vistas = new Set();
  const pasos = Math.ceil(max / (CELDA / 2));
  for (let s = 0; s <= pasos; s++) {
    const t = Math.min(max, s * CELDA / 2);
    if (t > hit + CELDA) break;
    const px = ox + dx * t, pz = oz + dz * t;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const lista = grilla.get(clave(Math.floor(px / CELDA) + di, Math.floor(pz / CELDA) + dj));
      if (!lista) continue;
      for (const c of lista) {
        if (vistas.has(c)) continue;
        vistas.add(c);
        if (c.h + (c.y || 0) < altura || c.poste) continue;
        let near = 0, far = max;
        for (const [o, d, cc, w] of [[ox, dx, c.x, c.w], [oz, dz, c.z, c.d]]) {
          if (Math.abs(d) < 1e-8) { if (Math.abs(o - cc) > w / 2) far = -1; continue; }
          const a = (cc - w / 2 - o) / d, b = (cc + w / 2 - o) / d;
          near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
        }
        if (far >= near && near < hit) hit = Math.max(0, near);
      }
    }
  }
  return Math.min(hit, max);
}
export const seVen = (a, b, altura = 1.2) => {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  return d < .5 || distanciaRayo(a.x, a.z, b.x - a.x, b.z - a.z, d, altura) >= d - .5;
};

// Altura del piso: calle 0, veredas y manzanas un poco más alto, rampas, playa y plaza.
export function alturaSuelo(x, z) {
  for (const zn of ZONAS) {
    if (zn.tipo !== 'rampa') continue;
    if (Math.abs(x - zn.x) <= zn.w / 2 && Math.abs(z - zn.z) <= zn.d / 2) {
      const rp = zn.rampa;
      const t = rp.dir === 'n' ? (zn.z + zn.d / 2 - z) / zn.d : rp.dir === 's' ? (z - (zn.z - zn.d / 2)) / zn.d : rp.dir === 'e' ? (x - (zn.x - zn.w / 2)) / zn.w : (zn.x + zn.w / 2 - x) / zn.w;
      return .15 + Math.max(0, Math.min(1, t)) * rp.alto;
    }
  }
  if (z > COSTA) return .1;
  const bx = Math.round((x + 160) / PASO), bz = Math.round((z + 160) / PASO);
  if (bx >= 0 && bz >= 0 && bx <= 4 && bz <= 4) {
    const cx = CENTROS[bx], cz = CENTROS[bz];
    if (Math.abs(x - cx) <= MEDIA && Math.abs(z - cz) <= MEDIA) {
      const t = BARRIOS[bz][bx];
      if (t === 'plaza' && Math.abs(x - cx) <= MEDIA - VEREDA && Math.abs(z - cz) <= MEDIA - VEREDA) return .3;
      return .15;
    }
  }
  if (Math.abs(x) > 208 || z < -208) return .15;
  return 0;
}
export const enCalle = (x, z) => alturaSuelo(x, z) === 0;

// Rampa debajo (para dar impulso al salir): devuelve la rampa y cuánto se subió en ella
export function rampaEn(x, z) {
  for (const rp of RAMPAS) if (Math.abs(x - rp.x) <= rp.w / 2 && Math.abs(z - rp.z) <= rp.d / 2) return rp;
  return null;
}

// ------------------------------------------------------------------ veredas: el grafo por el que caminan los peatones
// Nodos: esquinas de cada manzana (sobre la vereda). Aristas: el contorno y las sendas peatonales.
export const NODOS = [];
const idNodo = new Map();
const nodo = (x, z) => {
  const k = x + ',' + z;
  if (!idNodo.has(k)) { idNodo.set(k, NODOS.length); NODOS.push({ id: NODOS.length, x, z, vecinos: [] }); }
  return idNodo.get(k);
};
const unir = (a, b) => { if (!NODOS[a].vecinos.includes(b)) NODOS[a].vecinos.push(b); if (!NODOS[b].vecinos.includes(a)) NODOS[b].vecinos.push(a); };
const V = MEDIA - 2.2; // centro de la vereda
for (const cx of CENTROS) for (const cz of CENTROS) {
  const esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => nodo(cx + sx * V, cz + sz * V));
  const medio = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([sx, sz]) => nodo(cx + sx * V, cz + sz * V));
  for (let k = 0; k < 4; k++) { unir(esq[k], medio[k]); unir(medio[k], esq[(k + 1) % 4]); }
}
// sendas peatonales: de la esquina de una manzana a la de enfrente
for (const cx of CENTROS) for (const cz of CENTROS) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
  const a = idNodo.get((cx + sx * V) + ',' + (cz + sz * V));
  const ex = idNodo.get((cx + sx * V + sx * (PASO - 2 * V)) + ',' + (cz + sz * V));
  const ez = idNodo.get((cx + sx * V) + ',' + (cz + sz * V + sz * (PASO - 2 * V)));
  if (ex != null) unir(a, ex);
  if (ez != null) unir(a, ez);
}
// la plaza: caminos interiores hasta la fuente
{
  const c = nodo(0, -8), c2 = nodo(0, 8), c3 = nodo(-8, 0), c4 = nodo(8, 0);
  for (const [a, b] of [[c, c4], [c4, c2], [c2, c3], [c3, c]]) unir(a, b);
  unir(c, idNodo.get('0,' + -V)); unir(c2, idNodo.get('0,' + V)); unir(c3, idNodo.get(-V + ',0')); unir(c4, idNodo.get(V + ',0'));
}
export const nodoCercano = (x, z) => {
  let mejor = 0, d = Infinity;
  for (const n of NODOS) { const e = Math.hypot(n.x - x, n.z - z); if (e < d) { d = e; mejor = n.id; } }
  return mejor;
};

// ------------------------------------------------------------------ autos compartidos (estacionados al costado)
export const TIPOS_AUTO = ['sedan', 'taxi', 'deportivo', 'camioneta', 'kart', 'sedan', 'deportivo', 'kart', 'camioneta', 'sedan', 'patrullero', 'taxi'];
export const AUTOS = [];
{
  const r = azar(77);
  let id = 0;
  for (const c of CALLES) for (let k = 0; k < 5; k++) {
    const t = CENTROS[k] + (r() - .5) * 30;
    if (r() < .12) continue;
    const vertical = (id + k) % 2 === 0, lado = r() < .5 ? -1 : 1;
    const x = vertical ? c + lado * ESTACIONAR : t, z = vertical ? t : c + lado * ESTACIONAR;
    if (Math.abs(x) > 206 || Math.abs(z) > 206) continue;
    const yaw = vertical ? (lado > 0 ? Math.PI : 0) : (lado > 0 ? Math.PI / 2 : -Math.PI / 2);
    AUTOS.push({ id: id, tipo: TIPOS_AUTO[id % TIPOS_AUTO.length], x, y: 0, z, yaw, speed: 0, owner: null, color: id % 7 });
    id++;
  }
}

// ------------------------------------------------------------------ fichas doradas (coleccionables) y saltos únicos
export const FICHAS = [];
{
  const r = azar(4242);
  for (const cx of CENTROS) for (const cz of CENTROS) {
    const t = BARRIOS[(cz + 160) / PASO][(cx + 160) / PASO];
    if (r() < .35) continue;
    let x = cx + 1, z = cz + (r() - .5) * 20;
    if (t === 'casas') { x = cx + 9; z = cz + 9; }
    if (t === 'parque' || t === 'plaza' || t === 'cancha') { x = cx + (r() - .5) * 40; z = cz - 26; }
    if (t === 'torres') { x = cx + 26; z = cz + (r() - .5) * 30; }
    if (t === 'industria') { x = cx - 18; z = cz + (r() - .5) * 30; }
    if (libre(x, z, .6)) FICHAS.push({ id: FICHAS.length, x, z });
  }
  for (const [x, z] of [[60, LIMITE - 6], [-150, COSTA + 18], [200, -128], [-220, -220], [220, 220], [-30, -170]]) if (libre(x, z, .6)) FICHAS.push({ id: FICHAS.length, x, z });
}
export const SALTOS = RAMPAS.map((rp, i) => ({ id: i, rampa: rp, minimo: 18 }));

export const PREMIO_FICHA = 500;
