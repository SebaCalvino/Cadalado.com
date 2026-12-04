// Stanca Dash: premio en fichas por pasar un nivel y por cada moneda. El juego corre en el navegador, así que el
// servidor no confía en lo que le dicen: recibe los toques de la partida y la vuelve a jugar con el mismo motor
// (es determinista). Solo paga si de verdad se ganó, y cada nivel y cada moneda pagan una sola vez por jugador.
import { NIVELES } from '../games/cadadash/public/niveles.js';
import { nuevoJugador, paso, PASO } from '../games/cadadash/public/motor.js';
import { getStore } from './store.js';
import { quien, mover } from '../games/casino/lib/fichas.js';

export const POR_ESTRELLA = 500; // pasar el nivel: 500 fichas por cada estrella de dificultad
export const POR_MONEDA = 400;
const MAX_PASOS = Math.round(600 / PASO); // diez minutos de partida, de sobra
const MAX_EVENTOS = 20000;
const PARA_SIEMPRE = 3650 * 86400 * 1000;

export const premioNivel = (nivel) => nivel.estrellas * POR_ESTRELLA;

// eventos: [[paso, código], …] ordenados por paso. Código: bit 1 = está apretado, bit 2 = tocó en ese paso.
export function repetir(nivel, eventos) {
  const p = nuevoJugador(nivel);
  let mantiene = false, j = 0;
  for (let k = 0; k < MAX_PASOS && !p.muerto && !p.gano; k++) {
    let toco = false;
    while (j < eventos.length && eventos[j][0] === k) { const c = eventos[j][1]; mantiene = (c & 1) === 1; toco ||= (c & 2) === 2; j++; }
    paso(p, nivel, mantiene, toco);
  }
  return p;
}

export function validarEventos(eventos) {
  if (!Array.isArray(eventos) || eventos.length > MAX_EVENTOS) return false;
  let antes = -1;
  for (const e of eventos) {
    if (!Array.isArray(e) || e.length !== 2 || !Number.isInteger(e[0]) || !Number.isInteger(e[1])) return false;
    if (e[0] < antes || e[0] < 0 || e[0] > MAX_PASOS || e[1] < 0 || e[1] > 3) return false;
    antes = e[0];
  }
  return true;
}

export async function premiar(pid, uid, nivelId, eventos) {
  const nivel = NIVELES.find((n) => n.id === nivelId);
  if (!nivel || (!pid && !uid) || !validarEventos(eventos)) throw Object.assign(new Error('Partida inválida'), { status: 400 });
  const p = repetir(nivel, eventos);
  if (!p.gano) throw Object.assign(new Error('No se pudo comprobar la partida'), { status: 400 });
  const q = quien(pid, uid), store = getStore();
  let fichas = 0, monedas = 0, primeraVez = false;
  if (await store.setNX(`dash:nivel:${q}:${nivel.id}`, '1', PARA_SIEMPRE)) { fichas += premioNivel(nivel); primeraVez = true; }
  for (let bit = 1; bit <= p.monedas; bit <<= 1) {
    if (!(p.monedas & bit)) continue;
    if (await store.setNX(`dash:moneda:${q}:${nivel.id}:${bit}`, '1', PARA_SIEMPRE)) { fichas += POR_MONEDA; monedas++; }
  }
  if (fichas) await mover(q, fichas);
  return { fichas, primeraVez, monedas, monedasPartida: p.monedas };
}
