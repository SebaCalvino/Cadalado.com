// El podio de cadalado: quién jugó más horas.
//  · Semanal (de lunes a domingo, hora argentina): el top 5 cobra fichas al cerrar la semana (100k, 75k, 50k,
//    35k y 35k) y los tres primeros llevan el verificado verde una semana.
//  · Salón de la fama: los tres primeros de la historia llevan el verificado verde hasta el lunes siguiente
//    (el que entra al top 3 lo recibe en el momento; aunque pierda el puesto en el medio, lo conserva hasta el lunes).
//  · Histórico: el que más horas jugó desde siempre es "la leyenda del club": cada mes se le da el verificado
//    verde por un mes (y 50.000 fichas).
// Los verificados (verde o azul) pueden elegir el color de su nombre desde el perfil.
// No hay reloj que cierre la semana: la primera consulta después del cierre paga una sola vez (setNX).
import { getStore } from './store.js';
import { fichaChica, historial, limpiarNombresFeos } from './cuenta.js';

const ARG = 3 * 3_600_000; // Argentina: UTC-3
const DIA = 86_400_000;
export const PREMIOS_SEMANA = [100_000, 75_000, 50_000, 35_000, 35_000];
export const VERDE_PUESTOS = 3; // cuántos de la semana llevan el verificado verde
export const VERDE_SEMANA_MS = 7 * DIA;
export const LEYENDA = { fichas: 50_000, ms: 30 * DIA };

// semana: el lunes en que empieza (AAAA-MM-DD, hora argentina)
export function semanaDe(t = Date.now()) {
  const d = new Date(t - ARG);
  const dia = (d.getUTCDay() + 6) % 7; // lunes = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dia)).toISOString().slice(0, 10);
}
export const inicioSemana = (sem) => Date.parse(sem + 'T00:00:00Z') + ARG;
export const finSemana = (sem) => inicioSemana(sem) + 7 * DIA;
export const semanaAnterior = (sem) => semanaDe(inicioSemana(sem) - DIA);
export const mesDe = (t = Date.now()) => new Date(t - ARG).toISOString().slice(0, 7);

const kSemana = (sem) => `tsem:${sem}`;
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

// Suma segundos a la semana actual (lo llama sumarTiempo, junto con el total por juego).
export async function anotarSemana(uid, seg, ahora = Date.now()) {
  if (!uid || !(seg > 0)) return;
  const s = getStore(), k = kSemana(semanaDe(ahora));
  const ya = Number(await s.hget(k, uid)) || 0;
  await s.hset(k, uid, String(Math.round(ya + seg)), 70 * 86400);
}

// ---------------------------------------------------------------- insignias
// 'azul': admins y verificados fijos (lo decide cuenta.js). 'verde': ganado en el podio, con vencimiento.
export const verdeActivo = (u, ahora = Date.now()) => !!(u?.verde && Number(u.verde.hasta) > ahora);

async function cuenta(uid) { return parse(await getStore().get(`u:${uid}`)); }
async function darVerde(uid, hasta, motivo) {
  const u = await cuenta(uid);
  if (!u) return null;
  const antes = Number(u.verde?.hasta) || 0;
  u.verde = { hasta: Math.max(antes, hasta), motivo, desde: Date.now() };
  await getStore().set(`u:${uid}`, JSON.stringify(u));
  (await import('./cuenta.js')).olvidarCuenta(uid);
  return u;
}

// ---------------------------------------------------------------- tablas
const real = (u) => u && !u.ficticia;
async function filas(hash) {
  const lista = Object.entries(hash).map(([uid, v]) => ({ uid, seg: Number(v) || 0 })).filter((x) => x.seg > 0).sort((a, b) => b.seg - a.seg);
  const out = [];
  for (const x of lista) {
    const u = await cuenta(x.uid);
    if (real(u)) out.push({ ...x, u });
  }
  return out;
}
export async function tablaSemana(sem) { return filas(await getStore().hgetall(kSemana(sem))); }

