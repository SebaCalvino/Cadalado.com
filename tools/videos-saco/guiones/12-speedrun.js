// 12. Speedrun: una partida entera de la largada al salto final, con rampas de velocidad
// (rápido en lo aburrido, cámara lenta en regalos, gigantes, despegue y salto). Cámaras cerca y de frente.
const B = 0.4; // un pulso a 150 bpm
module.exports = {
  dur: 18, tema: 'jingle', bpm: 150, volMusica: 0.85,
  clips: [
    { t: 0, d: 4 * B, src: 'sp-cerca', f: 140, vel: [2, 2.6], zoom: [1.15, 1.05] },
    { t: 4 * B, d: 3 * B, src: 'sp-frente', f: 254, vel: [1.2, 0.6], zoom: 1.05, trans: 'zoom', pulso: [4 * B + 0.3] },
    { t: 7 * B, d: 4 * B, src: 'sp-cerca', f: 290, vel: [6, 1], zoom: 1.05, trans: 'corte' },
    { t: 11 * B, d: 3 * B, src: 'sp-cerca', f: 500, vel: [2.2, 0.5], zoom: [1.05, 1.2], trans: 'zoom', pulso: [11 * B + 0.75] },
    { t: 14 * B, d: 4 * B, src: 'sp-frente', f: 560, vel: [6, 1], zoom: 1.05, trans: 'corte' },
    { t: 18 * B, d: 3 * B, src: 'sp-cerca', f: 790, vel: [3, 1], zoom: 1.05, trans: 'zoom' },
    { t: 21 * B, d: 4 * B, src: 'sp-frente', f: 870, vel: [6, 1.5], zoom: 1.05, trans: 'corte' },
    { t: 25 * B, d: 3 * B, src: 'sp-cerca', f: 1100, vel: [2.5, 0.8], zoom: [1.05, 1.15], trans: 'zoom', pulso: [25 * B + 1.05] },
    { t: 28 * B, d: 2 * B, src: 'sp-cerca', f: 1166, vel: 0.5, zoom: 1.15, trans: 'corte' },
    { t: 30 * B, d: 4 * B, src: 'sp-frente', f: 1360, vel: [8, 2], zoom: 1.05, trans: 'corte' },
    { t: 34 * B, d: 3 * B, src: 'sp-cerca', f: 1606, vel: [2, 0.7], zoom: 1.05, trans: 'zoom' },
    { t: 37 * B, d: 4 * B, src: 'atrapa-limpio', f: 78, vel: [1, 0.3], zoom: [1.05, 1.25], centro: [0.5, [0.5, 0.58]], trans: 'flash', pulso: [37 * B + 1.05] },
    { t: 41 * B, d: 18 - 41 * B, src: 'atrapa-limpio', f: 202, vel: 0.7, zoom: [1.15, 1.05], trans: 'flash' },
  ],
  capas: [
    { tipo: 'titulo', t: 0.1, d: 4 * B - 0.1, texto: 'BEAT THIS RUN', tam: 0.62, y: 3.6, ent: 'golpe', estilo: 'blanco' },
    { tipo: 'placa', t: 42 * B, d: 18 - 42 * B, texto: 'cadalado.com', tam: 0.34, y: 3.9, ent: 'pop', estilo: 'oro' },
  ],
  sacudidas: [[37 * B + 1.05, 1.2]], flashes: [],
  sfx: [{ t: 34 * B, tipo: 'riser', d: 2, v: 0.5 }],
};
// redondeo: que las tomas se toquen sin huecos por error de coma flotante (evita cuadros negros)
for (const c of module.exports.clips) { c.t = Math.round(c.t * 1000) / 1000; c.d = Math.round(c.d * 1000) / 1000 + 0.002; }
