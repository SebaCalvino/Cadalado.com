// Misiones de evento: una serie de pasos que se cumplen en orden y, al terminarlos, dan una skin.
// Evento actual: "Operativo Paloma Grinfeld" (12 días). Solo cuentan las cuentas (sin cuenta no se puede guardar el avance).
import { getStore } from './store.js';

const ARG = '-03:00';
export const EVENTO = {
  id: 'paloma',
  nombre: 'Operativo Paloma Grinfeld',
  premio: 'paloma',
  desde: Date.parse(`2026-11-20T00:00:00${ARG}`),
  hasta: Date.parse(`2026-12-02T00:00:00${ARG}`), // 12 días (hasta el martes 1 de diciembre a la noche)
  pasos: [
    { id: 'foto', texto: 'Hacé una publicación con una foto y un texto', meta: 1 },
    { id: 'bs', texto: 'Cazá 7 palomas en Battle Shmitz', meta: 7 },
    { id: 'amigos', texto: 'Jugá 5 partidas con amigos', meta: 5 },
  ],
};
const clave = (uid) => `mision:${EVENTO.id}:${uid}`;
// Los que completaron el evento (uid -> cuándo), para el podio
const GANADORES = `ganadores:${EVENTO.id}`;
const anotarGanador = async (uid, cuando = Date.now()) => {
  if (!(await getStore().hget(GANADORES, uid))) await getStore().hset(GANADORES, uid, String(cuando));
};
export const eventoActivo = (ahora = Date.now()) => ahora >= EVENTO.desde && ahora < EVENTO.hasta;

// Versión 2: publicar pasó a ser la primera misión y cazar palomas la segunda. A quien venía de antes se le
// respeta lo hecho: si ya había cazado sus palomas, esa misión se saltea; si iba a medias, conserva lo cazado.
const VERSION = 2;
function migrar(e) {
  if ((e.v || 1) >= VERSION || e.hecha) return { ...e, v: VERSION };
  if (e.paso === 0) return { paso: 0, progreso: 0, hecha: false, v: VERSION, guardado: e.progreso ? { bs: e.progreso } : undefined };
  if (e.paso === 1) return { paso: 0, progreso: 0, hecha: false, v: VERSION, saltar: ['bs'] }; // ya cazó, le falta publicar
  return { ...e, v: VERSION }; // ya había pasado las dos
}
// Al llegar a un paso: si ya estaba hecho de antes se saltea, y si había avance guardado se recupera.
function entrar(e) {
  while (EVENTO.pasos[e.paso] && e.saltar?.includes(EVENTO.pasos[e.paso].id)) e.paso += 1;
  const id = EVENTO.pasos[e.paso]?.id;
  if (id && e.guardado?.[id]) { e.progreso = e.guardado[id]; delete e.guardado[id]; }
}

async function leer(uid) {
  let e;
  try { e = JSON.parse(await getStore().get(clave(uid))) || { paso: 0, progreso: 0, hecha: false, v: VERSION }; } catch { e = { paso: 0, progreso: 0, hecha: false, v: VERSION }; }
  if ((e.v || 1) < VERSION) { e = migrar(e); entrar(e); await getStore().set(clave(uid), JSON.stringify(e), 60 * 86400); }
  // si una meta bajó (por ejemplo, menos palomas) y ya la había alcanzado, pasa a la siguiente
  let cambio = false;
  while (!e.hecha && EVENTO.pasos[e.paso] && e.progreso >= EVENTO.pasos[e.paso].meta) { e.paso += 1; e.progreso = 0; entrar(e); cambio = true; }
  if (cambio && e.paso < EVENTO.pasos.length) await getStore().set(clave(uid), JSON.stringify(e), 60 * 86400);
  // si la lista de misiones se achicó y ya había pasado todas, queda completa (y con su premio)
  if (!e.hecha && e.paso >= EVENTO.pasos.length) {
    e.hecha = true;
    e.cuando = Date.now();
    await darPremio(uid);
    await getStore().set(clave(uid), JSON.stringify(e), 60 * 86400);
  }
  if (e.hecha) await anotarGanador(uid, e.cuando || Date.now());
  return e;
}

