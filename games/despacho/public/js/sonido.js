// Sonidos de El escape de Jeffrey, sintetizados en el momento (no hay archivos de audio).
let ctx = null, maestro = null, zumbido = null, zumbidoLuz = null;
const silencio = () => { try { return localStorage.getItem('cadalado.audio') === 'silencio'; } catch { return false; } };
export function iniciar() {
  if (ctx) { ctx.resume?.(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  maestro = ctx.createGain(); maestro.gain.value = silencio() ? 0 : 0.8; maestro.connect(ctx.destination);
}
export const activo = () => !!ctx;
function ruido(seg = 1) {
  const b = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * seg)), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; return s;
}
function env(g, t, a, pico, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
const panear = (nodo, p) => { if (!ctx.createStereoPanner) return nodo; const s = ctx.createStereoPanner(); s.pan.value = p; nodo.connect(s); return s; };

// zumbido de fondo del despacho (y el ventilador)
export function ambiente(on) {
  if (!ctx) return;
  if (on && !zumbido) {
    const o = ctx.createOscillator(); o.frequency.value = 58; o.type = 'sine';
    const n = ruido(2); n.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.05; const g2 = ctx.createGain(); g2.gain.value = 0.035;
    o.connect(g).connect(maestro); n.connect(f).connect(g2).connect(maestro); o.start(); n.start();
    zumbido = { o, n, g, g2 };
  } else if (!on && zumbido) { try { zumbido.o.stop(); zumbido.n.stop(); } catch {} zumbido = null; }
}
// el chisporroteo del tubo de luz mientras está prendida
export function luz(on) {
  if (!ctx) return;
  if (on && !zumbidoLuz) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 118;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = 0.03; o.connect(f).connect(g).connect(maestro); o.start(); zumbidoLuz = o;
  } else if (!on && zumbidoLuz) { try { zumbidoLuz.stop(); } catch {} zumbidoLuz = null; }
}
export function puerta(lado = 0) {
  if (!ctx) return; const t = ctx.currentTime;
  const n = ruido(0.4), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; const g = ctx.createGain(); env(g, t, 0.005, 0.6, 0.35);
  panear(n.connect(f).connect(g), lado).connect(maestro); n.start(t);
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2); const g2 = ctx.createGain(); env(g2, t, 0.005, 0.5, 0.25); o.connect(g2).connect(maestro); o.start(t); o.stop(t + 0.3);
}
export function blip(subir = true) {
  if (!ctx) return; const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(subir ? 600 : 900, t); o.frequency.exponentialRampToValueAtTime(subir ? 1200 : 400, t + 0.08);
  const g = ctx.createGain(); env(g, t, 0.005, 0.06, 0.08); o.connect(g).connect(maestro); o.start(t); o.stop(t + 0.12);
}
export function estatica(seg = 0.25, fuerza = 0.12) {
  if (!ctx) return; const t = ctx.currentTime; const n = ruido(seg); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
  const g = ctx.createGain(); env(g, t, 0.01, fuerza, seg); n.connect(f).connect(g).connect(maestro); n.start(t);
}
export function pasos(lado = 0, n = 4) {
  if (!ctx) return; const t0 = ctx.currentTime;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.42 + Math.random() * 0.05; const r = ruido(0.12); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300 + Math.random() * 120;
    const g = ctx.createGain(); env(g, t, 0.004, 0.35, 0.1); panear(r.connect(f).connect(g), lado).connect(maestro); r.start(t);
  }
}
export function ollas() {
  if (!ctx) return; const t0 = ctx.currentTime;
  for (let i = 0; i < 5; i++) { const t = t0 + i * 0.28 + Math.random() * 0.1; for (const fr of [523, 1180, 1870]) { const o = ctx.createOscillator(); o.frequency.value = fr * (0.95 + Math.random() * 0.1); const g = ctx.createGain(); env(g, t, 0.002, 0.05, 0.35); o.connect(g).connect(maestro); o.start(t); o.stop(t + 0.4); } }
}
// la risa de Asman: tres "ja" graves que bajan
export function risa(lado = 0.3) {
  if (!ctx) return; const t0 = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const t = t0 + i * 0.26; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150 - i * 14, t); o.frequency.linearRampToValueAtTime(120 - i * 14, t + 0.18);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 4; const g = ctx.createGain(); env(g, t, 0.02, 0.22, 0.16);
    panear(o.connect(f).connect(g), lado).connect(maestro); o.start(t); o.stop(t + 0.22);
  }
}
export function golpes(n = 3) {
  if (!ctx) return; const t0 = ctx.currentTime;
  for (let i = 0; i < n; i++) { const t = t0 + i * 0.22; const r = ruido(0.2); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = ctx.createGain(); env(g, t, 0.003, 0.9, 0.18); panear(r.connect(f).connect(g), -0.8).connect(maestro); r.start(t); }
}
export function susto() {
  if (!ctx) return; const t = ctx.currentTime;
  const n = ruido(1.4); const g = ctx.createGain(); env(g, t, 0.01, 0.9, 1.3); n.connect(g).connect(maestro); n.start(t);
  for (const [a, b] of [[420, 1300], [610, 1700], [300, 900]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + 0.5); o.frequency.exponentialRampToValueAtTime(a * 0.7, t + 1.2); const g2 = ctx.createGain(); env(g2, t, 0.01, 0.35, 1.2); o.connect(g2).connect(maestro); o.start(t); o.stop(t + 1.3); }
}
export function campana() {
  if (!ctx) return; const t0 = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => { const t = t0 + i * 0.32; for (const k of [1, 2.01, 3.02]) { const o = ctx.createOscillator(); o.frequency.value = f * k; const g = ctx.createGain(); env(g, t, 0.005, 0.18 / k, 1.6); o.connect(g).connect(maestro); o.start(t); o.stop(t + 1.8); } });
}
export function apagon() {
  if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.2);
  const g = ctx.createGain(); env(g, t, 0.01, 0.3, 1.2); o.connect(g).connect(maestro); o.start(t); o.stop(t + 1.3);
}
// la melodía del timbre del colegio, desafinada (suena cuando Asman te encuentra a oscuras)
let cajita = null;
export function melodia(on) {
  if (!ctx) return;
  if (!on) { cajita?.forEach((o) => { try { o.stop(); } catch {} }); cajita = null; return; }
  const notas = [392, 330, 392, 440, 392, 330, 294, 330, 349, 392, 349, 330, 294, 262];
  const t0 = ctx.currentTime; cajita = [];
  for (let vuelta = 0; vuelta < 4; vuelta++) notas.forEach((f, i) => { const t = t0 + (vuelta * notas.length + i) * 0.34; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.02); const g = ctx.createGain(); env(g, t, 0.01, 0.12, 0.3); o.connect(g).connect(maestro); o.start(t); o.stop(t + 0.34); cajita.push(o); });
}
export function cortarTodo() { ambiente(false); luz(false); melodia(false); }
