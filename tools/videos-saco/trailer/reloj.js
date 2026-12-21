// Reloj virtual: cuando __virtual() se prende, el tiempo de la página sólo avanza con __tick(ms)
(() => {
  const realNow = performance.now.bind(performance), realDate = Date.now;
  let virt = false, vt = 0, base = 0;
  const raf = []; let rafId = 0;
  const timers = new Map(); let tid = 1e7;
  const oRAF = window.requestAnimationFrame.bind(window), oCAF = window.cancelAnimationFrame.bind(window);
  const oST = window.setTimeout.bind(window), oCT = window.clearTimeout.bind(window), oSI = window.setInterval.bind(window), oCI = window.clearInterval.bind(window);
  performance.now = () => (virt ? vt : realNow());
  Date.now = () => (virt ? base + vt : realDate());
  window.requestAnimationFrame = (cb) => (virt ? (raf.push([++rafId, cb]), rafId) : oRAF(cb));
  window.cancelAnimationFrame = (id) => { const i = raf.findIndex((r) => r[0] === id); if (i >= 0) raf.splice(i, 1); else oCAF(id); };
  window.setTimeout = (cb, ms = 0, ...a) => { if (!virt) return oST(cb, ms, ...a); const id = ++tid; timers.set(id, { t: vt + Math.max(0, ms), cb, a }); return id; };
  window.setInterval = (cb, ms = 0, ...a) => { if (!virt) return oSI(cb, ms, ...a); const id = ++tid; timers.set(id, { t: vt + Math.max(1, ms), cb, a, cada: Math.max(1, ms) }); return id; };
  window.clearTimeout = (id) => { if (timers.has(id)) timers.delete(id); else oCT(id); };
  window.clearInterval = (id) => { if (timers.has(id)) timers.delete(id); else oCI(id); };
  const vistas = new WeakSet();
  window.__virtual = () => { base = realDate() - realNow(); vt = realNow(); virt = true; };
  window.__tick = (ms) => {
    const fin = vt + ms;
    for (;;) {
      let prox = null;
      for (const [id, x] of timers) if (x.t <= fin && (!prox || x.t < prox[1].t)) prox = [id, x];
      if (!prox) break;
      const [id, x] = prox; vt = Math.max(vt, x.t);
      if (x.cada) x.t += x.cada; else timers.delete(id);
      try { typeof x.cb === 'function' ? x.cb(...x.a) : 0; } catch (e) { console.error(e); }
    }
    vt = fin;
    const q = raf.splice(0);
    for (const [, cb] of q) { try { cb(vt); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) {
      if (!vistas.has(a)) { vistas.add(a); a.pause(); a.currentTime = 0; }
      else a.currentTime = (a.currentTime || 0) + ms;
    }
  };
})();
