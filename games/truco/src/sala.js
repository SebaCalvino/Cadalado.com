// La sala de TRUKEADOS (truco-room.js, un Durable Object con WebSockets y alarmas) corriendo en las salas de
// cadalado, que funcionan por consultas: cada navegador pregunta "¿qué hay de nuevo desde N?" (en Cloudflare,
// el objeto de la sala hace esas consultas por él y le avisa por WebSocket; ver worker/objeto.js).
//
// Por cada pedido se arma la sala desde el almacén con un ctx de mentira:
//  - storage: un objeto guardado junto con la sala (lo que la sala guarda en su base).
//  - alarma: una hora guardada; si ya venció, se corre antes de contestar.
//  - WebSockets: un "socket" por navegador (su pid) con una cola de mensajes numerados. El navegador recibe
//    lo que hay después de su cursor. Si deja de consultar un rato, se cierra (como un WebSocket cortado).
//  - env.LOBBY: las mesas públicas en el almacén de siempre (lobby:truco); los bots no guardan lo aprendido.
//  - cuentas: las de cadalado (auth.js y matches.js).
import { TrucoRoom } from './truco-room.js';
import { getStore } from '../../../shared/store.js';
import { MODES, DEFAULT_TARGET, TARGETS, roomOptions, ELO_START, MATCH } from '../public/js/config.js';
import { newRoomCode } from './util.js';

globalThis.WebSocket ||= { OPEN: 1 };

