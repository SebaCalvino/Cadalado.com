// La Carrera de Elidiprimio: las pistas. Todo lo de acá es puro (sin navegador), así lo usan el juego, el servidor y los tests.
// Cada circuito es una curva cerrada que pasa por unos puntos de control; se muestrea cada 1 m y de ahí sale
// todo: por dónde va el asfalto, el peralte, los muros, las cajas, las fichas, los turbos y la rampa.

export const DS = 1; // metros entre muestras
export const BANQUINA = 3.6; // franja entre el asfalto y el muro

// [x, z, altura, medio ancho del asfalto]. El sentido de marcha arranca hacia +x; la izquierda es -z.
const COLEGIO = [
  [0, 0, 0, 8],
  [70, 0, 0, 8],
  [128, -6, 0, 8],
  [170, -32, 0, 7.5],
  [186, -78, 0, 7.5],
  [170, -122, 1.2, 7.5],
  [128, -146, 3.4, 7.5],
  [82, -150, 5.6, 7.5],
  [44, -150, 5.6, 7.5], // arriba de la loma: la rampa
  [12, -158, 0.4, 8],
  [-28, -184, 0, 8],
  [-82, -192, 0, 7.5],
  [-128, -168, 0, 7.5],
  [-140, -128, 0, 7],
  [-118, -100, 0, 6.8],
  [-80, -98, 0, 6.8],
  [-54, -76, 0, 6.8],
  [-70, -48, 0, 6.8],
  [-104, -32, 0, 7],
  [-112, 2, 0, 7.5],
  [-82, 20, 0, 8],
  [-40, 10, 0, 8],
];

// Estadio del Club: recta principal frente a la tribuna, curvón peraltado, recta opuesta, las eses del
// campo de juego, la subida a la curva alta (bien peraltada) y el salto con barrilete hasta la recta.
const ESTADIO = [
  [0, 0, 0, 10],
  [80, 0, 0, 10],
  [150, 0, 0, 10],
  [205, -22, 0, 10],
  [225, -75, 0, 10],
  [205, -128, 0, 10],
  [150, -150, 0, 10],
  [92, -150, 0, 10],
  [48, -134, 0, 9],
  [24, -100, 0, 9],
  [8, -62, 0, 9],
  [-26, -46, 0, 9],
  [-60, -60, 0, 9],
  [-74, -100, 0, 9],
  [-96, -138, 1, 9.5],
  [-134, -150, 4, 10],
  [-182, -150, 8, 10],
  [-240, -128, 11, 10],
  [-265, -75, 12, 10],
  [-240, -22, 12, 10],
  [-190, 0, 12, 10],
  [-120, 0, 0, 10],
  [-60, 0, 0, 10],
];

