// 5. ¿Atajo o regalos? Pantalla dividida: el camino largo con regalos contra el atajo con rocas.
const { fin, sub, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 15, tema: 'deck',
  clips: [
    { t: 0, d: 2.2, src: 'normal', f: 1020, vel: 1, zoom: [1.2, 1] },
    { t: 2.2, d: 7.4, src: 'dificil', f: 1052, vel: 1, rect: [0, 0, 1, 0.5], zoom: 1.12, centro: [0.5, 0.56], trans: 'barrido' },
    { t: 2.2, d: 7.4, src: 'normal', f: 1066, vel: 1, rect: [0, 0.5, 1, 0.5], zoom: 1.12, centro: [0.5, 0.56], trans: 'barrido', lado: -1 },
    { t: 9.6, d: 2.4, src: 'normal', f: 1250, vel: 1, zoom: [1, 1.1], trans: 'zoom' },
  ],
  capas: [
    gancho(0.1, 2.1, 'LEFT OR\nRIGHT?', { ent: 'golpe', estilo: 'oro', tam: 0.9 }),
    { tipo: 'placa', t: 2.35, d: 7.2, texto: 'MORE GIFTS', tam: 0.36, pos: [-1.45, 4.0], ent: 'lado', lado: -1, estilo: 'oro', z: 3 },
    { tipo: 'placa', t: 2.5, d: 7.1, texto: 'SHORTCUT', tam: 0.36, pos: [-1.6, -0.9], ent: 'lado', lado: -1, estilo: 'hielo', fondo: '#0d2a4a', borde: '#bff0ff', z: 3 },
    { tipo: 'titulo', t: 2.6, d: 7, texto: 'VS', tam: 0.9, pos: [0, 0], z: 4, ent: 'gira', estilo: 'rojo' },
    sub(9.7, 2.2, 'Comment which one you\'d take'),
    ...fin(12, 3),
  ],
  sacudidas: [], flashes: [2.2],
};
