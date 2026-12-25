// Cada juego tiene una guía estática en /<juego>/como-jugar/ que se lee sin JavaScript, figura en el
// sitemap y en el índice de /guias. Además, la página de cada juego trae una guía corta debajo del menú
// (<section class="gj">): está en el HTML, afuera de lo que arma el juego, y se esconde mientras se juega.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

test('el build del GTA copia su guía y deja afuera la hoja de estilos compartida', () => {
  assert.match(leer('scripts/build-gta.mjs'), /como-jugar/);
  // sin vite-ignore, el build convierte esta hoja en un import de JavaScript y el juego no arranca
  assert.match(leer('games/gta/client/index.html'), /<link rel="stylesheet" vite-ignore href="\/comun\/guia-junto\.css">/);
});

test('las 15 páginas de juego tienen la guía al lado del juego, donde JavaScript no la borra', () => {
  for (const [ruta, guia] of Object.entries(GUIAS)) {
    const archivo = ruta === 'gta' ? 'games/gta/client/index.html' : guia.replace('como-jugar/', '');
    const h = leer(archivo);
    const seccion = h.match(/<section class="gj"[\s\S]*?<\/section>/)?.[0] || '';
    assert.ok(palabras(seccion) > 130, `${archivo}: la guía de al lado tiene poco texto`);
    assert.ok(seccion.includes(`data-raiz="/${ruta}/"`), `${archivo}: data-raiz`);
    assert.ok(seccion.includes(`href="/${ruta}/como-jugar/"`), `${archivo}: sin enlace a la guía completa`);
    // el juego reemplaza lo de <main id="app">: la guía tiene que estar afuera
    assert.doesNotMatch(h.match(/<main id="app">([\s\S]*?)<\/main>/)?.[1] || '', /class="gj"/, archivo);
    const foto = seccion.match(/<img src="\/(img\/capturas\/[^"]+)"[^>]*alt="([^"]{20,})"/);
    assert.ok(foto && existsSync(RAIZ + 'portal/public/' + foto[1]), `${archivo}: falta la captura o su texto alternativo`);
    assert.ok(h.includes(`<link rel="canonical" href="https://cadalado.com/${ruta}/">`), `${archivo}: canonical`);
    assert.match(h, /<h1/, archivo);
  }
});

test('los karts del índice apuntan a /picada/ (en /carrera/ está Fall Pibes)', () => {
  for (const p of ['portal/public/index.html', 'portal/public/guias.html']) {
    assert.doesNotMatch(leer(p), /href="\/carrera\/">La Carrera de Elidiprimio|href="\/carrera\/">Abrir la carrera de karts/, p);
  }
});
