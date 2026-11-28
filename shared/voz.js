// Chat de voz de la lobby: los que están en la misma lobby y se sumaron a la voz se hablan con el micrófono,
// en la lobby y adentro de los juegos. El audio va directo entre los navegadores (WebRTC); el club solo
// lleva quién está en la voz y las "señales" para conectarse (oferta y respuesta), que duran segundos.
// Una sola consulta hace todo: "sigo en la voz" (o no), manda mis señales y me trae las que me llegaron.
import { getStore } from './store.js';

const VIVO_MS = 40_000; // igual que la lobby
const EN_VOZ_MS = 15_000; // si no confirma en 15 s, se fue de la voz
const SESION = /^[A-Za-z0-9]{6,24}$/;
const MAX_SDP = 16_000;
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

// En Cloudflare, se le avisa al instante por WebSocket a quien le llegó una señal (o a toda la lobby si
// alguien entró o salió de la voz), para que no tenga que esperar a la próxima consulta.
export const avisosVoz = { alCambiar: null }; // (grupoId, miembroId | null)

export async function voz(yo, body = {}) {
  const s = getStore();
  const gid = await s.get(`grupo-de:${yo.k}`);
  const g = gid ? parse(await s.get(`grupo:${gid}`)) : null;
  const ahora = Date.now();
  const vivos = new Map((g?.miembros || []).filter((m) => m.id && ahora - m.visto < VIVO_MS).map((m) => [m.id, m]));
  const yoM = g?.miembros.find((m) => m.k === yo.k && m.id);
  if (!yoM) return { miId: null, grupo: null, miembros: 0, participantes: [], senales: [] };

  const clave = `voz:${g.id}`;
  const todos = await s.hgetall(clave);
  const antes = parse(todos[yoM.id]);
  const on = !!body.on && SESION.test(String(body.sesion || ''));
  let cambio = false;
  if (on) {
    const mio = { sesion: String(body.sesion), mute: !!body.mute, t: ahora };
    const distinto = !antes || antes.sesion !== mio.sesion || antes.mute !== mio.mute || ahora - antes.t > EN_VOZ_MS;
    if (distinto || ahora - antes.t > 4000) await s.hset(clave, yoM.id, JSON.stringify(mio), 3600);
    todos[yoM.id] = JSON.stringify(mio);
    cambio = distinto;
  } else if (antes) {
    await s.hdel(clave, [yoM.id]);
    delete todos[yoM.id];
    cambio = true;
  }

  const enVoz = new Map();
  for (const [id, txt] of Object.entries(todos)) {
    const e = parse(txt);
    if (e && ahora - e.t < EN_VOZ_MS && vivos.has(id)) enVoz.set(id, e);
  }

  // mis señales: solo a alguien de mi lobby que esté en la voz
  if (on) {
    for (const x of Array.isArray(body.senales) ? body.senales.slice(0, 8) : []) {
      const para = String(x?.para || '');
      const tipo = x?.tipo === 'offer' || x?.tipo === 'answer' ? x.tipo : null;
      const sdp = typeof x?.sdp === 'string' ? x.sdp : '';
      if (!tipo || !enVoz.has(para) || para === yoM.id || !sdp || sdp.length > MAX_SDP) continue;
      if (!SESION.test(String(x.sesionPara || ''))) continue;
      await s.lpush(`voz:buzon:${para}`, JSON.stringify({ de: yoM.id, sesion: String(body.sesion), sesionPara: String(x.sesionPara), tipo, sdp, t: ahora }), 30, 60);
      avisosVoz.alCambiar?.(g.id, para);
    }
  }

  // las que me llegaron (se leen una vez)
  let senales = [];
  if (on) {
    const buzon = `voz:buzon:${yoM.id}`;
    const lista = await s.lrange(buzon, 0, 29);
    if (lista.length) {
      await s.del(buzon);
      senales = lista.map(parse).filter((x) => x && ahora - x.t < 30_000 && x.sesionPara === body.sesion).reverse();
    }
  }
  if (cambio) avisosVoz.alCambiar?.(g.id, null);

  return {
    miId: yoM.id,
    grupo: g.id,
    miembros: vivos.size,
    participantes: [...enVoz].map(([id, e]) => {
      const m = vivos.get(id);
      return { id, nombre: m.nombre, usuario: m.usuario || null, foto: m.foto || 0, look: m.look || null, sesion: e.sesion, mute: !!e.mute, yo: id === yoM.id };
    }),
    senales,
  };
}
