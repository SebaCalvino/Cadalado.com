// Graba la demo y, cuando un gigante de hielo se despierta cerca del trineo, filma con una cámara baja
// del otro lado de la calle que encuadra al gigante y al trineo. Sin HUD.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [nombre = 'gigantes', dif = 'normal'] = process.argv.slice(2);
  const dir = path.join(__dirname, 'crudo', nombre); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript({ path: path.join(__dirname, 'trailer/reloj.js') });
  await p.addInitScript((d) => localStorage.setItem('saco.opciones', JSON.stringify({ dif: d, musica: false, nieve: true, camara: 'trineo' })), dif);
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'header,.cl-barra,.cl-esc-btn,[data-pausar],[data-cine],[data-saltar],.saco-hud,[data-guia],[data-aviso],[data-tarjeta],.saco-banner,[data-sub]{display:none!important} [data-juego]{top:0!important}' });
  await p.evaluate(() => window.dispatchEvent(new Event('resize')));
  await p.waitForTimeout(1500);
  await p.evaluate(async () => {
    const m = await import('/saco/js/peligros.js'); window.__pg = m.puntoGigante; window.__virtual();
  });
  const log = []; const t0 = Date.now(); let n = 0, guardados = 0;
  for (; n < 30 * 62; n++) {
    await p.evaluate(() => window.__tick(1000 / 30));
    const e = await p.evaluate(() => {
      const S = __saco, est = S.est, k = est.k, E = S.escena, T = S.THREE;
      if (est.fase !== 'juego') return { f: est.fase };
      let mejor = null;
      for (const g of est.gigantes) {
        if (g.estado !== 'alza' && g.estado !== 'pinchos') continue;
        const gp = __pg(S.rec, g); const d = Math.hypot(gp.x - k.x, gp.z - k.z);
        if (d < 75 && (!mejor || d < mejor.d)) mejor = { gp, d, id: g.id, estado: g.estado };
      }
      if (!mejor) return { f: 'juego', s: Math.round(k.s) };
      const { gp } = mejor; const ux = (k.x - gp.x) / mejor.d, uz = (k.z - gp.z) / mejor.d;
      // detrás del trineo, del lado contrario al gigante, baja
      const atras = { x: -Math.sin(k.h), z: -Math.cos(k.h) };
      const o = new T.Vector3(k.x + ux * 7 + atras.x * 9, 2.4, k.z + uz * 7 + atras.z * 9);
      const mira = new T.Vector3(gp.x * 0.62 + k.x * 0.38, 4.6, gp.z * 0.62 + k.z * 0.38);
      E.camara.fov = 64; E.camara.updateProjectionMatrix(); E.camara.position.copy(o); E.camara.lookAt(mira);
      E.render(0);
      return { f: 'juego', s: Math.round(k.s), g: mejor.id, est: mejor.estado, d: Math.round(mejor.d) };
    });
    e.n = n;
    if (e.g != null) { e.c = guardados; await p.screenshot({ path: `${dir}/c${String(guardados++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 }); }
    log.push(e);
    if (n % 300 === 0) console.log(nombre, n, guardados, ((Date.now() - t0) / (n + 1)).toFixed(0) + 'ms/c');
    if (e.f === 'final' || e.f === 'resultado') break;
  }
  fs.writeFileSync(`${dir}/log.json`, JSON.stringify(log));
  console.log(nombre, 'listo', n, 'cuadros,', guardados, 'tomas');
  await b.close();
})();
