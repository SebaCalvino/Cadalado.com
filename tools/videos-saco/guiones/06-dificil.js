// 6. Modo difícil: "90% of players lose here" + y aun así se escapó.
const { fin, sub, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 17, tema: 'godrest', bpm: 140,
  clips: [
    { t: 0, d: 2.2, src: 'dificil', f: 300, vel: 1.15, zoom: [1.2, 1.05] },
    { t: 2.2, d: 2.6, src: 'dificil', f: 880, vel: 1.2, zoom: 1.05, trans: 'barrido' },
    { t: 4.8, d: 2.6, src: 'dificil', f: 1420, vel: [1, 0.45], zoom: [1, 1.25], trans: 'zoom', pulso: [5.6] },
    { t: 7.4, d: 2.4, src: 'dificil', f: 1600, vel: 1.3, zoom: 1.05, trans: 'barrido', lado: -1 },
    { t: 9.8, d: 1.5, src: 'dificil', f: 1832, vel: 1, zoom: [1, 1.15], trans: 'flash' },
    { t: 11.3, d: 2.7, src: 'fuga', f: 105, vel: 0.9, zoom: [1, 1.2], trans: 'corte', pulso: [12.1] },
  ],
  capas: [
    gancho(0.1, 2.1, 'HARD MODE\nIS BRUTAL', { estilo: 'rojo', ent: 'golpe', tam: 0.8 }),
    sub(2.3, 2.4, 'No room for mistakes'),
    golpe(5.3, 1.6, 'DODGE!', { y: 2.4, estilo: 'hielo' }),
    sub(7.5, 2.2, 'Only 3 gifts to spare'),
    gancho(9.9, 1.3, 'ALMOST…', { tam: 0.9 }),
    golpe(12.1, 2, 'NOPE.', { estilo: 'rojo', y: -0.8, tam: 1.4 }),
    ...fin(14, 3, { titulo: 'CAN YOU BEAT IT?' }),
  ],
  sacudidas: [[5.6, 1], [12.1, 1.5]], flashes: [9.8],
  sfx: [{ t: 5.6, tipo: 'hielo' }, { t: 12.1, tipo: 'riser', d: 2 }, { t: 12.1, tipo: 'portazo', v: 1.2 }, { t: 12.1, tipo: 'corte' }],
};