// Histórico: el tiempo de cada cuenta en todos los juegos (hash tiempo:<uid>). Se arma recorriendo las cuentas
// y se guarda un rato en memoria (no cambia tan rápido).
let cacheHist = null;
export async function tablaHistorica(ahora = Date.now()) {
  if (cacheHist && ahora - cacheHist.t < 60_000) return cacheHist.lista;
  const s = getStore();
  const totales = {};
  for (const k of await s.claves('tiempo:')) {
    const uid = k.slice(7);
    if (!uid || uid.includes(':')) continue;
    totales[uid] = Object.values(await s.hgetall(k)).reduce((a, v) => a + (Number(v) || 0), 0);
  }
  const lista = await filas(totales);
  cacheHist = { t: ahora, lista };
  return lista;
}

// ---------------------------------------------------------------- cierres (una sola vez cada uno)
async function avisarPremio(uid, premio) {
  const s = getStore();
  await s.lpush(`podio:premios:${uid}`, JSON.stringify(premio), 20, 60 * 86400);
  const { notificar } = await import('./muro.js');
  await notificar([uid], { tipo: 'fichas', de: 'cadalado', usuario: '', foto: 0, look: null, admin: true, monto: premio.fichas || 0, texto: premio.texto, ts: premio.ts }).catch(() => {});
}

export async function cerrarSemana(ahora = Date.now()) {
  const s = getStore();
  const sem = semanaAnterior(semanaDe(ahora));
  if (!(await s.setNX(`podio:pagado:${sem}`, String(ahora), 400 * 86400 * 1000))) return null;
  const top = (await tablaSemana(sem)).slice(0, PREMIOS_SEMANA.length);
  const { mover, quien } = await import('../games/casino/lib/fichas.js');
  const hastaVerde = finSemana(semanaDe(ahora)); // toda la semana que arranca
  const ganadores = [];
  for (const [i, x] of top.entries()) {
    const fichas = PREMIOS_SEMANA[i];
    await mover(quien(null, x.uid), fichas).catch(() => {});
    const verde = i < VERDE_PUESTOS;
    if (verde) await darVerde(x.uid, Math.max(hastaVerde, ahora + VERDE_SEMANA_MS - DIA), 'semana');
    ganadores.push({ uid: x.uid, nombre: x.u.nombre, usuario: x.u.usuario, foto: x.u.perfil?.foto || 0, look: x.u.look || null, seg: x.seg, puesto: i + 1, fichas, verde });
    await avisarPremio(x.uid, { tipo: 'semana', sem, puesto: i + 1, fichas, verde, seg: x.seg, ts: ahora, texto: `${fichas.toLocaleString('es-AR')} fichas por salir ${i + 1}º del podio de la semana` });
  }
  await s.set(`podio:semana:${sem}`, JSON.stringify({ sem, ganadores, t: ahora }), 400 * 86400);
  await s.set('podio:ultima', sem, 400 * 86400);
  return ganadores;
}

export async function coronarLeyenda(ahora = Date.now()) {
  const s = getStore();
  const mes = mesDe(ahora);
  if (await s.get(`podio:leyenda:${mes}`)) return null;
  const top = (await tablaHistorica(ahora))[0];
  if (!top) return null; // todavía nadie jugó: se corona cuando haya alguien
  if (!(await s.setNX(`podio:leyenda:${mes}`, String(ahora), 400 * 86400 * 1000))) return null;
  const { mover, quien } = await import('../games/casino/lib/fichas.js');
  await mover(quien(null, top.uid), LEYENDA.fichas).catch(() => {});
  await darVerde(top.uid, ahora + LEYENDA.ms, 'leyenda');
  const dato = { uid: top.uid, nombre: top.u.nombre, usuario: top.u.usuario, seg: top.seg, mes, hasta: ahora + LEYENDA.ms, t: ahora };
  await s.set('podio:leyenda', JSON.stringify(dato), 400 * 86400);
  await avisarPremio(top.uid, { tipo: 'leyenda', mes, puesto: 1, fichas: LEYENDA.fichas, verde: true, seg: top.seg, ts: ahora, texto: `${LEYENDA.fichas.toLocaleString('es-AR')} fichas por ser la leyenda del club (el que más jugó en la historia)` });
  return dato;
}

