module.exports = {
  dur: 4,
  clips: [
    { t: 0, d: 2, src: 'normal', f: 60, zoom: [1.15, 1], vel: 1 },
    { t: 2, d: 2, src: 'normal', f: 420, trans: 'zoom', vel: [1, 0.3] },
  ],
  capas: [
    { tipo: 'titulo', t: 0.1, d: 3.6, texto: 'SOMEONE STOLE\nSANTA\'S SACK', tam: 0.62, y: 3.4, ent: 'cae', estilo: 'blanco' },
    { tipo: 'placa', t: 2.1, d: 1.8, texto: 'Catch the thief!', y: -3.6, ent: 'pop' },
    { tipo: 'titulo', t: 2.2, d: 1.6, texto: 'GO!', tam: 1.6, y: 0, ent: 'golpe', estilo: 'oro' },
    { tipo: 'confeti', t: 2.2, d: 1.8, pos: [0, 0], n: 80 },
    { tipo: 'nieve', t: 0, d: 4 },
    { tipo: 'contador', t: 2.1, d: 1.9, texto: '{n}/22', valores: [0, 14], tam: 0.5, pos: [-1.8, 4.6], estilo: 'oro', ent: 'pop', placa: true },
  ],
  sacudidas: [2.2], flashes: [2.0],
};
