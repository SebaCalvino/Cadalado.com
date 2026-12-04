// Sonido sintetizado con WebAudio (no hay archivos que bajar): tiros, piñas, motor, explosiones, sirena y plata.
let ctx = null, maestro = null, ruido = null;
let volumen = (() => { try { const v = Number(localStorage.getItem('gta3-volumen')); return Number.isFinite(v) && localStorage.getItem('gta3-volumen') !== null ? v : .7; } catch { return .7; } })();

export function iniciarAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    maestro = ctx.createGain(); maestro.gain.value = volumen; maestro.connect(ctx.destination);
    const n = ctx.sampleRate; ruido = ctx.createBuffer(1, n, n);
    const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}
export const volumenActual = () => volumen;
export function ponerVolumen(v) { volumen = v; if (maestro) maestro.gain.value = v; try { localStorage.setItem('gta3-volumen', String(v)); } catch {} }

// distancia → volumen (lo lejano se oye menos)
const atenuar = (dist = 0) => Math.max(0, 1 - dist / 70);
function golpeRuido({ dur = .15, frec = 1200, q = 1, vol = .5, tipo = 'lowpass', ataque = .002, dist = 0, desde = null }) {
  if (!ctx) return;
  const v = vol * atenuar(dist); if (v <= .01) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido; s.playbackRate.value = .8 + Math.random() * .4;
  f.type = tipo; f.frequency.setValueAtTime(frec, t); if (desde) f.frequency.exponentialRampToValueAtTime(desde, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + ataque); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(maestro); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
function tono({ frec = 440, hasta = null, dur = .2, vol = .2, tipo = 'sine', dist = 0, cuando = 0 }) {
  if (!ctx) return;
  const v = vol * atenuar(dist); if (v <= .01) return;
  const t = ctx.currentTime + cuando, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(frec, t); if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(maestro); o.start(t); o.stop(t + dur + .05);
}

export const sonar = {
  disparo(arma, dist = 0) {
    const cfg = { pistola: [2200, .16, .55], escopeta: [900, .35, .8], uzi: [2600, .09, .4], rifle: [1800, .14, .6] }[arma] || [2000, .15, .5];
    golpeRuido({ frec: cfg[0], desde: 200, dur: cfg[1], vol: cfg[2], dist });
    tono({ frec: 140, hasta: 40, dur: cfg[1] * .9, vol: cfg[2] * .5, tipo: 'triangle', dist });
  },
  pina(dist = 0) { golpeRuido({ frec: 500, desde: 120, dur: .09, vol: .45, dist }); tono({ frec: 110, hasta: 60, dur: .08, vol: .35, dist }); },
  bate(dist = 0) { golpeRuido({ frec: 900, desde: 200, dur: .12, vol: .5, dist }); tono({ frec: 220, hasta: 90, dur: .12, vol: .3, tipo: 'square', dist }); },
  aire() { golpeRuido({ frec: 1600, desde: 400, dur: .12, vol: .12, tipo: 'bandpass', q: 2 }); },
  explosion(dist = 0) { golpeRuido({ frec: 700, desde: 60, dur: 1.4, vol: 1, dist: dist * .5 }); tono({ frec: 80, hasta: 25, dur: 1, vol: .6, dist: dist * .5 }); },
  choque(fuerza = 1) { golpeRuido({ frec: 1400, desde: 150, dur: .3, vol: Math.min(.8, .3 + fuerza * .03) }); tono({ frec: 90, hasta: 40, dur: .2, vol: .3, tipo: 'square' }); },
  plata() { [880, 1320, 1760].forEach((f, i) => tono({ frec: f, dur: .12, vol: .12, tipo: 'square', cuando: i * .06 })); },
  error() { tono({ frec: 220, hasta: 160, dur: .2, vol: .15, tipo: 'square' }); },
  clic() { tono({ frec: 1200, dur: .04, vol: .08, tipo: 'square' }); },
  vacio() { tono({ frec: 1800, dur: .03, vol: .1, tipo: 'square' }); },
  recarga() { golpeRuido({ frec: 3000, dur: .05, vol: .2, tipo: 'highpass' }); setTimeout(() => golpeRuido({ frec: 2500, dur: .06, vol: .2, tipo: 'highpass' }), 140); },
  bocina(dist = 0) { tono({ frec: 392, dur: .35, vol: .18, tipo: 'sawtooth', dist }); tono({ frec: 494, dur: .35, vol: .14, tipo: 'sawtooth', dist }); },
  salto() { tono({ frec: 260, hasta: 420, dur: .12, vol: .06, tipo: 'triangle' }); },
  pisada() { golpeRuido({ frec: 400, dur: .05, vol: .05 }); },
  mision() { [523, 659, 784, 1047].forEach((f, i) => tono({ frec: f, dur: .25, vol: .14, tipo: 'triangle', cuando: i * .1 })); },
  fallo() { [392, 330, 262].forEach((f, i) => tono({ frec: f, dur: .3, vol: .14, tipo: 'triangle', cuando: i * .14 })); },
  checkpoint() { tono({ frec: 988, dur: .12, vol: .14, tipo: 'square' }); tono({ frec: 1319, dur: .18, vol: .12, tipo: 'square', cuando: .08 }); },
  muerte() { tono({ frec: 196, hasta: 70, dur: 1.4, vol: .22, tipo: 'sawtooth' }); golpeRuido({ frec: 300, desde: 60, dur: 1.2, vol: .35 }); },
  grito(dist = 0) { tono({ frec: 700 + Math.random() * 300, hasta: 400, dur: .35, vol: .08, tipo: 'sawtooth', dist }); },
};

// Motor: un oscilador que sube de tono con la velocidad
export class Motor {
  constructor() { this.on = false; }
  actualizar(activo, speed = 0, acel = false, tipo = 'sedan') {
    if (!ctx) return;
    if (activo && !this.on) {
      this.o = ctx.createOscillator(); this.o2 = ctx.createOscillator(); this.g = ctx.createGain(); this.f = ctx.createBiquadFilter();
      this.o.type = 'sawtooth'; this.o2.type = 'square'; this.f.type = 'lowpass'; this.f.frequency.value = 600; this.g.gain.value = 0;
      this.o.connect(this.f); this.o2.connect(this.f); this.f.connect(this.g).connect(maestro); this.o.start(); this.o2.start(); this.on = true;
    }
    if (!activo && this.on) { const g = this.g, o = this.o, o2 = this.o2; g.gain.setTargetAtTime(0, ctx.currentTime, .05); setTimeout(() => { try { o.stop(); o2.stop(); } catch {} }, 300); this.on = false; return; }
    if (!this.on) return;
    const base = tipo === 'kart' ? 70 : tipo === 'camioneta' ? 38 : tipo === 'deportivo' ? 55 : 45;
    const v = Math.abs(speed), marcha = v % 12 / 12;
    const f = base + marcha * 60 + v * 1.6;
    this.o.frequency.setTargetAtTime(f, ctx.currentTime, .05); this.o2.frequency.setTargetAtTime(f * .5, ctx.currentTime, .05);
    this.f.frequency.setTargetAtTime(400 + v * 25 + (acel ? 500 : 0), ctx.currentTime, .05);
    this.g.gain.setTargetAtTime(.05 + (acel ? .05 : 0) + Math.min(.05, v * .002), ctx.currentTime, .05);
  }
}
// Sirena: suena mientras haya un patrullero cerca
export class Sirena {
  constructor() { this.on = false; }
  actualizar(dist) {
    if (!ctx) return;
    const activo = dist < 80;
    if (activo && !this.on) { this.o = ctx.createOscillator(); this.g = ctx.createGain(); this.o.type = 'triangle'; this.g.gain.value = 0; this.o.connect(this.g).connect(maestro); this.o.start(); this.on = true; }
    if (!activo && this.on) { const o = this.o; this.g.gain.setTargetAtTime(0, ctx.currentTime, .1); setTimeout(() => { try { o.stop(); } catch {} }, 500); this.on = false; return; }
    if (!this.on) return;
    const t = ctx.currentTime;
    this.o.frequency.setTargetAtTime(700 + Math.sin(t * 5) * 250, t, .02);
    this.g.gain.setTargetAtTime(.06 * atenuar(dist), t, .1);
  }
}
