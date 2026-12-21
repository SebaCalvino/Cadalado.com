// Graba en vertical (sin HUD) el tramo final con Elidiprimio escapándose al castillo.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const LIMPIO = process.argv[3] === 'limpio'; // sin HUD, sin globos ni carteles con nombres
  const dir = path.join(__dirname, 'crudo', process.argv[2] || 'atrapa'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript({ path: path.join(__dirname, 'trailer/reloj.js') });
  await p.addInitScript(() => localStorage.setItem('saco.opciones', JSON.stringify({ dif: 'normal', musica: false, nieve: true, camara: 'trineo' })));
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'header,.cl-barra,.cl-esc-btn,[data-pausar],[data-cine],[data-saltar]{display:none!important} [data-juego]{top:0!important}' + (LIMPIO ? ' [data-juego] .capa:not(.saco-rayas):not(.saco-golpe):not(.saco-helado){display:none!important}' : '') });
  await p.evaluate(() => window.dispatchEvent(new Event('resize')));
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.__virtual());
  for (let i = 0; i < 400; i++) { await p.evaluate(() => window.__tick(50)); if (await p.evaluate(() => __saco.est.fase === 'juego' && __saco.est.t > 3)) break; }
  await p.evaluate(() => {
    const S = __saco, r = S.rec, e = S.est;
    const pon = (o, s, d, v, extra) => { const q = r.punto(s, d); Object.assign(o, { s, d, x: q.x, z: q.z, h: q.rumbo, i: null, lat: 0, v, ...extra }); };
    const s0 = r.sMeta - 230; pon(e.k, s0 - 9, 0.4, 25); pon(e.L, s0, -0.3, 21, { aturdido: 0 }); e.junto = 30; window.__forzar = 1;
  });
  const log = [];
  for (let n = 0; n < 30 * 14; n++) {
    await p.evaluate(() => window.__tick(1000 / 30));
    if (LIMPIO) await p.evaluate(() => { for (const g of [__saco.kE.grupo, __saco.kF.grupo]) g.traverse((o) => { if (o.isSprite && o.position.y > 2) o.visible = false; }); __saco.escena.render(0); });
    if (n === 40) await p.evaluate(() => { const e = __saco.est; if (e.fase === 'juego') __saco.terminar('atrapado'); });
    const e = await p.evaluate(() => ({ f: __saco.est.fase, ft: +(__saco.est.finalT || 0).toFixed(2), fin: __saco.est.final }));
    e.n = n; log.push(e);
    await p.screenshot({ path: `${dir}/c${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 });
    if (e.f === 'resultado' && !log.fin) log.fin = n;
    if (log.fin && n > log.fin + 45) break;
  }
  fs.writeFileSync(`${dir}/log.json`, JSON.stringify(log));
  console.log('atrapa', log.length, 'final', log.find((x) => x.f === 'final')?.n, log.at(-1));
  await b.close();
})();
