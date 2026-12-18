// Cada juego tiene una guía estática en /<juego>/como-jugar/ que se lee sin JavaScript, figura en el
// sitemap y en el índice de /guias. Las páginas de los juegos que arman todo con JavaScript traen un
// texto propio adentro de <main id="app"> para quien no lo corre (la app lo reemplaza al arrancar).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const leer = (p) => readFileSync(RAIZ + p, 'utf8');
// ruta pública → archivo de la guía en el repo
const GUIAS = {
  truco: 'games/truco/public/como-jugar/index.html',
  ajedrez: 'games/chessort/public/como-jugar/index.html',
  futbol: 'games/futbol/public/como-jugar/index.html',
  basket: 'games/basket/public/como-jugar/index.html',
  haxball: 'games/haxball/public/como-jugar/index.html',
  pelea: 'games/pelea/public/como-jugar/index.html',
  picada: 'games/picada/public/como-jugar/index.html',
  carrera: 'games/carrera/public/como-jugar/index.html',
  royale: 'games/royale/public/como-jugar/index.html',
  gta: 'games/gta/client/public/como-jugar/index.html', // el build del GTA vacía games/gta/public
  cadadash: 'games/cadadash/public/como-jugar/index.html',
  memes: 'games/memes/public/como-jugar/index.html',
  casino: 'games/casino/public/como-jugar/index.html',
  despacho: 'games/despacho/public/como-jugar/index.html',
  saco: 'games/saco/public/como-jugar/index.html',
};
const palabras = (html) => html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

test('cada guía tiene contenido propio, canonical y enlace al juego', () => {
  for (const [ruta, archivo] of Object.entries(GUIAS)) {
    const h = leer(archivo);
    assert.ok(palabras(h) > 450, `${archivo} tiene poco texto`);
    assert.match(h, /<h1>/, archivo);
    assert.ok(h.includes(`https://cadalado.com/${ruta}/como-jugar/`), `${archivo} sin canonical`);
    assert.ok(h.includes(`href="/${ruta}/"`), `${archivo} sin enlace al juego`);
  }
});

test('las guías figuran en el sitemap y en /guias', () => {
  const sitemap = leer('portal/public/sitemap.xml'), indice = leer('portal/public/guias.html');
  for (const ruta of Object.keys(GUIAS)) {
    assert.ok(sitemap.includes(`<loc>https://cadalado.com/${ruta}/como-jugar/</loc>`), `${ruta} falta en el sitemap`);
    assert.ok(indice.includes(`href="/${ruta}/como-jugar/"`), `${ruta} falta en /guias`);
  }
});

test('el build del GTA copia su guía', () => {
  assert.match(leer('scripts/build-gta.mjs'), /como-jugar/);
});

test('los juegos que se arman con JavaScript traen texto propio en <main id="app">', () => {
  for (const carpeta of ['basket', 'carrera', 'casino', 'chessort', 'futbol', 'haxball', 'memes', 'pelea', 'picada', 'royale', 'saco']) {
    const main = leer(`games/${carpeta}/public/index.html`).match(/<main id="app">([\s\S]*?)<\/main>/)?.[1] || '';
    assert.ok(palabras(main) > 40, `${carpeta}: <main id="app"> casi vacío`);
    assert.match(main, /como-jugar\//, `${carpeta}: sin enlace a la guía`);
  }
});

test('los karts del índice apuntan a /picada/ (en /carrera/ está Fall Pibes)', () => {
  for (const p of ['portal/public/index.html', 'portal/public/guias.html']) {
    assert.doesNotMatch(leer(p), /href="\/carrera\/">La Carrera de Elidiprimio|href="\/carrera\/">Abrir la carrera de karts/, p);
  }
});
