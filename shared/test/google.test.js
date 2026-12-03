// Entrar con Google: crea la cuenta la primera vez, después entra a la misma; se puede vincular a una cuenta
// que ya existía; y un state que no coincide (o un token para otra app) no deja entrar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { usarFetch } from '../google.js';

process.env.GOOGLE_CLIENT_ID = 'cliente.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'secreto-de-prueba';
const rnd = () => Math.random().toString(36).slice(2, 8);

// Google de mentira: cada código devuelve el id_token que le cargamos.
const codigos = new Map();
const jwt = (p) => ['e30', Buffer.from(JSON.stringify(p)).toString('base64url'), 'firma'].join('.');
usarFetch(async (url, op) => {
  assert.equal(url, 'https://oauth2.googleapis.com/token');
  const q = new URLSearchParams(op.body.toString());
  assert.equal(q.get('client_secret'), 'secreto-de-prueba');
  const t = codigos.get(q.get('code'));
  return t ? new Response(JSON.stringify({ id_token: jwt(t) })) : new Response('{}', { status: 400 });
});
const token = (sub, extra = {}) => ({ iss: 'https://accounts.google.com', aud: process.env.GOOGLE_CLIENT_ID, sub, exp: Date.now() / 1000 + 600, email: `${sub}@gmail.com`, email_verified: true, given_name: 'Lucía', ...extra });

function navegador(ip) {
  const jar = new Map();
  const pedir = async (metodo, ruta, body) => {
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    for (const c of res.headers.getSetCookie?.() || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1); if (v) jar.set(kv.slice(0, i), v); else jar.delete(kv.slice(0, i)); }
    return res;
  };
  // ir a Google y volver con un código
  pedir.google = async (code, query = '') => {
    const ida = await pedir('GET', '/google' + query);
    assert.equal(ida.status, 302);
    const a = new URL(ida.headers.get('location'));
    assert.equal(a.origin + a.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
    assert.equal(a.searchParams.get('redirect_uri'), 'http://localhost/api/club/google/vuelta');
    return pedir('GET', `/google/vuelta?state=${a.searchParams.get('state')}&code=${code}`);
  };
  return pedir;
}

test('google: la primera vez crea la cuenta y después entra a la misma', async () => {
  const sub = '1' + Date.now() + rnd().replace(/\D/g, '');
  codigos.set('c1', token(sub));
  const n = navegador('51.0.0.1');
  assert.equal((await (await n('GET', '/google/estado')).json()).habilitado, true);
  const vuelta = await n.google('c1', '?volver=/tienda');
  assert.equal(vuelta.status, 302);
  assert.equal(vuelta.headers.get('location'), '/tienda');
  const yo = (await (await n('GET', '/yo')).json()).usuario;
  assert.ok(yo, 'quedó adentro');
  assert.equal(yo.nombre, 'Lucía');
  assert.equal(yo.google, true);
  assert.equal(yo.sinClave, true);
  assert.equal(yo.email, `${sub}@gmail.com`, 'el mail verificado de Google queda en la cuenta');
  // sin contraseña no se puede entrar con usuario y contraseña cualquiera
  assert.equal((await n('POST', '/entrar', { usuario: yo.usuario, clave: 'cualquiera' })).status, 401);

  // otro navegador, la misma cuenta de Google: entra a la misma cuenta
  codigos.set('c2', token(sub));
  const m = navegador('51.0.0.2');
  await m.google('c2');
  assert.equal((await (await m('GET', '/yo')).json()).usuario.usuario, yo.usuario);
});

test('google: vincular a la cuenta que ya tenías', async () => {
  const n = navegador('51.0.0.3');
  const usuario = 'vinc' + rnd();
  await n('POST', '/registro', { usuario, nombre: 'Vini', clave: 'clave123' });
  const sub = '2' + Date.now();
  codigos.set('c3', token(sub));
  await n.google('c3', '?vincular=1&volver=/perfil');
  assert.equal((await (await n('GET', '/yo')).json()).usuario.google, true);
  await n('POST', '/salir', {});
  codigos.set('c4', token(sub));
  const m = navegador('51.0.0.4');
  await m.google('c4');
  assert.equal((await (await m('GET', '/yo')).json()).usuario.usuario, usuario, 'Google entra a la cuenta vinculada');
});

test('google: sin la cookie del state, con un token de otra app o vencido, no entra', async () => {
  // el state viene de otro navegador (alguien quiere meterte en su cuenta)
  const atacante = navegador('51.0.0.5');
  const ida = await atacante('GET', '/google');
  const state = new URL(ida.headers.get('location')).searchParams.get('state');
  codigos.set('c5', token('3' + Date.now()));
  const victima = navegador('51.0.0.6');
  let r = await victima('GET', `/google/vuelta?state=${state}&code=c5`);
  assert.match(r.headers.get('location'), /^\/entrar\?.*error=/);
  assert.equal((await (await victima('GET', '/yo')).json()).usuario, null);
  // token para otra aplicación
  codigos.set('c6', token('4' + Date.now(), { aud: 'otra-app' }));
  const n = navegador('51.0.0.7');
  r = await n.google('c6');
  assert.match(r.headers.get('location'), /^\/entrar\?.*error=/);
  // token vencido
  codigos.set('c7', token('5' + Date.now(), { exp: Date.now() / 1000 - 10 }));
  r = await n.google('c7');
  assert.match(r.headers.get('location'), /^\/entrar\?.*error=/);
  assert.equal((await (await n('GET', '/yo')).json()).usuario, null);
  // a dónde volver: solo rutas del sitio
  codigos.set('c8', token('6' + Date.now()));
  r = await n.google('c8', '?volver=//malo.com');
  assert.equal(r.headers.get('location'), '/perfil');
});
