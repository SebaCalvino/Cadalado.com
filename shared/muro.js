// Muro del club (publicaciones con texto y foto) y sugerencias. No hace falta cuenta para usarlos:
// cada publicación devuelve una "clave" que el navegador guarda para poder borrarla después.
// Con cuenta, la publicación sale con tu nombre y tu personaje, y la podés borrar desde cualquier lado.
import { getStore } from './store.js';
import { ErrorCuenta, esAdmin, fichasDe, publico, listaAdmins, usuarioPorNombre } from './cuenta.js';
import * as mod from './moderacion.js';
import { aptoParaPublico } from './nombres.js';
export { esAdmin };
import { limpiarLook } from './public/look.js';
import { sumar as sumarMision } from './misiones.js';

const MAX_POSTS = 200;
const MAX_SUG = 300;
const MAX_FOTO = 900_000; // largo del data URL (~650 KB de imagen)
const FOTO_OK = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
export const TIPOS_SUG = { juego: 'Juego nuevo', cambio: 'Cambio en la página', otro: 'Otra idea' };
export const ESTADOS_SUG = { '': 'Pendiente', camino: 'En camino', hecho: 'Hecho' };

const err = (m, s = 400) => new ErrorCuenta(m, s);
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nuevaClave = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
const parse = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};
const idOk = (id) => typeof id === 'string' && /^[a-z0-9]{6,24}$/.test(id);
const dispOk = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(d);

