// 12. Los renos despegan y vuelan sobre la ciudad. Cámaras: a ras del piso (despegue), alta sobre los
// techos (alto) y orbitando el trineo (orbita). Sin HUD, casi sin texto. Loop: termina en la previa del
// mismo despegue con el que empieza. jingle a 150 bpm (pulso 0,4 s): cortes cada 2 pulsos.
const marca = (t, d) => ({ tipo: 'titulo', t, d, texto: 'cadalado.com', tam: 0.3, prof: 0.06, y: -2.2, ent: 'pop', estilo: 'blanco', sonido: false });
module.exports = {
  dur: 12.8, tema: 'jingle', bpm: 150, volMusica: 0.85,
  clips: [
    // gancho: despega delante del gigante de hielo y le pasa por encima
    { t: 0, d: 1.6, src: 'v-despegue', f: 289, vel: [1, 0.7], zoom: [1.04, 1.16], centro: [0.55, 0.45] },
    // desde arriba: el estallido del despegue, los regalos vuelan al trineo
    { t: 1.6, d: 0.8, src: 'v-alto', f: 318, vel: 1, zoom: [1.12, 1.02], trans: 'zoom' },
    // de frente, los renos en el aire
    { t: 2.4, d: 0.8, src: 'v-orbita', f: 74, vel: 1, zoom: 1.04 },
    // otro despegue, desde la calle
    { t: 3.2, d: 0.8, src: 'v-despegue', f: 6, vel: 1, zoom: [1.0, 1.1], trans: 'barrido' },
    // sobre los techos y el muñeco de nieve
    { t: 4.0, d: 1.6, src: 'v-despegue', f: 353, vel: [1, 0.75], zoom: [1.05, 1.12], pulso: [4.0] },
    { t: 5.6, d: 0.8, src: 'v-alto', f: 393, vel: 1, zoom: 1.04, trans: 'barrido', lado: -1 },
    // por encima de los pinchos de hielo
    { t: 6.4, d: 0.8, src: 'v-alto', f: 333, vel: 1, zoom: [1.1, 1.0] },
    { t: 7.2, d: 0.8, src: 'v-alto', f: 160, vel: 1, zoom: 1.04 },
    // contra el cielo, con el kart de Elidiprimio abajo
    { t: 8.0, d: 1.6, src: 'v-despegue', f: 130, vel: [1, 0.6], zoom: [1.04, 1.18], trans: 'zoom' },
    // al lado de un gigante
    { t: 9.6, d: 0.8, src: 'v-orbita', f: 444, vel: 0.8, zoom: 1.05, trans: 'barrido' },
    // hacia el castillo
    { t: 10.4, d: 1.6, src: 'v-alto', f: 444, vel: [0.7, 0.4], zoom: [1.0, 1.15] },
    // la previa del despegue del principio (empalma)
    { t: 12.0, d: 0.8, src: 'v-despegue', f: 266, vel: 1, zoom: 1.04 },
  ],
  capas: [
    { tipo: 'titulo', t: 0.1, d: 1.45, texto: 'REINDEER\nCAN FLY?', tam: 0.72, y: 3.4, ent: 'golpe', estilo: 'oro', dsal: 0.2 },
    { tipo: 'nieve', t: 0, d: 12.8, n: 70 },
    { tipo: 'confeti', t: 0.55, d: 1.2, pos: [0, 1.2], n: 60, forma: 'copo', tam: 0.11, colores: ['#ffe07a', '#ffffff', '#ffb84a'], sonido: false },
    marca(10.5, 2.3),
  ],
  sacudidas: [[0.55, 0.8], [1.6, 0.6], [4.0, 0.6]],
  flashes: [],
  sfx: [
    { t: 0.55, tipo: 'riser', d: 0.5, v: 0.7 },
    { t: 0.6, tipo: 'cascabeles', v: 0.9 },
    { t: 4.0, tipo: 'cascabeles', v: 0.6 },
    { t: 8.0, tipo: 'cascabeles', v: 0.6 },
  ],
};
