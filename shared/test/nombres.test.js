import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { getStore } from '../store.js';
import { nombreFeo } from '../nombres.js';
import { limpiarNombresFeos, usuarioPorNombre } from '../cuenta.js';

function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 7);

test('nombres: detecta insultos y cosas sexuales sin marcar nombres normales', () => {
  for (const feo of ['Porno', 'p0rn0', 'PUUUTA', 'el_puto', 'mi.pija', 'Hitler88', 'culo loco']) assert.equal(nombreFeo(feo), true, feo);
  for (const bien of ['Luky', 'potato113', 'Geroooooo', 'calculo', 'computadora', 'Peter', 'sexto', 'El creador', 'Lucía', 'escuela']) assert.equal(nombreFeo(bien), false, bien);
});

test('nombres: no se puede registrar ni cambiar a un nombre feo', async () => {
  const api = cliente('41.1.1.1');
  assert.equal((await api('POST', '/registro', { usuario: 'porno' + rnd(), nombre: 'Hola', clave: 'clave123' })).status, 400);
  assert.equal((await api('POST', '/registro', { usuario: 'bien' + rnd(), nombre: 'Puta', clave: 'clave123' })).status, 400);
  const r = await api('POST', '/registro', { usuario: 'bien' + rnd(), nombre: 'Bien', clave: 'clave123' });
  assert.equal(r.status, 200);
});

test('nombres: el arreglo de una vez renombra las cuentas que ya tenían nombre feo', async () => {
  const s = getStore(), viejo = 'porno' + rnd(), id = 'idfeo' + rnd();
  await s.set(`uname:${viejo}`, id);
  await s.set(`u:${id}`, JSON.stringify({ id, usuario: viejo, nombre: 'Porno', creado: Date.now() }));
  const bien = 'normal' + rnd(), id2 = 'idbien' + rnd();
  await s.set(`uname:${bien}`, id2);
  await s.set(`u:${id2}`, JSON.stringify({ id: id2, usuario: bien, nombre: 'Normal', creado: Date.now() }));
  const marca = 'arreglo:prueba-nombres:' + rnd();
  assert.ok((await limpiarNombresFeos(marca)) >= 1);
  const u = JSON.parse(await s.get(`u:${id}`));
  assert.equal(nombreFeo(u.usuario), false);
  assert.equal(nombreFeo(u.nombre), false);
  assert.equal(u.nombre, u.usuario);
  assert.equal((await usuarioPorNombre(u.usuario)).id, id, 'se entra con el usuario nuevo');
  assert.equal(await s.get(`uname:${viejo}`), null, 'el usuario viejo queda libre');
  assert.equal(JSON.parse(await s.get(`u:${id2}`)).nombre, 'Normal', 'a los demás no los toca');
  assert.equal(await limpiarNombresFeos(marca), 0, 'corre una sola vez');
});
