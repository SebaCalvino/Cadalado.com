// La música de Stanca Dash: cada nivel tiene su canción, armada en el momento con sintetizadores (Web Audio) a partir
// de una semilla, una escala y un estilo. No hay archivos de audio. Va sincronizada con el nivel: si arrancás desde
// un punto de práctica, la canción arranca desde el mismo compás.

const ESCALAS = {
  mayor: [0, 2, 4, 5, 7, 9, 11],
  menor: [0, 2, 3, 5, 7, 8, 10],
  dorica: [0, 2, 3, 5, 7, 9, 10],
  frigia: [0, 1, 3, 5, 7, 8, 10],
};
// progresiones (grados de la escala) por estilo
const PROGRESIONES = {
  pop: [[0, 4, 5, 3], [0, 5, 3, 4]],
  electro: [[0, 5, 2, 6], [0, 3, 4, 4]],
  house: [[0, 3, 6, 4], [1, 4, 0, 5]],
  drum: [[0, 6, 5, 4], [0, 1, 5, 6]],
  menu: [[0, 5, 3, 4]],
};

function azar(semilla) {
  let s = semilla >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const frecuencia = (midi) => 440 * 2 ** ((midi - 69) / 12);

// La partitura: qué suena en cada semicorchea (16 por compás), calculada una vez por canción.
export function partitura({ tono = 0, escala = 'menor', semilla = 1, estilo = 'pop' }, bpm) {
  const r = azar(semilla), sc = ESCALAS[escala] || ESCALAS.menor;
  const progs = PROGRESIONES[estilo] || PROGRESIONES.pop;
  const prog = progs[Math.floor(r() * progs.length)];
  const base = 45 + tono; // la del bajo
  const nota = (grado, octava = 0) => base + 12 * octava + sc[((grado % 7) + 7) % 7] + 12 * Math.floor(grado / 7);
  // melodía de 2 compases que se repite con variaciones: notas del acorde y de paso
  const melodia = Array.from({ length: 32 }, (_, i) => {
    if (estilo === 'menu' ? i % 4 : r() < (i % 4 === 0 ? 0.1 : i % 2 ? 0.55 : 0.3)) return null;
    return [0, 2, 4, 2, 4, 7, 5, 9][Math.floor(r() * 8)];
  });
  const bajoRitmo = {
    pop: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    electro: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
    house: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    drum: [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
    menu: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  }[estilo];
  return { bpm, prog, nota, melodia, bajoRitmo, estilo, semi: 60 / bpm / 4 };
}

// qué toca cada instrumento en la semicorchea `i` (una lista de eventos)
export function eventos(par, i) {
  const compas = Math.floor(i / 16), s = i % 16, frase = compas % 24;
  const acorde = par.prog[compas % par.prog.length];
  const intro = frase < 2, corte = frase >= 14 && frase < 16, fuerte = frase >= 16;
  const ev = [];
  const menu = par.estilo === 'menu';
  // batería
  const drum = par.estilo === 'drum';
  if (!corte && !menu) {
    if (drum ? s === 0 || s === 10 : s % 4 === 0) ev.push(['bombo']);
    if (!intro && (drum ? s === 4 || s === 12 : s === 4 || s === 12)) ev.push(['caja']);
    if (!intro && (drum ? s % 2 === 0 : s % 4 === 2)) ev.push(['hat', s % 4 === 2 ? 1 : 0.5]);
    if (fuerte && s === 15 && compas % 4 === 3) ev.push(['caja', 0.6]);
  }
  if (menu && s % 8 === 0) ev.push(['bombo', 0.35]);
  // bajo
  if (!intro && par.bajoRitmo[s]) ev.push(['bajo', par.nota(acorde, 0), s % 8 === 0 ? 1 : 0.8]);
  // colchón: el acorde al principio de cada compás
  if (s === 0) ev.push(['colchon', [par.nota(acorde, 1), par.nota(acorde + 2, 1), par.nota(acorde + 4, 1)], par.semi * 16]);
  // melodía
  const m = par.melodia[(compas % 2) * 16 + s];
  if (m != null && (!intro || menu) && !corte) ev.push(['lider', par.nota(acorde + m, fuerte ? 3 : 2), fuerte ? 1 : 0.8]);
  // arpegio en el corte (sube la tensión antes de lo fuerte)
  if (corte && s % 2 === 0) ev.push(['lider', par.nota(acorde + [0, 2, 4, 7][(s / 2) % 4], 2 + (frase === 15 ? 1 : 0)), 0.6]);
  return ev;
}

export class Musica {
  constructor() {
    this.ctx = null; this.par = null; this.reloj = 0; this.vol = 0.7; this.volFx = 0.8; this.prendida = true;
  }
  asegurar() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 4;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.vol;
      this.fx = this.ctx.createGain();
      this.fx.gain.value = this.volFx;
      this.comp.connect(this.master); this.master.connect(this.ctx.destination);
      this.fx.connect(this.ctx.destination);
      // ruido blanco para la batería
      const n = this.ctx.sampleRate;
      this.ruido = this.ctx.createBuffer(1, n, n);
      const d = this.ruido.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  volumen(musica, efectos) {
    this.vol = musica; this.volFx = efectos;
    if (this.master) this.master.gain.value = musica;
    if (this.fx) this.fx.gain.value = efectos;
  }
  // arranca la canción desde `desde` segundos
  tocar(cancion, bpm, desde = 0) {
    if (!this.asegurar()) return;
    this.parar();
    this.par = partitura(cancion, bpm);
    this.inicio = this.ctx.currentTime + 0.05 - desde;
    this.siguiente = Math.max(0, Math.ceil(desde / this.par.semi));
    this.timer = setInterval(() => this.programar(), 25);
    this.programar();
  }
  parar() {
    clearInterval(this.timer); this.timer = null;
    for (const n of this.sonando || []) try { n.stop(); } catch {}
    this.sonando = [];
  }
  // segundos de canción (para los pulsos de la pantalla)
  tiempo() { return this.ctx && this.par ? this.ctx.currentTime - this.inicio : 0; }
  pulso() {
    if (!this.par) return 0;
    const beat = this.tiempo() / (this.par.semi * 4);
    return beat < 0 ? 0 : Math.max(0, 1 - (beat % 1) * 3);
  }
  programar() {
    const ctx = this.ctx, hasta = ctx.currentTime + 0.12;
    while (this.inicio + this.siguiente * this.par.semi < hasta) {
      const t = this.inicio + this.siguiente * this.par.semi;
      if (t >= ctx.currentTime - 0.01) for (const e of eventos(this.par, this.siguiente)) this[e[0]](t, ...e.slice(1));
      this.siguiente++;
    }
    this.sonando = this.sonando.filter((n) => n._fin > ctx.currentTime);
  }
  nodo(n, fin) { n._fin = fin; this.sonando.push(n); return n; }
  env(t, ataque, dur, pico, salida = this.comp) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(salida);
    return g;
  }
  osc(tipo, f, t, dur, destino) {
    const o = this.ctx.createOscillator();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    o.connect(destino); o.start(t); o.stop(t + dur + 0.02);
    return this.nodo(o, t + dur + 0.05);
  }
  bombo(t, v = 1) {
    const g = this.env(t, 0.002, 0.32, 0.9 * v);
    const o = this.osc('sine', 150, t, 0.32, g);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  }
  ruidoEn(t, dur, filtro, f, pico) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.ruido;
    const fl = this.ctx.createBiquadFilter();
    fl.type = filtro; fl.frequency.value = f;
    const g = this.env(t, 0.001, dur, pico);
    s.connect(fl); fl.connect(g);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    this.nodo(s, t + dur + 0.05);
  }
  caja(t, v = 1) {
    this.ruidoEn(t, 0.18, 'bandpass', 1900, 0.45 * v);
    const g = this.env(t, 0.001, 0.1, 0.25 * v);
    this.osc('triangle', 190, t, 0.1, g);
  }
  hat(t, v = 1) { this.ruidoEn(t, 0.05, 'highpass', 7500, 0.16 * v); }
  bajo(t, midi, v = 1) {
    const dur = this.par.semi * 1.8;
    const fl = this.ctx.createBiquadFilter();
    fl.type = 'lowpass'; fl.Q.value = 6;
    fl.frequency.setValueAtTime(1400, t); fl.frequency.exponentialRampToValueAtTime(260, t + dur);
    const g = this.env(t, 0.004, dur, 0.34 * v);
    fl.connect(g);
    this.osc('sawtooth', frecuencia(midi), t, dur, fl);
    this.osc('square', frecuencia(midi - 12), t, dur, fl);
  }
  colchon(t, notas, dur) {
    const fl = this.ctx.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = 1500;
    const g = this.env(t, 0.25, dur, 0.07);
    fl.connect(g);
    for (const n of notas) for (const d of [-6, 6]) { const o = this.osc('sawtooth', frecuencia(n), t, dur, fl); o.detune.value = d; }
  }
  lider(t, midi, v = 1) {
    const dur = this.par.semi * 1.5;
    const g = this.env(t, 0.005, dur, 0.11 * v);
    this.osc('square', frecuencia(midi), t, dur, g);
    const g2 = this.env(t, 0.005, dur, 0.05 * v);
    const o = this.osc('sawtooth', frecuencia(midi + 12), t, dur, g2); o.detune.value = 7;
  }
  // ------------------------------------------------ efectos (no dependen de la canción)
  efecto(nombre) {
    const ctx = this.asegurar();
    if (!ctx || !this.prendida) return;
    const t = ctx.currentTime;
    const env = (a, d, p) => this.env(t, a, d, p, this.fx);
    if (nombre === 'muerte') {
      const s = ctx.createBufferSource(); s.buffer = this.ruido;
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass';
      fl.frequency.setValueAtTime(3000, t); fl.frequency.exponentialRampToValueAtTime(120, t + 0.5);
      const g = env(0.002, 0.55, 0.9); s.connect(fl); fl.connect(g); s.start(t); s.stop(t + 0.6);
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
      const g2 = env(0.002, 0.4, 0.2); o.connect(g2); o.start(t); o.stop(t + 0.45);
    } else if (nombre === 'moneda') {
      [0, 0.07].forEach((d, i) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = [988, 1319][i]; const g = this.env(t + d, 0.002, 0.18, 0.18, this.fx); o.connect(g); o.start(t + d); o.stop(t + d + 0.2); });
    } else if (nombre === 'bandera') {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.12);
      const g = env(0.002, 0.2, 0.25); o.connect(g); o.start(t); o.stop(t + 0.22);
    } else if (nombre === 'click') {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.06);
      const g = env(0.001, 0.07, 0.25); o.connect(g); o.start(t); o.stop(t + 0.08);
    } else if (nombre === 'gano') {
      [0, 4, 7, 12, 16].forEach((n, i) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = frecuencia(72 + n); const g = this.env(t + i * 0.09, 0.003, 0.5, 0.14, this.fx); o.connect(g); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.52); });
    }
  }
}
