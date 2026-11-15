// La Carrera de Elidiprimio: los ítems (cosas del club) y lo que vuela por la pista. Puro: lo usan el juego, los bots y los tests.
import { golpear } from './kart.js';

export const ITEMS = {
  mate: { nombre: 'Mate', ayuda: 'Turbo: un matecito y salís disparado.', color: '#7bc96f' },
  fichas: { nombre: 'Fichas de Dobro', ayuda: 'Tres turbos cortos. Usalos de a uno.', color: '#f2c94c', usos: 3 },
  tiza: { nombre: 'Tiza de Marti', ayuda: 'La tirás para adelante en línea recta.', color: '#f4f1ea' },
  medialuna: { nombre: 'Medialuna de Faur', ayuda: 'La dejás atrás: el que la pisa, patina.', color: '#e0a54a' },
  resumen: { nombre: 'Resumen de Maica', ayuda: 'Avioncito que persigue al que va adelante tuyo.', color: '#7fc4ff' },
  shofar: { nombre: 'Shofar de Teo', ayuda: 'Un soplido que aturde a los que están cerca.', color: '#d9b26a' },
  wooop: { nombre: 'WOOOP de Volcho', ayuda: 'Cinco segundos imparable: el que tocás, vuela.', color: '#c5f04a' },
};
export const LISTA = Object.keys(ITEMS);

// Qué ítem sale según el puesto: adelante, cosas para defenderse; atrás, para recuperar.
export function sortearItem(puesto, total, azar = Math.random) {
  const atras = total > 1 ? (puesto - 1) / (total - 1) : 0; // 0 primero … 1 último
  const pesos = {
    medialuna: 0.34 * (1 - atras) + 0.05,
    tiza: 0.3 * (1 - atras * 0.5) + 0.06,
    resumen: 0.04 + 0.2 * atras,
    mate: 0.12 + 0.16 * atras,
    fichas: 0.03 + 0.17 * atras,
    shofar: 0.02 + 0.14 * atras,
    wooop: atras > 0.5 ? 0.02 + 0.16 * (atras - 0.5) * 2 : 0,
  };
  let n = azar() * Object.values(pesos).reduce((a, b) => a + b, 0);
  for (const [k, p] of Object.entries(pesos)) {
    n -= p;
    if (n < 0) return k;
  }
  return 'mate';
}

const VEL = { tiza: 48, resumen: 50 };
const VIDA = { tiza: 3.2, resumen: 9, medialuna: 32 };

// Crea lo que se tira. s, d: dónde está quien lo tira; dueño: id del kart; objetivo: para el resumen.
export function lanzar(tipo, { s, d, v = 0, dueno, objetivo = null, id, L }) {
  if (tipo === 'medialuna') return { id, tipo, s: (s - 3.2 + L) % L, d, dueno, t: 0 };
  return { id, tipo, s: (s + 2.5) % L, d, v: Math.max(VEL[tipo], v + 18), dueno, objetivo, t: 0 };
}

// Avanza lo que vuela. karts: Map id -> kart (para que el resumen persiga a su objetivo).
// Devuelve los que se terminaron (por tiempo).
export function avanzar(p, dt, pista, karts) {
  p.t += dt;
  if (p.tipo === 'medialuna') return p.t > VIDA.medialuna;
  p.s = (p.s + p.v * dt) % pista.L;
  if (p.tipo === 'resumen') {
    const o = karts.get(p.objetivo);
    if (o) p.d += Math.max(-8 * dt, Math.min(8 * dt, o.d - p.d));
  }
  const w = pista.punto(p.s).w + 2;
  p.d = Math.max(-w, Math.min(w, p.d));
  return p.t > VIDA[p.tipo];
}

// ¿Le pega a este kart? (distancia sobre la pista, que es lo que importa acá)
export function tocaA(p, id, k, pista) {
  if (id === p.dueno && p.t < (p.tipo === 'medialuna' ? 1.2 : 0.4)) return false;
  if (p.tipo === 'resumen' && p.objetivo && id !== p.objetivo && p.t < 6) return false;
  let ds = Math.abs(k.s - p.s);
  ds = Math.min(ds, pista.L - ds);
  const radio = p.tipo === 'medialuna' ? 1.6 : p.tipo === 'resumen' ? 2.2 : 1.7;
  return ds < radio && Math.abs(k.d - p.d) < radio && !k.aire;
}

// Lo que le pasa al kart que lo recibe.
export function efecto(tipo, k) {
  if (tipo === 'shofar') {
    if (k.invencible > 0 || k.wooop > 0) return false;
    k.aturdido = 1.2;
    k.v *= 0.6;
    k.derrape = 0;
    return true;
  }
  return golpear(k, tipo === 'medialuna' ? 0.6 : 1);
}

// Usar el ítem propio sobre el kart: lo que no se tira se aplica directo.
export function usarEnKart(tipo, k) {
  if (tipo === 'mate') k.turbo = Math.max(k.turbo, 1.4);
  if (tipo === 'fichas') k.turbo = Math.max(k.turbo, 0.8);
  if (tipo === 'wooop') {
    k.wooop = 5;
    k.invencible = 5;
    k.trompo = 0;
  }
}
export const RADIO_SHOFAR = 15;
