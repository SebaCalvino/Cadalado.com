import test from 'node:test';
import assert from 'node:assert/strict';
import { NIVELES } from '../public/niveles.js';
import { buscar } from '../public/resolver.js';

// Cada nivel se puede ganar con un solo botón (la búsqueda prueba apretar o soltar).
for (const n of NIVELES) test(`${n.nombre} se puede ganar`, () => {
  const r = buscar(n);
  assert.ok(r.logrado, `${n.nombre}: no pasa de la columna ${r.columna}`);
});
