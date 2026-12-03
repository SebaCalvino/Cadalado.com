// Entrar con Google (OAuth 2.0 / OpenID Connect, flujo con código).
//  /api/club/google?volver=/perfil         → te manda a elegir la cuenta de Google
//  /api/club/google?vincular=1             → lo mismo, pero ata Google a la cuenta con la que ya entraste
//  /api/club/google/vuelta?code=…&state=…  → Google vuelve acá: se cambia el código por el id_token y se entra
// El "state" va en una cookie y en el almacén (10 minutos): si no coinciden, no se entra (evita que te
// metan en la cuenta de otro). El id_token llega directo de Google por HTTPS, así que alcanza con revisar
// a quién está dirigido (aud), quién lo emitió (iss) y que no esté vencido.
// Claves: GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET (secretos de Cloudflare).
import { randomBytes } from 'node:crypto';
import { getStore } from './store.js';
import { cuentaGoogle, cookieSesion, usuarioActual } from './cuenta.js';

const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const COOKIE = 'cl_gst';
const DOMINIO = 'https://cadalado.com';

let pedir = (...a) => fetch(...a);
export const usarFetch = (f) => { pedir = f; }; // para los tests
const clienteId = () => process.env.GOOGLE_CLIENT_ID || '';
const secreto = () => process.env.GOOGLE_CLIENT_SECRET || '';
export const habilitado = () => !!(clienteId() && secreto());

function origen(request) {
  const url = new URL(request.url);
  return /(^|\.)cadalado\.com$/.test(url.hostname) || url.hostname.endsWith('.workers.dev') ? DOMINIO : url.origin;
}
const volverSeguro = (v) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.includes('\\') ? v.slice(0, 200) : '/perfil');
const cookieState = (request, valor) => {
  const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https' ? '; Secure' : '';
  return `${COOKIE}=${valor || ''}; Path=/api/club/google; HttpOnly; SameSite=Lax; Max-Age=${valor ? 600 : 0}${secure}`;
};
function ir(destino, cookies = []) {
  const h = new Headers({ location: destino, 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
}
const conError = (volver, motivo) => `/entrar?volver=${encodeURIComponent(volver)}&error=${encodeURIComponent(motivo)}`;

export async function inicio(request) {
  const url = new URL(request.url);
  const volver = volverSeguro(url.searchParams.get('volver'));
  if (!habilitado()) return ir(conError(volver, 'Entrar con Google todavía no está habilitado.'));
  const u = url.searchParams.get('vincular') ? await usuarioActual(request) : null;
  const state = randomBytes(24).toString('base64url');
  await getStore().set(`goog-state:${state}`, JSON.stringify({ volver, vincular: u?.id || null }), 600);
  const q = new URLSearchParams({
    client_id: clienteId(),
    redirect_uri: `${origen(request)}/api/club/google/vuelta`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return ir(`${AUTH}?${q}`, [cookieState(request, state)]);
}

function leerToken(idToken) {
  const partes = String(idToken || '').split('.');
  if (partes.length !== 3) return null;
  try { return JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')); } catch { return null; }
}

export async function vuelta(request) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state') || '';
  const cookie = (request.headers.get('cookie') || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) || '';
  const store = getStore();
  const guardado = /^[A-Za-z0-9_-]{20,64}$/.test(state) ? JSON.parse((await store.get(`goog-state:${state}`)) || 'null') : null;
  const volver = guardado?.volver || '/perfil';
  const borrar = cookieState(request, null);
  if (!guardado || cookie !== state) return ir(conError(volver, 'Se venció el intento de entrar con Google. Probá de nuevo.'), [borrar]);
  await store.del(`goog-state:${state}`); // se usa una sola vez
  if (url.searchParams.get('error')) return ir(conError(volver, 'Cancelaste la entrada con Google.'), [borrar]);
  const code = url.searchParams.get('code');
  if (!code || !habilitado()) return ir(conError(volver, 'Google no devolvió el permiso. Probá de nuevo.'), [borrar]);
  try {
    const res = await pedir(TOKEN, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: clienteId(), client_secret: secreto(), redirect_uri: `${origen(request)}/api/club/google/vuelta`, grant_type: 'authorization_code' }),
    });
    const data = await res.json().catch(() => ({}));
    const t = res.ok && leerToken(data.id_token);
    const ahora = Date.now() / 1000;
    if (!t || t.aud !== clienteId() || !['accounts.google.com', 'https://accounts.google.com'].includes(t.iss) || !(t.exp > ahora) || !t.sub) {
      return ir(conError(volver, 'Google no confirmó tu cuenta. Probá de nuevo.'), [borrar]);
    }
    const nombre = t.given_name || t.name || '';
    const { token } = await cuentaGoogle(request, { sub: t.sub, email: t.email_verified ? t.email : '', nombre }, guardado.vincular);
    return ir(volver, [borrar, cookieSesion(request, token)]);
  } catch (e) {
    return ir(conError(volver, e?.status && e.status < 500 ? e.message : 'No se pudo entrar con Google. Probá de nuevo.'), [borrar]);
  }
}
