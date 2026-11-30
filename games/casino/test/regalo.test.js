import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../api.js';

const pedir = async (ruta, body) => {
  const res = await handle(new Request('http://localhost/api/casino' + ruta, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}));
  return { status: res.status, data: await res.json() };
};

test('casino: regalo diario de Dobro, una vez por día', async () => {
  const pid = 'pidregalo' + Math.random().toString(36).slice(2, 8);
  let r = await pedir(`/saldo?pid=${pid}`);
  assert.equal(r.data.saldo, 8000);
  assert.equal(r.data.regaloHoy, true);
  r = await pedir('/regalo', { pid });
  assert.equal(r.data.saldo, 13000);
  r = await pedir('/regalo', { pid });
  assert.equal(r.status, 429);
  r = await pedir(`/saldo?pid=${pid}`);
  assert.equal(r.data.regaloHoy, false);
  assert.equal(r.data.saldo, 13000);
});
