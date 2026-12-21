// El robo del saco: sonidos y música hechos con el navegador (nada de archivos). Respeta el silencio de
// cadalado y la opción de música del juego.
// La música es propia: una melodía con cascabeles, bajo y tambores que cambia con cada acto
// (I: alegre, II: en menor y con tambores, III: épica con colchón de acordes).
let ctx = null, motor = null, bus = null, busMusica = null;
const callado = () => { try { return localStorage.getItem('cadalado.audio') === 'silencio'; } catch { return false; } };

function contexto() {
  if (callado()) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      bus = ctx.createGain();
      bus.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      bus.connect(comp).connect(ctx.destination);
      busMusica = ctx.createGain();
      busMusica.gain.value = 0;
      busMusica.connect(bus);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { return null; }
  return ctx;
}

function tono(f, d, v = 0.1, forma = 'sine', en = 0, hasta = null, salida = null) {
  const c = contexto();
  if (!c) return;
  const t = (en > 1000 ? en : c.currentTime + en);
  const o = c.createOscillator(), g = c.createGain();
  o.type = forma;
  o.frequency.setValueAtTime(f, t);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(salida || bus);
  o.start(t);
  o.stop(t + d + 0.05);
}

let bufRuido = null;
function ruido(d, v = 0.2, f = 2000, en = 0, tipo = 'bandpass', salida = null, hasta = null) {
  const c = contexto();
  if (!c) return;
  bufRuido ??= (() => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; return b; })();
  const t = en > 1000 ? en : c.currentTime + en;
  const s = c.createBufferSource();
  s.buffer = bufRuido;
  const bp = c.createBiquadFilter();
  bp.type = tipo;
  bp.frequency.setValueAtTime(f, t);
  if (hasta) bp.frequency.exponentialRampToValueAtTime(hasta, t + d);
  const g = c.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(bp).connect(g).connect(salida || bus);
  s.start(t, Math.random());
  s.stop(t + d + 0.05);
}

// cascabel: dos campanitas agudas con un poco de sacudida
const cascabel = (en = 0, v = 0.05, salida = null) => { tono(2350, 0.22, v, 'sine', en, null, salida); tono(3120, 0.16, v * 0.7, 'sine', en + 0.012, null, salida); ruido(0.05, 0.08, 6000, en, 'bandpass', salida); };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- música
const _ = null;
// melodías de 32 corcheas (4 compases); bajos: la fundamental de cada compás
const TEMAS = [
  { mel: [74, _, 78, 81, 83, 81, 78, _, 76, _, 79, 83, 81, _, _, _, 74, 76, 78, 81, 86, 83, 81, 78, 79, 78, 76, 74, 76, _, _, _], bajo: [50, 55, 57, 50], tempo: 144, bombo: false, colchon: false, forma: 'triangle' },
  { mel: [74, _, 77, 81, 82, 81, 77, _, 76, _, 77, 79, 81, _, _, _, 74, 77, 79, 81, 84, 82, 81, 77, 79, 77, 76, 74, 73, _, _, _], bajo: [50, 46, 48, 45], tempo: 152, bombo: true, colchon: false, forma: 'square' },
  { mel: [78, _, 81, 86, 88, 86, 81, _, 79, _, 83, 86, 85, _, 81, _, 78, 81, 83, 86, 90, 88, 86, 83, 85, 83, 81, 78, 81, _, _, _], bajo: [50, 47, 43, 45], tempo: 160, bombo: true, colchon: true, forma: 'triangle' },
];
const ACORDES = [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]];
let musica = { prendida: false, tema: 0, paso: 0, proximo: 0, timer: null, quiere: true };

function programar() {
  const c = ctx;
  if (!c || !musica.prendida) return;
  const T = TEMAS[musica.tema];
  const corchea = 60 / T.tempo / 2;
  while (musica.proximo < c.currentTime + 0.25) {
    const i = musica.paso % 32, t = musica.proximo;
    const compas = Math.floor(i / 8);
    const n = T.mel[i];
    if (n) tono(hz(n), corchea * 1.7, 0.055, T.forma, t, null, busMusica);
    if (n && musica.tema === 2) tono(hz(n - 12), corchea * 1.7, 0.025, 'sawtooth', t, null, busMusica);
    // bajo en negras
    if (i % 2 === 0) tono(hz(T.bajo[compas] - 12 + (i % 4 === 2 ? 7 : 0)), corchea * 1.6, 0.09, 'sine', t, null, busMusica);
    // cascabeles en cada corchea (más fuerte en los tiempos)
    ruido(0.06, i % 2 ? 0.05 : 0.09, 7000, t, 'highpass', busMusica);
    if (i % 8 === 4) cascabel(t, 0.03, busMusica);
    if (T.bombo && i % 4 === 0) { tono(120, 0.18, 0.22, 'sine', t, 45, busMusica); }
    if (T.bombo && i % 8 === 4) ruido(0.14, 0.12, 1800, t, 'bandpass', busMusica);
    if (T.colchon && i % 8 === 0) for (const m of ACORDES[compas]) tono(hz(m), corchea * 7.5, 0.022, 'sawtooth', t, null, busMusica);
    musica.proximo += corchea;
    musica.paso++;
  }
}