// Los tres primeros de la historia: verificado verde hasta el próximo lunes. Se revisa en cada chequeo (no solo
// el lunes): el que entra al top 3 en el medio de la semana lo recibe en el momento, y el que sale lo conserva
// hasta el lunes. El aviso sale una sola vez por cuenta y por semana (setNX).
export async function verificarSalon(ahora = Date.now()) {
  const s = getStore();
  const sem = semanaDe(ahora), hasta = finSemana(sem);
  const top = (await tablaHistorica(ahora)).slice(0, 3);
  const nuevos = [];
  for (const [i, x] of top.entries()) {
    if (verdeActivo(x.u, ahora) && Number(x.u.verde.hasta) >= hasta) continue;
    if (!(await s.setNX(`podio:salon:${sem}:${x.uid}`, String(ahora), 400 * 86400 * 1000))) continue;
    await darVerde(x.uid, hasta, 'salon');
    x.u.verde = { hasta, motivo: 'salon', desde: ahora }; // la tabla histórica queda en memoria un minuto
    await avisarPremio(x.uid, { tipo: 'salon', sem, puesto: i + 1, fichas: 0, verde: true, seg: x.seg, ts: ahora, texto: `Verificado por estar ${i + 1}º en el salón de la fama` });
    nuevos.push(x.uid);
  }
  return nuevos.length ? nuevos : null;
}

let ultimoChequeo = 0;
export async function cerrarSiToca(ahora = Date.now()) {
  if (ahora - ultimoChequeo < 30_000) return;
  ultimoChequeo = ahora;
  await cerrarSemana(ahora).catch(() => {});
  await coronarLeyenda(ahora).catch(() => {});
  await verificarSalon(ahora).catch(() => {});
}

// ---------------------------------------------------------------- lo que ve cada uno
// con la misma insignia y el mismo color de nombre que en el resto del club
const persona = (x, i, extra = {}) => ({ puesto: i + 1, ...fichaChica(x.u), seg: x.seg, yo: false, ...extra });

// Arreglo de una sola vez (3/12/2026): hasta ese día cualquier pestaña abierta en una sala sumaba horas, aunque
// nadie la tocara. Se recorta el tiempo de todas las cuentas a lo que se puede respaldar con partidas:
// - el casino no anota partidas, así que su tiempo no se puede comprobar: queda en 0 para todos;
// - en el resto, como mucho 5 minutos de espera por juego más un tope por cada partida jugada desde que se
//   empezó a medir el tiempo (los que juegan de verdad andan entre medio minuto y dos por partida).
// La semana baja lo mismo que se sacó. Si el historial está lleno y no llega hasta el inicio, no se recorta ese
// juego (faltan partidas viejas), salvo el casino.
export const DESDE_TIEMPO = Date.parse('2026-12-01T22:00:00Z');
export const ESPERA_SEG = 5 * 60;
export const TOPE_PARTIDA = { haxball: 240, picada: 240, carrera: 240, futbol: 300, royale: 360, memes: 480, basket: 480, pelea: 300, truco: 900, ajedrez: 1800, chessort: 1800 };
const TOPE_OTRO = 600;
export function tiempoRespaldado(tiempo, hist, desde = DESDE_TIEMPO) {
  const completo = hist.length < 100 || hist.some((h) => (h.fecha || 0) < desde);
  const partidas = {};
  for (const h of hist) if ((h.fecha || 0) >= desde && h.resultado !== 'abortada') partidas[h.juego] = (partidas[h.juego] || 0) + 1;
  const nuevo = {};
  for (const [juego, v] of Object.entries(tiempo)) {
    const seg = Number(v) || 0;
    if (juego === 'casino') nuevo[juego] = 0;
    else if (!completo) nuevo[juego] = seg;
    else nuevo[juego] = Math.min(seg, ESPERA_SEG + (partidas[juego] || 0) * (TOPE_PARTIDA[juego] ?? TOPE_OTRO));
  }
  return nuevo;
}

