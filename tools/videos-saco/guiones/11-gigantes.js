// 11. Gigantes de hielo, cámara pegada: se despiertan, levantan los puños, revientan la calle y el trineo
// los esquiva (o no). Sin HUD, casi sin texto. Termina con el mismo gigante despertándose (loop).
// Música: godrest a 120 bpm (pulso 0,5 s): los cortes caen en el pulso y los golpes en el tiempo fuerte.
const marca = (t, d) => ({ tipo: 'titulo', t, d, texto: 'cadalado.com', tam: 0.3, prof: 0.06, y: -2.2, ent: 'pop', estilo: 'blanco', sonido: false });
module.exports = {
  dur: 15, tema: 'godrest', bpm: 120, volMusica: 0.85,
  clips: [
    // gancho: el gigante levanta los puños, cámara baja
    { t: 0, d: 1.5, src: 'g-gig', f: 452, vel: [0.9, 0.6], zoom: [1.05, 1.22], centro: [0.55, 0.45] },
    // otro gigante se despierta detrás del trineo
    { t: 1.5, d: 1.0, src: 'g-lado', f: 401, vel: 0.5, zoom: [1.04, 1.1] },
    // el trineo llega a la plaza y el gigante lo espera
    { t: 2.5, d: 1.0, src: 'g-gig', f: 10, vel: 1.1, zoom: [1.1, 1.0], trans: 'zoom' },
    // de costado: el gigante con los puños arriba...
    { t: 3.5, d: 0.5, src: 'g-lado', f: 416, vel: 1.2 },
    // ...y los pinchos de hielo revientan al lado del trineo (cámara lenta)
    { t: 4.0, d: 1.5, src: 'g-lado', f: 437, vel: [0.7, 0.3], zoom: [1.12, 1.25], pulso: [4.0] },
    // pinchos de frente, la roca sale volando
    { t: 5.5, d: 1.0, src: 'g-gig', f: 550, vel: 0.9, zoom: [1.05, 1.15], trans: 'flash', pulso: [5.75] },
    // dos gigantes detrás del trineo
    { t: 6.5, d: 1.0, src: 'g-lado', f: 118, vel: 0.9, zoom: 1.05, trans: 'barrido' },
    // los renos pasan entre los círculos rojos y el gigante
    { t: 7.5, d: 1.0, src: 'g-fijo', f: 198, vel: 0.65, zoom: [1.08, 1.0] },
    // otro gigante aparece por la izquierda
    { t: 8.5, d: 1.0, src: 'g-lado', f: 202, vel: 0.75, zoom: 1.05, trans: 'barrido', lado: -1 },
    // la roca le pega al trineo: los regalos vuelan
    { t: 9.5, d: 2.0, src: 'g-lado', f: 518, vel: [0.9, 0.2], zoom: [1.05, 1.28], pulso: [9.78] },
    // plano general: gigante gigante
    { t: 11.5, d: 1.0, src: 'g-gig', f: 118, vel: 0.8, zoom: [1.0, 1.12], trans: 'zoom' },
    // pasa volando por al lado de uno (con los renos)
    { t: 12.5, d: 1.5, src: 'v-orbita', f: 300, vel: 0.9, zoom: [1.05, 1.12] },
    // el primero, despertándose otra vez (empalma con el principio)
    { t: 14, d: 0.5, src: 'g-gig', f: 420, vel: 1, zoom: 1.02 },
    { t: 14.5, d: 0.5, src: 'g-gig', f: 437, vel: 1, zoom: [1.0, 1.05] },
  ],
  capas: [
    { tipo: 'titulo', t: 0.1, d: 1.4, texto: "DON'T WAKE\nTHEM", tam: 0.72, y: 3.4, ent: 'golpe', estilo: 'hielo', dsal: 0.2 },
    { tipo: 'nieve', t: 0, d: 15, n: 70 },
    { tipo: 'confeti', t: 4.0, d: 1.4, pos: [0, -0.8], n: 70, colores: ['#ffffff', '#bff0ff', '#6ec8ff'], forma: 'copo', tam: 0.13, sonido: false },
    { tipo: 'confeti', t: 9.78, d: 1.5, pos: [0, -0.5], n: 60, colores: ['#ffffff', '#bff0ff', '#6ec8ff'], forma: 'copo', tam: 0.13, sonido: false },
    marca(12.6, 2.4),
  ],
  sacudidas: [[4.0, 1.3], [5.75, 1.0], [9.78, 1.4], [11.5, 0.6]],
  flashes: [4.0, 9.78],
  sfx: [
    { t: 1.5, tipo: 'riser', d: 1.0, v: 0.6 },
    { t: 4.0, tipo: 'hielo', v: 1.2 }, { t: 3.5, tipo: 'riser', d: 0.5, v: 0.7 },
    { t: 5.75, tipo: 'hielo', v: 1.0 },
    { t: 9.78, tipo: 'hielo', v: 1.0 }, { t: 9.78, tipo: 'cascabeles', v: 0.7 },
    { t: 11.5, tipo: 'boom', v: 0.8 },
  ],
};
