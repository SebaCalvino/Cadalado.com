// Cuentas de cadalado: registro, sesión, historial de partidas, amigos y chats.
// Todo vive en Redis (shared/store.js). Las contraseñas se guardan con scrypt (nunca en texto plano).
import { scrypt, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { nombreFeo } from './nombres.js';
import { getStore } from './store.js';
import { limpiarLook } from './public/look.js';
import { IDS_BANNER, bannerDePerfil } from './public/banners.js';
import { sumar as sumarMision } from './misiones.js';
import { correoRecuperacionHabilitado, enviarCorreoRecuperacion } from './correo-recuperacion.js';

const SESSION_DAYS = 60;
const COOKIE = 'cl_ses';
const MAX_HIST = 100;
const MAX_DM = 200;
const MAX_GENERAL = 200;
const ONLINE_MS = 2 * 60_000;

export class ErrorCuenta extends Error {
  constructor(msg, status = 400) {
    super(msg);
    this.status = status;
  }
}

// ---------- utilidades ----------
const scryptAsync = (pass, salt) =>
  new Promise((res, rej) => scrypt(pass, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));

const randomId = (bytes = 9) => randomBytes(bytes).toString('base64url');
export const limpiarUsuario = (u) => String(u ?? '').trim().toLowerCase();
const usuarioValido = (u) => /^[a-z0-9_.]{3,20}$/.test(u);
const NOMBRE_FEO = 'Ese nombre no se puede usar: nada de insultos ni cosas sexuales. Probá con otro.';
const limpiarNombre = (n) => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
const limpiarTexto = (t, max = 500) => String(t ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max);
const parse = (raw) => {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

function cookies(request) {
  const out = {};
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function esHttps(request) {
  return new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
}

export function cookieSesion(request, token) {
  const secure = esHttps(request) ? '; Secure' : '';
  if (!token) return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

// Lo que se puede mostrar de un usuario (sin la contraseña).
// Admins del club: los usuarios que figuran en CLUB_ADMINS (separados por coma). Tienen insignia y pueden moderar.
const admins = () => (globalThis.process?.env?.CLUB_ADMINS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
export const listaAdmins = () => admins();
export const esAdmin = (u) => !!u && admins().includes(String(u.usuario).toLowerCase());
// Verificados: llevan el tilde azul como los admins, pero sin poderes de moderación ni fichas extra.
export const VERIFICADOS = ['eminenciadelrapretro'];
// ¿Lleva el tilde? (el campo "admin" de lo que se muestra es solo la insignia; los permisos usan esAdmin)
export const tieneInsignia = (u) => esAdmin(u) || (!!u && VERIFICADOS.includes(String(u.usuario).toLowerCase()));
// Verificado verde: el que se gana en el podio (una semana los tres primeros, un mes la leyenda del club).
export const tieneVerde = (u) => !tieneInsignia(u) && !!(u?.verde && Number(u.verde.hasta) > Date.now());
export const esVerificado = (u) => tieneInsignia(u) || tieneVerde(u);
// Color del nombre: solo para verificados (azul o verde). Si se le vence el verde, vuelve al color normal.
const colorNombre = (u) => (esVerificado(u) && limpiarPerfil(u.perfil).colorNombre) || '';
const marcas = (u) => ({ admin: tieneInsignia(u), verde: tieneVerde(u), verdeHasta: tieneVerde(u) ? Number(u.verde.hasta) : 0, colorNombre: colorNombre(u) });

export const publico = (u) => u && { id: u.id, usuario: u.usuario, nombre: u.nombre, creado: u.creado, look: u.look || null, perfil: limpiarPerfil(u.perfil), foto: limpiarPerfil(u.perfil).foto || 0, ...marcas(u) };
// Lo mínimo para mostrar a alguien en chiquito (nombre actual, foto e insignia).
export const fichaChica = (u) => u && { usuario: u.usuario, nombre: u.nombre, foto: limpiarPerfil(u.perfil).foto || 0, look: u.look || null, ...marcas(u) };
// Las fichas de varias cuentas de una (para poner al día nombres y fotos de publicaciones y mensajes viejos).
export async function fichasDe(uids) {
  const unicos = [...new Set(uids.filter(Boolean))];
  const lista = await Promise.all(unicos.map((id) => usuarioPorId(id)));
  return new Map(unicos.map((id, i) => [id, fichaChica(lista[i])]).filter(([, f]) => f));
}

async function usuarioPorId(id) {
  return id ? parse(await getStore().get(`u:${id}`)) : null;
}

export async function usuarioPorNombre(usuario) {
  const id = await getStore().get(`uname:${limpiarUsuario(usuario)}`);
  return usuarioPorId(id);
}
// Mail (opcional): sirve para entrar y, tras verificarlo, para recibir un enlace de recuperación.
export const limpiarMail = (m) => String(m ?? '').trim().toLowerCase();
const mailValido = (m) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/.test(m);
// Busca la cuenta por usuario o por mail (lo que la persona haya puesto)
export async function buscarCuenta(texto) {
  const t = String(texto ?? '').trim();
  if (t.includes('@') && !t.startsWith('@')) {
    const id = await getStore().get(`email:${limpiarMail(t)}`);
    return usuarioPorId(id);
  }
  return usuarioPorNombre(t.replace(/^@/, ''));
}
export async function cambiarMail(u, email) {
  const m = limpiarMail(email);
  if (m && !mailValido(m)) throw new ErrorCuenta('Ese mail no parece válido.');
  const store = getStore();
  if (m && m !== u.email) {
    if (!(await store.setNX(`email:${m}`, u.id, 10 * 365 * 86400 * 1000))) {
      if ((await store.get(`email:${m}`)) !== u.id) throw new ErrorCuenta('Ese mail ya está en otra cuenta.', 409);
    }
  }
  if (u.email && u.email !== m) await store.del(`email:${u.email}`);
  if ((u.email || '') !== m) u.emailRevision = randomId(16);
  u.email = m || undefined;
  await store.set(`u:${u.id}`, JSON.stringify(u));
  olvidarCuenta(u.id);
  return m;
}

// Frena intentos repetidos (por IP y minuto).
async function limitar(request, accion, max = 15) {
  const ip = (request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const n = await getStore().incr(`rl:${accion}:${ip}:${Math.floor(Date.now() / 60_000)}`, 120);
  if (n > max) throw new ErrorCuenta('Demasiados intentos. Esperá un minuto.', 429);
}

// ---------- sesión ----------
// Cada pantalla consulta seguido: la sesión se recuerda unos segundos en memoria (por instancia del servidor)
// y el "visto / en línea" (marcarActivo) se escribe como mucho una vez por minuto.
const SESION_MEM_MS = 8000, VISTO_CADA_MS = 40_000;
const sesionesMem = new Map(), vistoMem = new Map();
export function olvidarSesion(token) { sesionesMem.delete(token); }
// Si cambió una cuenta desde otro lado (premios del podio), que las sesiones en memoria la vuelvan a leer.
export function olvidarCuenta(id) { for (const [t, m] of sesionesMem) if (m.u?.id === id) sesionesMem.delete(t); }
export async function usuarioActual(request) {
  const token = cookies(request)[COOKIE];
  if (!token || !/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const ahora = Date.now();
  const mem = sesionesMem.get(token);
  let sesion;
  if (mem && ahora - mem.t < SESION_MEM_MS) sesion = mem;
  else {
    const dato = await getStore().get(`ses:${token}`);
    const { id, version } = (dato?.startsWith('{') && parse(dato)) || { id: dato, version: '' };
    sesion = { u: await usuarioPorId(id), version, t: ahora };
    if (sesionesMem.size > 2000) sesionesMem.clear();
    sesionesMem.set(token, sesion);
  }
  if (!sesion.u) return null;
  const cred = leerCredencial(sesion.u, await getStore().get(claveCredencial(sesion.u.id)));
  return cred.version === sesion.version ? sesion.u : null;
}

async function abrirSesion(id, version = '') {
  const token = randomBytes(32).toString('base64url');
  await getStore().set(`ses:${token}`, JSON.stringify({ id, version }), SESSION_DAYS * 86400);
  await marcarActivo({ id }, true);
  return token;
}

// "En línea": solo con actividad real. La página avisa (POST /activo, ver comun/activo.js) cuando tocaste algo
// hace poco y la pestaña se ve; antes contaba cualquier consulta y una pestaña olvidada te dejaba en línea horas.
export async function marcarActivo(u, ya = false) {
  if (!u?.id) return false;
  const ahora = Date.now();
  if (!ya && ahora - (vistoMem.get(u.id) || 0) < VISTO_CADA_MS) return false;
  vistoMem.set(u.id, ahora);
  const store = getStore();
  await store.set(`visto:${u.id}`, String(ahora), 30 * 86400);
  await store.hset('enlinea', u.id, String(ahora), Math.random() < 0.05 ? 2 * 86400 : 0); // para "en línea ahora" al agregar amigos
  return true;
}

export async function registrar(request, { usuario, nombre, clave, email }) {
  await limitar(request, 'registro', 8);
  usuario = limpiarUsuario(usuario);
  if (!usuarioValido(usuario)) throw new ErrorCuenta('El usuario tiene que tener de 3 a 20 letras, números, punto o guion bajo.');
  if (nombreFeo(usuario) || nombreFeo(nombre)) throw new ErrorCuenta(NOMBRE_FEO);
  if (String(clave ?? '').length < 6) throw new ErrorCuenta('La contraseña tiene que tener al menos 6 caracteres.');
  if (String(clave).length > 200) throw new ErrorCuenta('La contraseña es demasiado larga.');
  const store = getStore();
  const id = randomId();
  // setNX reserva el nombre de usuario aunque dos personas se registren a la vez
  if (!(await store.setNX(`uname:${usuario}`, id, 10 * 365 * 86400 * 1000))) throw new ErrorCuenta('Ese usuario ya existe. Probá con otro.', 409);
  const sal = randomBytes(16).toString('base64url');
  const hash = (await scryptAsync(String(clave), sal)).toString('base64url');
  const u = { id, usuario, nombre: limpiarNombre(nombre) || usuario, sal, hash, creado: Date.now() };
  await store.set(`u:${id}`, JSON.stringify(u));
  if (email) await cambiarMail(u, email).catch(() => {}); // si el mail no sirve, la cuenta se crea igual
  return { usuario: publico(u), token: await abrirSesion(id) };
}

export async function entrar(request, { usuario, clave }) {
  await limitar(request, 'entrar');
  const u = await buscarCuenta(usuario);
  const malo = new ErrorCuenta('Usuario (o mail) o contraseña incorrectos.', 401);
  if (!u || typeof clave !== 'string' || clave.length > 200) throw malo;
  const cred = leerCredencial(u, await getStore().get(claveCredencial(u.id)));
  if (!cred.hash) throw malo; // las cuentas creadas con Google pueden no tener contraseña
  const hash = await scryptAsync(clave, cred.sal);
  const guardado = Buffer.from(cred.hash, 'base64url');
  if (guardado.length !== hash.length || !timingSafeEqual(guardado, hash)) throw malo;
  return { usuario: publico(u), token: await abrirSesion(u.id, cred.version) };
}

// ---------------------------------------------------------------- entrar con Google
// La cuenta de Google (su "sub", que no cambia nunca) queda atada a una cuenta de cadalado:
//  - si ya estaba atada, entrás a esa;
//  - si entraste con tu usuario y tocás "Vincular con Google", se ata a la tuya;
//  - si no, se crea una cuenta nueva (sin contraseña; se puede poner una con el código de recuperación).
// No se ata sola a una cuenta que tenga el mismo mail: los mails de cadalado no están verificados.
async function usuarioLibre(base) {
  const store = getStore();
  let raiz = limpiarUsuario(base).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_.]/g, '').slice(0, 16);
  if (raiz.length < 3) raiz = ('jugador' + raiz).slice(0, 16);
  for (let i = 0; i < 30; i++) {
    const usuario = i === 0 ? raiz : `${raiz}${Math.floor(Math.random() * (i < 10 ? 100 : 10000))}`;
    if (usuarioValido(usuario) && !(await store.get(`uname:${usuario}`))) return usuario;
  }
  return 'jugador' + randomBytes(5).toString('hex').slice(0, 9);
}
export async function cuentaGoogle(request, { sub, email, nombre }, uidVincular = null) {
  await limitar(request, 'google', 20);
  const store = getStore();
  const sid = String(sub || '');
  if (!/^[0-9A-Za-z_-]{5,64}$/.test(sid)) throw new ErrorCuenta('Google no devolvió una cuenta válida.', 400);
  const atada = await store.get(`google:${sid}`);
  if (atada) {
    if (uidVincular && atada !== uidVincular) throw new ErrorCuenta('Esa cuenta de Google ya está en otra cuenta de cadalado.', 409);
    const u = await usuarioPorId(atada);
    if (u) return { usuario: publico(u), token: await sesionGoogle(u), nuevo: false };
  }
  if (uidVincular) {
    const u = await usuarioPorId(uidVincular);
    if (!u) throw new ErrorCuenta('Tenés que entrar con tu cuenta.', 401);
    if (u.google?.sub && u.google.sub !== sid) await store.del(`google:${u.google.sub}`);
    await store.set(`google:${sid}`, u.id);
    u.google = { sub: sid, email: limpiarMail(email) || undefined };
    await store.set(`u:${u.id}`, JSON.stringify(u));
    return { usuario: publico(u), token: await sesionGoogle(u), nuevo: false, vinculada: true };
  }
  // cuenta nueva
  const id = randomId();
  let usuario = '';
  for (let i = 0; i < 5 && !usuario; i++) {
    if (nombreFeo(nombre)) nombre = '';
    const mailUsuario = String(email || '').split('@')[0];
    const quiero = await usuarioLibre(i === 0 && !nombreFeo(mailUsuario) ? mailUsuario || nombre : nombre || 'jugador');
    if (await store.setNX(`uname:${quiero}`, id, 10 * 365 * 86400 * 1000)) usuario = quiero;
  }
  if (!usuario) throw new ErrorCuenta('No se pudo crear la cuenta. Probá de nuevo.', 500);
  if (!(await store.setNX(`google:${sid}`, id, 10 * 365 * 86400 * 1000))) {
    // dos pestañas a la vez: ganó la otra, se entra a esa
    await store.del(`uname:${usuario}`);
    const u = await usuarioPorId(await store.get(`google:${sid}`));
    if (!u) throw new ErrorCuenta('No se pudo entrar. Probá de nuevo.', 500);
    return { usuario: publico(u), token: await sesionGoogle(u), nuevo: false };
  }
  const u = { id, usuario, nombre: limpiarNombre(nombre) || usuario, creado: Date.now(), google: { sub: sid, email: limpiarMail(email) || undefined } };
  await store.set(`u:${id}`, JSON.stringify(u));
  // el mail de Google sí está verificado: si nadie lo usa, queda como mail de la cuenta (para entrar y recuperar)
  if (email) await cambiarMail(u, email).catch(() => {});
  return { usuario: publico(u), token: await abrirSesion(id), nuevo: true };
}

// ---------------------------------------------------------------- recuperar la contraseña
// Los datos de acceso se guardan aparte para que guardar un perfil nunca revierta una recuperación.
const claveCredencial = (id) => `cred:${id}`;
function leerCredencial(u, raw) {
  return raw === null ? { sal: u.sal, hash: u.hash, version: '' } : JSON.parse(raw);
}
async function sesionGoogle(u) {
  const cred = leerCredencial(u, await getStore().get(claveCredencial(u.id)));
  return abrirSesion(u.id, cred.version);
}
const mailConfirmado = (u, cred) => !!u.email && (
  u.google?.email === u.email || (cred.mail === u.email && cred.mailRevision === (u.emailRevision || ''))
);
export async function estadoAcceso(u) {
  const cred = leerCredencial(u, await getStore().get(claveCredencial(u.id)));
  return { sinClave: !cred.hash, emailVerificado: mailConfirmado(u, cred) };
}

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const normalizarCodigo = (c) => typeof c === 'string' && c.length <= 32 ? c.toUpperCase().replace(/[\s-]/g, '') : '';
const generarCodigo = () => Array.from(randomBytes(16), (x) => LETRAS[x % LETRAS.length]).join('').match(/.{4}/g).join('-');
const digest = (s) => createHash('sha256').update(s).digest('hex');
const coincide = (a, b) => !!b && timingSafeEqual(Buffer.from(digest(a), 'hex'), Buffer.from(digest(b), 'hex'));
const errorCodigo = () => new ErrorCuenta('El código de recuperación no es válido.', 401);
const errorEnlace = () => new ErrorCuenta('El enlace venció o ya fue usado. Pedí uno nuevo.', 401);

async function codigoGuardado(store, u, cred) {
  return cred.codigo ?? await store.get(`recup:${u.id}`);
}

export async function codigoRecuperacion(u, nuevo = false) {
  const store = getStore();
  const key = claveCredencial(u.id);
  const raw = await store.get(key);
  const cred = leerCredencial(u, raw);
  const actual = await codigoGuardado(store, u, cred);
  if (!nuevo && actual) return actual;
  const codigo = generarCodigo();
  if (!await store.compararYGuardar(key, raw, JSON.stringify({ ...cred, codigo }))) throw new ErrorCuenta('La cuenta cambió. Probá de nuevo.', 409);
  return codigo;
}

const MINUTOS_ENLACE = 20;
const claveEnlace = (uso, id) => `recup:enlace:${uso}:${id}`;
async function mandarEnlace(u, cred, uso) {
  const store = getStore();
  const key = claveEnlace(uso, u.id);
  const anterior = await store.get(key);
  const ahora = Date.now();
  const previo = parse(anterior);
  const mailRevision = u.emailRevision || '';
  if (previo?.version === cred.version && previo.mailRevision === mailRevision && ahora - previo.enviado < 120_000) return;
  const secreto = randomId(32);
  const dato = { hash: digest(secreto), version: cred.version, email: u.email, mailRevision, enviado: ahora, expira: ahora + MINUTOS_ENLACE * 60_000 };
  if (!await store.compararYGuardar(key, anterior, JSON.stringify(dato))) return;
  await enviarCorreoRecuperacion(u.email, uso, `${u.id}.${secreto}`, MINUTOS_ENLACE);
}

export async function solicitarRecuperacion(request, { usuario }) {
  await limitar(request, 'recuperar-correo', 5);
  if (typeof usuario !== 'string' || usuario.length > 255) return;
  const u = await buscarCuenta(usuario);
  if (!u?.email) return;
  const cred = leerCredencial(u, await getStore().get(claveCredencial(u.id)));
  if (!mailConfirmado(u, cred)) return;
  // La respuesta pública es la misma aunque no exista la cuenta o falle la entrega.
  try { await mandarEnlace(u, cred, 'restablecer'); }
  catch { console.warn('No se pudo enviar el correo de recuperación.'); }
}

export async function solicitarVerificacion(request, u) {
  await limitar(request, 'verificar-correo', 5);
  if (!correoRecuperacionHabilitado()) throw new ErrorCuenta('La verificación por correo no está disponible.', 503);
  u = await usuarioPorId(u.id);
  if (!u?.email) throw new ErrorCuenta('Primero agregá un correo a tu cuenta.');
  const cred = leerCredencial(u, await getStore().get(claveCredencial(u.id)));
  if (mailConfirmado(u, cred)) return;
  try { await mandarEnlace(u, cred, 'verificar'); }
  catch { throw new ErrorCuenta('No pudimos enviar el correo. Probá de nuevo en unos minutos.', 503); }
}

async function comprobarEnlace(enlace, uso) {
  const m = typeof enlace === 'string' && /^([A-Za-z0-9_-]{12})\.([A-Za-z0-9_-]{43})$/.exec(enlace);
  if (!m) throw errorEnlace();
  const [, id, secreto] = m;
  const store = getStore();
  const [u, raw, token] = await Promise.all([usuarioPorId(id), store.get(claveCredencial(id)), store.get(claveEnlace(uso, id))]);
  const link = parse(token);
  if (!u?.email || !link || !(link.expira > Date.now()) || u.email !== link.email || (u.emailRevision || '') !== link.mailRevision) throw errorEnlace();
  const cred = leerCredencial(u, raw);
  if (link.version !== cred.version || !coincide(digest(secreto), link.hash)) throw errorEnlace();
  return { u, cred, raw };
}

export async function confirmarVerificacion(request, actual, enlace) {
  await limitar(request, 'confirmar-correo', 8);
  const { u, cred, raw } = await comprobarEnlace(enlace, 'verificar');
  if (u.id !== actual.id || mailConfirmado(u, cred)) throw errorEnlace();
  const siguiente = { ...cred, mail: u.email, mailRevision: u.emailRevision || '' };
  if (!await getStore().compararYGuardar(claveCredencial(u.id), raw, JSON.stringify(siguiente))) throw errorEnlace();
}

export async function recuperarClave(request, { usuario, codigo, enlace, clave }) {
  await limitar(request, 'recuperar', 8);
  if (typeof clave !== 'string' || clave.length < 6) throw new ErrorCuenta('La contraseña nueva tiene que tener al menos 6 caracteres.');
  if (clave.length > 200) throw new ErrorCuenta('La contraseña es demasiado larga.');
  const store = getStore();
  let u, cred, raw;
  const fallo = enlace ? errorEnlace : errorCodigo;
  if (enlace) {
    ({ u, cred, raw } = await comprobarEnlace(enlace, 'restablecer'));
    if (!mailConfirmado(u, cred)) throw fallo();
  } else {
    u = await buscarCuenta(usuario);
    if (!u) throw fallo();
    raw = await store.get(claveCredencial(u.id));
    cred = leerCredencial(u, raw);
    const propio = normalizarCodigo(await codigoGuardado(store, u, cred));
    if (!coincide(normalizarCodigo(codigo), propio)) throw fallo();
  }
  const sal = randomId(16);
  const hash = (await scryptAsync(clave, sal)).toString('base64url');
  if (enlace) {
    const actual = await comprobarEnlace(enlace, 'restablecer');
    if (actual.raw !== raw) throw fallo();
  }
  const version = randomId(16);
  const siguiente = { ...cred, sal, hash, version, codigo: generarCodigo() };
  if (!await store.compararYGuardar(claveCredencial(u.id), raw, JSON.stringify(siguiente))) throw fallo();
  olvidarCuenta(u.id);
  return { usuario: publico(u), token: await abrirSesion(u.id, version) };
}

export async function salir(request) {
  const token = cookies(request)[COOKIE];
  if (token) olvidarSesion(token);
  if (token) await getStore().del(`ses:${token}`);
}

export async function cambiarNombre(u, nombre) {
  const n = limpiarNombre(nombre);
  if (!n) throw new ErrorCuenta('Poné un nombre.');
  if (nombreFeo(n)) throw new ErrorCuenta(NOMBRE_FEO);
  u.nombre = n;
  await getStore().set(`u:${u.id}`, JSON.stringify(u));
  return publico(u);
}

// ---------- perfil ----------
// Todo lo personalizable del perfil. La foto y la portada se guardan aparte (pueden pesar) y acá queda
// solo la versión (para que el navegador no muestre una vieja).
const COLOR_OK = /^#[0-9a-fA-F]{6}$/;
const FONDOS = ['lima', 'noche', 'atardecer', 'cancha', 'casino', 'oceano', 'fuego', 'violeta'];
const JUEGOS_OK = ['royale', 'carrera', 'casino', 'haxball', 'pelea', 'futbol', 'picada', 'memes', 'truco', 'ajedrez', 'basket'];
const IMG_OK = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/;
const MUESTRA_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
// GIF de perfil: hasta 4 MB de archivo (en base64 son ~5,4 millones de caracteres)
const GIF_MAX_URL = 5_600_000;
// Lo grande se guarda en trozos: cada valor guardado tiene un tope (en Cloudflare, ~2 MB). En la clave queda
// "trozos:N" y las partes en clave:0, clave:1… Lo chico se guarda como siempre, en una sola clave.
const TROZO = 1_400_000;
export async function guardarEnTrozos(store, clave, dato) {
  const antes = await store.get(clave);
  const viejos = typeof antes === 'string' && antes.startsWith('trozos:') ? Number(antes.slice(7)) || 0 : 0;
  if (!dato) { await store.del(clave); }
  else if (dato.length <= TROZO) { await store.set(clave, dato); }
  else {
    const n = Math.ceil(dato.length / TROZO);
    for (let i = 0; i < n; i++) await store.set(`${clave}:${i}`, dato.slice(i * TROZO, (i + 1) * TROZO));
    await store.set(clave, `trozos:${n}`);
    for (let i = n; i < viejos; i++) await store.del(`${clave}:${i}`);
    return;
  }
  for (let i = 0; i < viejos; i++) await store.del(`${clave}:${i}`);
}
export async function leerDeTrozos(store, clave) {
  const d = await store.get(clave);
  if (typeof d !== 'string' || !d.startsWith('trozos:')) return d;
  const partes = [];
  for (let i = 0; i < (Number(d.slice(7)) || 0); i++) partes.push((await store.get(`${clave}:${i}`)) || '');
  return partes.join('');
}
const texto = (t, max) => String(t ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
export function limpiarPerfil(p) {
  const x = p && typeof p === 'object' ? p : {};
  return {
    bio: texto(x.bio, 280),
    estado: texto(x.estado, 60).replace(/\n/g, ' '),
    lugar: texto(x.lugar, 40).replace(/\n/g, ' '),
    color: COLOR_OK.test(x.color) ? x.color.toLowerCase() : '#c5f04a',
    fondo: FONDOS.includes(x.fondo) ? x.fondo : 'lima',
    favorito: JUEGOS_OK.includes(x.favorito) ? x.favorito : '',
    frase: texto(x.frase, 80).replace(/\n/g, ' '),
    foto: Number(x.foto) || 0, // versión de la foto (0 = sin foto)
    portada: Number(x.portada) || 0,
    // banner de las salas de juego ('' = el del fondo de la portada; 'portada' = la imagen que subiste)
    banner: [...IDS_BANNER, 'portada'].includes(x.banner) ? x.banner : '',
    personaje: x.personaje !== false, // mostrar tu personaje 3D en el perfil
    colorNombre: COLOR_OK.test(x.colorNombre) ? x.colorNombre.toLowerCase() : '', // solo se usa si sos verificado
  };
}

export async function guardarPerfil(u, datos) {
  const actual = limpiarPerfil(u.perfil);
  if (datos.colorNombre && datos.colorNombre !== actual.colorNombre && !esVerificado(u)) throw new ErrorCuenta('El color del nombre es solo para verificados (los del podio y los del club).', 403);
  const nuevo = limpiarPerfil({ ...actual, ...datos, foto: actual.foto, portada: actual.portada });
  u.perfil = nuevo;
  if (datos.nombre !== undefined) {
    const n = limpiarNombre(datos.nombre);
    if (!n) throw new ErrorCuenta('Poné un nombre.');
    if (nombreFeo(n)) throw new ErrorCuenta(NOMBRE_FEO);
    u.nombre = n;
  }
  await getStore().set(`u:${u.id}`, JSON.stringify(u));
  return publico(u);
}

// tipo: 'foto' | 'portada'; dato: data URL de imagen o null para sacarla.
// La foto de perfil puede ser un GIF animado (no se recomprime); muestras: algunos de sus cuadros como
// imágenes fijas, para que el revisor los mire uno por uno (a veces solo mira el primero del GIF).
export async function guardarImagen(u, tipo, dato, muestras = []) {
  if (!['foto', 'portada'].includes(tipo)) throw new ErrorCuenta('Tipo inválido.');
  const store = getStore();
  const p = limpiarPerfil(u.perfil);
  if (dato) {
    const gif = typeof dato === 'string' && dato.startsWith('data:image/gif');
    if (gif && tipo !== 'foto') throw new ErrorCuenta('Los GIF solo se pueden usar en la foto de perfil.');
    const max = gif ? GIF_MAX_URL : tipo === 'foto' ? 450_000 : 900_000;
    if (typeof dato !== 'string' || dato.length > max) throw new ErrorCuenta(gif ? 'El GIF es muy pesado (hasta 4 MB).' : 'La imagen es muy pesada.');
    if (!IMG_OK.test(dato)) throw new ErrorCuenta('Solo se pueden subir imágenes JPG, PNG, WebP o GIF.');
    // restricciones y revisor automático (ver moderacion.js). Un GIF grande no se le manda entero al revisor
    // (no lo acepta): para esos alcanzan los cuadros sueltos de abajo.
    const mod = await import('./moderacion.js');
    await mod.chequear(u.id, 'fotos', ErrorCuenta);
    if ((!gif || dato.length < 1_300_000) && (await mod.revisarImagen(dato)) === 'mal') throw new ErrorCuenta(await mod.avisoRechazo(u.id), 422);
    if (gif) {
      const cuadros = (Array.isArray(muestras) ? muestras : []).filter((x) => typeof x === 'string' && x.length < 250_000 && MUESTRA_OK.test(x)).slice(0, 3);
      for (const m of cuadros) if ((await mod.revisarImagen(m)) === 'mal') throw new ErrorCuenta(await mod.avisoRechazo(u.id), 422);
    }
    await guardarEnTrozos(store, `${tipo}:${u.id}`, dato);
    p[tipo] = Date.now();
  } else {
    await guardarEnTrozos(store, `${tipo}:${u.id}`, null);
    p[tipo] = 0;
  }
  u.perfil = p;
  await store.set(`u:${u.id}`, JSON.stringify(u));
  return publico(u);
}

export async function leerImagen(usuario, tipo) {
  if (!['foto', 'portada'].includes(tipo)) return null;
  const u = await usuarioPorNombre(usuario);
  if (!u) return null;
  const d = await leerDeTrozos(getStore(), `${tipo}:${u.id}`);
  const m = d && IMG_OK.exec(d);
  return m ? { tipo: 'image/' + m[1], bytes: Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)) } : null;
}

// ---------- personaje ----------
// El personaje que cada uno arma en /personaje (se guarda limpio: solo opciones permitidas).
export async function guardarLook(u, look) {
  u.look = limpiarLook(look);
  // las skins de una sola cuenta (la paloma) no se las puede poner nadie más
  if (u.look.npc && !(await import('./tienda.js')).esDeLaCuenta(u.look.npc, u)) u.look.npc = '';
  await getStore().set(`u:${u.id}`, JSON.stringify(u));
  return publico(u);
}

// ---------- historial ----------
// entrada: { juego, sala, url, resultado: 'victoria'|'derrota'|'tablas'|'abortada', detalle, rivales:[], companeros:[], marcador }
export async function registrarPartida(uid, entrada) {
  if (!uid) return;
  await getStore().lpush(`hist:${uid}`, JSON.stringify({ ...entrada, fecha: Date.now() }), MAX_HIST);
  // misiones del evento: partidas con amigos y ganar una de Battle Shmitz
  if (entrada.resultado !== 'abortada' && (await jugoConAmigo(uid, entrada).catch(() => false))) await sumarMision(uid, 'amigos').catch(() => null);
}

// ¿La partida fue con un amigo? Un amigo que estuvo en la misma sala o lobby hace poco (se anota al entrar)
// y, si la partida trae la lista de rivales o compañeros, que esté ahí.
async function jugoConAmigo(uid, entrada) {
  const s = getStore();
  const [rel, rec] = await Promise.all([s.hgetall(amigosKey(uid)), s.hgetall(recientesKey(uid))]);
  const nombres = [...(entrada.rivales || []), ...(entrada.companeros || [])].map((n) => String(n).toLowerCase());
  for (const [id, estado] of Object.entries(rel)) {
    if (estado !== 'amigo' || !(Date.now() - Number(rec[id] || 0) < 6 * 3600_000)) continue;
    if (!nombres.length) return true;
    const otro = await usuarioPorId(id);
    if (otro && (nombres.includes(String(otro.nombre).toLowerCase()) || nombres.includes(String(otro.usuario).toLowerCase()))) return true;
  }
  return false;
}

export async function historial(uid, cuantos = 50) {
  return (await getStore().lrange(`hist:${uid}`, 0, cuantos - 1)).map(parse).filter(Boolean);
}

export function resumen(hist) {
  const r = { jugadas: 0, victorias: 0, derrotas: 0, tablas: 0, porJuego: {} };
  for (const h of hist) {
    if (h.resultado === 'abortada') continue;
    r.jugadas++;
    if (h.resultado === 'victoria') r.victorias++;
    else if (h.resultado === 'derrota') r.derrotas++;
    else r.tablas++;
    r.porJuego[h.juego] = (r.porJuego[h.juego] || 0) + 1;
  }
  return r;
}

export async function perfil(usuario, yo = null) {
  const u = await usuarioPorNombre(usuario);
  if (!u) throw new ErrorCuenta('No existe ese usuario.', 404);
  const hist = await historial(u.id, MAX_HIST);
  const visto = Number(await getStore().get(`visto:${u.id}`)) || 0;
  const rel = await getStore().hgetall(`amigos:${u.id}`);
  const amigos = Object.values(rel).filter((e) => e === 'amigo').length;
  const relacion = yo && yo.id !== u.id ? (rel[yo.id] === 'amigo' ? 'amigo' : rel[yo.id] === 'recibida' ? 'enviada' : rel[yo.id] === 'enviada' ? 'recibida' : '') : yo?.id === u.id ? 'yo' : '';
  const tiempo = Object.fromEntries(Object.entries(await getStore().hgetall(`tiempo:${u.id}`)).map(([j, v]) => [j, Number(v) || 0]));
  return { usuario: publico(u), resumen: resumen(hist), ultimas: hist.slice(0, 30), enLinea: Date.now() - visto < ONLINE_MS, amigos, relacion, tiempo };
}

// ---------- amigos ----------
const amigosKey = (id) => `amigos:${id}`;

export async function amigos(u) {
  const store = getStore();
  const rel = await store.hgetall(amigosKey(u.id));
  const out = { amigos: [], recibidas: [], enviadas: [] };
  for (const [id, estado] of Object.entries(rel)) {
    const otro = await usuarioPorId(id);
    if (!otro) continue;
    const visto = Number(await store.get(`visto:${id}`)) || 0;
    const item = { ...publico(otro), enLinea: Date.now() - visto < ONLINE_MS, visto };
    item.banner = bannerDePerfil(item.perfil); item.portada = item.perfil.portada || 0;
    if (estado === 'amigo') {
      const ultimo = parse((await store.lrange(dmKey(u.id, id), 0, 0))[0]);
      const leido = Number(await store.hget(`leido:${u.id}`, id)) || 0;
      item.ultimo = ultimo && { texto: ultimo.texto, ts: ultimo.ts, mio: ultimo.de === u.id };
      item.sinLeer = !!ultimo && ultimo.de !== u.id && ultimo.ts > leido;
      out.amigos.push(item);
    } else if (estado === 'recibida') out.recibidas.push(item);
    else if (estado === 'enviada') out.enviadas.push(item);
  }
  out.amigos.sort((a, b) => (b.ultimo?.ts || 0) - (a.ultimo?.ts || 0) || b.enLinea - a.enLinea);
  return out;
}

// ---------- sugeridos: con quién jugaste hace poco y amigos de tus amigos ----------
const recientesKey = (id) => `recientes:${id}`;
// Anota que estas cuentas compartieron una sala o una lobby (para sugerirlas como amigos).
export async function anotarJuntos(uids) {
  const lista = [...new Set((uids || []).filter(Boolean))].slice(0, 16);
  if (lista.length < 2) return;
  const s = getStore(), ahora = String(Date.now());
  for (const a of lista) for (const b of lista) if (a !== b) await s.hset(recientesKey(a), b, ahora, 30 * 86400);
}
export async function sugeridos(u) {
  const s = getStore();
  const rel = await s.hgetall(amigosKey(u.id));
  const ficha = async (id, extra) => {
    const otro = await usuarioPorId(id);
    if (!otro) return null;
    const visto = Number(await s.get(`visto:${id}`)) || 0;
    return { ...publico(otro), enLinea: Date.now() - visto < ONLINE_MS, estado: rel[id] || '', ...extra };
  };
  // jugaste hace poco (lo más nuevo primero), sin los que ya son amigos
  const rec = Object.entries(await s.hgetall(recientesKey(u.id))).filter(([id]) => id !== u.id && rel[id] !== 'amigo').sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 8);
  const recientes = (await Promise.all(rec.map(([id, ts]) => ficha(id, { cuando: Number(ts) })))).filter(Boolean);
  // quizás los conozcas: amigos de tus amigos, por cantidad de amigos en común
  const comunes = new Map();
  for (const [f, e] of Object.entries(rel)) {
    if (e !== 'amigo') continue;
    for (const [x, e2] of Object.entries(await s.hgetall(amigosKey(f)))) {
      if (e2 !== 'amigo' || x === u.id || rel[x] === 'amigo' || recientes.some((r) => r.id === x)) continue;
      comunes.set(x, (comunes.get(x) || 0) + 1);
    }
  }
  const top = [...comunes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const conocidos = (await Promise.all(top.map(([id, n]) => ficha(id, { comunes: n })))).filter(Boolean);
  // en línea ahora: todos los que usaron el club en los últimos minutos (menos vos y tus amigos)
  const todos = await s.hgetall('enlinea');
  const viejos = Object.entries(todos).filter(([, ts]) => Date.now() - Number(ts) > 86400_000).map(([id]) => id);
  if (viejos.length) await s.hdel('enlinea', viejos);
  const vivos = Object.entries(todos).filter(([id, ts]) => id !== u.id && rel[id] !== 'amigo' && Date.now() - Number(ts) < ONLINE_MS).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 40);
  const enLinea = (await Promise.all(vivos.map(([id]) => ficha(id)))).filter(Boolean);
  return { recientes, conocidos, enLinea };
}

export async function accionAmistad(u, accion, usuario) {
  const otro = await usuarioPorNombre(usuario);
  if (!otro) throw new ErrorCuenta('No existe ese usuario.', 404);
  if (otro.id === u.id) throw new ErrorCuenta('No podés agregarte a vos.');
  const store = getStore();
  const mio = await store.hget(amigosKey(u.id), otro.id);
  switch (accion) {
    case 'pedir':
      if (mio === 'amigo') throw new ErrorCuenta('Ya son amigos.');
      if (mio === 'recibida') return accionAmistad(u, 'aceptar', usuario); // los dos se pidieron
      await store.hset(amigosKey(u.id), otro.id, 'enviada');
      await store.hset(amigosKey(otro.id), u.id, 'recibida');
      return { estado: 'enviada' };
    case 'aceptar':
      if (mio !== 'recibida') throw new ErrorCuenta('No hay una solicitud de esa persona.');
      await store.hset(amigosKey(u.id), otro.id, 'amigo');
      await store.hset(amigosKey(otro.id), u.id, 'amigo');
      return { estado: 'amigo' };
    case 'rechazar':
    case 'eliminar':
      await store.hdel(amigosKey(u.id), [otro.id]);
      await store.hdel(amigosKey(otro.id), [u.id]);
      return { estado: null };
    default:
      throw new ErrorCuenta('Acción desconocida.');
  }
}

// ---------- chats ----------
const dmKey = (a, b) => `dm:${[a, b].sort().join('|')}`;

async function claveChat(u, con) {
  if (con === 'general') return { key: 'chat:general', max: MAX_GENERAL };
  const otro = await usuarioPorNombre(con);
  if (!otro) throw new ErrorCuenta('No existe ese usuario.', 404);
  if ((await getStore().hget(amigosKey(u.id), otro.id)) !== 'amigo') throw new ErrorCuenta('Solo podés chatear con tus amigos.', 403);
  return { key: dmKey(u.id, otro.id), max: MAX_DM, otro };
}

export async function leerChat(u, con, cuantos = 60) {
  const { key, otro } = await claveChat(u, con);
  const store = getStore();
  const lista = (await store.lrange(key, 0, cuantos - 1)).map(parse).filter(Boolean).reverse();
  if (otro) await store.hset(`leido:${u.id}`, otro.id, String(Date.now()));
  // nombre y foto actuales de cada uno (aunque el mensaje sea viejo)
  const fichas = await fichasDe(lista.map((m) => m.de));
  const admin = esAdmin(u);
  return lista.map(({ de, ...m }) => {
    const f = fichas.get(de);
    return { ...m, ...(f ? { nombre: f.nombre, usuario: f.usuario, foto: f.foto, admin: f.admin, verde: f.verde, colorNombre: f.colorNombre, look: f.look } : {}), mio: de === u.id, puedeBorrar: de === u.id || admin };
  });
}

// Borrar o editar un mensaje: quien lo escribió, o un admin del club (en cualquier chat que pueda leer).
export async function moderarChat(u, con, id, { borrar = false, texto = null } = {}) {
  const { key, max } = await claveChat(u, con);
  const store = getStore();
  const lista = (await store.lrange(key, 0, max - 1)).map(parse).filter(Boolean); // del más nuevo al más viejo
  const m = lista.find((x) => x.id === id);
  if (!m) throw new ErrorCuenta('Ese mensaje ya no está.', 404);
  if (m.de !== u.id && !esAdmin(u)) throw new ErrorCuenta('Solo quien lo escribió o un admin puede cambiarlo.', 403);
  let nueva = lista;
  if (borrar) nueva = lista.filter((x) => x !== m);
  else {
    const t = limpiarTexto(texto);
    if (!t) throw new ErrorCuenta('Escribí algo.');
    m.texto = t;
    m.editado = Date.now();
  }
  await store.del(key);
  for (const x of nueva.reverse()) await store.lpush(key, JSON.stringify(x), max);
  return { ok: true };
}

export async function escribirChat(request, u, con, texto) {
  await limitar(request, 'chat', 40);
  const t = limpiarTexto(texto);
  if (!t) throw new ErrorCuenta('Escribí algo.');
  const { key, max } = await claveChat(u, con);
  const msg = { id: randomId(6), de: u.id, usuario: u.usuario, nombre: u.nombre, texto: t, ts: Date.now() };
  await getStore().lpush(key, JSON.stringify(msg), max);
  // @menciones en el chat: les llega un aviso
  if (t.includes('@')) await (await import('./muro.js')).avisarMenciones(u, t, { con: con === 'general' ? 'general' : u.usuario }).catch(() => null);
  const { de, ...pub } = msg;
  return { ...pub, mio: true };
}

// Arreglo de una sola vez (4/12/2026): las cuentas que ya tenían un nombre o usuario feo (se ven en el podio) pasan
// a uno neutro. El usuario nuevo se reserva antes de soltar el viejo; la sesión y todo lo demás siguen por id.
const nombresListos = new Set();
export async function limpiarNombresFeos(marca = 'arreglo:nombres-feos:2026-12-04') {
  if (nombresListos.has(marca)) return 0;
  const store = getStore();
  if (!(await store.setNX(marca, String(Date.now()), 3650 * 86400 * 1000))) { nombresListos.add(marca); return 0; }
  let cambiadas = 0;
  try {
    for (const k of await store.claves('u:')) {
      const u = parse(await store.get(k));
      if (!u?.id || (!nombreFeo(u.nombre) && !nombreFeo(u.usuario))) continue;
      if (nombreFeo(u.usuario)) {
        const nuevo = await usuarioLibre('jugador' + randomBytes(2).toString('hex'));
        if (await store.setNX(`uname:${nuevo}`, u.id, 10 * 365 * 86400 * 1000)) {
          if ((await store.get(`uname:${u.usuario}`)) === u.id) await store.del(`uname:${u.usuario}`);
          u.usuario = nuevo;
        }
      }
      if (nombreFeo(u.nombre)) u.nombre = u.usuario;
      if (nombreFeo(u.nombre)) u.nombre = 'Jugador';
      await store.set(`u:${u.id}`, JSON.stringify(u));
      olvidarCuenta(u.id);
      cambiadas++;
    }
    nombresListos.add(marca);
  } catch (e) { await store.del(marca).catch(() => {}); throw e; }
  return cambiadas;
}
