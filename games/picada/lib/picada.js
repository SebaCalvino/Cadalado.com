// La Carrera de Elidiprimio: carrera de karts con los personajes de cadalado.
// El servidor arma la sala, larga la carrera, ordena las llegadas (con SU reloj) y reparte premios.
// Cada navegador maneja su kart; los bots los maneja un solo navegador (el "coordinador": el anfitrión
// si está conectado, si no el primero que esté) y ese navegador avisa cuándo llega cada bot.
import { crearJuego, idPublico } from '../../../shared/salas.js';
import { registrarPartida } from '../../../shared/cuenta.js';
import { premiar, avisoPremios } from '../../../shared/premios.js';
import { getStore } from '../../../shared/store.js';
import { elegirNpcs, limpiarElegidos, botsPedidos, POR_ID } from '../../../shared/public/npcs.js';
import { PISTAS, PISTA_INICIAL } from '../public/js/pista.js';
import { POR_ID_VEHICULO } from '../public/js/vehiculos.js';
import { cazarPaloma, vistaPalomas } from '../../../shared/palomas.js';

export const MAX_KARTS = 12;
export const MAX_BOTS = 11;
const CUENTA_MS = 6000;
const PODIO_MS = 20_000;
const ESPERA_BOTS_MS = 15_000; // cuando llegaron todas las personas, cuánto más se espera a los bots
const MIN_VUELTA_MS = 22_000; // nadie da una vuelta más rápido que esto
const MAX_VUELTA_MS = 150_000;

export const nombreBot = (r, i) => {
  const id = r.botNpc[i];
  const base = POR_ID[id]?.nombre || 'Bot';
  const repetido = r.botNpc.slice(0, i).filter((x) => x === id).length;
  return repetido ? `${base} ${repetido + 1}` : base;
};

// Quién maneja los bots: el anfitrión si está, si no el primero conectado de los que corren.
function coordinadorDe(r, online) {
  const candidatos = [r.host, ...r.participantes, ...Object.keys(r.jugadores)];
  return candidatos.find((p) => p && r.jugadores[p] && online.has(p)) || r.host;
}

// La tabla: primero los que llegaron (por tiempo), después el resto (por cuánto avanzaron).
export function tabla(r) {
  const lista = [];
  for (const pid of r.participantes) {
    const id = idPublico(pid);
    lista.push({ id, nombre: r.jugadores[pid]?.nombre || '—', tiempo: r.llegadas[id] ?? null, avance: r.avances[id] ?? -1e9, bot: false });
  }
  for (let i = 0; i < r.botsCorren; i++) {
    const id = 'bot' + i;
    lista.push({ id, nombre: nombreBot(r, i), npc: r.botNpc[i], tiempo: r.llegadas[id] ?? null, avance: r.avances[id] ?? -1e9, bot: true });
  }
  return lista.sort((a, b) => (a.tiempo ?? Infinity) - (b.tiempo ?? Infinity) || b.avance - a.avance).map((x, i) => ({ ...x, puesto: i + 1 }));
}

function cerrar(r, ctx) {
  r.resultados = tabla(r);
  r.fase = 'podio';
  r.fin = ctx.now + PODIO_MS;
  const g = r.resultados[0];
  ctx.sistema(g?.tiempo != null ? `¡${g.nombre} ganó La Carrera de Elidiprimio! (${(g.tiempo / 1000).toFixed(2)} s)` : 'Terminó la carrera.');
}

// Cuándo se termina la carrera con lo que ya se sabe.
function cuandoTermina(r, online) {
  const personas = r.participantes.filter((p) => online.has(p) || r.llegadas[idPublico(p)] != null);
  const faltanPersonas = personas.filter((p) => r.llegadas[idPublico(p)] == null);
  if (faltanPersonas.length) return r.fin;
  const faltanBots = Array.from({ length: r.botsCorren }, (_, i) => 'bot' + i).filter((id) => r.llegadas[id] == null);
  if (!faltanBots.length) return Math.min(r.fin, (r.ultimaLlegada || 0) + 2500);
  return Math.min(r.fin, (r.ultimaLlegada || r.inicio) + ESPERA_BOTS_MS);
}

