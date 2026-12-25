// Lo que se lee sin JavaScript y sin cuenta: portada, guías, diario, podio y tienda. Si se suma un juego,
// estas pruebas avisan dónde falta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const leer = (p) => readFileSync(RAIZ + p, 'utf8');
const portal = (p) => leer(`portal/public/${p}`);
const texto = (h) => h.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
const palabras = (h) => texto(h).split(/\s+/).filter(Boolean).length;
// datos.js importa rutas del navegador (/comun/…): se lee sin ese import
const codigo = portal('js/datos.js').replace(/^import .*$/gm, '');
const { JUEGOS } = await import(`data:text/javascript;base64,${Buffer.from(codigo).toString('base64')}`);
const disponibles = JUEGOS.filter((j) => j.estado === 'disponible');
const guias = disponibles.map((j) => {
  const dir = { ajedrez: 'chessort' }[j.url.split('/')[1]] || j.url.split('/')[1];
  return dir === 'gta' ? 'games/gta/client/public/como-jugar/index.html' : `games/${dir}/public/como-jugar/index.html`;
});
const diario = readdirSync(RAIZ + 'portal/public/diario').filter((f) => f.endsWith('.html'));

test('portada, /guias y sitemap tienen los mismos juegos que el catálogo', () => {
  const inicio = portal('index.html').match(/<main class="cd-inicio"[\s\S]*?<\/main>/)[0];
  const indice = portal('guias.html'), sitemap = portal('sitemap.xml');
  for (const { url, nombre } of disponibles) {
    for (const [donde, h] of [['la portada', inicio], ['/guias', indice]]) {
      assert.ok(h.includes(`href="${url}"`), `${nombre} falta en ${donde}`);
      assert.ok(h.includes(`href="${url}como-jugar/"`), `la guía de ${nombre} falta en ${donde}`);
    }
    assert.ok(sitemap.includes(`<loc>https://cadalado.com${url}</loc>`), `${nombre} falta en el sitemap`);
  }
  for (const [donde, h] of [['la portada', inicio], ['/guias', indice]]) {
    for (const [, n] of texto(h).matchAll(/(\d+) juegos/g)) assert.equal(Number(n), disponibles.length, `${donde} dice ${n} juegos`);
  }
});

test('cada guía tiene capturas y enlaza a las de los otros juegos', () => {
  guias.forEach((archivo, i) => {
    const h = leer(archivo);
    assert.match(h, /<figure><img src="\/img\/capturas\//, archivo);
    disponibles.forEach((j, k) => { if (k !== i) assert.ok(h.includes(`href="${j.url}como-jugar/"`), `${archivo} no enlaza a ${j.nombre}`); });
  });
});

test('las imágenes de las páginas de contenido existen y tienen texto alternativo', () => {
  for (const archivo of [...guias, ...['index.html', 'guias.html', 'diario.html', ...diario.map((d) => `diario/${d}`)].map((p) => `portal/public/${p}`)]) {
    for (const [img] of leer(archivo).replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<img [^>]*>/g)) {
      assert.match(img, /\balt[="]|\balt>/, `${archivo}: ${img}`);
      const src = img.match(/src="\/(img\/[^"?]+)/)?.[1];
      if (src) assert.ok(existsSync(`${RAIZ}portal/public/${src}`), `${archivo}: no existe ${src}`);
    }
  }
});

test('el diario figura en su índice y en el sitemap', () => {
  const indice = portal('diario.html'), sitemap = portal('sitemap.xml');
  assert.ok(diario.length >= 4);
  for (const d of diario) {
    const ruta = `/diario/${d.replace('.html', '')}`, h = portal(`diario/${d}`);
    assert.ok(indice.includes(`href="${ruta}"`), `${ruta} falta en /diario`);
    assert.ok(sitemap.includes(`<loc>https://cadalado.com${ruta}</loc>`), `${ruta} falta en el sitemap`);
    assert.ok(h.includes(`rel="canonical" href="https://cadalado.com${ruta}"`), `${ruta}: canonical`);
    assert.ok(palabras(h) > 250, `${ruta} tiene poco texto`);
  }
});

test('podio y tienda explican cómo funcionan sin JavaScript', () => {
  for (const p of ['podio', 'tienda']) {
    const h = portal(`${p}.html`);
    assert.ok(palabras(h) > 180, `${p} tiene poco texto`);
    assert.ok(h.includes(`rel="canonical" href="https://cadalado.com/${p}"`), p);
  }
});

test('sigue la verificación de AdSense y no se cargan anuncios', () => {
  assert.match(portal('index.html'), /<meta name="google-adsense-account" content="ca-pub-\d+">/);
  assert.match(portal('ads.txt'), /^google\.com, pub-\d+, DIRECT/m);
  const paginas = [...guias, ...readdirSync(RAIZ + 'portal/public').filter((f) => f.endsWith('.html')).map((f) => `portal/public/${f}`)];
  for (const p of paginas) assert.doesNotMatch(leer(p), /pagead2|adsbygoogle/, p);
});
