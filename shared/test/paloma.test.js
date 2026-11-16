import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tienda, esDeLaCuenta, puedeUsar } from '../tienda.js';
import { POR_ID, NPCS } from '../public/npcs.js';

test('La Paloma: solo la cuenta elcreador la tiene (y no aparece en el elenco ni en los bots)', async () => {
  assert.equal(POR_ID.paloma?.look?.modelo, 'paloma');
  assert.ok(!NPCS.some((n) => n.id === 'paloma'));
  const mia = await tienda('pidpaloma0001', { id: 'u-elcreador', usuario: 'ElCreador' });
  assert.ok(mia.mias.includes('paloma'));
  assert.ok(mia.skins.some((s) => s.id === 'paloma'));
  const otra = await tienda('pidpaloma0002', { id: 'u-otro', usuario: 'seba' });
  assert.ok(!otra.mias.includes('paloma'));
  assert.ok(!otra.skins.some((s) => s.id === 'paloma'));
  assert.equal(esDeLaCuenta('paloma', { usuario: 'otro' }), false);
  assert.equal(await puedeUsar('pidpaloma0002', { id: 'u-otro', usuario: 'otro' }, 'paloma'), false);
  assert.equal(await puedeUsar('pidpaloma0001', { id: 'u-elcreador', usuario: 'elcreador' }, 'paloma'), true);
});