const ROOM_TTL = 3 * 24 * 3600;
const GONE_MS = 20_000; // un navegador que no consulta hace 20 s se fue (se cierra su socket)
const MAX_QUEUE = 400;
const LOBBY = 'lobby:truco';
// Mesa sin nadie que consulte hace 8 min: queda en suspensión (sale de la lista, no corre nada y se borra sola
// en unas horas si nadie vuelve). Si alguien vuelve antes, sigue donde estaba.
const SUSPENDER_MS = 8 * 60_000, SUSPENDIDA_TTL = 6 * 3600;
const roomKey = (code) => `truco:${code}`;
const lockKey = (code) => `lock:truco:${code}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// lo que la sala tiene en memoria y en un Durable Object sobreviviría entre mensajes: se guarda con la sala
const MEMORIA = ['gaze', 'gazeSince', 'lastBotChat', 'lastSena', 'learnBuf', 'learnDue', 'lookLog', 'matchDue'];

export const cleanPid = (pid) => (/^[A-Za-z0-9_-]{8,64}$/.test(String(pid ?? '')) ? String(pid) : null);
export const cleanCode = (c) => (/^\d{5}$/.test(String(c ?? '')) ? String(c) : null);

// ------------------------------------------------------------------ lobby (mesas públicas)
const lobby = {
  async upsert(summary) {
    if (summary.show) return;
    await getStore().hset(LOBBY, summary.code, JSON.stringify({ ...summary, updatedAt: Date.now() }), ROOM_TTL);
  },
  brains: async () => ({}),
  learn: async () => ({}),
  memoGet: async () => [],
  memoPut: async () => 0,
};
const env0 = { LOBBY: { idFromName: () => 'global', get: () => new Proxy(lobby, { get: (o, k) => o[k] || (async () => ({})) }) } };

export async function listarLobby() {
  const store = getStore();
  const all = await store.hgetall(LOBBY);
  const now = Date.now();
  const open = [], live = [], viejas = [];
  for (const [code, raw] of Object.entries(all)) {
    let r;
    try { r = JSON.parse(raw); } catch { viejas.push(code); continue; }
    const age = now - (r.updatedAt || 0);
    // la lista se actualiza solo cuando pasa algo: si hace rato que no, se mira si alguien sigue en la mesa
    if (r.status !== 'ended' && age > 3 * 60_000 && (await suspenderSiVacia(code, now))) { viejas.push(code); continue; }
    if ((r.online === 0 && age > 10 * 60_000) || (r.status === 'ended' && age > 5 * 60_000) || age > 24 * 3600_000) {
      viejas.push(code);
      continue;
    }
    if (!r.isPublic || r.online === 0) continue;
    if (r.status === 'lobby' && r.free > 0) open.push(r);
    else if (r.status === 'playing') live.push(r);
  }
  if (viejas.length) await store.hdel(LOBBY, viejas).catch(() => null);
  const byRecent = (a, b) => b.updatedAt - a.updatedAt;
  return { open: open.sort(byRecent).slice(0, 30), live: live.sort(byRecent).slice(0, 30) };
}

// ¿Nadie consulta la mesa hace más de SUSPENDER_MS? Entonces queda suspendida (y se la saca de la lista).
async function suspenderSiVacia(code, now = Date.now()) {
  const store = getStore();
  let blob;
  try { blob = JSON.parse(await store.get(roomKey(code))); } catch { return true; }
  if (!blob) return true;
  const ultimo = Math.max(0, ...Object.values(blob.socks || {}).map((d) => d?.seen || 0));
  if (now - ultimo < SUSPENDER_MS) return false;
  if (!blob.suspendida) { blob.suspendida = now; await store.set(roomKey(code), JSON.stringify(blob), SUSPENDIDA_TTL); }
  return true;
}

async function buscarAbierta(mode, elo) {
  const { open } = await listarLobby();
  const near = (x) => x.quick && (elo == null || x.elo == null || Math.abs(x.elo - elo) <= MATCH.joinRange);
  return open.filter((x) => x.mode === mode && near(x)).sort((a, b) => a.free - b.free)[0]?.code || null;
}

// ------------------------------------------------------------------ la sala armada desde el almacén
class Socket {
  constructor(d, blob) {
    this.d = d; // { att, q: [[n, texto]], seen }
    this.blob = blob;
    this.readyState = 1;
  }
  send(s) {
    this.d.q.push([++this.blob.seq, s]);
    if (this.d.q.length > MAX_QUEUE) this.d.q.splice(0, this.d.q.length - MAX_QUEUE);
  }
  serializeAttachment(a) {
    this.d.att = a;
  }
  deserializeAttachment() {
    return this.d.att;
  }
  close() {
    this.readyState = 3;
  }
}

function crearStorage(blob) {
  const st = blob.st;
  const copia = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  return {
    async get(k) {
      if (Array.isArray(k)) return new Map(k.filter((x) => x in st).map((x) => [x, copia(st[x])]));
      return copia(st[k]);
    },
    async put(k, v) {
      if (typeof k === 'object') for (const [a, b] of Object.entries(k)) st[a] = copia(b);
      else st[k] = copia(v);
    },
    async delete(k) {
      for (const x of [].concat(k)) delete st[x];
    },
    async list({ prefix = '', limit = Infinity } = {}) {
      return new Map(Object.entries(st).filter(([k]) => k.startsWith(prefix)).slice(0, limit).map(([k, v]) => [k, copia(v)]));
    },
    async setAlarm(t) {
      blob.alarm = Number(t);
    },
    async deleteAlarm() {
      blob.alarm = null;
    },
    async getAlarm() {
      return blob.alarm;
    },
  };
}

async function armar(blob, perfiles) {
  blob.socks ||= {};
  blob.seq ||= 0;
  const sockets = new Map(Object.entries(blob.socks).map(([pid, d]) => [pid, new Socket(d, blob)]));
  let listo;
  const ctx = {
    storage: crearStorage(blob),
    getWebSockets: () => [...sockets.values()].filter((s) => s.readyState === 1),
    acceptWebSocket: () => {},
    blockConcurrencyWhile: (fn) => (listo = fn()),
  };
  const env = { ...env0, perfiles, perfilesSentados: new Map(blob.perfiles || []) };
  const room = new TrucoRoom(ctx, env);
  await listo;
  for (const k of MEMORIA) if (blob.mem?.[k] !== undefined) room[k] = blob.mem[k];
  return { room, sockets, env };
}

function guardarMemoria(blob, room, env) {
  blob.mem = Object.fromEntries(MEMORIA.map((k) => [k, room[k]]).filter(([, v]) => v !== undefined));
  // los perfiles de los que están sentados (para "sit" de alguien que entró mirando y para la revancha)
  const sentados = new Set((room.room?.seats || []).filter((s) => s && !s.bot).map((s) => s.pid));
  const m = new Map(env.perfilesSentados);
  for (const p of env.perfiles.values()) m.set(p.id, p);
  blob.perfiles = [...m].filter(([id]) => sentados.has(id) || [...env.perfiles.values()].some((p) => p.id === id)).slice(-12);
}

async function cargar(code) {
  const raw = await getStore().get(roomKey(code));
  return raw ? JSON.parse(raw) : null;
}

// Lee, cambia y guarda la sala con un candado (varios pedidos a la vez no se pisan).
async function conSala(code, fn, { crear = false } = {}) {
  const store = getStore();
  const token = crypto.randomUUID();
  let locked = false;
  for (let i = 0; i < 80 && !locked; i++) {
    locked = await store.setNX(lockKey(code), token, 6000);
    if (!locked) await sleep(25 + Math.random() * 40);
  }
  if (!locked) return { error: 'La mesa está ocupada, probá de nuevo' };
  try {
    let blob = await cargar(code);
    if (!blob) {
      if (!crear) return { notfound: true };
      blob = { st: {}, alarm: null, socks: {}, seq: 0 };
    }
    const res = await fn(blob);
    if (res?.noGuardar) return res;
    await store.set(roomKey(code), JSON.stringify(blob), ROOM_TTL);
    return res || {};
  } finally {
    if ((await store.get(lockKey(code))) === token) await store.del(lockKey(code));
  }
}

// Corre las alarmas vencidas y cierra los sockets de los que no consultan hace rato.
async function ponerAlDia(blob, room, sockets) {
  const now = Date.now();
  for (const [pid, s] of sockets) {
    if (now - (s.d.seen || 0) <= GONE_MS) continue;
    s.readyState = 3;
    sockets.delete(pid);
    delete blob.socks[pid];
    try { await room.webSocketClose(s, 1001); } catch (e) { console.error('truco close', e); }
  }
  for (let i = 0; i < 6 && blob.alarm != null && Date.now() >= blob.alarm; i++) {
    blob.alarm = null;
    try { await room.alarm(); } catch (e) { console.error('truco alarm', e); }
  }
}

// ------------------------------------------------------------------ lo que usa api.js
export async function crearSala(opts, perfil) {
  for (let i = 0; i < 20; i++) {
    const code = newRoomCode();
    const res = await conSala(code, async (blob) => {
      const { room, env } = await armar(blob, new Map([['t', perfil]]));
      const r = await room.create({ code, ...opts, pid: perfil.id, name: perfil.username });
      if (!r.ok) return { noGuardar: true, ok: false };
      guardarMemoria(blob, room, env);
      return { ok: true };
    }, { crear: true });
    if (res.ok) return code;
  }
  throw new Error('No se pudo crear la mesa');
}

export async function crear(body, perfil) {
  return crearSala({
    mode: MODES[body.mode] ? body.mode : '1v1',
    target: TARGETS.includes(Number(body.target)) ? Number(body.target) : DEFAULT_TARGET,
    options: roomOptions(body.options),
    isPublic: !!body.isPublic,
    rated: body.rated !== false,
  }, perfil);
}

export async function rapida(body, perfil) {
  const mode = MODES[body.mode] ? body.mode : '1v1';
  const elo = perfil[`elo_${mode}`] ?? ELO_START;
  const found = await buscarAbierta(mode, elo);
  if (found) return { code: found, joined: true };
  const code = await crearSala({ mode, target: DEFAULT_TARGET, options: roomOptions(), isPublic: true, quick: { elo } }, perfil);
  return { code, joined: false };
}

export async function info(code) {
  const blob = await cargar(code);
  if (!blob) return { exists: false };
  const { room } = await armar(blob, new Map());
  return room.info();
}

export async function mia(code, perfil) {
  const blob = await cargar(code);
  if (!blob) return { playing: false };
  const { room } = await armar(blob, new Map());
  return room.mine(perfil.id);
}

// Una consulta de un navegador: (opcional) un mensaje, y lo nuevo desde su cursor.
// perfil: la cuenta de cadalado de quien consulta (o la de invitado); se usa al entrar.
export async function consulta(code, { pid, cursor, msg }, perfil) {
  const res = await conSala(code, async (blob) => {
    const perfiles = new Map();
    if (perfil) {
      const token = crypto.randomUUID();
      perfiles.set(token, perfil);
      if (msg?.t === 'join') msg = { ...msg, token };
    }
    const { room, sockets, env } = await armar(blob, perfiles);
    if (!room.room) return { noGuardar: true, notfound: true };
    let s = sockets.get(pid);
    if (!s && pid) {
      blob.socks[pid] = { att: { pid: null }, q: [], seen: Date.now() };
      s = new Socket(blob.socks[pid], blob);
      sockets.set(pid, s);
    }
    if (s) {
      s.d.seen = Date.now();
      if (msg?.t === 'join') s.d.q = []; // entra de nuevo (recargó): arranca de cero
      else if (cursor != null) s.d.q = s.d.q.filter(([n]) => n > cursor); // lo que ya recibió
    }
    await ponerAlDia(blob, room, sockets);
    if (msg && s) {
      try { await room.webSocketMessage(s, JSON.stringify(msg)); } catch (e) { console.error('truco msg', e); }
      if (blob.alarm != null && Date.now() >= blob.alarm) await ponerAlDia(blob, room, sockets);
    }
    guardarMemoria(blob, room, env);
    const q = s ? s.d.q.filter(([n]) => msg?.t === 'join' || cursor == null || n > cursor) : [];
    return { msgs: q.map(([, t]) => JSON.parse(t)), cursor: q.length ? q.at(-1)[0] : cursor ?? blob.seq };
  });
  if (res.notfound) return { msgs: [{ t: 'notfound' }], cursor: null, status: 404 };
  if (res.error) return { msgs: [{ t: 'error', msg: res.error }], cursor };
  return res;
}
