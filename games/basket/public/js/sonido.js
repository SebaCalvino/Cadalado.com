// Sonidos de El basket del club, todos sintetizados: piques, aro, red, bocina y el público.
let ctx = null, master = null, fondo = null;
const apagado = () => { try { return localStorage.getItem('cadalado.audio') === 'silencio'; } catch { return false; } };
function audio() {
  if (apagado()) return null;
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
let buf = null;
const ruidoBuf = (a) => {
  if (buf) return buf;
  buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
};
function ruido(a, { dur = 0.2, vol = 0.4, f = 1200, q = 1, tipo = 'bandpass', f2 = null, at = 0, ataque = 0.005, destino = master } = {}) {
  const t = a.currentTime + at;
  const s = a.createBufferSource(); s.buffer = ruidoBuf(a);
  const fl = a.createBiquadFilter(); fl.type = tipo; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(g).connect(destino); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tono(a, { f = 200, f2 = null, dur = 0.2, vol = 0.3, forma = 'sine', at = 0, ataque = 0.01 } = {}) {
  const t = a.currentTime + at;
  const o = a.createOscillator(); o.type = forma; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}

// cada sonido como mucho cada tanto, y pocos a la vez: si se piden cientos por segundo (la pelota apoyada en el
// aro, piques muy seguidos) el audio del navegador se satura y traba toda la página
const ultimo = new Map();
const MINIMO = { pique: 0.09, aro: 0.12, aroFuerte: 0.3, tablero: 0.12, zapatilla: 0.08, medidor: 0.05, publico: 0.6 };
let ventana = 0, enVentana = 0;
export function sfx(n, k = 1) {
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  if (t - (ultimo.get(n) ?? -9) < (MINIMO[n] ?? 0.06)) return;
  if (t - ventana > 0.25) { ventana = t; enVentana = 0; }
  if (++enVentana > 8 && n !== 'grito') return;
  ultimo.set(n, t);
  window.__sfx = (window.__sfx || 0) + 1;
  switch (n) {
    case 'pique': tono(a, { f: 130, f2: 60, dur: 0.09, vol: 0.32 * k }); ruido(a, { f: 400, dur: 0.05, vol: 0.12 * k }); break;
    case 'aro': tono(a, { f: 880, f2: 760, dur: 0.35, vol: 0.12, forma: 'triangle' }); tono(a, { f: 1320, dur: 0.25, vol: 0.06, forma: 'square' }); ruido(a, { f: 3000, dur: 0.08, vol: 0.12 }); break;
    case 'aroFuerte': tono(a, { f: 520, f2: 300, dur: 0.5, vol: 0.2, forma: 'square' }); ruido(a, { f: 900, dur: 0.25, vol: 0.3 }); break;
    case 'tablero': tono(a, { f: 210, f2: 140, dur: 0.12, vol: 0.25, forma: 'triangle' }); ruido(a, { f: 1800, dur: 0.07, vol: 0.18 }); break;
    case 'red': ruido(a, { f: 5200, f2: 2600, q: 0.8, dur: 0.32, vol: 0.28, ataque: 0.02 }); break;
    case 'volcada': tono(a, { f: 160, f2: 50, dur: 0.4, vol: 0.5 }); ruido(a, { f: 600, dur: 0.35, vol: 0.4, tipo: 'lowpass' }); tono(a, { f: 640, f2: 420, dur: 0.6, vol: 0.15, forma: 'square' }); break;
    case 'tapon': ruido(a, { f: 900, dur: 0.15, vol: 0.5 }); tono(a, { f: 90, f2: 50, dur: 0.2, vol: 0.4 }); break;
    case 'zapatilla': tono(a, { f: 2400 + Math.random() * 800, f2: 1900, dur: 0.07, vol: 0.05, forma: 'sawtooth' }); break;
    case 'bocina': for (const f of [220, 277, 330]) tono(a, { f, dur: 1.1, vol: 0.13, forma: 'sawtooth', ataque: 0.02 }); break;
    case 'silbato': tono(a, { f: 2600, dur: 0.35, vol: 0.12, forma: 'square' }); tono(a, { f: 2650, dur: 0.35, vol: 0.08, forma: 'sine' }); break;
    case 'medidor': tono(a, { f: 600 + k * 500, dur: 0.04, vol: 0.04, forma: 'sine' }); break;
    case 'verde': tono(a, { f: 1046, dur: 0.12, vol: 0.12 }); tono(a, { f: 1568, dur: 0.18, vol: 0.1, at: 0.05 }); break;
    case 'fuego': ruido(a, { f: 300, f2: 2400, dur: 0.9, vol: 0.4, tipo: 'lowpass' }); tono(a, { f: 220, f2: 880, dur: 0.6, vol: 0.12, forma: 'sawtooth' }); break;
    case 'publico': ruido(a, { f: 1100, q: 0.4, dur: 1.8 * k, vol: 0.28 * k, ataque: 0.15 }); break;
    case 'abucheo': tono(a, { f: 140, f2: 110, dur: 1.2, vol: 0.12, forma: 'sawtooth', ataque: 0.2 }); ruido(a, { f: 500, dur: 1.2, vol: 0.12, ataque: 0.2 }); break;
    case 'click': tono(a, { f: 900, dur: 0.05, vol: 0.06 }); break;
  }
}
// el fondo: el público en la arena (sigue sonando hasta que se apaga; ambiente(false) lo apaga)
export function ambiente(prender = true) {
  const a = audio();
  if (fondo) { try { fondo.g.gain.setTargetAtTime(0.0001, a?.currentTime || 0, 0.3); const f = fondo; setTimeout(() => f.parar(), 1200); } catch {} fondo = null; }
  if (!a || !prender) return;
  const g = a.createGain(); g.gain.value = 0.0001; g.connect(master);
  const fuentes = [];
  {
    const s = a.createBufferSource(); s.buffer = ruidoBuf(a); s.loop = true; const fl = a.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 900; fl.Q.value = 0.5; s.connect(fl).connect(g); s.start(); fuentes.push(s);
    g.gain.setTargetAtTime(0.07, a.currentTime, 1);
  }
  fondo = { g, parar: () => fuentes.forEach((f) => { try { f.stop(); } catch {} }) };
}
