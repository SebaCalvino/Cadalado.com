// Torneo de Truco: puntos, tope diario contra bots y pago del podio una sola vez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anotarTruco, verRanking, TORNEO, PUNTOS, skinDelCampeon } from '../ranking-truco.js';
import { RETIRADOS } from '../public/npcs-retirados.js';
import { SKINS } from '../tienda.js';
import { saldo, quien } from '../../games/casino/lib/fichas.js';

const dentro = TORNEO.desde + 3_600_000;

test('torneo de truco: 3 puntos contra personas, 1 contra bots con tope por día, y el orden', async () => {
  const a = 'rkA' + Math.random(), b = 'rkB' + Math.random();
  await anotarTruco(a, 'Ana', { gano: true, contraPersonas: true }, dentro);
  await anotarTruco(a, 'Ana', { gano: false, contraPersonas: true }, dentro);
  for (let i = 0; i < PUNTOS.topeBotsDia + 5; i++) await anotarTruco(b, 'Beto', { gano: true, contraPersonas: false }, dentro);
  const r = await verRanking(a, dentro);
  const ana = r.lista.find((x) => x.nombre === 'Ana'), beto = r.lista.find((x) => x.nombre === 'Beto');
  assert.equal(ana.puntos, 3);
  assert.equal(ana.jugadas, 2);
  assert.equal(beto.puntos, PUNTOS.topeBotsDia, 'contra bots suma hasta el tope del día');
  assert.ok(r.lista.indexOf(beto) < r.lista.indexOf(ana));
  assert.equal(r.yo.nombre, 'Ana');
  // fuera de las fechas no suma
  assert.equal(await anotarTruco(a, 'Ana', { gano: true, contraPersonas: true }, TORNEO.hasta + 1), null);
});

test('torneo de truco: al terminar se paga el podio (60k, 30k, 10k) una sola vez', async () => {
  const despues = TORNEO.hasta + 60_000;
  const r = await verRanking(null, despues);
  assert.equal(r.torneo.termino, true);
  const primero = r.lista[0];
  assert.equal(primero.premio, TORNEO.premios[0]);
  // la segunda consulta no vuelve a pagar
  const antes = await saldo(quien(null, 'x')); // solo para crear el saldo de alguien más
  await verRanking(null, despues + 1000);
  assert.equal(await saldo(quien(null, 'x')), antes);
  assert.deepEqual(TORNEO.premios, [60_000, 30_000, 10_000]);
  assert.equal(TORNEO.premios.reduce((a, b) => a + b, 0), 100_000);
});

test('torneo de truco: el campeón se lleva la mítica de Dobro, u otra si ya la tiene, y nunca un personaje retirado', () => {
  assert.equal(skinDelCampeon([]), 'dobro');
  assert.equal(skinDelCampeon(['dobro']), 'batata');
  assert.equal(skinDelCampeon(TORNEO.skinsCampeon), null);
  for (const id of TORNEO.skinsCampeon) {
    assert.ok(!RETIRADOS.some((n) => n.id === id), `${id} está retirado`);
    assert.equal(SKINS.find((x) => x.id === id)?.rareza, 'mitica', `${id} tiene que ser mítica`);
  }
});
