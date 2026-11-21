// Palomas de los juegos (servidor): hay pocas por partida, vuelan y se posan en distintos lugares, y quien
// caza una se lleva fichas. Cada paloma tiene un número (0..N-1) y una "generación" (cuántas veces murió en esta
// partida): así dos jugadores no cobran la misma y una paloma muerta no se puede volver a matar.
import { getStore } from './store.js';
import { quien, mover } from '../games/casino/lib/fichas.js';
import { sumar as sumarMision } from './misiones.js';

export const N_PALOMAS = 4;
export const PREMIO_PALOMA = 150;
export const REVIVE_MS = 20_000; // la paloma vuelve (en otro lugar) a los 20 s
const POR_PARTIDA = 5; // cada uno cobra hasta 5 palomas por partida
const TOPE_DIA = 30; // y hasta 30 por día
const ARG_MS = 3 * 3_600_000;
const hoy = () => Math.floor((Date.now() - ARG_MS) / 86_400_000);

const FRASES = ['¡CURRUCUCÚ!', 'Se fue al cielo de las palomas.', 'Una paloma menos en la plaza.', 'Plumas por todos lados.', 'La paloma no la vio venir.'];

// Estado de las palomas para la vista: { muertas: { i: generación }, ult: { i: ms } }
export const vistaPalomas = (r, partida) => (r.palomas && r.palomas.partida === partida ? { partida, muertas: r.palomas.muertas, ult: r.palomas.ult } : { partida, muertas: {}, ult: {} });

// msg: { t: 'paloma', i, g }. partida: lo que identifica la partida en curso (cambia → palomas nuevas).
export async function cazarPaloma(r, msg, ctx, partida) {
  const i = Number(msg.i), g = Number(msg.g);
  if (!Number.isInteger(i) || i < 0 || i >= N_PALOMAS || !Number.isInteger(g)) return {};
  if (!r.palomas || r.palomas.partida !== partida) r.palomas = { partida, muertas: {}, ult: {}, cazadas: {} };
  const P = r.palomas;
  const ahora = ctx.now || Date.now();
  if ((P.muertas[i] || 0) !== g) return {}; // ya la cazó otro
  if (g > 0 && ahora - (P.ult[i] || 0) < REVIVE_MS - 1500) return {}; // todavía no volvió
  P.muertas[i] = g + 1;
  P.ult[i] = ahora;
  const j = r.jugadores?.[ctx.pid];
  const nombre = j?.nombre || 'Alguien';
  P.cazadas[ctx.pid] = (P.cazadas[ctx.pid] || 0) + 1;
  let monto = 0;
  if (P.cazadas[ctx.pid] <= POR_PARTIDA) {
    try {
      const q = quien(ctx.pid, j?.uid || null);
      if ((await getStore().incr(`palomas:${q}:${hoy()}`, 2 * 86400)) <= TOPE_DIA) {
        await mover(q, PREMIO_PALOMA);
        monto = PREMIO_PALOMA;
      }
    } catch {}
  }
  // evento de la paloma: las de Battle Shmitz cuentan para las misiones
  if (j?.uid && r.juego === 'royale') {
    await sumarMision(j.uid, 'bs').catch(() => null);
    // misión final: 5 en una misma partida
    if (P.cazadas[ctx.pid] === 5) await sumarMision(j.uid, 'racha').catch(() => null);
  }
  const frase = FRASES[(i + g) % FRASES.length];
  ctx.sistema?.(monto ? `${nombre} cazó una paloma: +${monto} fichas. ${frase}` : `${nombre} cazó una paloma. ${frase}`);
  return { monto };
}
