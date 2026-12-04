import test from 'node:test';
import assert from 'node:assert/strict';
import { NIVELES } from '../public/niveles.js';
import { buscar } from '../public/resolver.js';

// Cada moneda secreta se puede agarrar sin morir.
for (const n of NIVELES) test(`${n.nombre}: las 3 monedas se pueden agarrar`, () => {
  for (const o of n.objetos.filter((o) => o.tipo === 'moneda')) {
    const r = buscar(n, { objetivo: (p) => p.monedas & o.bit });
    assert.ok(r.logrado, `${n.nombre}: la moneda de la columna ${o.x / 30} no se puede agarrar`);
  }
});
