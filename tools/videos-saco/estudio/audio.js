// Música y efectos sintetizados para los videos (villancicos de dominio público), renderizados offline.
// window.__audio({ dur, tema, bpm, sfx: [{ t, tipo, v }] }) → WAV en base64.
const SR = 44100;
const TEMAS = {
  // [nota MIDI, pulsos] (0 = silencio). Acordes: uno por compás, [bajo, ...notas].
  jingle: { bpm: 152, compas: 4, mel: [[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2],[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1],[65,1],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]],
    acordes: [[36,[60,64,67]],[36,[60,64,67]],[36,[60,64,67]],[36,[60,64,67]],[41,[60,65,69]],[36,[60,64,67]],[38,[62,66,69]],[43,[62,67,71]],[36,[60,64,67]],[36,[60,64,67]],[36,[60,64,67]],[36,[60,64,67]],[41,[60,65,69]],[36,[60,64,67]],[43,[62,65,67]],[36,[60,64,67]]] },
  deck: { bpm: 132, compas: 4, mel: [[67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5],[60,1],[59,1],[60,2],[67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5],[60,1],[59,1],[60,2],[62,1.5],[64,.5],[65,1],[62,1],[64,1.5],[65,.5],[67,1],[62,1],[64,.5],[66,.5],[67,1],[69,.5],[71,.5],[72,1],[71,1],[69,1],[67,2]],
    acordes: [[36,[60,64,67]],[36,[60,64,67]],[41,[60,65,69]],[43,[62,67,71]],[36,[60,64,67]],[36,[60,64,67]],[41,[60,65,69]],[43,[62,67,71]],[43,[62,67,71]],[36,[60,64,67]],[40,[64,67,71]],[43,[62,67,71]]] },
  godrest: { bpm: 120, compas: 4, menor: true, mel: [[64,1],[64,1],[71,1],[71,1],[69,1],[67,1],[66,1],[64,1],[62,1],[64,1],[66,1],[67,1],[69,1],[71,3],[64,1],[64,1],[71,1],[71,1],[69,1],[67,1],[66,1],[64,1],[62,1],[64,1],[66,1],[67,1],[69,1],[71,3]],
    acordes: [[40,[64,67,71]],[36,[60,64,67]],[38,[62,66,69]],[35,[59,63,66]],[40,[64,67,71]],[36,[60,64,67]],[38,[62,66,69]],[35,[59,63,66]]] },
  wewish: { bpm: 168, compas: 3, mel: [[62,1],[67,1],[67,.5],[69,.5],[67,.5],[66,.5],[64,1],[64,1],[64,1],[69,1],[69,.5],[71,.5],[69,.5],[67,.5],[66,1],[62,1],[62,1],[71,1],[71,.5],[72,.5],[71,.5],[69,.5],[67,1],[64,1],[62,.5],[62,.5],[64,1],[69,1],[66,1],[67,2]],
    acordes: [[43,[62,67,71]],[43,[62,67,71]],[40,[64,67,71]],[45,[64,69,72]],[38,[62,66,69]],[47,[62,66,71]],[36,[60,64,67]],[38,[62,66,69]],[43,[62,67,71]],[43,[62,67,71]]] },
};

