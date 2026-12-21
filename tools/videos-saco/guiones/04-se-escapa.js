// 4. Se escapa: el portazo del castillo y la cara de Ferchus (relatable: "me faltó un regalo").
const { fin, sub, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 15, tema: 'godrest', bpm: 100, intro: 15,
  clips: [
    { t: 0, d: 2, src: 'fuga', f: 0, vel: 1, zoom: [1.05, 1.15] },
    { t: 2, d: 2.4, src: 'fuga', f: 60, vel: 0.9, zoom: [1.2, 1.05], trans: 'barrido' },
    { t: 4.4, d: 2.6, src: 'fuga', f: 108, vel: 0.85, zoom: [1, 1.18], trans: 'zoom', pulso: [5.1] },
    { t: 7, d: 3.6, src: 'fuga', f: 160, vel: 0.8, zoom: [1, 1.3], centro: [[0.5, 0.5], [0.48, 0.45]], trans: 'corte', sat: [1, 0.55] },
    { t: 10.6, d: 1.4, src: 'fuga', f: 262, vel: 1, zoom: 1, trans: 'flash' },
  ],
  capas: [
    gancho(0.1, 1.9, 'WHEN YOU\'RE ONE\nGIFT SHORT…', { tam: 0.6 }),
    sub(2.1, 2.2, '"So long, Santa!"'),
    golpe(5.1, 1.3, 'SLAM!', { estilo: 'rojo', y: -0.8, tam: 1.3 }),
    { tipo: 'confeti', t: 5.1, d: 1.6, pos: [0, -0.5], n: 70, colores: ['#ffffff', '#d8f0ff'], forma: 'copo', tam: 0.12 },
    ...fin(12, 3, { titulo: 'REVENGE?' }),
  ],
  sacudidas: [[5.1, 1.6]], flashes: [],
  sfx: [{ t: 2.2, tipo: 'risa', v: 1.2 }, { t: 5.1, tipo: 'portazo', v: 1.2 }, { t: 5.1, tipo: 'riser', d: 1.2, v: 0.6 }],
};
