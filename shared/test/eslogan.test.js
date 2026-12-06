// Eslogan del sitio: "Cada juego, en cada lado". Reemplaza al viejo "Los de siempre, ...".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta) => readFileSync(new URL('../../' + ruta, import.meta.url), 'utf8');
const ESLOGAN = 'Cada juego, en cada lado';
const VIEJO = new RegExp(['como', 'nunca'].join(' '), 'i'); // armado así para que el grep del repo quede limpio

test('eslogan: la portada lo usa en el título, el lema y el pie', () => {
  const html = leer('portal/public/presentacion.html');
  assert.match(html, /<title>cadalado · Cada juego, en cada lado<\/title>/);
  assert.match(html, /<p class="lema">Cada juego, <b>en cada lado\.<\/b><\/p>/);
  assert.match(html, /<footer><span>cadalado · Cada juego, en cada lado\.<\/span>/);
});

test('eslogan: la lobby lo usa en el título de la pestaña', () => {
  assert.match(leer('portal/public/index.html'), /<title>cadalado · Cada juego, en cada lado<\/title>/);
});

test('eslogan: MARCA.md lo destaca', () => {
  assert.ok(leer('MARCA.md').includes('> **' + ESLOGAN + '.**'));
});

test('eslogan: el viejo no aparece más', () => {
  for (const ruta of ['portal/public/presentacion.html', 'portal/public/index.html', 'MARCA.md']) {
    assert.doesNotMatch(leer(ruta), VIEJO, ruta);
  }
});