// Pistas armadas sobre un modelo 3D (mapas de Meshy): el eje sale de medir el modelo desde arriba.
// Rectángulo con las puntas redondeadas (en coordenadas del modelo), muestreado cada `paso`, empezando en el
// medio de la recta de arriba y yendo hacia +x.
function rectRedondeado(x0, x1, z0, z1, r, paso = 0.06) {
  const pts = [];
  const tramo = (ax, az, bx, bz) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / paso)); for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]); };
  const arco = (cx, cz, a0) => { const n = 6; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  const xm = (x0 + x1) / 2;
  tramo(xm, z0, x1 - r, z0); arco(x1 - r, z0 + r, -Math.PI / 2);
  tramo(x1, z0 + r, x1, z1 - r); arco(x1 - r, z1 - r, 0);
  tramo(x1 - r, z1, x0 + r, z1); arco(x0 + r, z1 - r, Math.PI / 2);
  tramo(x0, z1 - r, x0, z0 + r); arco(x0 + r, z0 + r, Math.PI);
  tramo(x0 + r, z0, xm, z0);
  return pts;
}
// Ciudad Neón: el eje se trazó a mano sobre la planta del modelo (rutas de la izquierda, la curva de abajo,
// el puente en diagonal y el arco de arriba) y la altura sale de medir el modelo con rayos (suavizada).
const ESC_NEON = 240;
const NEON = [[-110, 34, 7.46, 6],
  [-95.0, 34.5, 8.19, 6],
  [-80, 35, 9.43, 6],
  [-65.0, 30.5, 10.85, 6],
  [-50, 26, 12.2, 6],
  [-40.0, 17.0, 13.44, 6],
  [-30, 8, 14.73, 6],
  [-26.0, -3.5, 16.33, 6],
  [-22, -15, 18.39, 6],
  [-19.0, -24.0, 20.74, 6],
  [-16, -33, 22.81, 6],
  [-10.5, -46.5, 24.28, 6],
  [-5, -60, 25.46, 6],
  [1.5, -77.5, 26.75, 6],
  [8, -95, 28.08, 6],
  [14.0, -110.0, 29.15, 6],
  [20, -125, 29.77, 6],
  [25.0, -136.5, 29.79, 6],
  [30, -148, 28.74, 6],
  [34.0, -159.0, 26.1, 6],
  [38, -170, 22.61, 6],
  [31.5, -178.0, 20.04, 6],
  [25, -186, 19.25, 6],
  [12.5, -186.0, 19.72, 6],
  [0, -186, 20.56, 6],
  [-15.0, -180.5, 21.09, 6],
  [-30, -175, 21.03, 6],
  [-40.0, -169.5, 20.52, 6],
  [-50, -164, 19.78, 6],
  [-56.0, -156.0, 18.69, 6],
  [-62, -148, 16.8, 6],
  [-76.0, -144.0, 13.91, 6],
  [-90, -140, 10.31, 6],
  [-105.0, -139.0, 6.65, 6],
  [-120, -138, 3.58, 6],
  [-130.0, -135.0, 1.43, 6],
  [-140, -132, 0.24, 6],
  [-148.0, -119.0, 0.0, 6],
  [-156, -106, 0.61, 6],
  [-166.0, -92.0, 1.76, 6],
  [-176, -78, 3.11, 6],
  [-182.0, -64.0, 4.4, 6],
  [-188, -50, 5.49, 6],
  [-189.0, -35.0, 6.28, 6],
  [-190, -20, 6.78, 6],
  [-186.0, -9.0, 7.04, 6],
  [-182, 2, 7.2, 6],
  [-171.0, 10.0, 7.35, 6],
  [-160, 18, 7.51, 6],
  [-150.0, 22.0, 7.61, 6],
  [-140, 26, 7.52, 6],
  [-125.0, 30.0, 7.33, 6]];
