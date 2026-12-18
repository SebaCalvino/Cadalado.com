// El robo del saco: sonidos hechos con el navegador (nada de archivos). Respeta el silencio de cadalado.
let ctx = null, motor = null;
const callado = () => { try { return localStorage.getItem('cadalado.audio') === 'silencio'; } catch { return false; } };

function contexto() {
  if (callado()) return null;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { return null; }
  return ctx;
}

function tono(f, d, v = 0.1, forma = 'sine', en = 0, hasta = null) {
  const c = contexto();
  if (!c) return;
  const t = c.currentTime + en;
  const o = c.createOscillator(), g = c.createGain();
  o.type = forma;
  o.frequency.setValueAtTime(f, t);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + d + 0.05);
}

function ruido(d, v = 0.2, f = 2000, en = 0) {
  const c = contexto();
  if (!c) return;
  const len = Math.floor(c.sampleRate * d);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const s = c.createBufferSource();
  s.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f;
  const g = c.createGain();
  g.gain.value = v;
  s.connect(bp).connect(g).connect(c.destination);
  s.start(c.currentTime + en);
}

// cascabel: dos campanitas agudas con un poco de sacudida
const cascabel = (en = 0, v = 0.05) => { tono(2350, 0.22, v, 'sine', en); tono(3120, 0.16, v * 0.7, 'sine', en + 0.012); ruido(0.05, 0.08, 6000, en); };

export const sonido = {
  encender() {
    const c = contexto();
    if (!c || motor) return;
    const osc = c.createOscillator(), filtro = c.createBiquadFilter(), gan = c.createGain();
    osc.type = 'sawtooth';
    filtro.type = 'lowpass';
    filtro.frequency.value = 520;
    gan.gain.value = 0;
    osc.connect(filtro).connect(gan).connect(c.destination);
    osc.start();
    motor = { osc, gan };
  },
  motor(v, prendido) {
    if (!motor || !ctx) return;
    motor.gan.gain.setTargetAtTime(prendido && !callado() ? 0.03 : 0, ctx.currentTime, 0.1);
    motor.osc.frequency.setTargetAtTime(48 + Math.abs(v) * 4.2, ctx.currentTime, 0.05);
  },
  // al agarrar un regalo: cascabeles que suben con la cantidad
  regalo(n) { const base = 1 + Math.min(n, 20) * 0.02; tono(880 * base, 0.12, 0.07, 'triangle'); tono(1320 * base, 0.18, 0.06, 'triangle', 0.07); cascabel(0.02); },
  cae() { tono(620, 0.18, 0.03, 'sine', 0, 320); },
  robo() { ruido(0.25, 0.25, 900); tono(300, 0.5, 0.06, 'square', 0.05, 140); },
  ehh() { tono(520, 0.12, 0.06, 'square'); tono(390, 0.25, 0.06, 'square', 0.12); },
  arranca() { for (let i = 0; i < 6; i++) cascabel(i * 0.09, 0.06); tono(523, 0.15, 0.08, 'triangle', 0.1); tono(784, 0.3, 0.08, 'triangle', 0.25); },
  turbo() { ruido(0.3, 0.3, 1800); for (let i = 0; i < 4; i++) tono(420 + i * 160, 0.09, 0.04, 'sawtooth', i * 0.04); },
  muro() { ruido(0.12, 0.35, 500); },
  zafa() { ruido(0.15, 0.4, 700); tono(200, 0.25, 0.08, 'square', 0, 110); },
  salto() { tono(300, 0.45, 0.08, 'triangle', 0, 900); ruido(0.3, 0.15, 3000); },
  atrapa() { ruido(0.18, 0.5, 400); tono(130, 0.2, 0.12, 'square'); },
  gana() { const n = [523, 659, 784, 1047, 784, 1047]; n.forEach((f, i) => tono(f, 0.22, 0.09, 'triangle', i * 0.13)); for (let i = 0; i < 10; i++) cascabel(0.2 + i * 0.08, 0.05); },
  pierde() { tono(392, 0.25, 0.08, 'triangle'); tono(330, 0.25, 0.08, 'triangle', 0.22); tono(262, 0.5, 0.08, 'triangle', 0.44); },
  aviso() { tono(990, 0.1, 0.06); },
  parar() { try { motor?.osc.stop(); } catch {} motor = null; },
};
