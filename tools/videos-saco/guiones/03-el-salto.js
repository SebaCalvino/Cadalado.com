// 3. El salto final: Papá Noel se tira sobre el kart y recupera el saco (cámara lenta y congelado).
const { fin, sub, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 14, tema: 'jingle', intro: 4.2,
  clips: [
    { t: 0, d: 1.5, src: 'atrapa', f: 0, vel: 1, zoom: [1.1, 1.2] },
    { t: 1.5, d: 2.7, src: 'atrapa', f: 86, vel: [0.6, 0.25], zoom: [1.15, 1.45], centro: [[0.5, 0.55], [0.42, 0.55]], trans: 'zoom', aberr: 0.01 },
    { t: 4.2, d: 2.6, src: 'atrapa', f: 106, vel: [0.35, 1], zoom: [1.4, 1.1], centro: [[0.55, 0.62], [0.5, 0.6]], trans: 'flash', pulso: [4.2] },
    { t: 6.8, d: 2.2, src: 'atrapa', f: 140, vel: 1, zoom: [1.1, 1.25], trans: 'barrido' },
    { t: 9, d: 2, src: 'atrapa', f: 236, vel: 0.5, zoom: [1, 1.08], trans: 'zoom' },
  ],
  capas: [
    gancho(0.1, 1.5, 'WAIT FOR IT…', { dsal: 0.2 }),
    sub(1.6, 2.4, 'Santa jumps!'),
    golpe(4.2, 2.4, 'GOTCHA!', { tam: 1.5, y: 2.6 }),
    { tipo: 'confeti', t: 4.2, d: 2.6, pos: [0, 2], n: 120 },
    sub(6.9, 2, '"Give that back!"'),
    golpe(9.1, 1.8, 'CHRISTMAS\nSAVED', { tam: 0.95, y: 3.4, estilo: 'verde', ent: 'cae' }),
    ...fin(11, 3),
  ],
  sacudidas: [[4.2, 1.6]], flashes: [4.2],
  sfx: [{ t: 4.2, tipo: 'riser', d: 2.4, v: 0.8 }, { t: 4.2, tipo: 'corte' }, { t: 4.25, tipo: 'golpe', v: 1.2 }, { t: 1.6, tipo: 'whoosh' }],
};
