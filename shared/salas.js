// Motor de salas multijugador para Vercel (sin WebSockets): lo usan memes, casino y carrera.
// Cada juego define sus reglas y el motor se encarga de lo común:
//  - guardar la sala en Redis con un candado (dos acciones a la vez no se pisan)
//  - presencia (quién está conectado), chat, eventos con número y "tick" para los tiempos
//  - la API: crear sala, lobby y la consulta de cada navegador (GET novedades / POST acción)
//
// Definición de un juego:
//   id            'memes'
//   admitir(r, pid)        → (opcional) mensaje de rechazo antes de agregar un jugador
//   nueva(opts, ctx)        → campos propios de la sala nueva
//   unirse(r, jugador, ctx) → (opcional) qué pasa cuando alguien entra
//   accion(r, msg, ctx)     → aplica una acción; puede devolver { error }
//   proximo(r, ctx)         → (opcional) cuándo hay que intervenir (timestamp) o Infinity
//   tick(r, ctx)            → (opcional) lo que pasa con el tiempo (fases, bots, timers)
//   vista(r, ctx)           → lo que ve cada jugador (puede ocultar datos)
//   lobby(r, ctx)           → (opcional) resumen para la lista de salas, o null
//   despues(r, antes, ctx)  → (opcional, async) al guardar: historial, saldos…
//   rutas(ruta, request, util) → (opcional, async) rutas extra de la API
import { limpiarLook } from './public/look.js';
import { getStore } from './store.js';
import { usuarioActual, anotarJuntos, limpiarPerfil } from './cuenta.js';
import { bannerDePerfil } from './public/banners.js';
import { json, readJson, serverError, subruta } from './http.js';

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ONLINE_MS = 15_000;
const AUSENTE_MS = 3 * 60_000; // sin aparecer por la sala hace 3 min: se fue
// Una sala se cierra sola si quedan solo bots (ninguna persona conectada hace 2 min) o si nadie hizo nada en 25 min.
const SIN_GENTE_MS = 2 * 60_000;
const INACTIVA_MS = 25 * 60_000;
// AFK: quien pasa 8 minutos sin jugar de verdad (sin tocar una tecla, un botón o la pantalla con la sala a la vista)
// sale de la sala y vuelve a la lobby. No cuenta para tener la sala abierta ni suma horas (había quien dejaba
// el personaje sentado en la mesa de Dobro horas enteras para sumar tiempo de juego).
export const AFK_MS = 8 * 60_000;
// las cuentas sin actividad anotada (salas de antes de esto) arrancan a contar desde que se prendió el servidor
const ARRANQUE = Date.now();
// Tiempo jugado por cuenta y por juego, en segundos (hash tiempo:<uid> → juego: segundos)
// Se junta en memoria y se guarda de a 20 segundos (para no escribir cada 5 segundos por jugador; antes era de a un
// minuto y lo que quedaba sin guardar al cerrarse la sala se perdía).
const tiempoPendiente = new Map();
export async function sumarTiempo(uid, juego, ms) {
  const clave = uid + '|' + juego, acum = (tiempoPendiente.get(clave) || 0) + ms;
  if (acum < 20_000) return void tiempoPendiente.set(clave, acum);
  tiempoPendiente.delete(clave);
  const s = getStore(), k = `tiempo:${uid}`;
  const ya = Number(await s.hget(k, juego)) || 0;
  await s.hset(k, juego, String(Math.round(ya + acum / 1000)), 400 * 86400);
  // y a la semana (para el podio de los que más jugaron)
  await (await import('./podio.js')).anotarSemana(uid, acum / 1000).catch(() => {});
}
// ¿Ese rato cuenta como jugado? Solo si el navegador avisó actividad y la consulta anterior fue hace poco.
export const cuentaTiempo = (q, antes, ahora) => !!(q?.act && antes && ahora - antes > 0 && ahora - antes < 30_000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const limpiarNombre = (n) => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Invitado';
export const limpiarPid = (p) => (/^[A-Za-z0-9_-]{8,64}$/.test(String(p ?? '')) ? String(p) : null);
export const limpiarCodigo = (c) => {
  const s = String(c ?? '').toUpperCase();
  return /^[A-Z0-9-]{3,16}$/.test(s) ? s : null;
};
export const azar = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
export const entero = (n) => Math.floor(azar() * n);
export function mezclar(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = entero(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export function crearJuego(def) {
  const id = def.id;
  const clave = (code) => `sala:${id}:${code}`;
  const candado = (code) => `lock:${id}:${code}`;
  const presKey = (code) => `pres:${id}:${code}`;
  const actKey = (code) => `actv:${id}:${code}`;
  const LOBBY = `lobby:${id}`;
  const TTL = def.ttl || 3 * 24 * 3600;
  const MAX_EV = def.maxEventos || 200;

  // ---------------------------------------------------------- guardar / leer
  async function cargar(code) {
    const raw = await getStore().get(clave(code));
    return raw ? JSON.parse(raw) : null;
  }

  async function presencia(code) {
    const all = await getStore().hgetall(presKey(code));
    const out = {};
    for (const [p, ts] of Object.entries(all)) out[p] = Number(ts);
    return out;
  }
  const enLinea = (pres, now) => new Set(Object.entries(pres).filter(([, ts]) => now - ts < ONLINE_MS).map(([p]) => p));
  // la presencia se renueva cada 5 s (no en cada consulta); el vencimiento de la lista, solo de vez en cuando
  const REFRESCO_PRES = 5000;
  async function actividad(code) {
    const all = await getStore().hgetall(actKey(code));
    const out = {};
    for (const [p, ts] of Object.entries(all)) out[p] = Number(ts);
    return out;
  }
  // ¿hace 8 minutos que no juega? (sin dato: desde que entró, o desde que arrancó el servidor)
  const quietoDesde = (r, actv, p) => Math.max(actv[p] || 0, r.jugadores[p]?.unido || 0, ARRANQUE);
  const estaQuieto = (r, actv, p, now) => !String(p).startsWith('bot') && now - quietoDesde(r, actv, p) > AFK_MS;
  const tocar = (code, pid, nuevo) => getStore().hset(presKey(code), pid, String(Date.now()), nuevo || azar() < 0.05 ? 3600 : 0);

  function contexto(r, extra) {
    const ctx = {
      now: Date.now(),
      ...extra,
      evento(e) {
        r.evSeq = (r.evSeq || 0) + 1;
        r.ev.push({ ...e, id: r.evSeq, ts: Date.now() });
        if (r.ev.length > MAX_EV) r.ev.splice(0, r.ev.length - MAX_EV);
      },
      sistema(texto) {
        ctx.evento({ k: 'chat', sistema: true, texto });
      },
    };
    ctx.online = enLinea(ctx.pres || {}, ctx.now);
    return ctx;
  }

  async function nuevaSala({ code, pid, nombre, uid, opciones }) {
    const r = {
      code,
      juego: id,
      host: pid,
      jugadores: {},
      ev: [],
      evSeq: 0,
      rev: 1,
      creada: Date.now(),
      act: Date.now(), // última acción de una persona (para cerrar las salas abandonadas)
      publica: !!opciones?.publica,
    };
    const ctx = contexto(r, { pid, pres: {} });
    Object.assign(r, def.nueva(opciones || {}, ctx));
    if (pid) agregarJugador(r, pid, { nombre, uid }, ctx);
    return r;
  }

  // Lo que se ve de la cuenta en la sala: usuario (para la foto), foto, banner y portada
  const fichaDe = (u) => {
    if (!u) return null;
    const p = limpiarPerfil(u.perfil);
    return { usuario: u.usuario, foto: p.foto || 0, banner: bannerDePerfil(p), portada: p.portada || 0 };
  };
  function agregarJugador(r, pid, { nombre, uid, look, ficha }, ctx) {
    const ya = r.jugadores[pid];
    if (ya) {
      ya.nombre = nombre;
      if (uid) ya.uid = uid;
      if (look) ya.look = limpiarLook(look);
      if (ficha) ya.ficha = ficha;
      return ya;
    }
    const j = { pid, nombre, uid: uid || undefined, unido: Date.now(), look: look ? limpiarLook(look) : undefined, ficha: ficha || undefined };
    r.jugadores[pid] = j;
    def.unirse?.(r, j, ctx);
    return j;
  }

  async function crear({ pid, nombre, uid, opciones, code: fijo }) {
    const store = getStore();
    for (let i = 0; i < 8; i++) {
      const code = fijo || Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ALFABETO[b % ALFABETO.length]).join('');
      const r = await nuevaSala({ code, pid, nombre, uid, opciones });
      if (await store.setNX(clave(code), JSON.stringify(r), TTL * 1000)) {
        if (pid) await tocar(code, pid);
        await actualizarLobby(r, pid ? { [pid]: Date.now() } : {});
        return r;
      }
      if (fijo) return cargar(fijo);
    }
    throw new Error('No se pudo crear la sala');
  }

  // Lee, aplica fn y guarda con candado. fn(r, ctx) puede devolver { error }.
  async function mutar(code, fn, extra = {}) {
    const store = getStore();
    const token = crypto.randomUUID();
    let ok = false;
    for (let i = 0; i < 80 && !ok; i++) {
      ok = await store.setNX(candado(code), token, 4000);
      if (!ok) await sleep(25 + Math.random() * 35);
    }
    if (!ok) return { error: 'La sala está ocupada, probá de nuevo' };
    const tomado = Date.now();
    try {
      const r = await cargar(code);
      if (!r) return { noExiste: true };
      const pres = await presencia(code);
      const antesTxt = JSON.stringify(r);
      const antes = JSON.parse(antesTxt);
      const ctx = contexto(r, { pres, ...extra });
      const res = (await fn(r, ctx)) || {};
      if (JSON.stringify(r) !== antesTxt) {
        r.rev = (r.rev || 0) + 1;
        await store.set(clave(code), JSON.stringify(r), TTL);
        await actualizarLobby(r, pres);
        if (def.despues) await def.despues(r, antes, ctx);
      }
      return { ...res, r, pres };
    } finally {
      // si terminó bien antes de que venza el candado, sigue siendo nuestro: se suelta con una sola operación
      if (Date.now() - tomado < 3000 || (await store.get(candado(code))) === token) await store.del(candado(code));
    }
  }

  // ---------------------------------------------------------- salas abandonadas
  // Solo bots (ninguna persona conectada) o nadie hizo nada en 25 min (un partido en juego cuenta desde que empezó).
  // Las personas AFK (8 min sin jugar) no cuentan: una sala con solo bots y gente AFK es una sala abandonada.
  function abandonada(r, pres, now = Date.now(), actv = {}) {
    const desde = Math.max(r.act || r.creada || 0, r.inicio || 0);
    const gente = Object.keys(r.jugadores || {}).some((p) => now - (pres[p] || 0) < SIN_GENTE_MS && !estaQuieto(r, actv, p, now));
    if (r.publica) return !gente && now - (r.creada || 0) > SIN_GENTE_MS;
    return (!gente && now - (r.creada || 0) > SIN_GENTE_MS) || (!!desde && now - desde > INACTIVA_MS);
  }
  async function cerrarSala(code) {
    const store = getStore();
    await store.del(clave(code));
    await store.del(presKey(code));
    await store.del(actKey(code));
    await store.hdel(LOBBY, [code]);
  }

  // ---------------------------------------------------------- lobby
  async function actualizarLobby(r, pres) {
    if (!def.lobby) return;
    const ctx = contexto(r, { pres });
    const resumen = def.lobby(r, ctx);
    if (!resumen) return getStore().hdel(LOBBY, [r.code]);
    await getStore().hset(LOBBY, r.code, JSON.stringify({ code: r.code, ...resumen, online: [...ctx.online].length, act: Date.now(), accion: Math.max(r.act || r.creada || 0, r.inicio || 0) }));
  }

  async function listarLobby() {
    const store = getStore();
    const all = await store.hgetall(LOBBY);
    const now = Date.now();
    const lista = [];
    const viejas = [];
    for (const [code, raw] of Object.entries(all)) {
      let s;
      try {
        s = JSON.parse(raw);
      } catch {
        viejas.push(code);
        continue;
      }
      if (now - s.act > 6 * 3600_000) viejas.push(code);
      else if (s.accion && now - s.accion > INACTIVA_MS) viejas.push(code);
      else if (now - s.act < 60_000 && s.online > 0) lista.push(s);
    }
    if (viejas.length) await store.hdel(LOBBY, viejas);
    return lista.sort((a, b) => b.act - a.act).slice(0, 60);
  }

  // ---------------------------------------------------------- lo que recibe cada navegador
  function mensaje(r, pid, pres, { cursor = null, h = null, primera = false } = {}) {
    const now = Date.now();
    const ctx = contexto(r, { pid, pres, jugador: pid ? r.jugadores[pid] : null });
    const jugadores = Object.values(r.jugadores).map((j) => ({ id: idPublico(j.pid), nombre: j.nombre, online: ctx.online.has(j.pid), cuenta: !!j.uid, look: j.look || null, ...(j.ficha || {}) }));
    const estado = { code: r.code, host: idPublico(r.host), yo: pid ? idPublico(pid) : null, jugadores, ...def.vista(r, ctx) };
    const hs = hash(JSON.stringify(estado));
    const eventos = [];
    for (const e of r.ev) {
      if (!primera && cursor != null && e.id <= cursor) continue;
      if (primera && e.k !== 'chat') continue; // al entrar: solo el historial del chat
      if (e.para && !e.para.includes(pid)) continue;
      const { para, ...pub } = e;
      eventos.push(pub);
    }
    return { estado: primera || hs !== h ? estado : null, eventos, cursor: r.evSeq || 0, h: hs, now };
  }

  const now0 = () => Date.now();
  async function encuesta(request, code, body, url) {
    const q = body || Object.fromEntries(url.searchParams);
    const pid = limpiarPid(q.pid);
    const cursor = q.cursor === undefined || q.cursor === null || q.cursor === '' ? null : Number(q.cursor);
    const msg = body?.msg || null;
    if (!code) return json({ noExiste: true }, 404);
    let r = await cargar(code);
    if (!r && def.publicas?.[code]) r = await crear({ code, opciones: { ...def.publicas[code], publica: true } });
    if (!r) return json({ noExiste: true }, 404);
    let pres = await presencia(code);
    // actividad de verdad: una acción (apostar, chatear, entrar) o el aviso del navegador de que la persona juega
    let actv = await actividad(code);
    // una mesa pública que quedó sola (sin nadie jugando hace 2 min) arranca de cero antes de que entre alguien:
    // nada de bots ni lugares ocupados por gente que se fue
    if (def.publicas?.[code] && !(pid && now0() - (pres[pid] || 0) < SIN_GENTE_MS) && abandonada(r, pres, now0(), actv)) {
      const estaba = pid && r.jugadores[pid] && msg?.t !== 'join', afk = estaba && estaQuieto(r, actv, pid, now0());
      await cerrarSala(code);
      r = await crear({ code, opciones: { ...def.publicas[code], publica: true } });
      // quien seguía "adentro" de la mesa vieja se entera de que ya no está (y si era por AFK, vuelve a la lobby)
      if (estaba) return json({ noExiste: true, cerrada: true, ...(afk ? { afk: true } : {}) }, 404);
      pres = await presencia(code);
      actv = {};
    }
    if (pid && (msg || q.act) && Date.now() - (actv[pid] || 0) > 20_000) {
      actv[pid] = Date.now();
      await getStore().hset(actKey(code), pid, String(actv[pid]), !Object.keys(actv).length || azar() < 0.05 ? 3600 * 24 : 0);
    }
    // AFK: 8 minutos sin jugar → afuera de la sala (el navegador vuelve a la lobby). Se borra su presencia, así
    // deja de contar como conectado, la sala lo saca y, si no queda nadie más, se cierra (nada de salas de bots).
    if (pid && r.jugadores[pid] && estaQuieto(r, actv, pid, Date.now())) {
      await getStore().hdel(presKey(code), [pid]);
      delete pres[pid];
      if (abandonada(r, pres, Date.now(), actv)) await cerrarSala(code);
      return json({ noExiste: true, afk: true }, 404);
    }
    if (pid && (q.ping || msg) && !(Date.now() - (pres[pid] || 0) < REFRESCO_PRES)) {
      const antes = pres[pid] || 0;
      await tocar(code, pid, !antes);
      pres[pid] = Date.now();
      // horas de juego (para el perfil y el podio): el rato desde la última vez que se lo vio en la sala, si es poco,
      // y solo si el navegador avisa que la persona está jugando (act: tocó algo hace poco y la pestaña se ve).
      // Antes contaba cualquier pestaña abierta, y alguien que dejó el casino abierto sumó 9 horas.
      const uid = r.jugadores[pid]?.uid, dt = pres[pid] - antes;
      if (uid && cuentaTiempo(q, antes, pres[pid])) sumarTiempo(uid, id, dt).catch(() => {});
    }
    let error;

    if (msg && pid) {
      const u = msg.t === 'join' ? await usuarioActual(request) : null;
      const res = await mutar(code, async (rm, ctx) => {
        rm.act = Date.now();
        if (msg.t === 'join') {
          const rechazo = def.admitir?.(rm, pid);
          if (rechazo) return { error: rechazo };
          // el personaje: el de la cuenta, o el que trae el navegador
          agregarJugador(rm, pid, { nombre: u?.nombre || limpiarNombre(msg.nombre), uid: u?.id, look: u?.look || msg.look || null, ficha: fichaDe(u) }, ctx);
          if (!rm.host || !rm.jugadores[rm.host]) rm.host = pid;
          return {};
        }
        const jugador = rm.jugadores[pid];
        if (msg.t === 'chat') {
          const texto = String(msg.texto ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 280);
          if (texto && jugador) ctx.evento({ k: 'chat', de: idPublico(pid), nombre: jugador.nombre, texto });
          return {};
        }
        if (!jugador) return { error: 'Entrá a la sala primero' };
        return def.accion(rm, msg, { ...ctx, pid, jugador, esHost: rm.host === pid });
      });
      if (res.noExiste) return json({ noExiste: true }, 404);
      error = res.error;
      if (res.r) ({ r, pres } = res);
      // para "jugaste hace poco": quiénes con cuenta compartieron esta sala
      if (msg.t === 'join' && u && res.r) await anotarJuntos([u.id, ...Object.values(res.r.jugadores).map((j) => j.uid)]).catch(() => {});
    }

    const now = Date.now();
    // los AFK que todavía figuran conectados dejan de figurar (los saca la poda de abajo y el juego libera su lugar)
    const dormidos = Object.keys(r.jugadores).filter((p) => p !== pid && pres[p] && estaQuieto(r, actv, p, now));
    if (dormidos.length) {
      await getStore().hdel(presKey(code), dormidos);
      for (const p of dormidos) delete pres[p];
    }
    if (abandonada(r, pres, now, actv)) {
      await cerrarSala(code);
      // una mesa pública vuelve a arrancar de cero (sin bots ni gente vieja) para quien llega
      if (!def.publicas?.[code] || (pid && r.jugadores[pid])) return json({ noExiste: true, cerrada: true }, 404);
      r = await crear({ code, opciones: { ...def.publicas[code], publica: true } });
      pres = await presencia(code);
    }
    // Los que se fueron (más de 3 min sin aparecer) salen de la sala, si el juego lo permite en ese momento
    // (así no quedan salas "llenas" de fantasmas ni con un anfitrión que ya no está).
    if (def.podar) {
      const idos = Object.keys(r.jugadores).filter((p) => p !== pid && now - (pres[p] || 0) > AUSENTE_MS);
      if (idos.length) {
        const res = await mutar(code, (rm, ctx) => def.podar(rm, idos.filter((p) => rm.jugadores[p] && now - (ctx.pres?.[p] || 0) > AUSENTE_MS), ctx));
        if (res.r) ({ r, pres } = res);
      }
    }
    // Lo que sigue no puede tirar abajo la respuesta: si la acción (por ejemplo, entrar) ya se aplicó, un error
    // acá se devolvía como 500 y el navegador avisaba "No se pudo enviar" aunque hubiera entrado igual.
    if (def.tick && now >= (def.proximo ? def.proximo(r, contexto(r, { pres })) : now)) {
      const res = await mutar(code, (rm, ctx) => def.tick(rm, ctx)).catch(() => ({}));
      if (res.r) ({ r, pres } = res);
    } else if (pid && r.jugadores[pid] && azar() < 0.1) {
      await actualizarLobby(r, pres).catch(() => {});
    }
    const out = mensaje(r, pid, pres, { cursor, h: q.h || null, primera: msg?.t === 'join' });
    if (error) out.error = error;
    if (def.extra) Object.assign(out, await Promise.resolve().then(() => def.extra(r, pid)).catch(() => ({})));
    return json(out);
  }

  // ---------------------------------------------------------- API: /api/<id>/…
  async function handle(request) {
    try {
      const ruta = subruta(request, [`/api/${id}`]);
      const url = new URL(request.url);
      if (ruta === '/crear' && request.method === 'POST') {
        const b = await readJson(request);
        const pid = limpiarPid(b.pid);
        if (!pid) return json({ error: 'Identificador inválido' }, 400);
        const u = await usuarioActual(request);
        const r = await crear({ pid, nombre: u?.nombre || limpiarNombre(b.nombre), uid: u?.id, opciones: b.opciones || {} });
        return json({ code: r.code });
      }
      if (ruta === '/lobby' && request.method === 'GET') {
        return json({ salas: await listarLobby() }, 200, { 'access-control-allow-origin': '*' });
      }
      const m = ruta.match(/^\/salas\/([A-Za-z0-9-]{3,16})$/);
      if (m) return await encuesta(request, limpiarCodigo(m[1]), request.method === 'POST' ? await readJson(request) : null, url);
      if (def.rutas) {
        const res = await def.rutas(ruta, request, { json, readJson, usuarioActual, limpiarPid });
        if (res) return res;
      }
      return json({ error: 'No encontrado' }, 404);
    } catch (e) {
      return serverError(e);
    }
  }

  return { handle, crear, cargar, mutar, presencia, tocar, listarLobby, mensaje };
}

// Los pid son secretos (sirven para reclamar tu asiento): afuera se muestra un id derivado.
export function idPublico(pid) {
  if (!pid) return null;
  return hash('cadalado:' + pid);
}
