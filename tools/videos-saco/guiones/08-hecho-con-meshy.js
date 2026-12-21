// 8. Hecho con Meshy AI: los cuatro modelos girando y después el juego. Es el video para la inscripción.
const { fin, sub, gancho, golpe } = require('./comun.js');
const vitrina = (t, d, quien, estado, texto, alto = 4.6) => [ // apoyado en el pedestal (pisoY -3.2)
  { tipo: 'fondo', t, d, pisoY: -3.2, pedestal: true },
  { tipo: 'modelo', t: t + 0.05, d: d - 0.05, quien, estado, alto, pos: [0, -3.2 + alto / 2], z: -1, giro: 0.9, ent: 'pop' },
  { tipo: 'placa', t: t + 0.3, d: d - 0.3, texto, tam: 0.4, y: 3.7, ent: 'pop', estilo: 'oro' },
];
module.exports = {
  dur: 24, tema: 'deck',
  clips: [
    { t: 12.4, d: 2.6, src: 'normal', f: 90, vel: 1, zoom: [1.15, 1.05] },
    { t: 15, d: 2.4, src: 'normal', f: 355, vel: 1, zoom: 1.05, trans: 'barrido' },
    { t: 17.4, d: 2.2, src: 'atrapa', f: 100, vel: 0.7, zoom: [1.2, 1.05], trans: 'zoom' },
    { t: 19.6, d: 1.4, src: 'toma-castillo', f: 60, vel: 1.4, zoom: 1, trans: 'flash' },
  ],
  capas: [
    { tipo: 'fondo', t: 0, d: 2.6, pisoY: -3.2 },
    { tipo: 'titulo', t: 0.1, d: 2.4, texto: 'MADE WITH\nMESHY AI', tam: 0.95, y: 1.2, ent: 'golpe', estilo: 'oro' },
    { tipo: 'placa', t: 0.6, d: 1.9, texto: 'Wish #12 · #SomeonesSanta', tam: 0.36, y: -1.4, ent: 'pop' },
    { tipo: 'nieve', t: 0, d: 2.6, n: 100 },
    ...vitrina(2.6, 2.5, 'ferchus', 'festeja', 'SANTA FERCHUS'),
    ...vitrina(5.1, 2.5, 'elidiprimio', 'baila', 'ELIDIPRIMIO, THE THIEF'),
    ...vitrina(7.6, 2.4, 'reno', null, 'THE REINDEER', 3.6),
    ...vitrina(10, 2.4, 'trineo', null, 'THE SLEIGH', 2.6),
    sub(12.5, 2.4, 'Then we built a game around them'),
    sub(15.1, 2.2, 'A Christmas chase in your browser'),
    golpe(17.5, 2, 'GOTCHA!', { y: 2.8 }),
    ...fin(21, 3),
  ],
  sacudidas: [[17.6, 1.2]], flashes: [2.6, 5.1, 7.6, 10, 12.4],
  sfx: [{ t: 0.1, tipo: 'golpe' }, { t: 2.6, tipo: 'whoosh' }, { t: 5.1, tipo: 'whoosh' }, { t: 7.6, tipo: 'whoosh' }, { t: 10, tipo: 'whoosh' }],
};