// Texto limpio: sin caracteres de control, sin más de dos renglones vacíos seguidos.
export function limpiarTexto(t, max) {
  return String(t ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}
export const limpiarNombre = (n) => limpiarTexto(n, 30).replace(/\s+/g, ' ') || 'Anónimo';

function ipDe(request) {
  return (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
}
// Tope de acciones por IP cada 10 minutos.
async function limitar(request, accion, max) {
  const n = await getStore().incr(`rl:${accion}:${ipDe(request)}:${Math.floor(Date.now() / 600_000)}`, 900);
  if (n > max) throw err('Pará un poquito: probá de nuevo en unos minutos.', 429);
}
// Topes por persona (la cuenta o, sin cuenta, la IP): por minuto y cada 10 minutos. Frena al que quiere
// mandar 70 comentarios en un minuto aunque en el colegio muchos compartan la misma IP.
async function frenar(request, u, accion, porMinuto, por10) {
  const s = getStore(), quien = u?.id ? 'u' + u.id : 'ip' + ipDe(request), ahora = Date.now();
  const [m, d] = await Promise.all([
    s.incr(`rl1:${accion}:${quien}:${Math.floor(ahora / 60_000)}`, 120),
    s.incr(`rl10:${accion}:${quien}:${Math.floor(ahora / 600_000)}`, 900),
  ]);
  if (m > porMinuto) throw err('Más despacio: esperá un minuto antes de seguir.', 429);
  if (d > por10) throw err('Pará un poquito: probá de nuevo en unos minutos.', 429);
}
// Comentarios en orden: primero los de cuentas verificadas, después del más viejo al más nuevo.
const ordenar = (rs) => rs.sort((a, b) => !!b.admin - !!a.admin || a.t - b.t);
const PRIMERAS = 2; // comentarios que se ven sin abrir la publicación
const MAX_VISTA = 100; // publicaciones que se muestran (todas de una, sin "ver más")
// Autores al día: aunque la publicación sea vieja, se muestra el nombre, la foto y la insignia de HOY.
async function alDia(lista) {
  const fichas = await fichasDe(lista.map((p) => p.uid));
  return lista.map((p) => {
    const f = p.uid && fichas.get(p.uid);
    return f ? { ...p, nombre: f.nombre, usuario: f.usuario, fotoPerfil: f.foto, admin: f.admin, verde: f.verde, colorNombre: f.colorNombre, look: f.look || p.look } : p;
  });
}

// Autor: con cuenta, su nombre y su personaje; sin cuenta, el nombre que escribió.
function autor(u, nombre) {
  if (u) return { nombre: u.nombre, uid: u.id, cuenta: true, look: u.look ? limpiarLook(u.look) : null };
  return { nombre: limpiarNombre(nombre), cuenta: false };
}
const vista = (p, u, extra = {}) => {
  const { uid, denuncias, ...resto } = p;
  const mio = !!(u && uid && uid === u.id), admin = esAdmin(u);
  const v = { ...resto, ...extra, tuyo: mio, puedeBorrar: mio || admin, puedeEditar: mio || admin, puedeFijar: admin, puedeModerar: admin, puedeDenunciar: !!u && !mio };
  // la foto en revisión solo la ven quien la subió y los admins
  if (p.revision && !mio && !admin) { v.foto = false; v.fotoEnRevision = true; }
  if (admin && denuncias) v.denuncias = denuncias;
  return v;
};
// ¿La ve esta persona? Las ocultas por denuncias, solo su autor y los admins.
const visible = (p, u) => !p.oculto || esAdmin(u) || (u && p.uid === u.id);
// Sin cuenta se ve solo lo que publica el equipo (las cuentas admin), y sin textos con insultos (ver
// aptoParaPublico). Lo de la gente queda para quienes entraron. Devuelve el filtro para posts y comentarios.
async function filtroVisita(u) {
  if (u) return () => true;
  const equipo = new Set(await uidsAdmins());
  return (p) => !!p.uid && equipo.has(p.uid) && aptoParaPublico(p.texto, p.nombre);
}
const soloCuentas = (u, zona) => { if (zona === 'x' && !u) throw err('Entrá con tu cuenta para ver esta sección.', 401); };
// Avisos de moderación (a la cuenta o a los admins)
const avisoMod = (uids, texto, post = '', titulo = 'Moderación') => notificar(uids, { tipo: 'mod', ts: Date.now(), post, texto: texto.slice(0, 160), titulo, de: 'cadalado', usuario: '', foto: 0, look: null, admin: true });
async function uidsAdmins() {
  const us = await Promise.all(listaAdmins().map((n) => usuarioPorNombre(n).catch(() => null)));
  return us.filter(Boolean).map((x) => x.id);
}

// Repaso de las fotos que se subieron antes del filtro (o mientras no andaba): de a pocas por vez, cada vez que
// alguien mira el muro. Las inadecuadas se ocultan y les llega el aviso a los admins.
// Dos muros: el normal ('muro:') y la sección oculta ('murox:', se abre con la clave en la lobby).
const pre = (zona) => (zona === 'x' ? 'murox:' : 'muro:');
let repasando = false;
async function repasarFotos(s, todos, M) {
  if (repasando || !mod.hayRevisor()) return;
  const pendientes = Object.values(todos).map(parse).filter((p) => p && p.foto && !p.revisada && !p.oculto).slice(0, 3);
  if (!pendientes.length) return;
  repasando = true;
  try {
    for (const p of pendientes) {
      const f = await s.get(`${M}foto:${p.id}`);
      const v = f ? await mod.revisarImagen(f) : 'ok';
      if (!v) break; // el revisor no contestó: se prueba en otro momento
      const actual = parse(await s.hget(M + 'posts', p.id));
      if (!actual) continue;
      actual.revisada = true;
      if (v === 'mal') { actual.oculto = Date.now(); actual.revision = true; }
      await s.hset(M + 'posts', p.id, JSON.stringify(actual));
      if (v === 'mal') await avisoMod(await uidsAdmins(), `El filtro ocultó una foto vieja de ${actual.nombre}. Revisala y borrala si hace falta.`, p.id, 'Foto inadecuada').catch(() => null);
    }
  } finally {
    repasando = false;
  }
}

// ---------------------------------------------------------------- muro
export async function leerMuro(u, { antes, zona, mias = '' } = {}) {
  soloCuentas(u, zona);
  const M = pre(zona);
  const s = getStore();
  const [todos, cuentas, seVe] = await Promise.all([s.hgetall(M + 'posts'), s.hgetall(M + 'cuentas'), filtroVisita(u)]);
  // quien publicó sin cuenta sigue viendo lo suyo (el navegador manda sus ids): lo puede leer y borrar
  const propias = new Set(u ? [] : String(mias).split(',').filter(idOk).slice(0, 20));
  repasarFotos(s, todos, M).catch(() => null);
  const tope = Number(antes) || Infinity;
  // las fijadas por un admin van primero
  const lista = Object.values(todos).map(parse).filter((p) => p && p.t < tope && visible(p, u) && (seVe(p) || (!p.uid && propias.has(p.id)))).sort((a, b) => !!b.fijado - !!a.fijado || b.t - a.t);
  const ver = lista.slice(0, MAX_VISTA);
  // los primeros comentarios de cada una (los de verificados adelante), con los autores al día
  const conResp = ver.filter((p) => Number(cuentas[`r:${p.id}`] || 0) > 0);
  const resps = await Promise.all(conResp.map(async (p) => (await s.lrange(`${M}resp:${p.id}`, 0, 99)).map(parse).filter(Boolean)));
  const todas = await alDia(resps.flat());
  if (!u) conResp.forEach((p, i) => { cuentas[`r:${p.id}`] = resps[i].filter(seVe).length; }); // la cuenta, igual a lo que se ve
  let k = 0;
  const primeras = new Map(conResp.map((p, i) => { const r = todas.slice(k, k + resps[i].length); k += resps[i].length; return [p.id, ordenar(r.filter((x) => !x.raiz && seVe(x))).slice(0, PRIMERAS).map((x) => vista(x, u))]; }));
  return {
    posts: (await alDia(ver)).map((p) => vista(p, u, { likes: Number(cuentas[`l:${p.id}`] || 0), respuestas: Number(cuentas[`r:${p.id}`] || 0), primeras: primeras.get(p.id) || [] })),
    mas: false,
    soloEquipo: !u,
    admin: esAdmin(u),
    restriccion: u ? await mod.restriccion(u.id) : {},
  };
}

// @menciones: a cada cuenta nombrada (hasta 5, sin vos) le llega un aviso
export async function avisarMenciones(u, texto, { post = '', con = '' } = {}) {
  if (!u || !texto?.includes('@')) return;
  const nombres = [...new Set([...String(texto).matchAll(/(^|[\s(¡¿"'“])@([A-Za-z0-9._-]{2,24})/g)].map((m) => m[2].toLowerCase()))].slice(0, 5);
  const uids = [];
  for (const n of nombres) { const otro = await usuarioPorNombre(n).catch(() => null); if (otro && otro.id !== u.id && !otro.ficticia) uids.push(otro.id); }
  if (uids.length) await notificar(uids, { tipo: 'mencion', ts: Date.now(), post, con, texto: String(texto).slice(0, 90), ...quienSoy(u) });
}

export async function publicar(request, u, { nombre, texto, foto, zona }) {
  soloCuentas(u, zona);
  const M = pre(zona);
  const t = limpiarTexto(texto, 2000);
  let f = null;
  if (foto) {
    if (typeof foto !== 'string' || foto.length > MAX_FOTO) throw err('La foto es muy pesada. Probá con otra.');
    if (!FOTO_OK.test(foto)) throw err('Solo se pueden subir fotos (JPG, PNG o WebP).');
    f = foto;
  }
  if (!t && !f) throw err('Escribí algo o subí una foto.');
  const oculta = zona === 'x'; // la sección oculta no tiene avisos ni bloqueos (el filtro de fotos sí)
  if (f && !u && !oculta) throw err('Para subir fotos tenés que entrar con tu cuenta.', 401);
  if (!oculta) await mod.chequear(u?.id, f ? 'fotos' : 'publicar', ErrorCuenta);
  await limitar(request, oculta ? 'murox' : 'muro', 20);
  await frenar(request, u, oculta ? 'murox' : 'muro', 2, 8);
  // la foto pasa por el revisor automático: si no es apta no se sube (en el muro normal, al tercer aviso del día
  // no podés publicar hasta mañana); si el revisor no pudo decidir, sale "en revisión" (solo la ven quien la subió
  // y los admins hasta que la aprueben)
  const veredicto = f ? await mod.revisarImagen(f) : 'ok';
  if (veredicto === 'mal') throw err(oculta || !u ? 'Esa foto no pasó el filtro: no se puede subir.' : await mod.avisoRechazo(u.id), 422);
  const s = getStore();
  const p = { id: nuevoId(), ...autor(u, nombre), texto: t, foto: !!f, t: Date.now() };
  if (f && veredicto !== 'ok') p.revision = true;
  if (f && veredicto === 'ok') p.revisada = true;
  const clave = nuevaClave();
  if (f) await s.set(`${M}foto:${p.id}`, f);
  await Promise.all([s.hset(M + 'posts', p.id, JSON.stringify(p)), s.hset(M + 'claves', p.id, clave)]);
  await podar(s, M);
  // misión del evento: hacer una publicación con foto y texto
  if (u && f && t && !oculta) await sumarMision(u.id, 'foto').catch(() => null);
  if (p.revision) await avisoMod(await uidsAdmins(), `${p.nombre} subió una foto que quedó en revisión. Mirala y aprobala o borrala.`, p.id, 'Foto para revisar').catch(() => null);
  // a sus amigos les llega el aviso de que publicó (de la sección oculta, no)
  if (u && !oculta) {
    const rel = await s.hgetall(`amigos:${u.id}`);
    const amigos = Object.entries(rel).filter(([, e]) => e === 'amigo').map(([id]) => id);
    if (amigos.length) await notificar(amigos, { tipo: 'post', ts: p.t, post: p.id, texto: (t || 'Subió una foto').slice(0, 90), ...quienSoy(u) });
    await avisarMenciones(u, t, { post: p.id }).catch(() => null);
  }
  // con la foto, el usuario y la insignia del autor, igual que cuando se recarga el muro
  return { post: vista((await alDia([p]))[0], u, { likes: 0, respuestas: 0 }), clave };
}

// ---------------------------------------------------------------- notificaciones del muro
// Cada cuenta tiene su lista (las últimas 30): publicaciones de sus amigos y comentarios en lo suyo.
const MAX_NOTIS = 30;
// También lo usan otros (por ejemplo, cuando un amigo te regala fichas).
export async function notificar(uids, item) {
  const s = getStore();
  await Promise.all([...new Set(uids)].filter(Boolean).map((uid) => s.lpush(`notis:${uid}`, JSON.stringify(item), MAX_NOTIS)));
}
const quienSoy = (u) => { const p = publico(u); return { de: p.nombre, usuario: p.usuario, foto: p.foto || 0, look: p.look || null, admin: !!p.admin }; };
// Las notificaciones del muro de una cuenta (las más nuevas primero).
// Si la misma persona comentó varias veces la misma publicación, queda un solo aviso (el último) con las veces.
export async function notisDe(uid) {
  const todas = (await getStore().lrange(`notis:${uid}`, 0, MAX_NOTIS - 1)).map(parse).filter(Boolean);
  const vistas = new Map(), salida = [];
  for (const n of todas) {
    const k = n.tipo === 'fichas' || n.tipo === 'mod' ? `${n.tipo}|${n.ts}` : `${n.tipo}|${n.usuario}|${n.post}`;
    if (vistas.has(k)) { vistas.get(k).veces = (vistas.get(k).veces || 1) + 1; continue; }
    const item = { ...n };
    vistas.set(k, item);
    salida.push(item);
  }
  return salida;
}

// Deja solo las últimas MAX_POSTS publicaciones.
async function podar(s, M) {
  const todos = Object.values(await s.hgetall(M + 'posts')).map(parse).filter(Boolean);
  if (todos.length <= MAX_POSTS) return;
  todos.sort((a, b) => b.t - a.t);
  for (const p of todos.slice(MAX_POSTS)) await borrarPost(s, p, M);
}
async function borrarPost(s, p, M) {
  await Promise.all([
    s.hdel(M + 'posts', [p.id]),
    s.hdel(M + 'claves', [p.id]),
    s.hdel(M + 'cuentas', [`l:${p.id}`, `r:${p.id}`]),
    p.foto ? s.del(`${M}foto:${p.id}`) : null,
    s.del(`${M}resp:${p.id}`),
    s.del(`${M}l:${p.id}`),
    s.del(`${M}rc:${p.id}`),
  ]);
}

export async function foto(id, u = null, zona = '') {
  if (zona === 'x' && !u) return null;
  const M = pre(zona);
  if (!idOk(id)) return null;
  const s = getStore();
  const p = parse(await s.hget(M + 'posts', id));
  if (!p) return null;
  const privada = !!(p.revision || p.oculto);
  if (privada && !(esAdmin(u) || (u && p.uid === u.id))) return null;
  const equipo = (await filtroVisita(null))(p); // la del equipo la ve cualquiera; las demás, solo quien entró
  if (!u && !equipo) return null;
  const f = await s.get(`${M}foto:${id}`);
  const m = f && FOTO_OK.exec(f);
  if (!m) return null;
  return { tipo: `image/${m[1]}`, bytes: Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), privada, soloCuentas: !equipo };
}

// ---------------------------------------------------------------- denuncias y moderación
const DENUNCIAS_PARA_OCULTAR = 3;
// Denunciar una publicación (con cuenta, una vez por cuenta). Con 3 denuncias (o una de un admin) se oculta
// hasta que un admin la revise.
export async function denunciar(request, u, { id, zona }) {
  const M = pre(zona);
  if (!u) throw err('Entrá con tu cuenta para denunciar.', 401);
  const s = getStore();
  const p = await postDe(s, id, M);
  if (p.uid === u.id) throw err('No podés denunciar tu propia publicación.');
  await frenar(request, u, 'denuncia', 5, 20);
  if (!(await s.setNX(`${M}den:${id}:${u.id}`, '1', 30 * 86400_000))) return { ok: true, ya: true };
  p.denuncias = (p.denuncias || 0) + 1;
  const ocultar = !p.oculto && (p.denuncias >= DENUNCIAS_PARA_OCULTAR || esAdmin(u));
  if (ocultar) p.oculto = Date.now();
  await s.hset(M + 'posts', p.id, JSON.stringify(p));
  if (ocultar) {
    await avisoMod(await uidsAdmins(), `Se ocultó una publicación de ${p.nombre} por denuncias. Revisala.`, p.id, 'Publicación denunciada').catch(() => null);
    if (p.uid) await avisoMod([p.uid], 'Una publicación tuya se ocultó por denuncias. Un admin la va a revisar.', p.id).catch(() => null);
  }
  return { ok: true, oculta: !!p.oculto };
}
// Acciones de los admins sobre una publicación: aprobar la foto, volver a mostrarla o borrarla y sancionar.
export async function moderar(u, { id, accion, zona }) {
  const M = pre(zona);
  if (!esAdmin(u)) throw err('Solo los admins pueden moderar.', 403);
  const s = getStore();
  const p = await postDe(s, id, M);
  if (accion === 'aprobar' || accion === 'mostrar') {
    delete p.revision; delete p.oculto; delete p.denuncias;
    p.revisada = true;
    await s.hset(M + 'posts', p.id, JSON.stringify(p));
    return { ok: true };
  }
  if (accion === 'borrar') {
    await borrarPost(s, p, M);
    if (p.uid) await avisoMod([p.uid], 'Un admin borró una publicación tuya por contenido inadecuado.').catch(() => null);
    return { ok: true, borrada: true };
  }
  throw err('Acción inválida.');
}
// Restringir a una cuenta a mano (solo admins): tipo 'fotos' | 'publicar' | 'nada' (levanta todo).
export async function restringirCuenta(u, { usuario, tipo, dias }) {
  if (!esAdmin(u)) throw err('Solo los admins pueden restringir cuentas.', 403);
  const otro = await usuarioPorNombre(String(usuario || ''));
  if (!otro) throw err('No existe esa cuenta.', 404);
  if (esAdmin(otro)) throw err('No podés restringir a un admin.');
  const hasta = Date.now() + Math.max(1, Math.min(365, Number(dias) || 7)) * 86400_000;
  if (tipo === 'nada') await mod.restringir(otro.id, { fotos: 0, publicar: 0, motivo: '' });
  else if (tipo === 'fotos') await mod.restringir(otro.id, { fotos: hasta, motivo: 'restricción de un admin' });
  else if (tipo === 'publicar') await mod.restringir(otro.id, { publicar: hasta, fotos: hasta, motivo: 'restricción de un admin' });
  else throw err('Tipo inválido.');
  if (tipo !== 'nada') await avisoMod([otro.id], tipo === 'fotos' ? `Un admin te sacó el permiso de subir fotos por ${Math.round((hasta - Date.now()) / 86400_000)} días.` : `Un admin te prohibió publicar por ${Math.round((hasta - Date.now()) / 86400_000)} días.`).catch(() => null);
  return { ok: true, restriccion: await mod.restriccion(otro.id) };
}

async function postDe(s, id, M) {
  if (!idOk(id)) throw err('No existe esa publicación.', 404);
  const p = parse(await s.hget(M + 'posts', id));
  if (!p) throw err('Esa publicación ya no está.', 404);
  return p;
}

// Me gusta: uno por dispositivo; si lo volvés a tocar, se saca.
export async function likear(request, { id, dispositivo, zona }) {
  const M = pre(zona);
  if (!dispOk(dispositivo)) throw err('Falta el dispositivo.');
  const s = getStore();
  await postDe(s, id, M);
  await limitar(request, 'like', 300);
  await frenar(request, null, 'like', 40, 200);
  const marca = `${M}dio:${id}:${dispositivo}`;
  let diste;
  let n;
  if (await s.setNX(marca, '1', 400 * 86400_000)) {
    n = await s.incr(`${M}l:${id}`);
    diste = true;
  } else {
    await s.del(marca);
    n = Math.max(0, await s.incrby(`${M}l:${id}`, -1));
    diste = false;
  }
  await s.hset(M + 'cuentas', `l:${id}`, String(n));
  return { likes: n, diste };
}

export async function responder(request, u, { id, nombre, texto, zona, aId }) {
  soloCuentas(u, zona);
  const M = pre(zona);
  const t = limpiarTexto(texto, 1000);
  if (!t) throw err('Escribí tu comentario.');
  const s = getStore();
  const post = await postDe(s, id, M);
  if (!visible(post, u)) throw err('Esa publicación ya no está.', 404);
  if (zona !== 'x') await mod.chequear(u?.id, 'publicar', ErrorCuenta);
  await limitar(request, 'resp', 80);
  await frenar(request, u, 'resp', 5, 30);
  const r = { id: nuevoId(), ...autor(u, nombre), texto: t, t: Date.now() };
  const antes = (await s.lrange(`${M}resp:${id}`, 0, 99)).map(parse).filter(Boolean);
  // respuesta a un comentario: queda colgada del comentario de arriba de todo (`raiz`) y dice a quién le responde
  const padre = aId ? antes.find((x) => x.id === aId) : null;
  if (aId && !padre) throw err('Ese comentario ya no está.', 404);
  if (padre) { r.raiz = padre.raiz || padre.id; r.a = { id: padre.id, nombre: padre.nombre }; }
  await s.lpush(`${M}resp:${id}`, JSON.stringify(r), 100);
  // avisos: a quien publicó ("te comentaron") y a los que ya habían comentado ("te respondieron")
  const de = u ? quienSoy(u) : { de: r.nombre, usuario: '', foto: 0, look: null, admin: false };
  const yo = u?.id;
  if (post.uid && post.uid !== yo) await notificar([post.uid], { tipo: 'resp', ts: r.t, post: id, texto: t.slice(0, 90), ...de });
  // a quien escribió el comentario que respondiste: "te respondió tu comentario"
  if (padre?.uid && padre.uid !== yo && padre.uid !== post.uid) await notificar([padre.uid], { tipo: 'respcom', ts: r.t, post: id, texto: t.slice(0, 90), ...de });
  const otros = antes.map((x) => x.uid).filter((x) => x && x !== yo && x !== post.uid && x !== padre?.uid);
  if (otros.length) await notificar(otros, { tipo: 'hilo', ts: r.t, post: id, texto: t.slice(0, 90), ...de });
  const n = await s.incr(`${M}rc:${id}`);
  await s.hset(M + 'cuentas', `r:${id}`, String(Math.min(n, 100)));
  if (zona !== 'x' && u) await avisarMenciones(u, t, { post: id }).catch(() => null);
  return { respuesta: vista((await alDia([r]))[0], u), respuestas: Math.min(n, 100) };
}

export async function respuestas(u, id, zona = '') {
  soloCuentas(u, zona);
  const M = pre(zona);
  if (!idOk(id)) throw err('No existe esa publicación.', 404);
  const [raw, seVe] = await Promise.all([getStore().lrange(`${M}resp:${id}`, 0, 99), filtroVisita(u)]);
  return { respuestas: ordenar(await alDia(raw.map(parse).filter((r) => r && seVe(r)))).map((r) => vista(r, u)) };
}

export async function borrar(u, { id, clave, zona }) {
  const M = pre(zona);
  const s = getStore();
  const p = await postDe(s, id, M);
  const suya = await s.hget(M + 'claves', id);
  const ok = (clave && suya && clave === suya) || (u && ((p.uid && p.uid === u.id) || esAdmin(u)));
  if (!ok) throw err('Solo quien la publicó puede borrarla.', 403);
  await borrarPost(s, p, M);
  return { ok: true };
}

// Editar el texto: quien la publicó (con cuenta) o un admin.
export async function editar(u, { id, texto, zona }) {
  const M = pre(zona);
  const s = getStore();
  const p = await postDe(s, id, M);
  if (!u || !((p.uid && p.uid === u.id) || esAdmin(u))) throw err('Solo quien la publicó o un admin puede editarla.', 403);
  const t = limpiarTexto(texto, 2000);
  if (!t && !p.foto) throw err('Escribí algo.');
  p.texto = t;
  p.editado = Date.now();
  await s.hset(M + 'posts', p.id, JSON.stringify(p));
  return { ok: true, texto: t };
}
// Fijar arriba del muro (solo admins).
export async function fijar(u, { id, valor, zona }) {
  const M = pre(zona);
  if (!esAdmin(u)) throw err('Solo los admins pueden fijar publicaciones.', 403);
  const s = getStore();
  const p = await postDe(s, id, M);
  p.fijado = valor ? Date.now() : 0;
  await s.hset(M + 'posts', p.id, JSON.stringify(p));
  return { ok: true, fijado: !!p.fijado };
}
// Borrar un comentario: quien lo escribió (con cuenta) o un admin.
export async function borrarRespuesta(u, { id, rid, zona }) {
  const M = pre(zona);
  if (!idOk(id)) throw err('No existe esa publicación.', 404);
  const s = getStore();
  const lista = (await s.lrange(`${M}resp:${id}`, 0, 99)).map(parse).filter(Boolean);
  const r = lista.find((x) => x.id === rid);
  if (!r) throw err('Ese comentario ya no está.', 404);
  if (!u || !((r.uid && r.uid === u.id) || esAdmin(u))) throw err('Solo quien lo escribió o un admin puede borrarlo.', 403);
  await s.del(`${M}resp:${id}`);
  for (const x of lista.filter((x) => x !== r).reverse()) await s.lpush(`${M}resp:${id}`, JSON.stringify(x), 100);
  const n = Math.max(0, lista.length - 1);
  await s.hset(M + 'cuentas', `r:${id}`, String(n));
  return { ok: true, respuestas: n };
}

// ---------------------------------------------------------------- sugerencias
export async function leerSugerencias(u) {
  const s = getStore();
  const [todas, votos] = await Promise.all([s.hgetall('sug:items'), s.hgetall('sug:votos')]);
  const lista = Object.values(todas)
    .map(parse)
    .filter(Boolean)
    .map((x) => vista(x, u, { votos: Number(votos[x.id] || 0) }))
    .sort((a, b) => (a.estado === 'hecho') - (b.estado === 'hecho') || b.votos - a.votos || b.t - a.t);
  return { sugerencias: lista, admin: esAdmin(u) };
}

export async function sugerir(request, u, { tipo, texto, nombre }) {
  const t = limpiarTexto(texto, 400);
  if (t.length < 4) throw err('Contanos un poco más tu idea.');
  if (!TIPOS_SUG[tipo]) tipo = 'otro';
  await limitar(request, 'sug', 6);
  const s = getStore();
  const x = { id: nuevoId(), tipo, ...autor(u, nombre), texto: t, estado: '', t: Date.now() };
  delete x.look;
  const clave = nuevaClave();
  await Promise.all([s.hset('sug:items', x.id, JSON.stringify(x)), s.hset('sug:claves', x.id, clave)]);
  const todas = Object.values(await s.hgetall('sug:items')).map(parse).filter(Boolean);
  if (todas.length > MAX_SUG) {
    const votos = await s.hgetall('sug:votos');
    todas.sort((a, b) => Number(votos[a.id] || 0) - Number(votos[b.id] || 0) || a.t - b.t);
    for (const v of todas.slice(0, todas.length - MAX_SUG)) await borrarSug(s, v.id);
  }
  return { sugerencia: vista((await alDia([x]))[0], u, { votos: 0 }), clave };
}

async function sugDe(s, id) {
  if (!idOk(id)) throw err('No existe esa sugerencia.', 404);
  const x = parse(await s.hget('sug:items', id));
  if (!x) throw err('Esa sugerencia ya no está.', 404);
  return x;
}
async function borrarSug(s, id) {
  await Promise.all([s.hdel('sug:items', [id]), s.hdel('sug:claves', [id]), s.hdel('sug:votos', [id]), s.del(`sug:v:${id}`)]);
}

// Apoyar una idea: uno por dispositivo; si lo volvés a tocar, se saca.
export async function votar(request, { id, dispositivo }) {
  if (!dispOk(dispositivo)) throw err('Falta el dispositivo.');
  const s = getStore();
  await sugDe(s, id);
  await limitar(request, 'voto', 200);
  const marca = `sug:dio:${id}:${dispositivo}`;
  let diste;
  let n;
  if (await s.setNX(marca, '1', 400 * 86400_000)) {
    n = await s.incr(`sug:v:${id}`);
    diste = true;
  } else {
    await s.del(marca);
    n = Math.max(0, await s.incrby(`sug:v:${id}`, -1));
    diste = false;
  }
  await s.hset('sug:votos', id, String(n));
  return { votos: n, diste };
}

export async function borrarSugerencia(u, { id, clave }) {
  const s = getStore();
  const x = await sugDe(s, id);
  const suya = await s.hget('sug:claves', id);
  const ok = (clave && suya && clave === suya) || (u && ((x.uid && x.uid === u.id) || esAdmin(u)));
  if (!ok) throw err('Solo quien la escribió puede borrarla.', 403);
  await borrarSug(s, id);
  return { ok: true };
}

// Solo los admins (CLUB_ADMINS) marcan una idea como "en camino" o "hecho".
export async function marcarSugerencia(u, { id, estado }) {
  if (!esAdmin(u)) throw err('Solo los admins pueden cambiar el estado.', 403);
  if (!(estado in ESTADOS_SUG)) throw err('Estado inválido.');
  const s = getStore();
  const x = await sugDe(s, id);
  x.estado = estado;
  await s.hset('sug:items', id, JSON.stringify(x));
  return { ok: true };
}