// La Bajada (ski): el eje va por la pista de nieve del modelo, desde la tranquera de la cabaña (arriba) hasta la
// bandera a cuadros (abajo). Las alturas salen del modelo (rayos hacia abajo), suavizadas para que siempre baje.
// Los últimos puntos son la vuelta por afuera del mapa (la curva tiene que ser cerrada; no se corre).
const ESC_NIEVE = 300;
const NIEVE = [
  [-40, -175, 178.58, 12],
  [-50.2, -168.9, 178.65, 12],
  [-61.7, -165.4, 178.78, 7],
  [-73.3, -162.4, 179.36, 7],
  [-85.1, -160.6, 178.99, 7],
  [-96.9, -158.4, 178.99, 7],
  [-108.3, -154.5, 178.99, 7],
  [-118.7, -148.7, 176.18, 8],
  [-125.9, -139.3, 176.43, 8],
  [-129.2, -127.7, 177.25, 9],
  [-130.1, -115.8, 178.14, 9],
  [-128.8, -103.9, 181.0, 10],
  [-125, -92.5, 181.7, 10],
  [-118.4, -82.6, 181.34, 10],
  [-109.4, -74.7, 178.92, 12],
  [-98.2, -70.6, 177.68, 12],
  [-86.2, -69.5, 176.5, 15],
  [-74.2, -69.7, 174.98, 15],
  [-62.3, -71.1, 173.26, 15],
  [-50.7, -74.2, 171.45, 15],
  [-39.1, -77.2, 169.53, 15],
  [-27.3, -79.2, 167.72, 15],
  [-15.4, -81, 166.25, 15],
  [-3.5, -82.2, 165.77, 15],
  [8.5, -83, 164.59, 15],
  [20.5, -83.3, 164.2, 15],
  [32.5, -82.9, 163.68, 15],
  [44.4, -81.7, 163.04, 15],
  [56.3, -79.9, 162.03, 15],
  [68, -77.2, 160.65, 15],
  [79.3, -73.4, 159.05, 15],
  [90.2, -68.4, 157.35, 15],
  [100.6, -62.5, 155.14, 15],
  [110.2, -55.2, 152.82, 15],
  [118.5, -46.6, 151.08, 15],
  [125.3, -36.7, 150.35, 15],
  [130, -25.7, 150.19, 15],
  [132.2, -13.9, 150.15, 15],
  [132.5, -1.9, 150.02, 15],
  [130.8, 9.9, 149.59, 15],
  [126.9, 21.3, 148.77, 13],
  [120.6, 31.4, 147.83, 13],
  [112.1, 39.8, 146.68, 13],
  [102.3, 46.8, 145.59, 13],
  [91.9, 52.7, 144.51, 13],
  [80.5, 56.6, 143.75, 13],
  [68.6, 57.8, 143.65, 13],
  [56.7, 57.1, 143.54, 13],
  [44.7, 55.7, 143.39, 13],
  [32.8, 54.4, 143.35, 13],
  [20.8, 53.6, 143.09, 13],
  [8.8, 53.3, 143.06, 13],
  [-3.2, 53.2, 142.22, 13],
  [-15.2, 53, 142.42, 13],
  [-27.1, 52.4, 141.3, 13],
  [-39.1, 51.4, 141.29, 13],
  [-51.1, 50.3, 141.14, 13],
  [-63, 49, 140.9, 13],
  [-74.9, 47.5, 140.8, 13],
  [-86.7, 45.7, 140.8, 13],
  [-98.5, 43.5, 140.88, 13],
  [-110.4, 41.4, 140.89, 13],
  [-122.3, 40, 140.93, 13],
  [-134, 42, 140.91, 13],
  [-143.1, 49.7, 140.62, 11],
  [-147.6, 59.9, 140.62, 11],
  [-138.9, 68, 135.71, 11],
  [-128.3, 73.4, 131.49, 11],
  [-117.5, 78.6, 131.03, 11],
  [-105.8, 81.5, 131.16, 11],
  [-94.1, 84, 131.64, 11],
  [-82.3, 86.4, 133.21, 11],
  [-70.5, 88.7, 133.73, 11],
  [-58.8, 90.9, 133.13, 13],
  [-46.9, 93, 136.24, 13],
  [-35.1, 94.9, 135.85, 13],
  [-23.2, 96.4, 136.5, 13],
  [-11.2, 97.4, 134.52, 13],
  [0.8, 97.8, 134.5, 13],
  [12.8, 97.8, 134.55, 13],
  [24.8, 97.6, 134.52, 13],
  [36.8, 97.5, 134.07, 13],
  [48.8, 97.2, 133.33, 13],
  [60.7, 96.5, 132.31, 13],
  [72.7, 95.8, 131.64, 13],
  [84.7, 95.4, 131.42, 13],
  [96.7, 95.8, 131.44, 13],
  [108.5, 97.7, 131.56, 13],
  [120.1, 100.9, 131.67, 13],
  [130.9, 106.1, 131.66, 13],
  [138.7, 114.9, 131.5, 13],
  [140.3, 126.7, 130.9, 13],
  [138.7, 138.6, 129.64, 13],
  [135, 150, 128.37, 13],
  [128.2, 159.8, 125.0, 13],
  [118.5, 166.9, 122.24, 13],
  [107.7, 172, 119.02, 13],
  [96.1, 175.1, 114.85, 13],
  [84.3, 177.3, 109.63, 13],
  [72.5, 179.2, 106.35, 13],
  [60.5, 180.3, 102.57, 13],
  [48.6, 181.2, 98.17, 13],
  [36.8, 183.4, 95.7, 13],
  [25.9, 188.3, 92.53, 13],
  [16.7, 195.9, 88.76, 13],
  [10.6, 206.2, 82.33, 12],
  [6.1, 217.3, 73.81, 15],
  [3.3, 228.9, 63.04, 15],
  [1, 240.6, 57.66, 15],
  [-20, 280, 50, 10],
  [-200, 285, 90, 10],
  [-300, 0, 130, 10],
  [-275, -240, 165, 10],
  [-120, -265, 179, 10],
  [-45, -222, 179, 10],
  [-40, -198, 178.8, 10]];
const ESC_AUTODROMO = 160; // 1 unidad del modelo = 160 m
const AUTODROMO = rectRedondeado(-0.78, 0.85, -0.245, 0.275, 0.19).map(([x, z]) => [x * ESC_AUTODROMO, z * ESC_AUTODROMO, 0, 0.08 * ESC_AUTODROMO]);

