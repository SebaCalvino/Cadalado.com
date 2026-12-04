// Comprar fichas con Mercado Pago: se arma la preferencia, el pago aprobado acredita una sola vez,
// y un aviso trucho (pago que no es nuestro, monto distinto, no aprobado) no acredita nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { usarFetch, PACKS } from '../pagos.js';

function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);

// Mercado Pago de mentira: guarda las preferencias y responde los pagos que le cargamos.
const pagosMP = new Map();
const preferencias = [];
usarFetch(async (url, op = {}) => {
  assert.equal(op.headers.authorization, 'Bearer clave-de-prueba');
  const r = (data, status = 200) => new Response(JSON.stringify(data), { status });
  if (url.endsWith('/checkout/preferences')) { const p = JSON.parse(op.body); preferencias.push(p); return r({ id: 'pref' + preferencias.length, init_point: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref' + preferencias.length }); }
  const m = /\/v1\/payments\/(\d+)$/.exec(url);
  if (m && pagosMP.has(m[1])) return r(pagosMP.get(m[1]));
  return r({ message: 'not found' }, 404);
});

test('pagos: sin clave de Mercado Pago, la compra no está habilitada', async () => {
  delete process.env.MP_ACCESS_TOKEN;
  const a = cliente('41.0.0.1');
  const r = await a('GET', '/pagos/packs');
  assert.equal(r.data.habilitado, false);
  assert.equal(r.data.packs[0].pesos, 1000);
  assert.equal(r.data.packs[0].fichas, 35000, '1.000 pesos = 35.000 fichas');
  assert.ok(r.data.packs.every((p, i) => i === 0 || p.fichas / p.pesos > PACKS[i - 1].fichas / PACKS[i - 1].pesos), 'los packs más grandes rinden más');
});

test('pagos: comprar un pack, volver, y las fichas se acreditan una sola vez', async () => {
  process.env.MP_ACCESS_TOKEN = 'clave-de-prueba';
  const a = cliente('41.0.0.2');
  assert.equal((await a('POST', '/pagos/crear', { pack: 'chico' })).status, 401, 'sin cuenta no se compra');
  await a('POST', '/registro', { usuario: 'compra' + rnd(), nombre: 'Compradora', clave: 'clave123' });
  const pid = 'pidcompra' + rnd();
  const antes = (await a('GET', `/fichas?pid=${pid}`)).data.saldo;
  const metaAntes = (await a('GET', '/pagos/packs')).data.donar.juntado;
  let r = await a('POST', '/pagos/crear', { pack: 'mediano' });
  assert.equal(r.status, 200);
  assert.match(r.data.url, /^https:\/\/www\.mercadopago\.com\.ar\//);
  const pref = preferencias.at(-1);
  assert.equal(pref.items[0].unit_price, 2500);
  assert.equal(pref.items[0].currency_id, 'ARS');
  assert.equal(pref.external_reference, r.data.ref);

  // el pago todavía no se aprobó: no acredita
  pagosMP.set('1001', { id: 1001, status: 'pending', external_reference: r.data.ref, currency_id: 'ARS', transaction_amount: 2500 });
  assert.equal((await a('POST', '/pagos/confirmar', { pago: '1001' })).data.estado, 'pending');
  assert.equal((await a('GET', `/fichas?pid=${pid}`)).data.saldo, antes);

  // se aprueba: el aviso de Mercado Pago y la vuelta acreditan una sola vez entre los dos
  pagosMP.set('1001', { ...pagosMP.get('1001'), status: 'approved' });
  const aviso = await handle(new Request('https://cadalado.com/api/club/pagos/aviso?type=payment&data.id=1001', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'payment', data: { id: '1001' } }) }));
  assert.equal(aviso.status, 200);
  r = await a('POST', '/pagos/confirmar', { pago: '1001' });
  assert.equal(r.data.estado, 'approved');
  assert.equal(r.data.fichas, 100000);
  assert.equal(r.data.ya, true, 'ya lo había acreditado el aviso');
  assert.equal((await a('GET', `/fichas?pid=${pid}`)).data.saldo, antes + 100000);
  const packs = await a('GET', '/pagos/packs');
  assert.equal(packs.data.compras.length, 1);
  assert.equal(packs.data.compras[0].fichas, 100000);
  assert.equal(packs.data.donar.juntado, metaAntes + 2500, 'la compra también suma a la meta, una sola vez');
});

test('pagos: un pago que no es nuestro o con otro monto no acredita', async () => {
  process.env.MP_ACCESS_TOKEN = 'clave-de-prueba';
  const a = cliente('41.0.0.3');
  await a('POST', '/registro', { usuario: 'trucho' + rnd(), nombre: 'Trucho', clave: 'clave123' });
  const pid = 'pidtrucho' + rnd();
  const antes = (await a('GET', `/fichas?pid=${pid}`)).data.saldo;
  const { data } = await a('POST', '/pagos/crear', { pack: 'cofre' });
  // pagó menos de lo que vale el pack
  pagosMP.set('2001', { id: 2001, status: 'approved', external_reference: data.ref, currency_id: 'ARS', transaction_amount: 10 });
  assert.equal((await a('POST', '/pagos/confirmar', { pago: '2001' })).status, 400);
  // una referencia inventada (no salió de una preferencia nuestra)
  const [uid] = data.ref.split('.');
  pagosMP.set('2002', { id: 2002, status: 'approved', external_reference: `${uid}.cofre.inventada`, currency_id: 'ARS', transaction_amount: 10000 });
  assert.equal((await a('POST', '/pagos/confirmar', { pago: '2002' })).status, 400);
  // un pago que Mercado Pago no conoce
  assert.equal((await a('POST', '/pagos/confirmar', { pago: '999999' })).status, 404);
  // el aviso de un pago trucho contesta 200 (para que no reintente) y no acredita
  const aviso = await handle(new Request('https://cadalado.com/api/club/pagos/aviso?type=payment&data.id=2002', { method: 'POST' }));
  assert.equal(aviso.status, 200);
  assert.equal((await a('GET', `/fichas?pid=${pid}`)).data.saldo, antes);
});

test('pagos: donar un monto libre suma a la meta una sola vez; sin cuenta no da fichas', async () => {
  process.env.MP_ACCESS_TOKEN = 'clave-de-prueba';
  const a = cliente('41.0.0.9');
  let r = await a('GET', '/pagos/packs');
  assert.equal(r.data.donar.meta, 30000);
  const antes = r.data.donar.juntado;
  assert.equal((await a('POST', '/pagos/donar', { monto: 100 })).status, 400, 'hay un mínimo');
  // sin cuenta también se puede donar
  r = await a('POST', '/pagos/donar', { monto: 1500 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const pref = preferencias.at(-1);
  assert.equal(pref.items[0].unit_price, 1500);
  assert.match(pref.back_urls.success, /don=1/);
  pagosMP.set('7001', { id: 7001, status: 'approved', external_reference: r.data.ref, currency_id: 'ARS', transaction_amount: 1500 });
  const c1 = await a('POST', '/pagos/confirmar', { pago: '7001' });
  assert.equal(c1.data.estado, 'approved');
  assert.equal(c1.data.donacion, true);
  assert.equal(c1.data.fichas, 0, 'sin cuenta no hay a quién cargarle fichas');
  await a('POST', '/pagos/aviso', { type: 'payment', data: { id: '7001' } });
  assert.equal((await a('GET', '/pagos/packs')).data.donar.juntado, antes + 1500, 'el aviso y la vuelta suman una sola vez');
  // una donación que no armamos nosotros no suma
  pagosMP.set('7002', { id: 7002, status: 'approved', external_reference: 'don.anon.99999.xx', currency_id: 'ARS', transaction_amount: 99999 });
  assert.equal((await a('POST', '/pagos/confirmar', { pago: '7002' })).status, 400);
  assert.equal((await a('GET', '/pagos/packs')).data.donar.juntado, antes + 1500);
});

test('pagos: donar con cuenta carga 35 fichas por peso (1.500 pesos = 52.500 fichas), una sola vez', async () => {
  process.env.MP_ACCESS_TOKEN = 'clave-de-prueba';
  const a = cliente('41.0.0.10');
  await a('POST', '/registro', { usuario: 'dona' + rnd(), nombre: 'Dona', clave: 'clave123' });
  const pid = 'piddona' + rnd();
  const antes = (await a('GET', `/fichas?pid=${pid}`)).data.saldo;
  const meta = (await a('GET', '/pagos/packs')).data.donar;
  assert.equal(meta.fichasPorPeso, 35);
  const r = await a('POST', '/pagos/donar', { monto: 1500 });
  pagosMP.set('7101', { id: 7101, status: 'approved', external_reference: r.data.ref, currency_id: 'ARS', transaction_amount: 1500 });
  const c = await a('POST', '/pagos/confirmar', { pago: '7101' });
  assert.equal(c.data.fichas, 52500);
  assert.ok(!('uid' in c.data));
  await a('POST', '/pagos/aviso', { type: 'payment', data: { id: '7101' } });
  assert.equal((await a('POST', '/pagos/confirmar', { pago: '7101' })).data.ya, true);
  assert.equal((await a('GET', `/fichas?pid=${pid}`)).data.saldo, antes + 52500, 'se cargan una sola vez');
  const despues = (await a('GET', '/pagos/packs')).data;
  assert.equal(despues.donar.juntado, meta.juntado + 1500);
  assert.equal(despues.compras[0].fichas, 52500, 'figura en tus compras');
});
