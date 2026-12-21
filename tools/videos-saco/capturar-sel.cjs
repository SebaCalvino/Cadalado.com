// Graba la demo con cámara cerca (los rigs de capturar-cam) pero guarda solo los momentos que interesan.
// Uso: node capturar-sel.cjs <nombre> <normal|dificil> <rig> <gig|vuelo>
//   gig:   guarda mientras hay un gigante de hielo despierto (alza/pinchos, y un ratito después) cerca del trineo.
//   vuelo: guarda cuando los renos vuelan (con 40 cuadros de antes del despegue y 25 del aterrizaje).
// rigs: cerca, bajo, lado, frente, alto, orbita, gig (bajo del lado contrario al gigante, encuadra a los dos).
// Guarda crudo/<nombre>/cNNNNN.jpg consecutivos y log.json con `n` = número de cuadro guardado.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [nombre, dif = 'normal', rig = 'cerca', modo = 'gig'] = process.argv.slice(2);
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
  await p.evaluate(async () => { const m = await import('/saco/js/peligros.js'); window.__pg = m.puntoGigante; });
  await p.evaluate((rig) => {
    window.__virtual();
    const S = __saco, T = S.THREE, E = S.escena;
    const pos = new T.Vector3(), mira = new T.Vector3(), w = new T.Vector3();
    let fwd = null, prev = null, listo = false, k = 0, ladoG = 1, tras = 0;
    // el gigante despierto más cercano (o el que acaba de pegar)
    window.__gig = () => {
      const est = S.est; if (est.fase !== 'juego') return null; const kk = est.k; let mejor = null;
      for (const g of est.gigantes) {
        const vivo = g.estado === 'alza' || g.estado === 'pinchos' || (g.estado === 'descansa' && g.t < 1.3 && g.golpes > 0);
        if (!vivo) continue;
        const gp = __pg(S.rec, g); const d = Math.hypot(gp.x - kk.x, gp.z - kk.z);
        if (d < 42 && (!mejor || d < mejor.d)) mejor = { gp, d, estado: g.estado, t: +g.t.toFixed(2), id: g.id };
      }
      return mejor;
    };
    window.__cam = () => {
      const est = S.est;
      if (est.fase !== 'juego') { listo = false; prev = null; return 0; }
      k++;
      S.kF.grupo.getWorldPosition(w);
      const h = est.k.h, base = new T.Vector3(Math.sin(h), 0, Math.cos(h));
      if (prev) { const d = w.clone().sub(prev).setY(0); if (d.lengthSq() > 1e-4) { d.normalize(); fwd = fwd ? fwd.lerp(d, 0.12).normalize() : d; } }
      prev = w.clone();
      const f = fwd || base, lado = new T.Vector3(f.z, 0, -f.x);
      const up = (y) => new T.Vector3(0, y, 0);
      const G = window.__gig();
      if (G) { const rel = new T.Vector3(G.gp.x - w.x, 0, G.gp.z - w.z); const s = rel.dot(lado) > 0 ? -1 : 1; if (s !== ladoG && tras > 20) { ladoG = s; tras = 0; } }
      tras++;
      let o, m, fov = 62;
      if (rig === 'cerca') { o = w.clone().addScaledVector(f, -4.6).addScaledVector(lado, 0.5).add(up(3.0)); m = w.clone().addScaledVector(f, 8).add(up(0.9)); fov = 66; }
      else if (rig === 'bajo') { o = w.clone().addScaledVector(f, -3.6).add(up(0.75)); m = w.clone().addScaledVector(f, 8).add(up(1.4)); fov = 74; }
      else if (rig === 'lado') { o = w.clone().addScaledVector(lado, 6.5 * ladoG).addScaledVector(f, 2.5).add(up(1.6)); m = w.clone().addScaledVector(f, 1.5).add(up(2.2)); fov = 66; }
      else if (rig === 'frente') { o = w.clone().addScaledVector(f, 13).addScaledVector(lado, 2.5 * ladoG).add(up(2.0)); m = G ? w.clone().lerp(new T.Vector3(G.gp.x, 0, G.gp.z), 0.5).add(up(3.2)) : w.clone().addScaledVector(f, 4).add(up(1.6)); fov = 72; }
      else if (rig === 'alto') { o = w.clone().addScaledVector(f, -9).addScaledVector(lado, 2).add(up(9)); m = w.clone().addScaledVector(f, 10).add(up(1)); fov = 66; }
      else if (rig === 'fijo' && G) { // cámara quieta cruzando la calle, adelante del gigante: el trineo pasa entre los dos
        const gv = new T.Vector3(G.gp.x, 0, G.gp.z), u = new T.Vector3(w.x - gv.x, 0, w.z - gv.z); u.addScaledVector(f, -u.dot(f)); u.normalize();
        o = gv.clone().addScaledVector(u, 17).addScaledVector(f, 9).add(up(1.3)); m = gv.clone().lerp(new T.Vector3(w.x, 0, w.z), 0.45).add(up(3.2)); fov = 70; }
      else if (rig === 'fijo') { o = w.clone().addScaledVector(f, -7.5).add(up(2)); m = w.clone().addScaledVector(f, 8).add(up(1.5)); }
      else if (rig === 'despegue') { o = w.clone().addScaledVector(f, -5.5).addScaledVector(lado, 2.2).setY(0.55); m = w.clone().addScaledVector(f, 4).add(up(1.6)); fov = 72; }
      else if (rig === 'orbita') { const a = k * 0.022; const dirc = f.clone().multiplyScalar(Math.cos(a)).addScaledVector(lado, Math.sin(a)); o = w.clone().addScaledVector(dirc, -6.5).add(up(2.4 + Math.sin(a * 0.7))); m = w.clone().add(up(1.3)); fov = 64; }
      else { // gig: bajo, atrás y del lado contrario al gigante, mirando entre los dos
        o = w.clone().addScaledVector(f, -7.5).addScaledVector(lado, 3.6 * ladoG).add(up(1.5));
        m = G ? w.clone().lerp(new T.Vector3(G.gp.x, 0, G.gp.z), 0.45).add(up(3.6)) : w.clone().addScaledVector(f, 8).add(up(1.5)); fov = 70; }
      if (E.adentro) for (let i = 0; i < 8 && !E.adentro(o.x, o.z, -0.4); i++) { const d = Math.hypot(o.x - w.x, o.z - w.z); if (d > 3.8) { const q = new T.Vector3(w.x, o.y, w.z); o.lerp(q, Math.min(0.25, 1 - 3.8 / d)); } else { o.y += 0.6; } }
      if (!listo) { pos.copy(o); mira.copy(m); listo = true; }
      else { const a = rig === 'cerca' || rig === 'bajo' || rig === 'alto' || rig === 'despegue' ? 0.6 : rig === 'orbita' ? 0.5 : rig === 'fijo' ? 0.1 : 0.25; pos.lerp(o, a); mira.lerp(m, rig === 'gig' || rig === 'fijo' ? 0.12 : Math.max(a, 0.32)); }
      for (const g of [S.kE.grupo, S.kF.grupo]) g.traverse((o) => { if (o.isSprite && o.position.y > 2) o.visible = false; });
      E.camara.fov = fov; E.camara.updateProjectionMatrix();
      E.camara.position.copy(pos); E.camara.lookAt(mira);
      E.render(0);
      return 1;
    };
  }, rig);
  const log = []; let guardados = 0, fin = -1, despues = 0; const t0 = Date.now();
  const previos = []; // [buffer, e] para el preroll del vuelo
  const guardar = (buf, e) => { e.n = guardados; fs.writeFileSync(`${dir}/c${String(guardados++).padStart(5, '0')}.jpg`, buf); log.push(e); };
  for (let n = 0; n < 4500; n++) {
    await p.evaluate(() => window.__tick(1000 / 30));
    const e = await p.evaluate(() => { const c = window.__cam(); const e = __saco.est; const G = window.__gig(); return { c, f: e.fase, s: Math.round(e.k.s), j: e.junto, v: +(e.vuelo || 0).toFixed(1), pol: +(e.polvo || 0).toFixed(2), gd: G ? Math.round(G.d) : -1, ge: G ? G.estado : '', gt: G ? G.t : 0, ch: e.choque ? 1 : 0, gal: e.galleta?.fase || '' }; });
    e.cuadro = n;
    let quiero = false, pre = false;
    if (e.c) {
      if (modo === 'gig') { if (e.gd >= 0) { quiero = true; despues = 12; } else if (despues > 0) { despues--; quiero = true; } }
      else { if (e.v > 0) { quiero = true; despues = 25; } else if (despues > 0) { despues--; quiero = true; } else if (e.pol >= 1) pre = true; }
    }
    if (quiero || pre) {
      const buf = await p.screenshot({ type: 'jpeg', quality: 90 });
      if (quiero) { for (const [bb, ee] of previos.splice(0)) guardar(bb, ee); guardar(buf, e); }
      else { previos.push([buf, e]); if (previos.length > 40) previos.shift(); }
    } else previos.length = 0;
    if (n % 300 === 0) console.log(nombre, n, guardados, JSON.stringify(e), ((Date.now() - t0) / (n + 1)).toFixed(0) + 'ms/c');
    if (e.f === 'resultado' && fin < 0) fin = n;
    if (fin >= 0) break;
  }
  fs.writeFileSync(`${dir}/log.json`, JSON.stringify(log));
  console.log(nombre, 'listo', guardados, 'tomas');
  await b.close();
})();