export const PISTAS = {
  estadio: {
    nombre: 'Estadio del Club',
    pesada: true, // tribunas, luces y pantallas: mejor en las PC del labo
    decorado: 'estadio',
    puntos: ESTADIO,
    // dónde están las cosas: una fracción de la vuelta, o un punto [x, z] por el que pasa la pista
    cajas: [[120, -150], [-72, -100], [-265, -75]],
    turbos: [[[70, -150], -4], [[-134, -150], 4], [[-222, -8], 0]],
    fichas: [[[40, 0], 0], [[222, -60], 5], [[18, -84], -3], [[-45, -50], 3], [[-160, -150], -4], [[-262, -60], 5], [[-150, 0], 0]],
    rampa: [-176, 0],
    planeo: true, // desde la rampa se sale planeando con el barrilete
    meseta: { desde: [-262, -60], alto: 12 }, // la curva alta queda plana hasta la rampa; después, el vacío
    peralte: [
      { desde: [160, -3], hasta: [160, -147], maximo: 0.1 },
      { desde: [-205, -146], hasta: [-205, -4], maximo: 0.3 },
    ],
  },
  autodromo: {
    nombre: 'Autódromo de Elidiprimio',
    pesada: true,
    decorado: 'autodromo',
    minVuelta: 14_000,
    // el modelo: tamaño y cuánto subirlo para que el asfalto quede a la altura 0
    modelo: { archivo: 'mapa-estadio', escala: ESC_AUTODROMO, alto: 0.0985 * ESC_AUTODROMO },
    puntos: AUTODROMO,
    cajas: [0.2, 0.47, 0.72, 0.93],
    turbos: [[0.1, 0], [0.38, -4], [0.6, 4], [0.86, 0]],
    fichas: [[0.05, 4], [0.28, -4], [0.52, 0], [0.66, -5], [0.8, 5]],
    rampa: null, // sin rampa: es plano
    planeo: false,
    peralte: [],
  },
  nieve: {
    nombre: 'La Bajada',
    soloSki: true, // la pista del juego de ski (no se elige en la carrera de karts)
    decorado: 'nieve',
    bajada: true, // se baja con la gravedad (física de ski) y se llega una sola vez, en la meta de abajo
    meta: [3, 236],
    rampa: [-138, 68], // salto sobre el murito, en la curva de la izquierda
    minVuelta: 15_000,
    modelo: { archivo: 'mapa-nieve', escala: ESC_NIEVE, alto: 140 },
    puntos: NIEVE,
    cajas: [0.07, 0.2, 0.31, 0.44],
    turbos: [[0.16, 0], [0.38, 4], [0.42, -4], [0.5, 0]],
    fichas: [[0.04, 0], [0.13, 5], [0.24, -5], [0.34, 0], [0.47, 3]],
    planeo: false,
    peralte: [],
  },
  neon: {
    nombre: 'Ciudad Neón',
    pesada: true,
    decorado: 'neon',
    minVuelta: 16_000,
    modelo: { archivo: 'mapa-neon', escala: ESC_NEON, alto: 0.19 * ESC_NEON - 14.63, ruta: true }, // ruta: el asfalto lo dibujamos nosotros (con bordes de neón)
    puntos: NEON,
    cajas: [0.12, 0.37, 0.62, 0.86],
    turbos: [[0.05, 0], [0.3, 0], [0.55, 0], [0.8, 0]],
    fichas: [[0.2, 0], [0.45, 0], [0.7, 0], [0.93, 0]],
    rampa: null,
    planeo: false,
    peralte: [],
  },
  colegio: {
    nombre: 'Circuito del Colegio',
    decorado: 'colegio',
    puntos: COLEGIO,
    cajas: [0.16, 0.47, 0.78],
    turbos: [[0.29, -3.2], [0.64, 2.8], [0.9, -2.6]],
    fichas: [[0.06, 0], [0.24, -3], [0.55, 3], [0.7, 0], [0.86, -3]],
    rampa: 0.395, // la punta de la loma
    planeo: false,
    peralte: [],
  },
};
export const PISTA_INICIAL = 'estadio';

const mod = (a, n) => ((a % n) + n) % n;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

