// Renderiza un guion del editor three.js a cuadros JPG. Uso: node render.cjs <guion.js> [desde] [hasta] [cada]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [archivo, desde = '0', hasta = '', cada = '1'] = process.argv.slice(2);
  const guion = require(path.resolve(archivo));
  const nombre = path.basename(archivo, '.js');
  const dir = path.join(__dirname, 'salida', nombre); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLA', m.text()); });
  await p.route('**/estudio/**', (r) => {
    const u = new URL(r.request().url()).pathname.replace(/^\/estudio\//, '');
    const f = u.startsWith('crudo/') ? path.join(__dirname, u) : path.join(__dirname, 'estudio', u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    const tipo = f.endsWith('.wav') ? 'audio/wav' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : f.endsWith('.html') ? 'text/html' : 'image/jpeg';
    r.fulfill({ status: 200, contentType: tipo, body: fs.readFileSync(f) });
  });
  await p.goto('http://127.0.0.1:8787/estudio/editor.html');
  await p.waitForFunction(() => window.__listo, null, { timeout: 60000 });
  const datos = JSON.parse(JSON.stringify(guion, (k, v) => typeof v === 'function' ? undefined : v));
  await p.evaluate((g) => window.__cargar(g), datos);
  const total = Math.round(guion.dur * 30), fin = hasta ? Math.min(total, +hasta) : total;
  const t0 = Date.now();
  for (let n = +desde; n < fin; n += +cada) {
    const datosUrl = await p.evaluate(async (t) => { await window.__cuadro(t); return document.querySelector('canvas').toDataURL('image/jpeg', 0.93); }, n / 30);
    fs.writeFileSync(`${dir}/f${String(n).padStart(5, '0')}.jpg`, Buffer.from(datosUrl.split(',')[1], 'base64'));
    if (n % 90 === 0) console.log(nombre, n, '/', fin, ((Date.now() - t0) / (n - +desde + 1)).toFixed(0) + 'ms/c');
  }
  // audio: música + efectos (los automáticos salen del guion) y armado del mp4
  const sfx = [...(guion.sfx || [])];
  for (const c of guion.capas || []) {
    if (c.tipo === 'titulo' && (c.ent || 'golpe') === 'golpe' && c.sonido !== false) sfx.push({ t: c.t, tipo: 'golpe', v: 0.8 });
    if ((c.tipo === 'titulo' || c.tipo === 'placa') && c.ent === 'pop' && c.sonido !== false) sfx.push({ t: c.t, tipo: 'pop', v: 0.6 });
    if (c.tipo === 'confeti' && c.sonido !== false) sfx.push({ t: c.t, tipo: 'cascabeles', v: 0.8 });
    if (c.tipo === 'titulo' && c.ent === 'cae' && c.sonido !== false) sfx.push({ t: c.t + 0.25, tipo: 'whoosh', v: 0.6 });
  }
  for (const c of guion.clips || []) if (['zoom', 'barrido', 'giro'].includes(c.trans)) sfx.push({ t: c.t, tipo: 'whoosh', v: 0.8 });
  for (const s of guion.sacudidas || []) sfx.push({ t: Array.isArray(s) ? s[0] : s, tipo: 'golpe', v: 0.6 });
  // sonidos del juego: con el registro de cada grabación, un ding por cada regalo juntado, un golpe por cada
  // choque y un whoosh cuando despegan los renos, en el momento exacto en que pasan en el video
  if (guion.eventos !== false) for (const c of guion.clips || []) {
    const lf = path.join(__dirname, 'crudo', c.src, 'log.json'); if (!fs.existsSync(lf) || c.congelar) continue;
    const log = require(lf); const porN = new Map(log.map((e) => [e.n, e]));
    const [v0, v1] = Array.isArray(c.vel) ? c.vel : [c.vel ?? 1, c.vel ?? 1];
    const fuente = (tau) => (c.f || 0) + 30 * (v0 * tau + (v1 - v0) * tau * tau / (2 * c.d));
    let ant = Math.floor(fuente(0)); let ultimoDing = -1;
    for (let k = 1; k <= Math.round(c.d * 30); k++) {
      const tau = k / 30, act = Math.floor(fuente(tau));
      for (let n = ant + 1; n <= act; n++) {
        const e = porN.get(n), e0 = porN.get(n - 1); if (!e || !e0) continue;
        const t = c.t + tau;
        if (e.j > e0.j && t - ultimoDing > 0.09) { sfx.push({ t, tipo: 'ding', v: 0.55 }); ultimoDing = t; }
        if (e.ch && !e0.ch) sfx.push({ t, tipo: 'golpe', v: 0.7 });
        if (e.v > 0 && !(e0.v > 0)) sfx.push({ t, tipo: 'whoosh', v: 0.9 });
      }
      ant = Math.max(ant, act);
    }
  }
  await p.addScriptTag({ url: '/estudio/audio.js' });
  await p.waitForFunction(() => window.__audioListo);
  const wav = await p.evaluate((o) => window.__audio(o), { dur: guion.dur, tema: guion.tema, bpm: guion.bpm, desde: guion.desde, intro: guion.intro, volMusica: guion.volMusica, sfx });
  fs.writeFileSync(`${dir}/audio.wav`, Buffer.from(wav, 'base64'));
  await b.close();
  if (!hasta || +hasta >= total) {
    const out = path.join(__dirname, 'final', nombre + '.mp4'); fs.mkdirSync(path.dirname(out), { recursive: true });
    require('child_process').execSync(`ffmpeg -y -loglevel error -framerate 30 -i ${dir}/f%05d.jpg -i ${dir}/audio.wav -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k -shortest -movflags +faststart "${out}"`);
    console.log('listo', out);
  }
})();
