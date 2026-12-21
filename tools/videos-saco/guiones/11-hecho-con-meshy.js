// 11. Hecho con Meshy (campaña Meshy Christmas Earn): los cuatro modelos girando rápido y enseguida
// el juego con cámara cerca, donde aparecen esos mismos modelos por la ciudad. Casi sin texto.
const B = 0.4; // un pulso a 150 bpm
const giro = (t, d, quien, estado, alto, y, extra = {}) => ({ tipo: 'modelo', t, d: d + 0.05, quien, estado, alto, pos: [0, y], z: -1, giro: 4.2, ent: 'fijo', dsal: 0.001, ...extra });
module.exports = {
  dur: 26, tema: 'jingle', bpm: 150, volMusica: 0.9,
  clips: [
    // corte de coincidencia: del trineo modelo al mismo trineo en el juego
    { t: 8 * B, d: 5 * B, src: 'sp-cerca', f: 8, vel: 1, zoom: [1.12, 1.02], trans: 'flash' },
    { t: 13 * B, d: 4 * B, src: 'sp-cerca', f: 108, vel: 1.2, zoom: 1.05, trans: 'zoom' },
    { t: 17 * B, d: 5 * B, src: 'sp-frente', f: 212, vel: 1, zoom: [1.05, 1.15], trans: 'corte' },
    { t: 22 * B, d: 4 * B, src: 'sp-cerca', f: 244, vel: [1.4, 0.6], zoom: 1.05, trans: 'zoom', pulso: [22 * B + 0.5] },
    { t: 26 * B, d: 5 * B, src: 'sp-frente', f: 466, vel: 1, zoom: 1.05, trans: 'corte' },
    { t: 31 * B, d: 4 * B, src: 'sp-cerca', f: 516, vel: [1.2, 0.7], zoom: [1.05, 1.15], trans: 'zoom' },
    { t: 35 * B, d: 5 * B, src: 'sp-frente', f: 786, vel: 1, zoom: 1.05, trans: 'corte' },
    { t: 40 * B, d: 4 * B, src: 'sp-cerca', f: 1196, vel: 1, zoom: 1.05, trans: 'zoom' },
    { t: 44 * B, d: 4 * B, src: 'sp-frente', f: 1074, vel: 1, zoom: 1.08, trans: 'corte' },
    { t: 48 * B, d: 4 * B, src: 'sp-cerca', f: 1632, vel: [1, 0.7], zoom: 1.05, trans: 'flash' },
    { t: 52 * B, d: 4 * B, src: 'atrapa-limpio', f: 78, vel: [1, 0.3], zoom: [1.05, 1.25], centro: [0.5, [0.5, 0.58]], trans: 'zoom', pulso: [52 * B + 1.05] },
    { t: 56 * B, d: 26 - 56 * B, src: 'atrapa-limpio', f: 202, vel: 0.55, zoom: [1.15, 1.05], trans: 'flash' },
  ],
  capas: [
    { tipo: 'fondo', t: 0, d: 8 * B, pedestal: false, arriba: '#24406e', abajo: '#0a1730' },
    giro(0, 2 * B, 'ferchus', 'festeja', 5.6, -0.3),
    giro(2 * B, 2 * B, 'elidiprimio', 'baila', 5.4, -0.3),
    giro(4 * B, 2 * B, 'reno', null, 4.4, -0.2, { rot0: 0.6 }),
    giro(6 * B, 2 * B, 'trineo', null, 3.4, -0.4, { rot0: 0.6, giro: 3 }),
    { tipo: 'placa', t: 0.05, d: 8 * B - 0.05, texto: 'Made with Meshy', tam: 0.32, y: 4.1, ent: 'pop', dsal: 0.15 },
    { tipo: 'nieve', t: 0, d: 8 * B, n: 70 },
    { tipo: 'placa', t: 57 * B, d: 26 - 57 * B, texto: 'cadalado.com', tam: 0.34, y: 3.9, ent: 'pop', estilo: 'oro' },
  ],
  sacudidas: [[52 * B + 1.05, 1.1]], flashes: [2 * B, 4 * B, 6 * B],
  sfx: [{ t: 2 * B, tipo: 'whoosh', v: 0.6 }, { t: 4 * B, tipo: 'whoosh', v: 0.6 }, { t: 6 * B, tipo: 'whoosh', v: 0.6 }],
};
// redondeo: que las tomas se toquen sin huecos por error de coma flotante (evita cuadros negros)
for (const c of module.exports.clips) { c.t = Math.round(c.t * 1000) / 1000; c.d = Math.round(c.d * 1000) / 1000 + 0.002; }