export const sonido = {
  encender() {
    const c = contexto();
    if (!c || motor) return;
    const osc = c.createOscillator(), filtro = c.createBiquadFilter(), gan = c.createGain();
    osc.type = 'sawtooth';
    filtro.type = 'lowpass';
    filtro.frequency.value = 520;
    gan.gain.value = 0;
    osc.connect(filtro).connect(gan).connect(bus);
    osc.start();
    motor = { osc, gan };
  },
  motor(v, prendido) {
    if (!motor || !ctx) return;
    motor.gan.gain.setTargetAtTime(prendido && !callado() ? 0.025 : 0, ctx.currentTime, 0.1);
    motor.osc.frequency.setTargetAtTime(48 + Math.abs(v) * 4.2, ctx.currentTime, 0.05);
  },
  // música: tema 0, 1 o 2 (el acto). quiere: la opción del juego
  musica(tema, quiere = musica.quiere) {
    musica.quiere = quiere;
    const c = contexto();
    if (!c) return;
    if (!quiere) { this.callarMusica(); return; }
    if (tema !== musica.tema && musica.prendida) musica.paso = Math.ceil(musica.paso / 8) * 8; // cambia al principio de un compás
    musica.tema = tema;
    if (!musica.prendida) {
      musica.prendida = true;
      musica.paso = 0;
      musica.proximo = c.currentTime + 0.1;
      musica.timer = setInterval(programar, 60);
    }
    busMusica.gain.setTargetAtTime(0.55, c.currentTime, 0.4);
  },
  bajarMusica(v = 0.15) { if (ctx && busMusica) busMusica.gain.setTargetAtTime(musica.quiere ? v : 0, ctx.currentTime, 0.3); },
  subirMusica() { if (ctx && busMusica) busMusica.gain.setTargetAtTime(musica.quiere ? 0.55 : 0, ctx.currentTime, 0.3); },
  callarMusica() {
    musica.prendida = false;
    clearInterval(musica.timer);
    if (ctx && busMusica) busMusica.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  },
  pausa(si) { if (ctx) si ? ctx.suspend() : ctx.resume(); },

  // ------------------------------------------------------------ efectos
  regalo(n) { const base = 1 + Math.min(n, 30) * 0.015; tono(880 * base, 0.12, 0.07, 'triangle'); tono(1320 * base, 0.18, 0.06, 'triangle', 0.07); cascabel(0.02); },
  estrella(n = 0) { tono(1568 + (n % 5) * 120, 0.12, 0.05, 'sine'); tono(2093 + (n % 5) * 160, 0.16, 0.04, 'sine', 0.05); },
  polvoLleno() { [784, 988, 1175, 1568].forEach((f, i) => tono(f, 0.3, 0.06, 'triangle', i * 0.07)); for (let i = 0; i < 6; i++) cascabel(0.1 + i * 0.05, 0.05); },
  monton() { ruido(0.18, 0.3, 900, 0, 'lowpass'); tono(660, 0.1, 0.04, 'triangle', 0.05); },
  bola() { ruido(0.25, 0.25, 1400, 0, 'bandpass', null, 400); },
  bolaPega() { ruido(0.2, 0.45, 1200, 0, 'lowpass'); tono(260, 0.2, 0.08, 'square', 0, 120); },
  vuelo() { ruido(0.9, 0.3, 300, 0, 'bandpass', null, 3000); for (let i = 0; i < 12; i++) cascabel(i * 0.06, 0.06); [587, 740, 880, 1175].forEach((f, i) => tono(f, 0.5, 0.07, 'triangle', 0.1 + i * 0.08)); },
  cae() { tono(620, 0.18, 0.03, 'sine', 0, 320); },
  robo() { ruido(0.25, 0.25, 900); tono(300, 0.5, 0.06, 'square', 0.05, 140); },
  ehh() { tono(520, 0.12, 0.06, 'square'); tono(390, 0.25, 0.06, 'square', 0.12); },
  cuenta(ultimo = false) { tono(ultimo ? 1046 : 523, ultimo ? 0.5 : 0.18, 0.1, 'triangle'); if (ultimo) for (let i = 0; i < 6; i++) cascabel(i * 0.07, 0.06); },
  arranca() { for (let i = 0; i < 6; i++) cascabel(i * 0.09, 0.06); tono(523, 0.15, 0.08, 'triangle', 0.1); tono(784, 0.3, 0.08, 'triangle', 0.25); },
  turbo() { ruido(0.3, 0.3, 1800); for (let i = 0; i < 4; i++) tono(420 + i * 160, 0.09, 0.04, 'sawtooth', i * 0.04); },
  muro() { ruido(0.12, 0.35, 500); },
  golpe() { ruido(0.35, 0.5, 600, 0, 'lowpass'); tono(180, 0.35, 0.12, 'square', 0, 70); ruido(0.5, 0.18, 2400, 0.05, 'bandpass', null, 500); for (let i = 0; i < 4; i++) cascabel(0.08 + i * 0.05, 0.04); },
  contramano() { [0, 0.22].forEach((en) => { tono(740, 0.16, 0.07, 'square', en); tono(554, 0.16, 0.07, 'square', en + 0.11); }); },
  asoma(cerca = 1) { tono(82, 0.7, 0.09 * cerca, 'sawtooth', 0, 58); ruido(0.6, 0.12 * cerca, 420, 0, 'bandpass', null, 160); },
  gigantePega() { ruido(0.3, 0.5, 1500, 0, 'lowpass'); tono(140, 0.5, 0.12, 'sawtooth', 0.05, 70); tono(2200, 0.15, 0.04, 'triangle', 0, 900); },
  carbon() { ruido(0.2, 0.4, 300, 0, 'lowpass'); },
  trampa() { tono(220, 0.35, 0.1, 'square', 0, 880); ruido(0.5, 0.4, 2500, 0.05, 'bandpass', null, 300); },
  tira() { ruido(0.3, 0.2, 800, 0, 'bandpass', null, 300); tono(700, 0.15, 0.04, 'square', 0, 400); },
  alza() { tono(55, 0.9, 0.12, 'sawtooth', 0, 90); ruido(0.9, 0.15, 200, 0, 'lowpass'); },
  rugido() { tono(70, 1.3, 0.14, 'sawtooth', 0, 45); tono(105, 1.2, 0.08, 'square', 0.05, 60); ruido(1.3, 0.3, 500, 0, 'bandpass', null, 150); },
  pisoton(cerca = 1) { tono(60, 0.5, 0.25 * cerca, 'sine', 0, 30); ruido(0.4, 0.35 * cerca, 250, 0, 'lowpass'); },
  hielo() { ruido(0.5, 0.45, 3500, 0, 'highpass'); tono(1800, 0.2, 0.04, 'triangle', 0, 900); tono(60, 0.45, 0.25, 'sine', 0, 30); },
  zafa() { ruido(0.15, 0.4, 700); tono(200, 0.25, 0.08, 'square', 0, 110); },
  acto() { tono(98, 1.6, 0.16, 'sine'); tono(147, 1.6, 0.1, 'triangle'); tono(196, 1.4, 0.08, 'triangle', 0.05); for (let i = 0; i < 8; i++) cascabel(0.3 + i * 0.07, 0.05); },
  salto() { tono(300, 0.45, 0.08, 'triangle', 0, 900); ruido(0.3, 0.15, 3000); },
  atrapa() { ruido(0.18, 0.5, 400); tono(130, 0.2, 0.12, 'square'); },
  fuegos() { ruido(0.6, 0.35, 1200, 0, 'bandpass', null, 200); tono(900, 0.4, 0.03, 'sine', 0, 300); },
  gana() { const n = [523, 659, 784, 1047, 784, 1047, 1319]; n.forEach((f, i) => tono(f, 0.26, 0.09, 'triangle', i * 0.13)); for (let i = 0; i < 14; i++) cascabel(0.2 + i * 0.07, 0.05); },
  pierde() { tono(392, 0.25, 0.08, 'triangle'); tono(330, 0.25, 0.08, 'triangle', 0.22); tono(262, 0.6, 0.08, 'triangle', 0.44); tono(196, 0.9, 0.06, 'sine', 0.7); },
  puerta() { tono(70, .7, .08, 'sawtooth', 0, 52); ruido(.7, .14, 420, 0, 'lowpass'); },
  portazo() { tono(55, .9, .3, 'sine', 0, 28); ruido(.45, .5, 600, 0, 'lowpass'); ruido(.8, .12, 3000, .05, 'highpass'); for (let i = 0; i < 5; i++) cascabel(.1 + i * .06, .04); },
  parar() { try { motor?.osc.stop(); } catch {} motor = null; this.callarMusica(); },
};
