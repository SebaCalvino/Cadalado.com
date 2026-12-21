// Piezas comunes de los guiones: placa final con los dos protagonistas y el llamado a jugar.
exports.fin = (t0, d = 3, { titulo = 'PLAY FREE', sub = 'cadalado.com' } = {}) => [
  { tipo: 'fondo', t: t0, d, pisoY: -3.3 },
  { tipo: 'modelo', t: t0 + 0.05, d: d - 0.05, quien: 'ferchus', estado: 'festeja', alto: 3.4, pos: [-1.35, -1.6], giro: 0, rot0: Math.PI + 0.35, ent: 'lado', lado: -1, z: -1 },
  { tipo: 'modelo', t: t0 + 0.15, d: d - 0.15, quien: 'elidiprimio', estado: 'baila', alto: 3.2, pos: [1.35, -1.7], giro: 0, rot0: Math.PI - 0.35, ent: 'lado', lado: 1, z: -1 },
  { tipo: 'titulo', t: t0 + 0.2, d: d - 0.2, texto: 'THE SACK HEIST', tam: 0.62, y: 3.9, ent: 'cae', estilo: 'blanco' },
  { tipo: 'titulo', t: t0 + 0.5, d: d - 0.5, texto: titulo, tam: 0.95, y: 2.6, ent: 'golpe', estilo: 'oro' },
  { tipo: 'placa', t: t0 + 0.8, d: d - 0.8, texto: sub, tam: 0.42, y: -3.55, ent: 'pop', estilo: 'oro' },
  { tipo: 'nieve', t: t0, d, n: 120 },
];
// una placa de subtítulo abajo (la zona segura de los Shorts/Reels deja libre el borde inferior)
exports.sub = (t, d, texto, extra = {}) => ({ tipo: 'placa', t, d, texto, tam: 0.34, y: -2.9, ent: 'pop', dent: 0.3, dsal: 0.2, ...extra });
exports.gancho = (t, d, texto, extra = {}) => ({ tipo: 'titulo', t, d, texto, tam: 0.66, y: 3.55, ent: 'cae', estilo: 'blanco', ...extra });
exports.golpe = (t, d, texto, extra = {}) => ({ tipo: 'titulo', t, d, texto, tam: 1.25, y: 0.6, ent: 'golpe', estilo: 'oro', dsal: 0.2, ...extra });
