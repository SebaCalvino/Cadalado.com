// 9. Paseo por la ciudad navideña: tomas de cámara, sin HUD, música tranquila.
const { fin, sub, gancho } = require('./comun.js');
module.exports = {
  dur: 21, tema: 'deck', volMusica: 0.9,
  clips: [
    { t: 0, d: 3, src: 'toma-cielo', f: 0, vel: 1, zoom: [1, 1.08] },
    { t: 3, d: 3, src: 'toma-calle', f: 0, vel: 1, zoom: 1.05, trans: 'zoom' },
    { t: 6, d: 3, src: 'toma-plaza', f: 0, vel: 1, zoom: 1.05, trans: 'barrido' },
    { t: 9, d: 3, src: 'toma-drone', f: 0, vel: 1, zoom: 1.05, trans: 'zoom' },
    { t: 12, d: 3, src: 'toma-subida', f: 0, vel: 1, zoom: 1.05, trans: 'barrido', lado: -1 },
    { t: 15, d: 3, src: 'toma-castillo', f: 0, vel: 1, zoom: [1, 1.1], trans: 'zoom' },
  ],
  capas: [
    gancho(0.2, 2.8, 'I BUILT A TINY\nCHRISTMAS TOWN', { tam: 0.6 }),
    sub(3.1, 2.8, 'Main Street'),
    sub(6.1, 2.8, 'Frozen Square'),
    sub(9.1, 2.8, 'From above'),
    sub(12.1, 2.8, 'Castle Hill'),
    gancho(15.2, 2.7, 'SANTA\'S CASTLE', { estilo: 'oro', ent: 'golpe', tam: 0.8 }),
    { tipo: 'nieve', t: 0, d: 18, n: 90 },
    ...fin(18, 3, { titulo: 'COME VISIT' }),
  ],
  sacudidas: [], flashes: [],
};
