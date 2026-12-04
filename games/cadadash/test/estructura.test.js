import test from 'node:test';
import assert from 'node:assert/strict';
import { NIVELES } from '../public/niveles.js';
import { TECHO, B } from '../public/motor.js';
import { nivelDemo } from '../public/demo.js';

// Nada de pinchos en el aire: cada pincho apoya en el piso, en el techo o en un bloque.
const apoyado = (n, o) => {
  const tapa = (b) => b.tipo === 'bloque' && b.x <= o.x && b.x + b.w >= o.x + B;
  if (o.arriba) return o.y === 0 || n.objetos.some((b) => tapa(b) && b.y + b.h === o.y);
  return o.y + B === TECHO || n.objetos.some((b) => tapa(b) && b.y === o.y + B);
};
for (const n of [...NIVELES, nivelDemo(NIVELES[0].paleta)]) test(`${n.nombre}: no hay pinchos flotando`, () => {
  const sueltos = n.objetos.filter((o) => o.tipo === 'pincho' && !apoyado(n, o)).map((o) => `columna ${o.x / B}, fila ${o.y / B}`);
  assert.deepEqual(sueltos, []);
});

test('no quedan orbes rosas en el Pasillo eléctrico ni en ningún nivel', () => {
  for (const n of NIVELES) assert.ok(!n.objetos.some((o) => o.tipo === 'orbe' && o.color === 'rosa'), n.nombre);
});

test('Hora libre cambia de modo solo dos veces', () => {
  const n = NIVELES.find((l) => l.id === 'horalibre');
  const especiales = n.objetos.filter((o) => o.tipo === 'portal' && ((o.modo && o.modo !== 'cubo') || o.grav === -1));
  assert.equal(especiales.length, 2, especiales.map((o) => o.modo || 'gravedad').join(', '));
});
