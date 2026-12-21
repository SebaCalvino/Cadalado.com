// Graba una partida del modo demo en vertical (1080x1920) cuadro por cuadro, con registro de eventos.
// Uso: node capturar.cjs <nombre> <dif> [hud=1] [maxSeg=150] [cada=1] [desde=0]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [nombre, dif = 'normal', hud = '1', maxSeg = '150', cada = '1', desde = '0'] = process.argv.slice(2);
  const dir = path.join(__dirname, 'crudo', nombre); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript({ path: path.join(__dirname, 'trailer/reloj.js') });
  await p.addInitScript((d) => localStorage.setItem('saco.opciones', JSON.stringify({ dif: d, musica: false, nieve: true, camara: 'trineo' })), dif);
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase, null, { timeout: 120000 });
  const css = 'header,.cl-barra,.nav,.site-header,.cl-esc-btn,[data-pausar],[data-cine],[data-saltar]{display:none!important} [data-juego]{top:0!important}' + (hud === '1' ? '' : '.saco-hud,[data-guia],[data-aviso],[data-tarjeta],.saco-banner,[data-sub]{display:none!important}');
  await p.addStyleTag({ content: css });
  await p.evaluate(() => window.dispatchEvent(new Event('resize')));
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.__virtual());
  const log = []; let fin = -1; const t0 = Date.now();
  for (let n = 0; n < 30 * +maxSeg; n++) {
    await p.evaluate(() => window.__tick(1000 / 30));
    const e = await p.evaluate(() => { const S = __saco, e = S.est; return { f: e.fase, t: +e.t.toFixed(2), ft: +(e.finalT || 0).toFixed(2), s: Math.round(e.k.s), ls: Math.round(e.L.s), j: e.junto, a: e.acto, v: +(e.vuelo || 0).toFixed(1), g: (e.gigantes || []).map((g) => g.estado).join(','), ch: e.choque ? (e.choque.motivo || 1) : 0, gal: e.galleta?.fase || '', fin: e.final || '', kv: Math.round(e.k.v), intro: e.intro || '' }; });
    e.n = n; log.push(e);
    if (n >= +desde && n % +cada === 0) await p.screenshot({ path: `${dir}/c${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 90 });
    if (n % 300 === 0) console.log(nombre, n, JSON.stringify(e), ((Date.now() - t0) / (n + 1)).toFixed(0) + 'ms/c');
    if (e.f === 'resultado' && fin < 0) fin = n;
    if (fin >= 0 && n > fin + 30 * 4) break;
  }
  fs.writeFileSync(`${dir}/log.json`, JSON.stringify(log));
  console.log(nombre, 'listo', log.length, 'cuadros');
  await b.close();
})();
