// Tomas de cine en vertical (sin HUD) por la ciudad navideña, con cámara propia.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const TOMAS = {
  // R(s, d, y): punto de la ruta; M: s de la meta; A: inicios de los actos
  calle: { n: 150, cam: (u, R, M, A) => ({ o: R(70 + u * 40, -2.2, 1.6 + u * 0.6), m: R(95 + u * 40, 0.5, 2.4) }) },
  drone: { n: 150, cam: (u, R, M, A) => ({ o: R(A[1] - 60 + u * 50, 0, 26 - u * 12), m: R(A[1] + u * 50, 0, 0) }) },
  plaza: { n: 150, cam: (u, R, M, A) => ({ o: R(A[1] + 10 + u * 30, 5 - u * 10, 3 + u * 2), m: R(A[1] + 40 + u * 30, 0, 3) }) },
  subida: { n: 150, cam: (u, R, M, A) => ({ o: R(A[2] + 20 + u * 60, 1.5, 2 + u * 3), m: R(A[2] + 60 + u * 60, 0, 4) }) },
  castillo: { n: 180, cam: (u, R, M) => ({ o: R(M - 70 + u * 40, -1.5 + u * 2, 2 + u * 3.5), m: R(M + 6, 0, 8 + u * 4) }) },
  cielo: { n: 150, cam: (u, R, M) => ({ o: R(M - 160 + u * 60, 0, 40 + u * 8), m: R(M, 0, 6) }) },
};
(async () => {
  const solo = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript({ path: path.join(__dirname, 'trailer/reloj.js') });
  await p.addInitScript(() => localStorage.setItem('saco.opciones', JSON.stringify({ dif: 'normal', musica: false, nieve: true, camara: 'trineo' })));
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase === 'intro', null, { timeout: 90000 });
  await p.addStyleTag({ content: 'body > *:not(canvas):not([data-lienzo]){visibility:hidden!important} canvas{visibility:visible!important} canvas:not([data-lienzo]){display:none!important} .saco-hud,[data-cine],[data-sub],[data-tarjeta],.saco-banner,[data-aviso],[data-saltar],header,.cl-barra{display:none!important} [data-juego]{top:0!important}' });
  await p.evaluate(() => window.dispatchEvent(new Event('resize')));
  await p.evaluate(() => window.__virtual());
  for (const [nom, T] of Object.entries(TOMAS)) {
    if (solo && solo !== nom) continue;
    const dir = path.join(__dirname, 'crudo', 'toma-' + nom); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < T.n; i++) {
      await p.evaluate(([i, n, src]) => {
        window.__tick(1000 / 30);
        const S = __saco, E = S.escena, TH = S.THREE, r = S.rec.ruta;
        const R = (s, d, y) => { const q = r.punto(s, d); return new TH.Vector3(q.x, y, q.z); };
        const u = i / (n - 1), e = u * u * (3 - 2 * u);
        const c = new Function('return ' + src)()(e, R, S.rec.sMeta, S.rec.actos);
        E.camara.fov = 62; E.camara.updateProjectionMatrix(); E.camara.position.copy(c.o); E.camara.lookAt(c.m);
        E.render(0);
      }, [i, T.n, T.cam.toString()]);
      await p.screenshot({ path: `${dir}/c${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 });
    }
    console.log(nom, 'ok');
  }
  await b.close();
})();
