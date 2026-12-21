// 2. Los gigantes de hielo: tomas de costado (cámara del lado contrario) + el golpe desde el trineo.
const { fin, sub, gancho, golpe } = require('./comun.js');
const G = { zoom: 1.15, centro: [0.5, 0.44] }; // recorta el HUD de abajo
module.exports = {
  dur: 16, tema: 'godrest', bpm: 132,
  clips: [
    { t: 0, d: 3.2, src: 'gigantes', f: 298, vel: 0.6, ...G, zoom: [1.15, 1.3], pulso: [2.15] },
    { t: 3.2, d: 2.4, src: 'normal', f: 300, vel: 1, zoom: [1.15, 1.05], trans: 'zoom', pulso: [4.6] },
    { t: 5.6, d: 2.6, src: 'gigantes', f: 372, vel: 0.7, ...G, trans: 'barrido' },
    { t: 8.2, d: 2.8, src: 'normal', f: 1418, vel: [1, 0.35], zoom: [1, 1.3], trans: 'zoom', pulso: [8.8] },
    { t: 11, d: 2, src: 'gigantes', f: 396, vel: 0.5, ...G, trans: 'barrido', lado: -1 },
  ],
  capas: [
    gancho(0.1, 2, 'ICE GIANTS\nHATE SANTA', { estilo: 'hielo', ent: 'golpe', tam: 0.75 }),
    { tipo: 'confeti', t: 2.15, d: 1.4, pos: [0, -1], n: 80, colores: ['#ffffff', '#bff0ff', '#6ec8ff'], forma: 'copo', tam: 0.14 },
    sub(3.3, 2.2, 'Red circle = run!'),
    golpe(4.6, 1, '-3 GIFTS', { estilo: 'rojo', y: 0.2 }),
    sub(5.7, 2.4, 'They wake up as you pass'),
    golpe(8.5, 2.3, 'THE GREAT\nGIANT', { estilo: 'hielo', tam: 0.9, y: 2.8 }),
    { tipo: 'confeti', t: 8.8, d: 2, pos: [0, -0.5], n: 90, colores: ['#ffffff', '#bff0ff', '#6ec8ff'], forma: 'copo', tam: 0.14 },
    sub(11.1, 1.8, '16 giants. One sleigh.', { estilo: 'hielo' }),
    ...fin(13, 3, { titulo: 'SURVIVE THEM' }),
  ],
  sacudidas: [[2.15, 1.3], [4.6, 1], [8.8, 1.5]], flashes: [8.8],
  sfx: [{ t: 2.15, tipo: 'hielo', v: 1.1 }, { t: 4.6, tipo: 'hielo', v: 0.8 }, { t: 8.8, tipo: 'hielo', v: 1.1 }, { t: 8.2, tipo: 'riser', d: 0.6 }, { t: 2.15, tipo: 'riser', d: 1.5, v: 0.6 }],
};