const arreglosListos = new Set();
export async function sacarHorasInactivas(marca = 'arreglo:inactivos-todos:2026-12-03') {
  if (arreglosListos.has(marca)) return;
  const s = getStore();
  if (!(await s.setNX(marca, String(Date.now()), 3650 * 86400 * 1000))) { arreglosListos.add(marca); return; }
  try {
    const ks = kSemana(semanaDe()), semana = await s.hgetall(ks);
    for (const k of await s.claves('tiempo:')) {
      const uid = k.slice(7);
      if (!uid || uid.includes(':')) continue;
      const t = await s.hgetall(k), nuevo = tiempoRespaldado(t, await historial(uid, 100));
      let quitado = 0, total = 0;
      for (const [juego, seg] of Object.entries(nuevo)) {
        const antes = Number(t[juego]) || 0;
        total += seg;
        if (seg < antes) { quitado += antes - seg; await s.hset(k, juego, String(seg), 400 * 86400); }
      }
      const ya = Number(semana[uid]) || 0;
      if (quitado > 0 && ya > 0) await s.hset(ks, uid, String(Math.max(0, Math.min(ya - quitado, total))), 70 * 86400);
    }
    cacheHist = null;
    arreglosListos.add(marca);
  } catch (e) { await s.del(marca).catch(() => {}); throw e; }
}

// Arreglo de una sola vez (3/12/2026): la leyenda de diciembre se coronó con horas de pestaña abierta, antes de la
// limpieza. Pasa al que de verdad es primero en la historia (fichas, verde por 30 días y aviso). El anterior se queda
// con las fichas, pero su verde de leyenda baja al del salón (hasta el lunes, si sigue entre los tres primeros).
export const LIMPIEZA = Date.parse('2026-12-03T21:40:00Z');
export async function recoronarLeyenda(marca = 'arreglo:leyenda:2026-12', ahora = Date.now()) {
  if (arreglosListos.has(marca)) return null;
  const s = getStore();
  const dato = JSON.parse((await s.get('podio:leyenda')) || 'null');
  const top = (await tablaHistorica(ahora))[0];
  if (!dato || !top || dato.mes !== mesDe(ahora) || !(dato.t < LIMPIEZA) || dato.uid === top.uid) { arreglosListos.add(marca); return null; }
  if (!(await s.setNX(marca, String(ahora), 3650 * 86400 * 1000))) { arreglosListos.add(marca); return null; }
  try {
    const viejo = await cuenta(dato.uid);
    if (viejo?.verde?.motivo === 'leyenda') {
      const enSalon = (await tablaHistorica(ahora)).slice(0, 3).some((x) => x.uid === dato.uid);
      viejo.verde = { ...viejo.verde, hasta: enSalon ? finSemana(semanaDe(ahora)) : ahora, motivo: 'salon' };
      await s.set(`u:${dato.uid}`, JSON.stringify(viejo));
      (await import('./cuenta.js')).olvidarCuenta(dato.uid);
    }
    const { mover, quien } = await import('../games/casino/lib/fichas.js');
    await mover(quien(null, top.uid), LEYENDA.fichas).catch(() => {});
    await darVerde(top.uid, ahora + LEYENDA.ms, 'leyenda');
    const nuevo = { uid: top.uid, nombre: top.u.nombre, usuario: top.u.usuario, seg: top.seg, mes: dato.mes, hasta: ahora + LEYENDA.ms, t: ahora };
    await s.set('podio:leyenda', JSON.stringify(nuevo), 400 * 86400);
    await avisarPremio(top.uid, { tipo: 'leyenda', mes: dato.mes, puesto: 1, fichas: LEYENDA.fichas, verde: true, seg: top.seg, ts: ahora, texto: `${LEYENDA.fichas.toLocaleString('es-AR')} fichas por ser la leyenda del club (el que más jugó en la historia)` });
    cacheHist = null;
    arreglosListos.add(marca);
    return nuevo;
  } catch (e) { await s.del(marca).catch(() => {}); throw e; }
}