export const picada = crearJuego({
  id: 'picada',
  nueva(opts) {
    const bots = Number(opts.bots);
    const vueltas = Number(opts.vueltas);
    const ski = opts.modo === 'ski';
    const r = {
      fase: 'lobby',
      modo: ski ? 'ski' : 'kart', // ski: La Bajada (una sola bajada por la pista de nieve)
      pista: ski ? 'nieve' : PISTAS[opts.pista] && !PISTAS[opts.pista].soloSki ? opts.pista : PISTA_INICIAL,
      vueltas: ski ? 1 : [1, 2, 3, 5].includes(vueltas) ? vueltas : 3,
      bots: Number.isInteger(bots) && bots >= 0 && bots <= MAX_BOTS ? bots : 7,
      semillaSala: crypto.getRandomValues(new Uint32Array(1))[0],
      botNpc: [],
      npcElegidos: limpiarElegidos(opts.npcs, MAX_BOTS),
      botsCorren: 0,
      participantes: [],
      grilla: [], // orden de largada (ids públicos)
      inicio: 0,
      fin: 0,
      llegadas: {}, // id público -> ms desde la largada
      avances: {}, // id público -> metros (para ordenar a los que no llegaron)
      ultimaLlegada: 0,
      resultados: [],
      carreras: 0,
      semilla: 1,
    };
    if (r.npcElegidos.length > r.bots) r.bots = r.npcElegidos.length;
    r.botNpc = elegirNpcs(r.bots, r.semillaSala, r.npcElegidos);
    return r;
  },
  accion(r, msg, ctx) {
    const { pid } = ctx;
    const yo = idPublico(pid);
    switch (msg.t) {
      case 'vueltas': {
        const n = Number(msg.n);
        if (ctx.esHost && r.fase === 'lobby' && r.modo !== 'ski' && [1, 2, 3, 5].includes(n)) r.vueltas = n;
        return {};
      }
      case 'vehiculo': {
        // cada uno elige con qué corre (solo se ve distinto)
        if (!POR_ID_VEHICULO[msg.id]) return {};
        r.vehiculos = { ...(r.vehiculos || {}), [yo]: msg.id };
        return {};
      }
      case 'paloma': return cazarPaloma(r, msg, ctx, `${r.carreras}`); // atropelló una paloma
      case 'pista': {
        if (ctx.esHost && (r.fase === 'lobby' || r.fase === 'podio') && r.modo !== 'ski' && PISTAS[msg.id] && !PISTAS[msg.id].soloSki) r.pista = msg.id;
        return {};
      }
      case 'npcs': {
        if (!ctx.esHost || r.fase !== 'lobby') return {};
        const pedido = botsPedidos(msg, MAX_BOTS);
        r.npcElegidos = pedido.elegidos;
        r.bots = pedido.total ?? Math.max(r.bots, r.npcElegidos.length);
        r.botNpc = elegirNpcs(r.bots, r.semillaSala + r.carreras, r.npcElegidos);
        return {};
      }
      case 'reiniciar': {
        if (!ctx.esHost || r.fase === 'lobby') return {};
        r.fase = 'lobby';
        r.botNpc = elegirNpcs(r.bots, r.semillaSala + r.carreras, r.npcElegidos);
        ctx.sistema('La partida se reinició: volvemos a la configuración.');
        return {};
      }
      case 'empezar': {
        if (!ctx.esHost) return { error: 'Larga la carrera quien armó la sala' };
        if (r.fase !== 'lobby' && r.fase !== 'podio') return {};
        r.participantes = Object.keys(r.jugadores).filter((p) => ctx.online.has(p) || p === pid).slice(0, MAX_KARTS);
        r.botsCorren = Math.min(r.bots, MAX_KARTS - r.participantes.length);
        if (r.botNpc.length !== r.bots) r.botNpc = elegirNpcs(r.bots, r.semillaSala + r.carreras, r.npcElegidos);
        r.semilla = crypto.getRandomValues(new Uint32Array(1))[0];
        // grilla: los bots adelante y mezclados con las personas al fondo (así hay a quién pasar)
        const personas = r.participantes.map(idPublico);
        const bots = Array.from({ length: r.botsCorren }, (_, i) => 'bot' + i);
        const mezcla = (arr) => {
          for (let i = arr.length - 1; i > 0; i--) {
            const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
            [arr[i], arr[j]] = [arr[j], arr[i]];
          }
          return arr;
        };
        const atras = Math.ceil(bots.length / 2);
        r.grilla = [...mezcla(bots.slice(0, bots.length - atras)), ...mezcla([...personas, ...bots.slice(bots.length - atras)])];
        r.inicio = ctx.now + CUENTA_MS;
        r.fin = r.inicio + r.vueltas * MAX_VUELTA_MS;
        r.llegadas = {};
        r.avances = {};
        r.ultimaLlegada = 0;
        r.resultados = [];
        r.carreras += 1;
        r.fase = 'cuenta';
        ctx.sistema(r.modo === 'ski' ? `¡A la cabaña! ${personas.length} ${personas.length === 1 ? 'esquiador' : 'esquiadores'}${r.botsCorren ? ` y ${r.botsCorren} bots` : ''} se tiran por ${PISTAS[r.pista].nombre}.` : `¡A la grilla! ${personas.length} ${personas.length === 1 ? 'piloto' : 'pilotos'}${r.botsCorren ? ` y ${r.botsCorren} bots` : ''}, ${r.vueltas} ${r.vueltas === 1 ? 'vuelta' : 'vueltas'} al ${PISTAS[r.pista].nombre}.`);
        return {};
      }
      case 'meta': {
        // llegó una persona: el tiempo lo pone el servidor (con un margen por la demora de la red)
        if (r.fase !== 'carrera' || !r.participantes.includes(pid) || r.llegadas[yo] != null) return {};
        const recibido = ctx.now - r.inicio;
        const dice = Number(msg.tiempo);
        let tiempo = Number.isFinite(dice) && dice <= recibido + 150 && dice >= recibido - 1500 ? Math.round(dice) : recibido;
        if (tiempo < r.vueltas * (PISTAS[r.pista]?.minVuelta ?? MIN_VUELTA_MS)) return { error: 'Llegada inválida' };
        r.llegadas[yo] = tiempo;
        r.ultimaLlegada = ctx.now;
        const puesto = tabla(r).findIndex((x) => x.id === yo) + 1;
        ctx.sistema(`${ctx.jugador.nombre} llegó ${puesto}º (${(tiempo / 1000).toFixed(2)} s)`);
        return {};
      }
      case 'bots': {
        // el coordinador avisa cómo van los bots: los que llegaron (con su tiempo) y cuánto avanzó cada uno
        if (r.fase !== 'carrera' || pid !== coordinadorDe(r, ctx.online)) return {};
        const recibido = ctx.now - r.inicio;
        for (const [i, t] of Object.entries(msg.llegadas || {})) {
          const id = 'bot' + Number(i);
          const n = Number(i);
          if (!Number.isInteger(n) || n < 0 || n >= r.botsCorren || r.llegadas[id] != null) continue;
          const tiempo = Math.round(Number(t));
          if (!Number.isFinite(tiempo) || tiempo < r.vueltas * (PISTAS[r.pista]?.minVuelta ?? MIN_VUELTA_MS) || tiempo > recibido + 500) continue;
          r.llegadas[id] = tiempo;
          r.ultimaLlegada = ctx.now;
        }
        for (const [id, a] of Object.entries(msg.avances || {})) {
          if (!/^(bot\d{1,2}|[a-z0-9]{1,16})$/.test(id) || !Number.isFinite(Number(a))) continue;
          r.avances[id] = Number(a);
        }
        return {};
      }
      case 'mensaje': {
        // plan B de los mensajes directos (si no hay conexión entre navegadores)
        const destino = Object.keys(r.jugadores).find((p) => idPublico(p) === msg.para);
        const data = JSON.stringify(msg.datos ?? null);
        if (!destino || data.length > 2000) return {};
        ctx.evento({ k: 'msg', de: yo, datos: msg.datos, para: [destino] });
        return {};
      }
      case 'senal': {
        // señalización WebRTC: se reenvía solo al destinatario
        const destino = Object.keys(r.jugadores).find((p) => idPublico(p) === msg.para);
        const data = JSON.stringify(msg.data ?? null);
        if (!destino || data.length > 12_000) return {};
        ctx.evento({ k: 'senal', de: yo, data: msg.data, para: [destino] });
        return {};
      }
      default:
        return { error: 'Acción desconocida' };
    }
  },
  proximo: (r, ctx) => {
    if (r.fase === 'cuenta') return r.inicio;
    if (r.fase === 'carrera') return cuandoTermina(r, ctx?.online || new Set());
    if (r.fase === 'podio') return r.fin;
    return Infinity;
  },
  tick(r, ctx) {
    if (r.fase === 'cuenta' && ctx.now >= r.inicio) r.fase = 'carrera';
    else if (r.fase === 'carrera' && ctx.now >= cuandoTermina(r, ctx.online)) cerrar(r, ctx);
    else if (r.fase === 'podio' && ctx.now >= r.fin) {
      r.fase = 'lobby';
      r.botNpc = elegirNpcs(r.bots, r.semillaSala + r.carreras, r.npcElegidos);
    }
  },
  vista(r, ctx) {
    return {
      fase: r.fase,
      modo: r.modo || 'kart',
      pista: r.pista,
      palomas: vistaPalomas(r, `${r.carreras}`),
      vehiculos: r.vehiculos || {},
      vueltas: r.vueltas,
      bots: r.bots,
      botNpc: r.botNpc,
      npcElegidos: r.npcElegidos || [],
      maxBots: MAX_BOTS,
      botsCorren: r.botsCorren,
      participantes: r.participantes.map(idPublico),
      grilla: r.grilla,
      coordinador: idPublico(coordinadorDe(r, ctx?.online || new Set())),
      inicio: r.inicio,
      fin: r.fin,
      semilla: r.semilla,
      llegadas: r.llegadas,
      resultados: r.resultados,
      carreras: r.carreras,
    };
  },
  lobby(r) {
    const host = r.jugadores[r.host];
    const ski = r.modo === 'ski';
    return { titulo: host ? `${ski ? 'Bajada' : 'Carrera'} de ${host.nombre}` : ski ? 'La Bajada' : 'La Carrera de Elidiprimio', modo: ski ? 'ski' : 'kart', fase: r.fase, jugadores: Object.keys(r.jugadores).length, bots: r.bots };
  },
  async despues(r, antes, ctx) {
    if (r.fase !== 'podio' || antes.fase === 'podio') return;
    const total = r.resultados.length;
    const pagos = [];
    for (const pid of r.participantes) {
      const j = r.jugadores[pid];
      if (!j) continue;
      const yo = r.resultados.find((x) => x.id === idPublico(pid));
      const pos = yo?.puesto || total;
      const gano = pos === 1 && yo?.tiempo != null;
      pagos.push({ nombre: j.nombre, monto: await premiar(pid, j.uid, gano ? 'victoria' : 'derrota', yo?.tiempo != null ? (total - pos) * 70 : 0) });
      if (!j.uid) continue;
      await registrarPartida(j.uid, {
        juego: 'picada',
        sala: r.code,
        url: `/picada/sala/${r.code}`,
        resultado: gano ? 'victoria' : 'derrota',
        detalle: (r.modo === 'ski' ? 'La Bajada · ' : '') + (yo?.tiempo != null ? `${(yo.tiempo / 1000).toFixed(2)} s` : 'no llegó'),
        marcador: `${pos}º de ${total}`,
        rivales: r.resultados.filter((x) => x.id !== idPublico(pid)).map((x) => x.nombre).slice(0, 6),
      });
    }
    const aviso = avisoPremios(pagos);
    if (aviso) ctx?.sistema?.(aviso);
  },
  // Plan B si dos navegadores no se pueden conectar directo: se pasan las posiciones por acá.
  async rutas(ruta, request, { json, readJson, limpiarPid }) {
    if (ruta !== '/pos') return null;
    const url = new URL(request.url);
    if (request.method === 'POST') {
      const b = await readJson(request);
      const pid = limpiarPid(b.pid);
      const code = String(b.code || '').toUpperCase();
      if (!pid || !/^[A-Z0-9-]{3,16}$/.test(code) || typeof b.s !== 'string' || b.s.length > 2400) return json({ error: 'inválido' }, 400);
      await getStore().hset(`pos:picada:${code}`, idPublico(pid), `${Date.now()}|${b.s}`, 600);
    }
    const code = String((request.method === 'POST' ? null : url.searchParams.get('code')) || '').toUpperCase();
    if (request.method === 'GET' && /^[A-Z0-9-]{3,16}$/.test(code)) {
      const all = await getStore().hgetall(`pos:picada:${code}`);
      const ahora = Date.now();
      const pos = {};
      for (const [id, v] of Object.entries(all)) {
        const i = v.indexOf('|');
        if (ahora - Number(v.slice(0, i)) < 3000) pos[id] = v.slice(i + 1);
      }
      return json({ pos });
    }
    return json({ ok: true });
  },
});
