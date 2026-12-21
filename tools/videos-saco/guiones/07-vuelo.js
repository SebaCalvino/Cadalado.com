// 7. Los renos vuelan: las galletas mágicas levantan el trineo sobre los techos.
const { fin, sub, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 15, tema: 'jingle',
  clips: [
    { t: 0, d: 2.4, src: 'normal', f: 515, vel: [1, 0.5], zoom: [1.1, 1.3] },
    { t: 2.4, d: 1.8, src: 'gigantes', f: 66, vel: 0.8, zoom: [1.15, 1.25], centro: [0.5, 0.42], trans: 'flash' },
    { t: 4.2, d: 3, src: 'normal', f: 540, vel: 0.8, zoom: [1.3, 1.05], trans: 'zoom' },
    { t: 7.2, d: 4.8, src: 'normal', f: 1525, vel: [1, 0.6], zoom: [1.05, 1.25], trans: 'zoom' },
  ],
  capas: [
    gancho(0.1, 2.2, 'WAIT… REINDEER\nCAN FLY?', { tam: 0.62 }),
    golpe(2.5, 1.6, 'TAKE OFF!', { y: 2.6, estilo: 'oro' }),
    { tipo: 'confeti', t: 2.5, d: 1.8, pos: [0, 2.4], n: 80 },
    sub(4.3, 2.8, 'Grab a magic cookie'),
    sub(7.3, 4.5, 'Fly over the giants'),
    ...fin(12, 3),
  ],
  sacudidas: [[2.5, 0.8]], flashes: [2.4],
  sfx: [{ t: 0, tipo: 'cascabeles', v: 0.8 }, { t: 2.3, tipo: 'whoosh', v: 1.1 }, { t: 4.2, tipo: 'cascabeles', v: 0.6 }],
};
