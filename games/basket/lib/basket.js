// El basket de Poppy: el servidor lleva la sala (modo, equipos, personaje de cada uno, bots, nivel y resultado).
// El partido lo simula el navegador del anfitrión y lo manda por WebRTC (como La Canchita).
// Modos: clásico (5 contra 5, rojo contra azul) e inframundo (todos contra Poppy).
import { crearJuego, idPublico } from '../../../shared/salas.js';
import { registrarPartida } from '../../../shared/cuenta.js';
import { premiar, avisoPremios } from '../../../shared/premios.js';
import { getStore } from '../../../shared/store.js';
import { NPCS, POR_ID, elegirNpcs } from '../../../shared/public/npcs.js';
import { dicho } from '../../../shared/public/dichos.js';
import { partidoContraPoppy, leyenda } from '../../../shared/misiones.js';

const FIN_MS = 25_000;
const MINUTOS = [2, 4, 6, 8];
const MODOS = ['clasico', 'inframundo'];
const CUPO = 5;
const ROSTER = NPCS.filter((n) => n.look?.modelo).map((n) => n.id);
const azar = (a) => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
const de = (r, eq, online) => Object.keys(r.jugadores).filter((p) => r.equipos[p] === eq && (!online || online.has(p)));
// en el inframundo los vivos son el equipo rojo y Poppy juega solo (nadie puede ser Poppy)
const equipos = (r) => (r.modo === 'inframundo' ? ['rojo'] : ['rojo', 'azul']);

