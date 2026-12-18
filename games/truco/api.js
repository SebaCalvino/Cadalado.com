// API del truco (TRUKEADOS adentro de cadalado): /api/truco/…
//   GET  /me                    tu cuenta de cadalado, tus skins y tu ELO del truco
//   POST /rooms                 armar una mesa          POST /quick   partida rápida
//   GET  /lobby                 mesas públicas          GET  /rooms/:code   info de una mesa
//   GET  /rooms/:code/me        si seguís sentado en esa partida
//   GET  /rooms/:code/poll      novedades de la mesa (public/js/polling-socket.js)
//   POST /rooms/:code/poll      mandar un mensaje de la sala y recibir novedades
import { estiloPara, tieneEstilos } from '../../shared/public/estilos-npc.js';
import { json, readJson, serverError, subruta } from '../../shared/http.js';
import { usuarioActual } from '../../shared/cuenta.js';
import { mias, puedeUsar } from '../../shared/tienda.js';
import { quien } from '../casino/lib/fichas.js';
import { MODES } from './public/js/config.js';
import { eloDe } from './src/matches.js';
import * as sala from './src/sala.js';

// La cuenta de quien pide, con la forma de un perfil de TRUKEADOS. Sin cuenta se juega como invitado.
async function perfil(request, pid, skin = null, estiloInvitado = '') {
  const u = await usuarioActual(request);
  const id = u ? `u:${u.id}` : `g:${pid}`;
  const elo = await eloDe(id);
  const skinOk = skin && typeof skin === 'string' && /^[a-z0-9_-]{1,40}$/.test(skin) && (await puedeUsar(pid, u, skin).catch(() => false));
  const estilo = u ? estiloPara(skin, u.look) : estiloInvitado;
  const foto = u?.perfil?.foto ? `/api/club/perfil/imagen?usuario=${encodeURIComponent(u.usuario)}&tipo=foto&v=${u.perfil.foto}` : null;
  return {
    id,
    username: String(u?.nombre || u?.usuario || `Invitado ${String(pid).slice(-3).toUpperCase()}`).slice(0, 20),
    avatar: foto,
    equipped: {},
    skin: skinOk ? skin : null,
    ...(skinOk && tieneEstilos(skin) && ['original', 'navidad'].includes(estilo) && { estiloNpc: estilo }),
    cuenta: !!u,
    ...elo,
  };
}

export async function handle(request) {
  try {
    const ruta = subruta(request, ['/api/truco']);
    const metodo = request.method;
    const url = new URL(request.url);

    if (ruta === '/me' && metodo === 'GET') {
      const pid = sala.cleanPid(url.searchParams.get('pid')) || 'sinpid000';
      const u = await usuarioActual(request);
      const p = await perfil(request, pid);
      const skins = await mias(quien(pid, u?.id)).catch(() => []);
      return json({ profile: p, skins, cuenta: !!u });
    }
    if (ruta === '/rooms' && metodo === 'POST') {
      const b = await readJson(request);
      const pid = sala.cleanPid(b.pid);
      if (!pid) return json({ error: 'pid inválido' }, 400);
      return json({ code: await sala.crear(b, await perfil(request, pid, b.skin, b.estiloNpc)) });
    }
    if (ruta === '/quick' && metodo === 'POST') {
      const b = await readJson(request);
      const pid = sala.cleanPid(b.pid);
      if (!pid) return json({ error: 'pid inválido' }, 400);
      if (!MODES[b.mode]) b.mode = '1v1';
      return json(await sala.rapida(b, await perfil(request, pid, b.skin, b.estiloNpc)));
    }
    if (ruta === '/lobby' && metodo === 'GET') return json(await sala.listarLobby());

    const info = ruta.match(/^\/rooms\/(\d{5})$/);
    if (info && metodo === 'GET') return json(await sala.info(info[1]));

    const mine = ruta.match(/^\/rooms\/(\d{5})\/me$/);
    if (mine && metodo === 'GET') {
      const pid = sala.cleanPid(url.searchParams.get('pid'));
      if (!pid) return json({ playing: false });
      return json(await sala.mia(mine[1], await perfil(request, pid)));
    }

    const poll = ruta.match(/^\/rooms\/(\d{5})\/poll$/);
    if (poll) {
      const q = metodo === 'POST' ? await readJson(request) : Object.fromEntries(url.searchParams);
      const pid = sala.cleanPid(q.pid);
      const cursor = q.cursor === undefined || q.cursor === null || q.cursor === '' ? null : Number(q.cursor);
      const msg = metodo === 'POST' && q.msg && typeof q.msg === 'object' ? q.msg : null;
      if (!pid) return json({ msgs: [], cursor });
      // la cuenta se lee al entrar o al sentarse (con la skin que eligió en el menú)
      const p = msg && (msg.t === 'join' || msg.t === 'sit') ? await perfil(request, pid, msg.skin, msg.estiloNpc) : null;
      const out = await sala.consulta(poll[1], { pid, cursor: Number.isFinite(cursor) ? cursor : null, msg }, p);
      const { status, ...body } = out;
      return json(body, status || 200);
    }

    return json({ error: 'No encontrado' }, 404);
  } catch (e) {
    return serverError(e);
  }
}
