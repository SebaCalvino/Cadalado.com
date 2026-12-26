// API del club: /api/club/…  (cuenta, historial, amigos y chats)
import { json, readJson, serverError, subruta } from './http.js';
import * as c from './cuenta.js';
import * as muro from './muro.js';
import { aptoParaPublico } from './nombres.js';
import * as grupos from './grupos.js';
import { voz } from './voz.js';
import * as tienda from './tienda.js';
import { correoRecuperacionHabilitado } from './correo-recuperacion.js';

const necesitaCuenta = async (request) => {
  const u = await c.usuarioActual(request);
  if (!u) throw new c.ErrorCuenta('Tenés que entrar con tu cuenta.', 401);
  return u;
};

export async function handle(request) {
  try {
    const ruta = subruta(request, ['/api/club']);
    const url = new URL(request.url);
    const metodo = request.method;
    const body = metodo === 'POST' ? (await readJson(request)) || {} : {};

    // Salas abiertas de todos los juegos en una sola consulta (la portada antes pedía una por juego)
    if (ruta === '/salas' && metodo === 'GET') return json(await salasAbiertas(request), 200, { 'cache-control': 'public, max-age=10' });

    if (ruta === '/registro' && metodo === 'POST') {
      const { usuario, token } = await c.registrar(request, body);
      return json({ usuario }, 200, { 'set-cookie': c.cookieSesion(request, token) });
    }
    if (ruta === '/entrar' && metodo === 'POST') {
      const { usuario, token } = await c.entrar(request, body);
      return json({ usuario }, 200, { 'set-cookie': c.cookieSesion(request, token) });
    }
    if (ruta === '/recuperar' && metodo === 'POST') {
      const { usuario, token } = await c.recuperarClave(request, body);
      return json({ usuario }, 200, { 'set-cookie': c.cookieSesion(request, token) });
    }
    if (ruta === '/recuperacion/estado' && metodo === 'GET') return json({ correo: correoRecuperacionHabilitado() });
    if (ruta === '/recuperacion/enlace' && metodo === 'POST') {
      if (!correoRecuperacionHabilitado()) return json({ error: 'La recuperación por correo no está disponible. Podés usar tu código personal.' }, 503);
      await c.solicitarRecuperacion(request, body);
      return json({ ok: true });
    }
    if (ruta === '/recuperacion/verificar' && metodo === 'POST') {
      const u = await necesitaCuenta(request);
      if ('enlace' in body) await c.confirmarVerificacion(request, u, body.enlace);
      else await c.solicitarVerificacion(request, u);
      return json({ ok: true });
    }
    if (ruta === '/recuperacion' && (metodo === 'GET' || metodo === 'POST')) {
      const u = await necesitaCuenta(request);
      return json({ codigo: await c.codigoRecuperacion(u, metodo === 'POST' && body.nuevo === true) });
    }
    // entrar con Google (ver shared/google.js)
    if (ruta === '/google' && metodo === 'GET') return (await import('./google.js')).inicio(request);
    if (ruta === '/google/vuelta' && metodo === 'GET') return (await import('./google.js')).vuelta(request);
    if (ruta === '/google/estado' && metodo === 'GET') return json({ habilitado: (await import('./google.js')).habilitado() });
    if (ruta === '/salir' && metodo === 'POST') {
      await c.salir(request);
      return json({ ok: true }, 200, { 'set-cookie': c.cookieSesion(request, null) });
    }
    if (ruta === '/activo' && metodo === 'POST') {
      const u = await c.usuarioActual(request);
      return json({ ok: !!u && (await c.marcarActivo(u), true) });
    }
    if (ruta === '/yo' && metodo === 'GET') {
      const u = await c.usuarioActual(request);
      // el mail es solo para vos: no va en lo público (lo que ven los demás)
      return json({ usuario: u ? { ...c.publico(u), email: u.email || '', google: !!u.google, ...await c.estadoAcceso(u) } : null });
    }
    if (ruta === '/yo' && metodo === 'POST') {
      const u = await necesitaCuenta(request);
      if ('email' in body) {
        const email = await c.cambiarMail(u, body.email);
        return json({ usuario: { ...c.publico(u), email, ...await c.estadoAcceso(u) } });
      }
      return json({ usuario: await c.cambiarNombre(u, body.nombre) });
    }
    // cuántas fichas tenés (para la barra de arriba)
    if (ruta === '/fichas' && metodo === 'GET') {
      const pid = String(url.searchParams.get('pid') || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      const { quien, saldo } = await import('../games/casino/lib/fichas.js');
      return json({ saldo: await saldo(quien(pid, (await c.usuarioActual(request))?.id)) });
    }
    // Stanca Dash: fichas por pasar un nivel y por las monedas (el servidor repite la partida para comprobarla)
    if (ruta === '/dash/premio' && metodo === 'POST') {
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      const { premiar } = await import('./dash.js');
      try { return json(await premiar(pid, (await c.usuarioActual(request))?.id, String(body.nivel || ''), body.eventos)); }
      catch (e) { if (!e.status) throw e; return json({ error: e.message }, e.status); }
    }
    // tienda de skins (se pagan con las fichas del casino)
    // novedades que borró el creador (no se muestran a nadie)
    if (ruta === '/novedades') {
      const s = (await import('./store.js')).getStore();
      if (metodo === 'POST') {
        const u = await c.usuarioActual(request);
        if (!tienda.esCreador(u)) return json({ error: 'Solo el creador puede borrar novedades.' }, 403);
        const id = String(body.ocultar || '').slice(0, 40);
        if (!/^[a-z0-9-]+$/.test(id)) return json({ error: 'Novedad inválida.' }, 400);
        await s.hset('novedades:ocultas', id, String(Date.now()));
      }
      return json({ ocultas: Object.keys(await s.hgetall('novedades:ocultas')) });
    }
    // la rareza de cada personaje (para los selectores de bots)
    if (ruta === '/rarezas' && metodo === 'GET') {
      const de = {};
      for (const x of [...tienda.SKINS, ...tienda.RETIRADAS, ...tienda.DE_EVENTO, ...tienda.SECRETAS]) de[x.id] = x.rareza;
      return new Response(JSON.stringify({ rarezas: tienda.RAREZAS, de }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=600' } });
    }
    if (ruta === '/tienda' && metodo === 'GET') {
      const pid = String(url.searchParams.get('pid') || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      return json(await tienda.tienda(pid, await c.usuarioActual(request)));
    }
    if (ruta === '/tienda/comprar' && metodo === 'POST') {
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      try { return json(await tienda.comprar(pid, await c.usuarioActual(request), String(body.skin || ''))); }
      catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    if (ruta === '/tienda/cofre' && metodo === 'POST') {
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      try { return json(await tienda.abrirCofreDiario(pid, await c.usuarioActual(request))); }
      catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    // la cuenta del creador se carga las fichas que quiera (para ir regalando)
    if (ruta === '/creador/skin' && metodo === 'POST') {
      try { return json(await tienda.ponerEscondida(await c.usuarioActual(request), String(body.usuario || ''), String(body.skin || ''))); }
      catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    if (ruta === '/fichas/cargar' && metodo === 'POST') {
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      try { return json(await tienda.cargarFichas(pid, await c.usuarioActual(request), body.monto)); }
      catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    if (ruta === '/fichas/regalar' && metodo === 'POST') {
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      try { return json(await tienda.regalarFichas(pid, await c.usuarioActual(request), String(body.para || ''), body.monto)); }
      catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    // comprar fichas con plata (Mercado Pago), ver shared/pagos.js
    if (ruta.startsWith('/pagos/')) {
      const pagos = await import('./pagos.js');
      try {
        if (ruta === '/pagos/packs' && metodo === 'GET') {
          const u = await c.usuarioActual(request);
          return json({ ...pagos.packs(), cuenta: !!u, compras: await pagos.compras(u), donar: await pagos.donaciones() });
        }
        if (ruta === '/pagos/donar' && metodo === 'POST') return json(await pagos.donar(request, await c.usuarioActual(request), body.monto));
        if (ruta === '/pagos/crear' && metodo === 'POST') return json(await pagos.crear(request, await c.usuarioActual(request), String(body.pack || '')));
        if (ruta === '/pagos/confirmar' && metodo === 'POST') return json(await pagos.acreditar(body.pago));
        if (ruta === '/pagos/aviso') {
          // a Mercado Pago se le contesta 200 salvo que convenga que reintente (si falló al consultarlo a él)
          try { return json(await pagos.aviso(request, body)); }
          catch (e) { return json({ ok: false, error: e.message }, e.status >= 500 ? 500 : 200); }
        }
      } catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    if (ruta === '/tienda/regalar' && metodo === 'POST') {
      const pid = String(body.pid || '');
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(pid)) return json({ error: 'Identificador inválido' }, 400);
      try { return json(await tienda.regalar(pid, await c.usuarioActual(request), String(body.skin || ''), String(body.para || ''))); }
      catch (e) { return json({ error: e.message }, e.status || 400); }
    }
    if (ruta === '/look' && metodo === 'POST') {
      return json({ usuario: await c.guardarLook(await necesitaCuenta(request), body.look) });
    }
    if (ruta === '/historial' && metodo === 'GET') {
      const u = await necesitaCuenta(request);
      const hist = await c.historial(u.id);
      return json({ historial: hist, resumen: c.resumen(hist) });
    }
    if (ruta === '/perfil' && metodo === 'GET') {
      return json(await c.perfil(url.searchParams.get('usuario'), await c.usuarioActual(request)));
    }
    if (ruta === '/perfil' && metodo === 'POST') {
      return json({ usuario: await c.guardarPerfil(await necesitaCuenta(request), body) });
    }
    if (ruta === '/perfil/imagen' && metodo === 'POST') {
      return json({ usuario: await c.guardarImagen(await necesitaCuenta(request), body.tipo, body.dato || null, body.muestras) });
    }
    if (ruta === '/perfil/imagen' && metodo === 'GET') {
      const img = await c.leerImagen(url.searchParams.get('usuario'), url.searchParams.get('tipo'));
      if (!img) return new Response('No encontrada', { status: 404 });
      return new Response(img.bytes, { headers: { 'content-type': img.tipo, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
    }
    // estado del revisor automático de imágenes (para chequear que anda después de un deploy; no muestra nada privado)
    if (ruta === '/moderacion/prueba' && metodo === 'GET') {
      return json(await (await import('./moderacion.js')).probarRevisor());
    }
    if (ruta === '/sugeridos' && metodo === 'GET') {
      return json(await c.sugeridos(await necesitaCuenta(request)));
    }
    // el podio de horas jugadas (semanal e histórico) y los premios que todavía no festejaste
    if (ruta === '/podio' && metodo === 'GET') {
      const u = await c.usuarioActual(request);
      return json(await (await import('./podio.js')).verPodio(u?.id), 200, { 'cache-control': 'no-store' });
    }
    if (ruta === '/podio/premios' && metodo === 'GET') {
      const u = await c.usuarioActual(request);
      return json({ premios: u ? await (await import('./podio.js')).premiosNuevos(u.id) : [] }, 200, { 'cache-control': 'no-store' });
    }
    if (ruta === '/ranking-truco' && metodo === 'GET') {
      const u = await c.usuarioActual(request);
      return json(await (await import('./ranking-truco.js')).verRanking(u?.id));
    }
    if (ruta === '/misiones' && metodo === 'GET') {
      const u = await c.usuarioActual(request);
      return json(await (await import('./misiones.js')).estado(u?.id));
    }
    if (ruta === '/menciones' && metodo === 'GET') {
      // para el autocompletado de @menciones: cuentas cuyo usuario empieza con lo que escribiste
      const q = String(url.searchParams.get('q') || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 24);
      if (q.length < 1) return json({ usuarios: [] });
      const s = (await import('./store.js')).getStore();
      const claves = (await s.claves(`uname:${q}`)).slice(0, 8);
      const usuarios = [];
      for (const k of claves) { const u = await c.usuarioPorNombre(k.slice(6)).catch(() => null); if (u && !u.ficticia) usuarios.push({ usuario: u.usuario, nombre: u.nombre }); }
      return json({ usuarios });
    }
    if (ruta === '/amigos' && metodo === 'GET') {
      const u = await necesitaCuenta(request);
      return json({ ...(await c.amigos(u)), muro: await muro.notisDe(u.id) });
    }
    if (ruta === '/amigos' && metodo === 'POST') {
      return json(await c.accionAmistad(await necesitaCuenta(request), body.accion, body.usuario));
    }
    if (ruta === '/chat' && metodo === 'GET') {
      const con = url.searchParams.get('con') || 'general';
      const u = con === 'general' ? await c.usuarioActual(request) : await necesitaCuenta(request);
      if (!u) return json({ mensajes: await chatGeneralAnonimo() });
      return json({ mensajes: await c.leerChat(u, con) });
    }
    if (ruta === '/chat' && metodo === 'POST') {
      const u = await necesitaCuenta(request);
      if (body.accion === 'borrar' || body.accion === 'editar') return json(await c.moderarChat(u, body.con || 'general', String(body.id || ''), { borrar: body.accion === 'borrar', texto: body.texto }));
      return json({ mensaje: await c.escribirChat(request, u, body.con || 'general', body.texto) });
    }
    // Lobbys / grupos: con o sin cuenta
    if (ruta === '/grupo' || ruta === '/grupos') {
      const u = await c.usuarioActual(request);
      const datos = metodo === 'POST' ? body : Object.fromEntries(url.searchParams);
      if (typeof datos.look === 'string') { try { datos.look = JSON.parse(datos.look); } catch { datos.look = null; } }
      const yo = grupos.quien(u, datos);
      if (ruta === '/grupos') return json(await grupos.listarGrupos(yo));
      if (metodo === 'GET') return json({ now: Date.now(), grupo: await grupos.miGrupo(yo), invitaciones: await grupos.invitaciones(yo, Number(datos.desde) || 0) });
      return json({ now: Date.now(), grupo: await grupos.accionGrupo(yo, body) });
    }
    // Chat de voz de la lobby (con o sin cuenta)
    if (ruta === '/voz' && metodo === 'POST') {
      return json(await voz(grupos.quien(await c.usuarioActual(request), body), body));
    }
    // Muro y sugerencias: se usan sin cuenta (con cuenta salen con tu nombre y tu personaje).
    if (ruta === '/muro/foto' && metodo === 'GET') {
      const f = await muro.foto(url.searchParams.get('id'), await c.usuarioActual(request), url.searchParams.get('zona') || '');
      if (!f) return new Response('No encontrada', { status: 404, headers: { 'cache-control': 'no-store' } });
      // una foto en revisión u oculta no se guarda en ningún lado (si después se borra, que no quede); la de la
      // gente, solo en el navegador de quien la vio (no en una copia intermedia que después le sirva a cualquiera)
      return new Response(f.bytes, { headers: { 'content-type': f.tipo, 'cache-control': f.privada ? 'private, no-store' : `${f.soloCuentas ? 'private' : 'public'}, max-age=86400`, 'x-content-type-options': 'nosniff' } });
    }
    if (ruta.startsWith('/muro') || ruta.startsWith('/sugerencias')) {
      const u = await c.usuarioActual(request);
      const r = {
        'GET /muro': () => muro.leerMuro(u, { antes: url.searchParams.get('antes'), zona: url.searchParams.get('zona') || '', mias: url.searchParams.get('mias') || '' }),
        'POST /muro': () => muro.publicar(request, u, body),
        'POST /muro/like': () => muro.likear(request, body),
        'GET /muro/respuestas': () => muro.respuestas(u, url.searchParams.get('id'), url.searchParams.get('zona') || ''),
        'POST /muro/responder': () => muro.responder(request, u, body),
        'POST /muro/borrar': () => muro.borrar(u, body),
        'POST /muro/editar': () => muro.editar(u, body),
        'POST /muro/fijar': () => muro.fijar(u, body),
        'POST /muro/respuestas/borrar': () => muro.borrarRespuesta(u, body),
        'POST /muro/denunciar': () => muro.denunciar(request, u, body),
        'POST /muro/moderar': () => muro.moderar(u, body),
        'POST /muro/restringir': () => muro.restringirCuenta(u, body),
        'GET /sugerencias': () => muro.leerSugerencias(u),
        'POST /sugerencias': () => muro.sugerir(request, u, body),
        'POST /sugerencias/votar': () => muro.votar(request, body),
        'POST /sugerencias/borrar': () => muro.borrarSugerencia(u, body),
        'POST /sugerencias/estado': () => muro.marcarSugerencia(u, body),
      }[`${metodo} ${ruta}`];
      if (r) return json(await r());
    }
    return json({ error: 'No encontrado' }, 404);
  } catch (e) {
    return serverError(e);
  }
}

// El chat general se puede leer sin cuenta (para escribir hay que entrar).
async function chatGeneralAnonimo() {
  const { getStore } = await import('./store.js');
  const raw = await getStore().lrange('chat:general', 0, 59);
  return raw.map((r) => JSON.parse(r)).filter((m) => aptoParaPublico(m.texto, m.nombre)).reverse().map(({ de, ...m }) => m);
}

const LISTAS_DE_SALAS = {
  royale: ['/api/royale/lobby', () => import('../games/royale/api.js')],
  carrera: ['/api/carrera/lobby', () => import('../games/carrera/api.js')],
  casino: ['/api/casino/lobby', () => import('../games/casino/api.js')],
  haxball: ['/api/haxball/lobby', () => import('../games/haxball/api.js')],
  pelea: ['/api/pelea/lobby', () => import('../games/pelea/api.js')],
  futbol: ['/api/futbol/lobby', () => import('../games/futbol/api.js')],
  picada: ['/api/picada/lobby', () => import('../games/picada/api.js')],
  basket: ['/api/basket/lobby', () => import('../games/basket/api.js')],
  memes: ['/api/memes/lobby', () => import('../games/memes/api.js')],
  truco: ['/api/truco/lobby', () => import('../games/truco/api.js')],
  ajedrez: ['/ajedrez/api/lobby', () => import('../games/chessort/api.js')],
};
async function salasAbiertas(request) {
  const out = {};
  await Promise.all(Object.entries(LISTAS_DE_SALAS).map(async ([id, [ruta, cargar]]) => {
    try {
      const { handle } = await cargar();
      const res = await handle(new Request(new URL(ruta, request.url)));
      if (res.ok) out[id] = await res.json();
    } catch {}
  }));
  return out;
}