export const basket = crearJuego({
  id: 'basket',
  nueva(opts) {
    return {
      fase: 'lobby',
      modo: MODOS.includes(opts.modo) ? opts.modo : 'clasico',
      minutos: MINUTOS.includes(Number(opts.minutos)) ? Number(opts.minutos) : 4,
      dificultad: [0, 1, 2, 3].includes(Number(opts.dificultad)) ? Number(opts.dificultad) : 1,
      nivel: [0, 1, 2, 3, 4, 5].includes(Number(opts.nivel)) ? Number(opts.nivel) : 2,
      sustos: ['nunca', 'aveces', 'siempre'].includes(opts.sustos) ? opts.sustos : 'aveces',
      personajeInicial: ROSTER.includes(opts.personaje) ? opts.personaje : null,
      equipos: {}, personaje: {}, participantes: [], bots: { rojo: [], azul: [] },
      partidoN: 0, marcador: [0, 0], ganador: null, puntos: {}, fin: 0,
    };
  },
  unirse(r, j) {
    const pid = j.pid;
    if (!r.personaje[pid]) r.personaje[pid] = (Object.keys(r.personaje).length === 0 && r.personajeInicial) || azar(ROSTER);
    if (r.equipos[pid] && r.equipos[pid] !== 'afuera') return;
    if (r.modo === 'inframundo') { r.equipos[pid] = de(r, 'rojo').length < CUPO ? 'rojo' : 'afuera'; return; }
    const a = de(r, 'rojo').length, b = de(r, 'azul').length;
    r.equipos[pid] = a <= b && a < CUPO ? 'rojo' : b < CUPO ? 'azul' : a < CUPO ? 'rojo' : 'afuera';
  },
  accion(r, msg, ctx) {
    const { pid } = ctx;
    switch (msg.t) {
      case 'equipo': {
        if (!['rojo', 'azul', 'afuera'].includes(msg.e)) return {};
        if (msg.e === 'azul' && r.modo === 'inframundo') return { error: 'En el inframundo juegan todos contra Poppy' };
        if (r.fase === 'partido' && r.participantes.includes(pid)) return { error: 'Esperá a que termine el partido' };
        if (msg.e !== 'afuera' && de(r, msg.e, ctx.online).filter((p) => p !== pid).length >= CUPO) return { error: 'Ese equipo está lleno' };
        r.equipos[pid] = msg.e;
        return {};
      }
      case 'personaje': {
        if (!ROSTER.includes(msg.id)) return { error: 'Ese personaje no existe' };
        if (r.fase === 'partido' && r.participantes.includes(pid)) return { error: 'Esperá a que termine el partido' };
        r.personaje[pid] = msg.id;
        return {};
      }
      case 'config': {
        if (!ctx.esHost || r.fase === 'partido') return {};
        if (MODOS.includes(msg.modo) && msg.modo !== r.modo) {
          r.modo = msg.modo;
          // al pasar al inframundo, los del azul se pasan a los vivos (si hay lugar)
          if (r.modo === 'inframundo') for (const p of de(r, 'azul')) r.equipos[p] = de(r, 'rojo').length < CUPO ? 'rojo' : 'afuera';
        }
        if (MINUTOS.includes(Number(msg.minutos))) r.minutos = Number(msg.minutos);
        if ([0, 1, 2, 3].includes(Number(msg.dificultad))) r.dificultad = Number(msg.dificultad);
        if ([0, 1, 2, 3, 4, 5].includes(Number(msg.nivel))) r.nivel = Number(msg.nivel);
        if (['nunca', 'aveces', 'siempre'].includes(msg.sustos)) r.sustos = msg.sustos;
        return {};
      }
      case 'empezar': {
        if (!ctx.esHost) return { error: 'Arranca quien armó la sala' };
        if (r.fase === 'partido') return {};
        const online = new Set([...ctx.online, pid]);
        const listas = Object.fromEntries(['rojo', 'azul'].map((e) => [e, equipos(r).includes(e) ? de(r, e, online) : []]));
        if (!listas.rojo.length && !listas.azul.length) return { error: 'Tiene que jugar al menos una persona' };
        r.participantes = [...listas.rojo, ...listas.azul];
        const usados = new Set(r.participantes.map((p) => r.personaje[p]));
        const libres = elegirNpcs(ROSTER.length, crypto.getRandomValues(new Uint32Array(1))[0]).filter((id) => ROSTER.includes(id) && !usados.has(id));
        r.bots = { rojo: [], azul: [] };
        for (const eq of equipos(r)) while (r.bots[eq].length < CUPO - listas[eq].length) r.bots[eq].push(libres.shift() || azar(ROSTER));
        r.partidoN += 1; r.fase = 'partido'; r.marcador = [0, 0]; r.ganador = null; r.puntos = {};
        ctx.sistema(r.modo === 'inframundo' ? `Se abrió el inframundo. Todos contra Poppy, ${r.minutos} minutos.` : `¡Salto inicial! 5 contra 5, ${r.minutos} minutos.`);
        return {};
      }
      case 'resultado': {
        if (r.fase !== 'partido' || !r.participantes.includes(pid) || Number(msg.n) !== r.partidoN) return {};
        const mk = Array.isArray(msg.marcador) ? msg.marcador.slice(0, 2).map((x) => Math.max(0, Math.min(999, Math.floor(Number(x) || 0)))) : [0, 0];
        r.marcador = mk;
        r.ganador = mk[0] === mk[1] ? null : mk[0] > mk[1] ? 0 : 1;
        r.puntos = {};
        if (msg.puntos && typeof msg.puntos === 'object') for (const [k, v] of Object.entries(msg.puntos).slice(0, 12)) r.puntos[String(k).slice(0, 40)] = Math.max(0, Math.min(200, Math.floor(Number(v) || 0)));
        r.triples = {};
        if (msg.triples && typeof msg.triples === 'object') for (const [k, v] of Object.entries(msg.triples).slice(0, 12)) r.triples[String(k).slice(0, 40)] = Math.max(0, Math.min(60, Math.floor(Number(v) || 0)));
        r.fase = 'fin'; r.fin = ctx.now + FIN_MS;
        if (r.modo === 'inframundo') ctx.sistema(r.ganador === 0 ? `¡Le ganaron a Poppy! ${mk[0]} a ${mk[1]}. Salieron del inframundo.` : `Poppy los dejó en el inframundo: ${mk[1]} a ${mk[0]}.`);
        else ctx.sistema(r.ganador === null ? `¡Empate ${mk[0]} a ${mk[1]}!` : `¡Ganó el ${r.ganador ? 'Azul' : 'Rojo'}! ${mk[0]} a ${mk[1]}.`);
        const eqG = r.ganador === null ? null : r.ganador ? 'azul' : 'rojo';
        const bot = eqG && r.bots[eqG]?.[0];
        if (bot) ctx.evento({ k: 'chat', de: 'bot', nombre: POR_ID[bot]?.nombre || 'Bot', npc: bot, bot: true, texto: dicho(bot, 'gana', ctx.jugador?.nombre || 'alguien') });
        return {};
      }
      case 'reiniciar': {
        if (!ctx.esHost || r.fase === 'lobby') return {};
        r.fase = 'lobby';
        ctx.sistema('El partido se cortó: vuelven todos a la sala.');
        return {};
      }
      case 'mensaje': {
        const destino = Object.keys(r.jugadores).find((p) => idPublico(p) === msg.para);
        if (!destino || JSON.stringify(msg.datos ?? null).length > 2000) return {};
        ctx.evento({ k: 'msg', de: idPublico(pid), datos: msg.datos, para: [destino] });
        return {};
      }
      case 'senal': {
        const destino = Object.keys(r.jugadores).find((p) => idPublico(p) === msg.para);
        if (!destino || JSON.stringify(msg.data ?? null).length > 12_000) return {};
        ctx.evento({ k: 'senal', de: idPublico(pid), data: msg.data, para: [destino] });
        return {};
      }
      default:
        return { error: 'Acción desconocida' };
    }
  },
  proximo: (r) => (r.fase === 'fin' ? r.fin : Infinity),
  tick(r, ctx) { if (r.fase === 'fin' && ctx.now >= r.fin) r.fase = 'lobby'; },
  vista(r) {
    return {
      fase: r.fase, modo: r.modo, minutos: r.minutos, dificultad: r.dificultad, nivel: r.nivel, sustos: r.sustos,
      equipos: Object.fromEntries(Object.entries(r.equipos).map(([p, e]) => [idPublico(p), e])),
      personaje: Object.fromEntries(Object.entries(r.personaje).map(([p, l]) => [idPublico(p), l])),
      participantes: r.participantes.map(idPublico), bots: r.bots, partidoN: r.partidoN, marcador: r.marcador, ganador: r.ganador,
    };
  },
  lobby(r) {
    const host = r.jugadores[r.host];
    return { titulo: host ? `${r.modo === 'inframundo' ? 'Inframundo' : 'Cancha'} de ${host.nombre}` : 'El basket de Poppy', fase: r.fase, jugadores: Object.keys(r.jugadores).length, modo: r.modo };
  },
  async despues(r, antes, ctx) {
    if (r.fase !== 'fin' || antes.fase === 'fin') return;
    const pagos = [];
    for (const pid of r.participantes) {
      const j = r.jugadores[pid];
      if (!j) continue;
      const eq = r.equipos[pid] === 'azul' ? 1 : 0;
      const resultado = r.ganador === null ? 'empate' : r.ganador === eq ? 'victoria' : 'derrota';
      const pts = r.puntos[idPublico(pid)] || 0;
      // ganarle a Poppy paga más cuanto más difícil
      const extra = pts * 20 + (r.modo === 'inframundo' && resultado === 'victoria' ? r.nivel * 150 : 0);
      pagos.push({ nombre: j.nombre, monto: await premiar(pid, j.uid, resultado, extra) });
      if (!j.uid) continue;
      await registrarPartida(j.uid, {
        juego: 'basket', sala: r.code, url: `/basket/sala/${r.code}`, resultado,
        detalle: `${pts} puntos con ${POR_ID[r.personaje[pid]]?.nombre || 'su jugador'}${r.modo === 'inframundo' ? ' contra Poppy' : ''}`,
        marcador: `${r.marcador[eq]} - ${r.marcador[1 - eq]}`,
        rivales: r.modo === 'inframundo' ? ['Poppy'] : r.participantes.filter((p) => (r.equipos[p] === 'azul' ? 1 : 0) !== eq).map((p) => r.jugadores[p]?.nombre).filter(Boolean).slice(0, 5),
      });
    }
    const aviso = avisoPremios(pagos);
    if (aviso) ctx?.sistema?.(aviso);
    // el inframundo: misiones (Steve) y la leyenda de Poppy
    if (r.modo === 'inframundo') {
      const jugadores = [
        ...r.participantes.filter((p) => r.jugadores[p]).map((p) => ({ uid: r.jugadores[p].uid || null, nombre: r.jugadores[p].nombre, pts: r.puntos[idPublico(p)] || 0, triples: (r.triples || {})[idPublico(p)] || 0 })),
        ...(r.bots.rojo || []).map((id) => ({ nombre: POR_ID[id]?.nombre || 'Bot', pts: 0 })),
      ];
      const res = await partidoContraPoppy({ nivel: r.nivel, gano: r.ganador === 0, marcador: r.marcador, jugadores }).catch(() => null);
      if (res?.premio) ctx?.sistema?.('¡LE GANARON A POPPY EN IMPOSIBLE! 50.000 fichas, la skin de Poppy y sus nombres en la leyenda del inframundo.');
    }
  },
  // Plan B: si dos navegadores no se conectan directo, el partido pasa por el servidor.
  async rutas(ruta, request, { json, readJson, limpiarPid, usuarioActual }) {
    // el salón de la leyenda (campeones y rankings contra Poppy en Imposible)
    if (ruta === '/leyenda' && request.method === 'GET') return json(await leyenda());
    // el partido contra bots, con tu cuenta: cuenta para las misiones y la leyenda
    if (ruta === '/local' && request.method === 'POST') {
      const u = await usuarioActual(request);
      if (!u) return json({ ok: false, motivo: 'Sin cuenta no se guarda.' });
      const b = await readJson(request);
      const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
      const marcador = [n(b.marcador?.[0], 400), n(b.marcador?.[1], 400)];
      const nivel = n(b.nivel, 5), pts = Math.min(n(b.pts, 200), marcador[0]), triples = Math.min(n(b.triples, 60), Math.floor(pts / 3));
      const minutos = [2, 4, 6, 8].includes(Number(b.minutos)) ? Number(b.minutos) : 0;
      if (b.modo !== 'inframundo' || !minutos) return json({ ok: true });
      // un partido por minuto como mucho (no se puede mandar el mismo muchas veces)
      if (!(await getStore().setNX(`basket:local:${u.id}`, '1', 60_000))) return json({ ok: false, motivo: 'Muy seguido.' });
      const res = await partidoContraPoppy({ nivel, gano: marcador[0] > marcador[1], marcador, jugadores: [{ uid: u.id, nombre: u.nombre, pts, triples }, ...(Array.isArray(b.bots) ? b.bots.slice(0, 4).map((x) => ({ nombre: String(x).slice(0, 24), pts: 0 })) : [])] });
      return json({ ok: true, premio: !!res?.premio });
    }
    if (ruta !== '/pos') return null;
    const url = new URL(request.url);
    if (request.method === 'POST') {
      const b = await readJson(request);
      const pid = limpiarPid(b.pid);
      const code = String(b.code || '').toUpperCase();
      if (!pid || !/^[A-Z0-9-]{3,16}$/.test(code) || typeof b.s !== 'string' || b.s.length > 2400) return json({ error: 'inválido' }, 400);
      await getStore().hset(`pos:basket:${code}`, idPublico(pid), `${Date.now()}|${b.s}`, 600);
    }
    const code = String(url.searchParams.get('code') || '').toUpperCase();
    if (/^[A-Z0-9-]{3,16}$/.test(code)) {
      const all = await getStore().hgetall(`pos:basket:${code}`);
      const ahora = Date.now(), pos = {};
      for (const [id, v] of Object.entries(all)) { const i = v.indexOf('|'); if (ahora - Number(v.slice(0, i)) < 3000) pos[id] = v.slice(i + 1); }
      return json({ pos });
    }
    return json({ ok: true });
  },
});
