// Graba la demo entera con una cámara cercana propia (sin interfaz) para los videos de gameplay.
// Uso: node capturar-cam.cjs <nombre> <dif> <rig: cerca|lado|frente|elidi|bajo>
// En la intro y el final deja las cámaras de cine del juego; en la persecución pone la suya, suavizada.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [nombre, dif = 'normal', rig = 'cerca'] = process.argv.slice(2);
  const dir = path.join(__dirname, 'crudo', nombre); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript({ path: path.join(__dirname, 'trailer/reloj.js') });
  await p.addInitScript((d) => localStorage.setItem('saco.opciones', JSON.stringify({ dif: d, musica: false, nieve: true, camara: 'trineo' })), dif);
  await p.goto('http://127.0.0.1:8787/saco/?sincarga&demo=1&lang=en');
  await p.waitForFunction(() => window.__saco?.est?.fase, null, { timeout: 120000 });
  await p.addStyleTag({ content: 'header,.cl-barra,.cl-esc-btn{display:none!important} [data-juego]{top:0!important} [data-juego] .capa:not(.saco-rayas):not(.saco-golpe):not(.saco-helado){display:none!important}' });
  await p.evaluate(() => window.dispatchEvent(new Event('resize')));
  await p.waitForTimeout(1500);
  await p.evaluate(([rig, GLOBOS]) => {
    window.__virtual();
    const S = __saco, T = S.THREE, E = S.escena;
    const pos = new T.Vector3(), mira = new T.Vector3(), w = new T.Vector3(), wl = new T.Vector3();
    let fwd = null, prev = null, fwdL = null, prevL = null, listo = false;
    window.__cam = () => {
      const est = S.est;
      if (est.fase !== 'juego') { listo = false; prev = null; prevL = null; return 0; }
      S.kF.grupo.getWorldPosition(w); S.kE.grupo.getWorldPosition(wl);
      // dirección de avance: por el movimiento real (suavizada), así no depende de la convención del rumbo
      const h = est.k.h, base = new T.Vector3(Math.sin(h), 0, Math.cos(h));
      if (prev) { const d = w.clone().sub(prev).setY(0); if (d.lengthSq() > 1e-4) { d.normalize(); fwd = fwd ? fwd.lerp(d, 0.12).normalize() : d; } }
      prev = w.clone();
      if (prevL) { const d = wl.clone().sub(prevL).setY(0); if (d.lengthSq() > 1e-4) { d.normalize(); fwdL = fwdL ? fwdL.lerp(d, 0.12).normalize() : d; } }
      prevL = wl.clone();
      const f = fwd || base, lado = new T.Vector3(f.z, 0, -f.x);
      const up = (y) => new T.Vector3(0, y, 0);
      let o, m, fov = 62;
      if (rig === 'cerca') { o = w.clone().addScaledVector(f, -4.6).addScaledVector(lado, 0.5).add(up(3.0)); m = w.clone().addScaledVector(f, 8).add(up(0.9)); fov = 66; }
      else if (rig === 'bajo') { o = w.clone().addScaledVector(f, -3.6).add(up(0.75)); m = w.clone().addScaledVector(f, 8).add(up(1.4)); fov = 74; }
      else if (rig === 'lado') { o = w.clone().addScaledVector(lado, 4.3).addScaledVector(f, 1.2).add(up(1.4)); m = w.clone().addScaledVector(f, 1.2).add(up(1.1)); fov = 64; }
      else if (rig === 'frente') { o = w.clone().addScaledVector(f, 12.5).addScaledVector(lado, 1.1).add(up(2.6)); m = w.clone().addScaledVector(f, 3).add(up(1.4)); fov = 58; }
      else { // elidi: delante del kart mirando hacia atrás, con Papá Noel detrás
        const fl = fwdL || f, ll = new T.Vector3(fl.z, 0, -fl.x);
        o = wl.clone().addScaledVector(fl, 7.5).addScaledVector(ll, 1.2).add(up(2.3)); m = wl.clone().addScaledVector(fl, -3).add(up(1.0)); fov = 62; }
      // que no quede adentro de una casa (adentro = sobre la calle): si no, la acerca al trineo
      if (E.adentro) for (let i = 0; i < 8 && !E.adentro(o.x, o.z, -0.4); i++) o.lerp(rig === 'elidi' ? wl : w, 0.25);
      if (!listo) { pos.copy(o); mira.copy(m); listo = true; } else { const a = rig === 'cerca' || rig === 'bajo' ? 0.6 : rig === 'elidi' ? 0.45 : 0.22; pos.lerp(o, a); mira.lerp(m, Math.max(a, 0.32)); }
      // sin los carteles con el nombre (los globos de diálogo van más arriba y quedan)
      for (const g of [S.kE.grupo, S.kF.grupo]) g.traverse((o) => { if (o.isSprite && (GLOBOS ? Math.abs(o.position.y - 2.13) < 0.06 : o.position.y > 2)) o.visible = false; });
      E.camara.fov = fov; E.camara.updateProjectionMatrix();
      E.camara.position.copy(pos); E.camara.lookAt(mira);
      E.render(0);
      return 1;
    };
  }, [rig, !!process.env.GLOBOS]);
  const log = []; let fin = -1; const t0 = Date.now();
  const MAX = +(process.env.MAX || 4500);
  for (let n = 0; n < MAX; n++) {
    await p.evaluate(() => window.__tick(1000 / 30));
    const e = await p.evaluate(() => { const c = window.__cam(); const e = __saco.est; return { c, f: e.fase, s: Math.round(e.k.s), j: e.junto, a: e.acto, v: +(e.vuelo || 0).toFixed(1), g: (e.gigantes || []).filter((g) => g.estado === 'alza' || g.estado === 'pinchos').length, ch: e.choque ? 1 : 0, gal: e.galleta?.fase || '', fin: e.final || '', intro: e.intro ? 1 : 0, d: Math.round(Math.hypot(e.k.x - e.L.x, e.k.z - e.L.z)) }; });
    e.n = n; log.push(e);
    await p.screenshot({ path: `${dir}/c${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 });
    if (n % 300 === 0) console.log(nombre, n, JSON.stringify(e), ((Date.now() - t0) / (n + 1)).toFixed(0) + 'ms/c');
    if (e.f === 'resultado' && fin < 0) fin = n;
    if (fin >= 0 && n > fin + 15) break;
  }
  fs.writeFileSync(`${dir}/log.json`, JSON.stringify(log));
  console.log(nombre, 'listo', log.length);
  await b.close();
})();
