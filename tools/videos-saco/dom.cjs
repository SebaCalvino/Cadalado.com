const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  console.log(await p.evaluate(() => [[270, 25], [270, 120], [270, 920], [500, 820]].map(([x, y]) => { const out = []; for (let e = document.elementFromPoint(x, y); e && out.length < 5; e = e.parentElement) out.push(e.tagName + '.' + [...e.classList].join('.') + (e.getAttributeNames().filter(a => a.startsWith('data-')).map(a => '[' + a + ']').join(''))); return out.join(' < '); }).join('\n')));
  await b.close();
})();
