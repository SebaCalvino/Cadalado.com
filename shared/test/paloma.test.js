import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tienda, esDeLaCuenta, puedeUsar, SKINS } from '../tienda.js';
import { POR_ID, NPCS } from '../public/npcs.js';

test('La Paloma: skin mítica que se gana en el evento (y elcreador la tiene de regalo)', async () => {
  assert.equal(POR_ID.paloma?.look?.modelo, 'paloma');
  assert.ok(NPCS.some((n) => n.id === 'paloma'));
  assert.ok(!SKINS.some((s) => s.id === 'paloma'), 'no se vende: se gana en el evento');
  assert.equal(esDeLaCuenta('paloma', { usuario: 'cualquiera' }), true);
  const mia = await tienda('pidpaloma0001', { id: 'u-elcreador', usuario: 'ElCreador' });
  assert.ok(mia.mias.includes('paloma'));
  const otra = await tienda('pidpaloma0002', { id: 'u-otro', usuario: 'seba' });
  assert.ok(!otra.mias.includes('paloma'), 'los demás la tienen que ganar');
  assert.ok(!otra.skins.some((s) => s.id === 'paloma'), 'y no está en venta');
});

test('Cyborg: solo la cuenta elcreador la tiene y se la puede poner', async () => {
  const mia = await tienda('pidcyborg0001', { id: 'u-elcreador2', usuario: 'elcreador' });
  assert.ok(mia.mias.includes('cyborg'));
  const otra = await tienda('pidcyborg0002', { id: 'u-otro2', usuario: 'seba' });
  assert.ok(!otra.mias.includes('cyborg') && !otra.skins.some((s) => s.id === 'cyborg'));
  assert.equal(await puedeUsar('pidcyborg0002', { id: 'u-otro2', usuario: 'seba' }, 'cyborg'), false);
});
