// 1. El robo: la historia en 20 segundos (gancho narrativo).
const { fin, sub, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 20, tema: 'godrest', intro: 3.5,
  clips: [
    { t: 0, d: 3.5, src: 'normal', f: 0, vel: 1, zoom: [1.25, 1.05], centro: [[0.55, 0.62], [0.5, 0.55]] },
    { t: 3.5, d: 2.6, src: 'normal', f: 80, vel: [1, 0.35], zoom: [1.1, 1.35], centro: [[0.5, 0.55], [0.4, 0.6]], trans: 'zoom', pulso: [3.5] },
    { t: 6.1, d: 2.2, src: 'normal', f: 125, vel: 1.2, zoom: 1.08, trans: 'barrido' },
    { t: 8.3, d: 1.2, src: 'normal', f: 196, vel: 1, zoom: [1.3, 1], trans: 'flash' },
    { t: 9.5, d: 2.5, src: 'normal', f: 250, vel: 1.1, zoom: 1.05, trans: 'zoom', pulso: [10.3] },
    { t: 12, d: 2.6, src: 'normal', f: 355, vel: 1, zoom: [1, 1.15], trans: 'barrido', lado: -1 },
    { t: 14.6, d: 2.4, src: 'normal', f: 1310, vel: [1, 0.4], zoom: [1, 1.25], trans: 'zoom', pulso: [14.9] },
  ],
  capas: [
    gancho(0.15, 3.3, 'SANTA FELL\nASLEEP…', { dsal: 0.25 }),
    golpe(3.55, 2.4, 'HE STOLE\nTHE SACK!', { estilo: 'rojo', tam: 1.05, y: 2.9 }),
    sub(6.2, 2, 'Elidiprimio has every gift'),
    golpe(8.35, 1.1, 'CHASE HIM!', { tam: 1.15, y: 1.2 }),
    { tipo: 'confeti', t: 8.35, d: 1.4, pos: [0, 1.2], n: 70 },
    sub(9.6, 2.3, 'Grab the gifts he drops'),
    sub(12.1, 2.4, 'Dodge the ice giants'),
    gancho(14.7, 2.2, 'CAN YOU\nCATCH HIM?', { estilo: 'oro', ent: 'golpe', tam: 0.8, y: 3.3 }),
    ...fin(17, 3),
  ],
  sacudidas: [[3.55, 1.2], [14.9, 1]], flashes: [8.3],
  sfx: [{ t: 3.5, tipo: 'riser', v: 0.7, d: 1.2 }, { t: 0.2, tipo: 'cascabeles', v: 0.6 }],
};