// Arreglo de una sola vez (4/12/2026): la limpieza del 3/12 le restó a la semana todo lo que sacó, incluso horas de
// semanas anteriores, y la semana quedó más baja que el histórico (que desde la limpieza solo tiene tiempo
// respaldado por partidas desde el 1/12, o sea de esta semana). Si el historial de la cuenta llega hasta antes
// del 1/12 (se pudo recortar), la semana pasa a ser al menos su histórico.
export async function igualarSemana(marca = 'arreglo:semana-historico:2026-11-30', ahora = Date.now()) {
  if (arreglosListos.has(marca)) return;
  const s = getStore(), sem = semanaDe(ahora);
  if (sem !== '2026-11-30' || !(await s.setNX(marca, String(ahora), 3650 * 86400 * 1000))) { arreglosListos.add(marca); return; }
  try {
    const ks = kSemana(sem), semana = await s.hgetall(ks);
    for (const k of await s.claves('tiempo:')) {
      const uid = k.slice(7);
      if (!uid || uid.includes(':')) continue;
      const hist = await historial(uid, 100);
      if (!(hist.length < 100 || hist.some((h) => (h.fecha || 0) < DESDE_TIEMPO))) continue;
      const total = Object.values(await s.hgetall(k)).reduce((a, v) => a + (Number(v) || 0), 0);
      if (total > (Number(semana[uid]) || 0)) await s.hset(ks, uid, String(Math.round(total)), 70 * 86400);
    }
    arreglosListos.add(marca);
  } catch (e) { await s.del(marca).catch(() => {}); throw e; }
}

export async function verPodio(uid, ahora = Date.now(), { cuantos = 10 } = {}) {
  await sacarHorasInactivas().catch(() => {});
  await igualarSemana().catch(() => {});
  if (await limpiarNombresFeos().catch(() => 0)) cacheHist = null;
  await recoronarLeyenda().catch(() => {});
  await cerrarSiToca(ahora);
  const s = getStore();
  const sem = semanaDe(ahora);
  const [semana, historico] = await Promise.all([tablaSemana(sem), tablaHistorica(ahora)]);
  const marcar = (lista) => lista.slice(0, cuantos).map((x, i) => ({ ...persona(x, i), yo: x.uid === uid, premio: PREMIOS_SEMANA[i] || 0 }));
  const lugar = (lista) => { const i = uid ? lista.findIndex((x) => x.uid === uid) : -1; return i >= 0 ? { puesto: i + 1, seg: lista[i].seg } : null; };
  const ultima = await s.get('podio:ultima');
  const anterior = ultima ? parse(await s.get(`podio:semana:${ultima}`)) : null;
  const leyenda = parse(await s.get('podio:leyenda'));
  return {
    semana: { sem, desde: inicioSemana(sem), hasta: finSemana(sem), premios: PREMIOS_SEMANA, verdes: VERDE_PUESTOS, lista: marcar(semana), total: semana.length, yo: lugar(semana) },
    historico: { lista: marcar(historico).map((x) => ({ ...x, premio: 0 })), total: historico.length, yo: lugar(historico) },
    anterior: anterior && { sem: anterior.sem, ganadores: (anterior.ganadores || []).map(({ uid: id, ...g }) => ({ ...g, yo: id === uid })) },
    leyenda: leyenda && { nombre: leyenda.nombre, usuario: leyenda.usuario, seg: leyenda.seg, hasta: leyenda.hasta, mes: leyenda.mes, yo: leyenda.uid === uid, fichas: LEYENDA.fichas },
    reglas: { leyendaFichas: LEYENDA.fichas, leyendaDias: Math.round(LEYENDA.ms / DIA) },
  };
}

// Los premios que todavía no festejaste (se muestran una vez, con toda la fiesta, y se borran)
export async function premiosNuevos(uid, ahora = Date.now()) {
  if (!uid) return [];
  await cerrarSiToca(ahora);
  const s = getStore(), k = `podio:premios:${uid}`;
  const lista = (await s.lrange(k, 0, 19)).map(parse).filter(Boolean);
  if (lista.length) await s.del(k);
  return lista.reverse();
}
