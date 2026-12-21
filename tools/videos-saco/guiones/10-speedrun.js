// 10. Salvar la Navidad en 15 segundos: la partida entera acelerada con el reloj.
const { fin, gancho, golpe } = require('./comun.js');
module.exports = {
  dur: 19, tema: 'jingle', bpm: 150,
  clips: [
    { t: 0, d: 1.5, src: 'normal', f: 150, vel: 1, zoom: [1.2, 1.05] },
    { t: 1.5, d: 4, src: 'normal', f: 192, vel: 8, zoom: 1.05, trans: 'barrido' },
    { t: 5.5, d: 4, src: 'normal', f: 900, vel: 8, zoom: 1.05, trans: 'barrido', lado: -1 },
    { t: 9.5, d: 2, src: 'atrapa', f: 0, vel: 2, zoom: 1.05, trans: 'zoom' },
    { t: 11.5, d: 2.5, src: 'atrapa', f: 92, vel: [0.5, 1], zoom: [1.35, 1.1], centro: [[0.5, 0.6], [0.5, 0.58]], trans: 'flash', pulso: [12.1] },
    { t: 14, d: 2, src: 'atrapa', f: 236, vel: 0.5, trans: 'zoom' },
  ],
  capas: [
    gancho(0.1, 1.4, 'SAVING CHRISTMAS\nIN 15 SECONDS', { tam: 0.6, ent: 'golpe', estilo: 'oro' }),
    { tipo: 'placa', t: 1.5, d: 10, texto: 'x8 SPEED', tam: 0.36, pos: [1.7, 4.4], ent: 'pop', estilo: 'rojo' },
    golpe(12.1, 1.8, 'GOTCHA!', { y: 2.6 }),
    { tipo: 'confeti', t: 12.1, d: 2.2, pos: [0, 2], n: 120 },
    ...fin(16, 3, { titulo: 'YOUR TURN' }),
  ],
  sacudidas: [[12.1, 1.4]], flashes: [11.5],
  sfx: [{ t: 11.5, tipo: 'riser', d: 3, v: 0.6 }, { t: 12.1, tipo: 'golpe', v: 1.2 }],
};
