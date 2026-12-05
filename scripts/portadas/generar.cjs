// Saca las fotos de las portadas (ESCALA=2 para sacarlas al doble de resolución): node scripts/portadas/generar.cjs <id> [<id> ...]   (necesita el servidor de desarrollo en :8787)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const salida = process.env.SALIDA || path.join(__dirname, 'salida');
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const TIPOS = { js: 'text/javascript', html: 'text/html', css: 'text/css' };
(async () => {
  fs.mkdirSync(salida, { recursive: true });
  const ids = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const arg of ids) {
    const [id, modo] = arg.split(':'); const sin = modo === 'sin';
    const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: +(process.env.ESCALA || 1) });
    await ctx.route(BASE + '/__portada/**', (r) => {
      const f = path.join(__dirname, new URL(r.request().url()).pathname.replace('/__portada/', ''));
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' });
      r.fulfill({ body: fs.readFileSync(f), contentType: TIPOS[path.extname(f).slice(1)] || 'application/octet-stream' });
    });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (process.env.VER) console.log('  [consola]', m.text().slice(0, 160)); }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && errs.push(m.text().slice(0, 200)));
    p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    await p.route((u) => u.pathname === '/__portada.html', (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, 'portada.html')), contentType: 'text/html' }));
    const t0 = Date.now();
    await p.goto(`${BASE}/__portada.html?j=${id}${sin ? '&sin=1' : ''}&e=${process.env.ESCALA || 1}`);
    await p.waitForFunction(() => window.__listo === true, null, { timeout: +(process.env.ESPERA || 150000) }).catch(() => errs.push('no llegó a estar listo'));
    await p.waitForTimeout(600);
    await p.screenshot({ path: path.join(salida, id + (sin ? '-sin' : '') + '.png') });
    console.log(arg, ((Date.now() - t0) / 1000).toFixed(0) + 's', errs.length ? 'ERRORES: ' + errs.slice(0, 4).join(' | ') : 'ok');
    await ctx.close();
  }
  await b.close();
})();
