import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { getStore } from '../store.js';

function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json().catch(() => null) };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);

test('en línea: consultar no te deja en línea, solo el aviso de actividad', async () => {
  const a = cliente('10.9.0.' + Math.floor(Math.random() * 200));
  const usuario = 'el' + rnd();
  const r = await a('POST', '/registro', { usuario, nombre: 'Elsa', clave: 'secreta1' });
  const id = (await a('GET', '/yo')).data.usuario.id || r.data.usuario.id;
  const s = getStore();
  // como si hubiera estado hace una hora y la pestaña quedó abierta
  const viejo = String(Date.now() - 3600_000);
  await s.set(`visto:${id}`, viejo);
  for (let i = 0; i < 3; i++) await a('GET', '/yo');
  assert.equal(await s.get(`visto:${id}`), viejo);
  assert.equal((await a('GET', '/perfil?usuario=' + usuario)).data.enLinea, false);
  // tocó algo (un rato después de entrar): la página avisa y vuelve a estar en línea
  mock.timers.enable({ apis: ['Date'], now: Date.now() + 60_000 });
  const act = await a('POST', '/activo');
  assert.equal(act.data.ok, true);
  assert.ok(Number(await s.get(`visto:${id}`)) > Date.now() - 5000);
  assert.equal((await a('GET', '/perfil?usuario=' + usuario)).data.enLinea, true);
  mock.timers.reset();
});

test('en línea: sin cuenta el aviso no hace nada', async () => {
  const a = cliente('10.9.1.' + Math.floor(Math.random() * 200));
  const r = await a('POST', '/activo');
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, false);
});