// Los que ya lo habían completado antes de que existiera el podio: se buscan una sola vez.
let buscados = false;
async function buscarGanadoresViejos() {
  if (buscados) return;
  buscados = true;
  const s = getStore();
  if (await s.get(GANADORES + ':buscados')) return;
  try {
    for (const k of await s.claves(`mision:${EVENTO.id}:`)) {
      const e = JSON.parse((await s.get(k)) || 'null');
      if (e?.hecha) await anotarGanador(k.slice(`mision:${EVENTO.id}:`.length), e.cuando || Date.now());
    }
    await s.set(GANADORES + ':buscados', '1');
  } catch { buscados = false; }
}

// El podio: los que completaron el operativo, en el orden en que lo terminaron.
export async function podio(max = 50) {
  await buscarGanadoresViejos();
  const todos = Object.entries(await getStore().hgetall(GANADORES)).map(([uid, t]) => ({ uid, t: Number(t) || 0 })).sort((a, b) => a.t - b.t);
  const { fichasDe } = await import('./cuenta.js');
  const fichas = await fichasDe(todos.slice(0, max).map((x) => x.uid));
  return {
    total: todos.length,
    lista: todos.slice(0, max).map((x, i) => ({ puesto: i + 1, cuando: x.t, ...(fichas.get(x.uid) || { nombre: 'Alguien', usuario: '' }) })),
  };
}

// Suma avance a una cuenta. tipo: el id del paso ('foto', 'bs', 'amigos').
// (Ganar una partida y los 5 goles en La Canchita se sacaron: quien estaba en esas queda con el operativo completo.)
// Solo cuenta para el paso en el que está (se cumplen en orden). Devuelve { paso, completo } si avanzó.
export async function sumar(uid, tipo, n = 1, ahora = Date.now()) {
  if (!uid || !eventoActivo(ahora)) return null;
  const e = await leer(uid);
  if (e.hecha) return null;
  const paso = EVENTO.pasos[e.paso];
  if (!paso || paso.id !== tipo) return null;
  e.progreso = Math.min(paso.meta, e.progreso + n);
  let completo = false;
  if (e.progreso >= paso.meta) {
    e.paso += 1;
    e.progreso = 0;
    entrar(e);
    completo = true;
    if (e.paso >= EVENTO.pasos.length) {
      e.hecha = true;
      e.cuando = ahora;
      await darPremio(uid);
      await anotarGanador(uid, ahora);
    }
  }
  await getStore().set(clave(uid), JSON.stringify(e), 60 * 86400);
  return { paso: e.paso, completo, hecha: e.hecha };
}

// La skin queda en la cuenta para siempre (aunque termine el evento).
async function darSkin(uid, id) {
  const s = getStore();
  const k = `skins:u:${uid}`;
  const mias = JSON.parse((await s.get(k)) || '[]');
  if (mias.includes(id)) return false;
  await s.set(k, JSON.stringify([...mias, id]));
  return true;
}
const darPremio = (uid) => darSkin(uid, EVENTO.premio);

// Misión de Esteban (siempre activa, para todas las cuentas): mandar un mensaje en el muro de cadalado.
// Se cumple con cualquier publicación con texto (no hace falta foto) y da la skin gratis.
export const MISION_ESTEBAN = { id: 'esteban', nombre: 'Misión Esteban', premio: 'esteban', texto: 'Mandá un mensaje en el muro de cadalado' };
export async function cumplirEsteban(uid) {
  if (!uid) return false;
  return darSkin(uid, MISION_ESTEBAN.premio);
}
async function estebanHecha(uid) {
  if (!uid) return false;
  try { return JSON.parse((await getStore().get(`skins:u:${uid}`)) || '[]').includes(MISION_ESTEBAN.premio); } catch { return false; }
}

// Lo que ve cada uno en la pantalla de misiones.
export async function estado(uid, ahora = Date.now()) {
  const e = uid ? await leer(uid) : { paso: 0, progreso: 0, hecha: false };
  return {
    esteban: { ...MISION_ESTEBAN, hecha: await estebanHecha(uid) },
    podio: await podio().catch(() => ({ total: 0, lista: [] })),
    evento: { id: EVENTO.id, nombre: EVENTO.nombre, premio: EVENTO.premio, desde: EVENTO.desde, hasta: EVENTO.hasta, activo: eventoActivo(ahora) },
    cuenta: !!uid,
    hecha: !!e.hecha,
    pasos: EVENTO.pasos.map((p, i) => ({ texto: p.texto, meta: p.meta, progreso: e.hecha || i < e.paso ? p.meta : i === e.paso ? e.progreso : 0, estado: e.hecha || i < e.paso ? 'hecho' : i === e.paso ? 'actual' : 'bloqueado' })),
  };
}