const cache = new Map();
export function crearPista(id = PISTA_INICIAL) {
  if (!PISTAS[id]) id = PISTA_INICIAL;
  if (cache.has(id)) return cache.get(id);
  const def = PISTAS[id];
  const P = def.puntos;
  const n = P.length;
  // 1) muestreo fino de la curva
  const fino = [];
  for (let i = 0; i < n; i++) {
    const a = P[mod(i - 1, n)], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      fino.push([0, 1, 2, 3].map((j) => catmull(a[j], b[j], c[j], d[j], t)));
    }
  }
  // 2) largo acumulado
  const acum = [0];
  for (let i = 1; i <= fino.length; i++) {
    const a = fino[i - 1], b = fino[i % fino.length];
    acum.push(acum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = acum[fino.length];
  // 3) se vuelve a muestrear cada DS metros
  const cant = Math.floor(L / DS);
  const x = new Float32Array(cant), z = new Float32Array(cant), y = new Float32Array(cant), w = new Float32Array(cant);
  const tx = new Float32Array(cant), tz = new Float32Array(cant), curva = new Float32Array(cant), pe = new Float32Array(cant);
  let j = 0;
  for (let i = 0; i < cant; i++) {
    const s = (i * L) / cant;
    while (acum[j + 1] < s) j++;
    const f = (s - acum[j]) / (acum[j + 1] - acum[j] || 1);
    const a = fino[j], b = fino[(j + 1) % fino.length];
    x[i] = a[0] + (b[0] - a[0]) * f;
    z[i] = a[1] + (b[1] - a[1]) * f;
    y[i] = Math.max(0, a[2] + (b[2] - a[2]) * f);
    w[i] = a[3] + (b[3] - a[3]) * f;
  }
  const paso = L / cant;
  for (let i = 0; i < cant; i++) {
    const a = (i - 1 + cant) % cant, b = (i + 1) % cant;
    const dx = x[b] - x[a], dz = z[b] - z[a], m = Math.hypot(dx, dz) || 1;
    tx[i] = dx / m;
    tz[i] = dz / m;
  }
  for (let i = 0; i < cant; i++) {
    const a = (i - 6 + cant) % cant, b = (i + 6) % cant;
    const cruz = tx[a] * tz[b] - tz[a] * tx[b];
    curva[i] = Math.asin(Math.max(-1, Math.min(1, cruz))) / (12 * paso);
  }
  // muestra más cercana a un punto del mundo (para ubicar cosas por coordenadas)
  const cercaDe = (px, pz) => {
    let mejor = 0, md = Infinity;
    for (let i = 0; i < cant; i++) {
      const dd = (x[i] - px) ** 2 + (z[i] - pz) ** 2;
      if (dd < md) { md = dd; mejor = i; }
    }
    return mejor;
  };
  const sDe = (v) => (Array.isArray(v) ? cercaDe(v[0], v[1]) * paso : v * L);
  const iRampa = def.rampa == null ? -1 : Math.round(sDe(def.rampa) / paso) % cant;
  // meseta: la pista se queda alta hasta la rampa y ahí se corta (cae al piso)
  if (def.meseta) {
    const desde = cercaDe(...def.meseta.desde);
    for (let i = desde; i <= iRampa; i++) y[i] = def.meseta.alto;
    for (let i = iRampa + 1; i < cant; i++) y[i] = 0;
  }
  // peralte: en las curvas marcadas el lado de afuera sube (entra y sale suave)
  for (const p of def.peralte || []) {
    const a = cercaDe(...p.desde), b = cercaDe(...p.hasta);
    for (let i = a; i <= b; i++) pe[i] = Math.sin((Math.PI * (i - a)) / (b - a)) ** 0.7 * p.maximo * Math.sign(curva[Math.round((a + b) / 2)] || 1);
  }
  // el borde de adentro queda a la altura de la pista: el eje sube lo que haga falta
  for (let i = 0; i < cant; i++) y[i] += Math.abs(pe[i]) * (w[i] + BANQUINA);

  const fichas = [];
  for (const [donde, d] of def.fichas || []) {
    const s0 = sDe(donde);
    for (let k = 0; k < 5; k++) fichas.push({ s: (s0 + k * 5.5) % L, d });
  }

  const pista = {
    id,
    nombre: def.nombre,
    decorado: def.decorado,
    L,
    cant,
    paso,
    x, y, z, w, tx, tz, curva, pe,
    iRampa,
    sRampa: iRampa < 0 ? -1e9 : iRampa * paso,
    modelo: def.modelo || null,
    planeo: !!def.planeo,
    bajada: !!def.bajada,
    sMeta: def.meta ? sDe(def.meta) : null,
    viaducto: !!def.meseta,
    cajas: def.cajas.map(sDe),
    turbos: def.turbos.map(([donde, d]) => ({ s: sDe(donde), d, largo: 10, ancho: 4.2 })),
    fichas,
    // punto de la pista en la distancia s (cualquier número: da la vuelta solo), con corrimiento lateral d
    // (d > 0 es a la izquierda del sentido de marcha)
    punto(s, d = 0) {
      const u = mod(s, L) / paso;
      const i = Math.floor(u) % cant, k = (i + 1) % cant, f = u - Math.floor(u);
      const px = x[i] + (x[k] - x[i]) * f, pz = z[i] + (z[k] - z[i]) * f;
      const qx = tx[i] + (tx[k] - tx[i]) * f, qz = tz[i] + (tz[k] - tz[i]) * f;
      const m = Math.hypot(qx, qz) || 1;
      const ux = qx / m, uz = qz / m;
      // la rampa es un corte: no se mezcla la altura de arriba con la de abajo
      const corte = Math.abs(y[k] - y[i]) > 3;
      const peI = pe[i] + (pe[k] - pe[i]) * f;
      const yc = corte ? y[i] : y[i] + (y[k] - y[i]) * f;
      return { x: px + uz * d, z: pz - ux * d, y: yc + peI * d, tx: ux, tz: uz, w: w[i] + (w[k] - w[i]) * f, pe: peI, rumbo: Math.atan2(-ux, -uz) };
    },
    // Dónde está (x, z) respecto de la pista: s (distancia sobre la vuelta) y d (corrimiento lateral).
    // `cerca` es la muestra anterior (para buscar cerca y no confundir tramos que pasan cerca).
    proyectar(px, pz, cerca = null) {
      let mejor = -1, md = Infinity;
      const buscar = (desde, hasta) => {
        for (let q = desde; q <= hasta; q++) {
          const i = mod(q, cant);
          const dd = (x[i] - px) ** 2 + (z[i] - pz) ** 2;
          if (dd < md) { md = dd; mejor = i; }
        }
      };
      if (cerca == null) buscar(0, cant - 1);
      else buscar(cerca - 45, cerca + 45);
      const i = mejor, k = (i + 1) % cant, h = (i - 1 + cant) % cant;
      const sobre = (a, b) => {
        const ex = x[b] - x[a], ez = z[b] - z[a];
        const l2 = ex * ex + ez * ez || 1;
        const t = Math.max(0, Math.min(1, ((px - x[a]) * ex + (pz - z[a]) * ez) / l2));
        const cx = x[a] + ex * t, cz = z[a] + ez * t;
        return { t, dist: (px - cx) ** 2 + (pz - cz) ** 2, a };
      };
      const r1 = sobre(i, k), r2 = sobre(h, i);
      const r = r1.dist <= r2.dist ? r1 : r2;
      const s = (r.a + r.t) * paso;
      const p = this.punto(s);
      const d = (px - p.x) * p.tz - (pz - p.z) * p.tx;
      return { s, d, i: mod(Math.round(s / paso), cant), y: p.y + p.pe * d, w: p.w, pe: p.pe };
    },
    // casilleros de largada (atrás de la línea, de a dos)
    largada(lugar) {
      if (def.bajada) {
        // en la nieve se larga de a cuatro, todos en fila, justo atrás de la tranquera
        const p = this.punto(-2 - Math.floor(lugar / 4) * 3.4, ((lugar % 4) - 1.5) * 3.2);
        return { ...p, s: -2 - Math.floor(lugar / 4) * 3.4 };
      }
      const fila = Math.floor(lugar / 2);
      const lado = lugar % 2 ? -1 : 1;
      const s = -7 - fila * 6.5 - (lugar % 2) * 2.2;
      const p = this.punto(s, lado * 3.6);
      return { ...p, s };
    },
  };
  cache.set(id, pista);
  return pista;
}

// Cuánto avanzó un kart en toda la carrera (vueltas completas + metros de la vuelta).
export const avanceTotal = (vuelta, s, L) => vuelta * L + s;
