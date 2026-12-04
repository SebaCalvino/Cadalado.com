import test from 'node:test';
import assert from 'node:assert/strict';
import { NIVELES } from '../public/niveles.js';
import { buscar } from '../public/resolver.js';
import { repetir, validarEventos } from '../../../shared/dash.js';

// Lo mismo que graba el juego: un evento cada vez que cambia lo apretado o hay un toque nuevo.
function grabar(apretado, pasos) {
  const ev = []; let antes = false;
  for (let k = 0; k < pasos; k++) {
    const m = apretado.has(k), toco = m && !antes;
    if (toco || m !== antes) ev.push([k, (m ? 1 : 0) | (toco ? 2 : 0)]);
    antes = m;
  }
  return ev;
}

for (const n of NIVELES) test(`${n.nombre}: el servidor repite una partida ganada y la da por buena`, () => {
  const r = buscar(n);
  assert.ok(r.logrado);
  const ev = grabar(r.camino, 240 * 300);
  assert.ok(validarEventos(ev));
  const t0 = performance.now();
  const p = repetir(n, ev);
  const ms = performance.now() - t0;
  assert.ok(p.gano, `${n.nombre}: la repetición no ganó (llegó a la columna ${Math.floor(p.x / 30)})`);
  assert.ok(ms < 400, `repetir tardó ${ms.toFixed(0)} ms`);
});

test('una partida sin toques no gana y los eventos raros se rechazan', () => {
  assert.equal(repetir(NIVELES[0], []).gano, false);
  assert.equal(validarEventos([[5, 1], [3, 0]]), false);
  assert.equal(validarEventos([[1, 9]]), false);
  assert.equal(validarEventos('x'), false);
});