window.__audio = async (o) => {
  const dur = o.dur + 0.6;
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * dur), SR);
  let semilla = 17; const rnd = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2;
  const master = ctx.createGain(); master.gain.value = 0.85; comp.connect(master); master.connect(ctx.destination);
  // fundido de salida
  master.gain.setValueAtTime(0.85, Math.max(0, o.dur - 0.8)); master.gain.linearRampToValueAtTime(0.0001, o.dur + 0.3);
  const imp = (sec, dec) => { const n = SR * sec, b = ctx.createBuffer(2, n, SR); for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, dec); } return b; };
  const rev = ctx.createConvolver(); rev.buffer = imp(2.6, 3); const revG = ctx.createGain(); revG.gain.value = 0.4; rev.connect(revG); revG.connect(comp);
  const ruido = ctx.createBuffer(1, SR * 3, SR); { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // bus de música con "ducking" cuando suenan los golpes
  const musica = ctx.createGain(); musica.gain.value = o.volMusica ?? 0.8; musica.connect(comp);
  const sal = (n, bus = musica, mojado = 0.2, pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); p.connect(bus); if (mojado) { const w = ctx.createGain(); w.gain.value = mojado; p.connect(w); w.connect(rev); } };
  const env = (g, t, a, pico, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const fr = (t, d) => { const s = ctx.createBufferSource(); s.buffer = ruido; s.start(t, rnd() * 1.5); s.stop(t + d); return s; };
  const osc = (tipo, f, t, d) => { const x = ctx.createOscillator(); x.type = tipo; x.frequency.value = f; x.start(t); x.stop(t + d + 0.05); return x; };
  // instrumentos
  const campana = (t, m, v = 1, pan = 0) => { for (const [r, a, d] of [[1, 1, 1.4], [2.76, 0.4, 0.6], [5.4, 0.2, 0.3], [8.93, 0.1, 0.18]]) { const x = osc('sine', hz(m) * r, t, d), g = ctx.createGain(); env(g, t, 0.002, v * 0.1 * a, d); x.connect(g); sal(g, musica, 0.35, pan); } };
  const pluck = (t, m, v = 1, pan = 0) => { for (const det of [-7, 7]) { const x = osc('sawtooth', hz(m), t, 0.4), f = ctx.createBiquadFilter(), g = ctx.createGain(); x.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.3); env(g, t, 0.003, v * 0.05, 0.35); x.connect(f); f.connect(g); sal(g, musica, 0.25, pan + det / 30); } };
  const lead = (t, m, d, v = 1) => { for (const det of [-9, 0, 9]) { const x = osc('square', hz(m), t, d), f = ctx.createBiquadFilter(), g = ctx.createGain(); x.detune.value = det; f.type = 'lowpass'; f.frequency.value = 2600; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.028, t + 0.01); g.gain.setValueAtTime(v * 0.024, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d); x.connect(f); f.connect(g); sal(g, musica, 0.3, det / 25); } };
  const bajo = (t, m, d, v = 1) => { const x = osc('sawtooth', hz(m), t, d), s = osc('sine', hz(m), t, d), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(200, t + d); env(g, t, 0.006, v * 0.16, d); x.connect(f); s.connect(f); f.connect(g); sal(g, musica, 0.02); };
  const colchon = (t, d, notas, v = 1) => { for (const m of notas) for (const det of [-10, 10]) { const x = osc('sawtooth', hz(m), t, d + 0.3), f = ctx.createBiquadFilter(), g = ctx.createGain(); x.detune.value = det; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.011, t + 0.08); g.gain.setValueAtTime(v * 0.011, t + d - 0.05); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.25); x.connect(f); f.connect(g); sal(g, musica, 0.4, det / 30); } };
  const bombo = (t, v = 1) => { const x = osc('sine', 150, t, 0.4), g = ctx.createGain(); x.frequency.setValueAtTime(150, t); x.frequency.exponentialRampToValueAtTime(42, t + 0.12); env(g, t, 0.002, v * 0.5, 0.35); x.connect(g); sal(g, musica, 0.03); };
  const caja = (t, v = 1) => { const n = fr(t, 0.25), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 2000; f.Q.value = 0.7; env(g, t, 0.001, v * 0.38, 0.18); n.connect(f); f.connect(g); sal(g, musica, 0.3); const x = osc('triangle', 210, t, 0.1), go = ctx.createGain(); env(go, t, 0.001, v * 0.15, 0.08); x.connect(go); sal(go, musica, 0.1); };
  const hat = (t, v = 1, d = 0.04) => { const n = fr(t, d + 0.03), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 8000; env(g, t, 0.001, v * 0.18, d); n.connect(f); f.connect(g); sal(g, musica, 0.05, 0.2); };
  const cascabel = (t, v = 1) => { for (let k = 0; k < 3; k++) { const x = osc('sine', 3200 + rnd() * 1800, t + k * 0.012, 0.12), g = ctx.createGain(); env(g, t + k * 0.012, 0.001, v * 0.035, 0.1); x.connect(g); sal(g, musica, 0.2, rnd() - 0.5); } };

  // ---- la música
  const T = TEMAS[o.tema || 'jingle'];
  const bpm = o.bpm || T.bpm, B = 60 / bpm, compas = T.compas;
  const largoMel = T.mel.reduce((a, [, d]) => a + d, 0);
  const desde = o.desde || 0; // pulsos que se saltean (para empezar en el estribillo)
  const intro = o.intro ?? 0; // segundos sin batería al principio
  // melodía en loop
  for (let vuelta = 0, base = -desde * B; base < dur; vuelta++, base += largoMel * B) {
    let p = 0;
    for (const [m, d] of T.mel) {
      const t = base + p * B; p += d;
      if (t < 0 || t > dur || !m) continue;
      campana(t, m + 12, 0.9); lead(t, m, d * B * 0.9, 0.9);
      if (vuelta % 2) pluck(t, m + 24, 0.5, 0.3);
    }
  }
  // armonía, bajo y batería por compás
  const nCompases = Math.ceil((dur + desde * B) / (compas * B)) + 1;
  for (let c = 0; c < nCompases; c++) {
    const t0 = c * compas * B - desde * B;
    const [b, notas] = T.acordes[c % T.acordes.length];
    if (t0 + compas * B < 0 || t0 > dur) continue;
    colchon(Math.max(0, t0), compas * B, notas, 1);
    for (let k = 0; k < compas; k++) {
      const t = t0 + k * B; if (t < 0) continue;
      const pleno = t >= intro;
      bajo(t, b + (k % 2 ? 12 : 0), B * 0.9, pleno ? 1 : 0.5);
      if (pleno) {
        if (compas === 3) { if (k === 0) bombo(t); else caja(t, 0.7); }
        else { if (k % 2 === 0) bombo(t); else caja(t); if (k === 3 && c % 2) bombo(t + B / 2, 0.6); }
        hat(t + B / 2, 0.9); hat(t, 0.5); cascabel(t + B / 2, 0.8);
      } else cascabel(t, 0.6);
      for (const n of notas) if (pleno && k % 2 === 1) pluck(t + B / 2, n + 12, 0.35, -0.3);
    }
  }
  // ---- efectos (bus aparte, sin la reverb larga de la música)
  const fx = ctx.createGain(); fx.gain.value = 1; fx.connect(comp);
  const agachar = (t, cuanto = 0.35, d = 0.5) => { musica.gain.setValueAtTime(musica.gain.value, t); musica.gain.linearRampToValueAtTime((o.volMusica ?? 0.8) * cuanto, t + 0.02); musica.gain.linearRampToValueAtTime(o.volMusica ?? 0.8, t + d); };
  const SFX = {
    boom: (t, v = 1) => { const x = osc('sine', 110, t, 1.6), g = ctx.createGain(); x.frequency.setValueAtTime(110, t); x.frequency.exponentialRampToValueAtTime(32, t + 1.2); env(g, t, 0.004, v * 0.6, 1.5); x.connect(g); sal(g, fx, 0.3); const n = fr(t, 0.8), f = ctx.createBiquadFilter(), gn = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(90, t + 0.6); env(gn, t, 0.002, v * 0.5, 0.7); n.connect(f); f.connect(gn); sal(gn, fx, 0.5); agachar(t, 0.3, 0.8); },
    whoosh: (t, v = 1) => { const n = fr(t - 0.22, 0.5), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 1.3; f.frequency.setValueAtTime(400, t - 0.22); f.frequency.exponentialRampToValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.25); g.gain.setValueAtTime(0.0001, t - 0.22); g.gain.exponentialRampToValueAtTime(v * 0.45, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); n.connect(f); f.connect(g); sal(g, fx, 0.2); },
    riser: (t, v = 1, d = 1.2) => { const n = fr(t - d, d), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 2.5; f.frequency.setValueAtTime(300, t - d); f.frequency.exponentialRampToValueAtTime(8000, t); g.gain.setValueAtTime(0.0001, t - d); g.gain.exponentialRampToValueAtTime(v * 0.35, t - 0.02); g.gain.linearRampToValueAtTime(0.0001, t); n.connect(f); f.connect(g); sal(g, fx, 0.3); const x = osc('sawtooth', 120, t - d, d), fo = ctx.createBiquadFilter(), go = ctx.createGain(); x.frequency.setValueAtTime(120, t - d); x.frequency.exponentialRampToValueAtTime(960, t); fo.type = 'lowpass'; fo.frequency.value = 3000; go.gain.setValueAtTime(0.0001, t - d); go.gain.exponentialRampToValueAtTime(v * 0.05, t - 0.02); go.gain.linearRampToValueAtTime(0.0001, t); x.connect(fo); fo.connect(go); sal(go, fx, 0.3); },
    pop: (t, v = 1) => { const x = osc('sine', 900, t, 0.15), g = ctx.createGain(); x.frequency.setValueAtTime(500, t); x.frequency.exponentialRampToValueAtTime(1400, t + 0.06); env(g, t, 0.002, v * 0.25, 0.12); x.connect(g); sal(g, fx, 0.15); },
    ding: (t, v = 1) => { for (const [f, k] of [[1568, 0], [2093, 0.07]]) { const x = osc('triangle', f, t + k, 0.4), g = ctx.createGain(); env(g, t + k, 0.002, v * 0.16, 0.35); x.connect(g); sal(g, fx, 0.3); } },
    golpe: (t, v = 1) => { SFX.boom(t, v * 0.7); const n = fr(t, 0.3), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 2500; env(g, t, 0.001, v * 0.5, 0.25); n.connect(f); f.connect(g); sal(g, fx, 0.2); },
    hielo: (t, v = 1) => { const n = fr(t, 0.6), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 3000; env(g, t, 0.002, v * 0.4, 0.5); n.connect(f); f.connect(g); sal(g, fx, 0.4); SFX.boom(t, v * 0.6); },
    portazo: (t, v = 1) => { SFX.boom(t, v); const n = fr(t, 0.4), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 700; env(g, t, 0.001, v * 0.7, 0.4); n.connect(f); f.connect(g); sal(g, fx, 0.6); },
    cascabeles: (t, v = 1) => { for (let i = 0; i < 10; i++) cascabel(t + i * 0.05, v * 1.4); },
    risa: (t, v = 1) => { for (let i = 0; i < 3; i++) { const x = osc('triangle', 240 - i * 25, t + i * 0.2, 0.18), g = ctx.createGain(); x.frequency.setValueAtTime(260 - i * 25, t + i * 0.2); x.frequency.exponentialRampToValueAtTime(180 - i * 25, t + i * 0.2 + 0.16); env(g, t + i * 0.2, 0.01, v * 0.12, 0.16); x.connect(g); sal(g, fx, 0.3); } },
    corte: (t) => agachar(t, 0.0001, 0.9),
  };
  for (const s of o.sfx || []) SFX[s.tipo]?.(s.t, s.v ?? 1, s.d);
  const buf = await ctx.startRendering();
  // a WAV de 16 bits
  const n = buf.length, datos = new DataView(new ArrayBuffer(44 + n * 4));
  const esc = (o2, s) => { for (let i = 0; i < s.length; i++) datos.setUint8(o2 + i, s.charCodeAt(i)); };
  esc(0, 'RIFF'); datos.setUint32(4, 36 + n * 4, true); esc(8, 'WAVEfmt '); datos.setUint32(16, 16, true); datos.setUint16(20, 1, true); datos.setUint16(22, 2, true); datos.setUint32(24, SR, true); datos.setUint32(28, SR * 4, true); datos.setUint16(32, 4, true); datos.setUint16(34, 16, true); esc(36, 'data'); datos.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0; i < n; i++) { datos.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); datos.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  const bytes = new Uint8Array(datos.buffer); let bin = '';
  for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return btoa(bin);
};
window.__audioListo = true;
