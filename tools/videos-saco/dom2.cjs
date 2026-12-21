const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase, null, { timeout: 120000 });
  await p.addStyleTag({ content: '.cl-barra{display:none!important}' });
  await p.waitForTimeout(500);
  console.log(await p.evaluate(() => ['main', '[data-juego]', 'canvas'].map((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return s + ' top=' + r.top + ' h=' + r.height + ' pos=' + cs.position + ' pt=' + cs.paddingTop + ' mt=' + cs.marginTop + ' inset=' + cs.top; }).join('\n') + '\nbody pt=' + getComputedStyle(document.body).paddingTop + ' var=' + getComputedStyle(document.documentElement).getPropertyValue('--barra')));
  await b.close();
})();
