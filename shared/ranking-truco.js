// Torneo de Truco de cadalado: ranking de dos semanas con 100.000 fichas de premio (60k, 30k y 10k).
// Puntos (solo cuentas): ganar contra al menos una persona, 3; ganar solo contra bots, 1 (hasta 15 por día,
// así no se gana a fuerza de bots). Se cuentan también las partidas jugadas. Al terminar, la primera consulta
// paga el premio al podio una sola vez (setNX) y les deja un aviso.
import { getStore } from './store.js';

const ARG = '-03:00';
export const TORNEO = {
  id: 'truco-2026-12',
  nombre: 'Torneo de Truco de cadalado',
  desde: Date.parse(`2026-11-26T00:00:00${ARG}`),
  hasta: Date.parse(`2026-12-10T00:00:00${ARG}`), // dos semanas
  premios: [60_000, 30_000, 10_000],
  // el 1º se lleva también una skin mítica: la de Dobro; si ya la tiene, la primera de estas que le falte
  skinsCampeon: ['dobro', 'batata', 'brunorot', 'teo'],
};
// la skin que le toca al campeón según las que ya tiene (null si las tiene todas)
export const skinDelCampeon = (mias = []) => TORNEO.skinsCampeon.find((id) => !mias.includes(id)) || null;
export const PUNTOS = { contraPersonas: 3, contraBots: 1, topeBotsDia: 15 };
const CLAVE = `rank:${TORNEO.id}`;
const dia = (t) => Math.floor((t + 3 * 3_600_000) / 86_400_000);
export const torneoActivo = (ahora = Date.now()) => ahora >= TORNEO.desde && ahora < TORNEO.hasta;

// Anota el resultado de una partida para una cuenta. contraPersonas: si del otro equipo había al menos una persona.
export async function anotarTruco(uid, nombre, { gano, contraPersonas }, ahora = Date.now()) {
  if (!uid || !torneoActivo(ahora)) return null;
  const s = getStore();
  const fila = JSON.parse((await s.hgetall(CLAVE))[uid] || 'null') || { p: 0, g: 0, j: 0 };
  fila.j += 1;
  fila.n = String(nombre || '').slice(0, 30);
  if (gano) {
    fila.g += 1;
    let suma = contraPersonas ? PUNTOS.contraPersonas : PUNTOS.contraBots;
    if (!contraPersonas && (await s.incr(`${CLAVE}:bots:${uid}:${dia(ahora)}`, 2 * 86400)) > PUNTOS.topeBotsDia) suma = 0;
    fila.p += suma;
  }
  fila.t = ahora; // para desempatar: llegó antes a esos puntos
  await s.hset(CLAVE, uid, JSON.stringify(fila));
  return fila;
}

// La tabla ordenada (puntos, después ganadas, después quién llegó antes)
async function tabla() {
  const todos = Object.entries(await getStore().hgetall(CLAVE)).map(([uid, v]) => { try { return { uid, ...JSON.parse(v) }; } catch { return null; } }).filter(Boolean);
  return todos.filter((x) => x.p > 0 || x.j > 0).sort((a, b) => b.p - a.p || b.g - a.g || a.t - b.t);
}

// Paga el podio una sola vez, cuando ya terminó.
async function pagarSiTermino(lista, ahora) {
  if (torneoActivo(ahora) || ahora < TORNEO.hasta || !lista.length) return;
  const s = getStore();
  if (!(await s.setNX(`${CLAVE}:pagado`, String(ahora), 400 * 86400 * 1000))) return;
  const { mover, quien } = await import('../games/casino/lib/fichas.js');
  const { notificar } = await import('./muro.js');
  for (const [i, monto] of TORNEO.premios.entries()) {
    const x = lista[i];
    if (!x || x.p <= 0) continue;
    await mover(quien(null, x.uid), monto).catch(() => {});
    if (i === 0) {
      const k = `skins:u:${x.uid}`, mias = JSON.parse((await s.get(k)) || '[]');
      const skin = skinDelCampeon(mias);
      if (skin) await s.set(k, JSON.stringify([...mias, skin]));
    }
    await notificar([x.uid], { tipo: 'fichas', de: 'cadalado', usuario: '', foto: 0, look: null, admin: true, monto, texto: `${monto.toLocaleString('es-AR')} fichas por salir ${i + 1}º en el ${TORNEO.nombre}`, ts: ahora }).catch(() => {});
  }
}

// Lo que ve cada uno: el torneo, el top 20 y su lugar.
export async function verRanking(uid, ahora = Date.now()) {
  const lista = await tabla();
  await pagarSiTermino(lista, ahora);
  const fila = (x, i) => ({ puesto: i + 1, nombre: x.n || 'Alguien', puntos: x.p, ganadas: x.g, jugadas: x.j, premio: TORNEO.premios[i] || 0, yo: x.uid === uid });
  const mio = uid ? lista.findIndex((x) => x.uid === uid) : -1;
  return {
    torneo: { ...TORNEO, activo: torneoActivo(ahora), termino: ahora >= TORNEO.hasta },
    puntos: PUNTOS,
    total: lista.length,
    lista: lista.slice(0, 20).map(fila),
    yo: mio >= 0 ? fila(lista[mio], mio) : null,
    cuenta: !!uid,
  };
}
