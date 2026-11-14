// La Picada: la pista. Todo lo de acá es puro (sin navegador), así lo usan el juego, el servidor y los tests.
// El circuito es una curva cerrada que pasa por unos puntos de control; se muestrea cada 1 m y de ahí sale
// todo: por dónde va el asfalto, el pasto, los muros, las cajas de ítems, los turbos y la rampa.

export const DS = 1; // metros entre muestras
export const BANQUINA = 3.6; // pasto entre el asfalto y el muro

// [x, z, altura, medio ancho del asfalto]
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

export const PISTAS = {
  colegio: {
    nombre: 'Circuito del Colegio',
    puntos: COLEGIO,
    // en qué fracción de la vuelta están las cosas
    cajas: [0.16, 0.47, 0.78],
    turbos: [[0.29, -3.2], [0.64, 2.8], [0.9, -2.6]],
    rampa: 0.395, // la punta de la loma
  },
};

const mod = (a, n) => ((a % n) + n) % n;

// Curva cerrada de Catmull-Rom (centrípeta no hace falta: los puntos están bien espaciados).
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function crearPista(id = 'colegio') {
  const def = PISTAS[id] || PISTAS.colegio;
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
  const tx = new Float32Array(cant), tz = new Float32Array(cant), curva = new Float32Array(cant);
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
  // cuánto dobla en cada punto (para los bots y los cordones)
  for (let i = 0; i < cant; i++) {
    const a = (i - 6 + cant) % cant, b = (i + 6) % cant;
    const cruz = tx[a] * tz[b] - tz[a] * tx[b];
    curva[i] = Math.asin(Math.max(-1, Math.min(1, cruz))) / (12 * paso);
  }
  // la rampa: desde la punta de la loma el piso cae de golpe (y el kart sale volando)
  const iRampa = Math.round(def.rampa * cant);

  const pista = {
    id: PISTAS[id] ? id : 'colegio',
    nombre: def.nombre,
    L,
    cant,
    paso,
    x, y, z, w, tx, tz, curva,
    iRampa,
    sRampa: iRampa * paso,
    cajas: def.cajas.map((f) => f * L),
    turbos: def.turbos.map(([f, d]) => ({ s: f * L, d, largo: 9, ancho: 3.4 })),
    // punto de la pista en la distancia s (cualquier número: da la vuelta solo), con corrimiento lateral d
    // (d > 0 es a la izquierda del sentido de marcha)
    punto(s, d = 0) {
      const u = mod(s, L) / paso;
      const i = Math.floor(u) % cant, k = (i + 1) % cant, f = u - Math.floor(u);
      const px = x[i] + (x[k] - x[i]) * f, pz = z[i] + (z[k] - z[i]) * f;
      const qx = tx[i] + (tx[k] - tx[i]) * f, qz = tz[i] + (tz[k] - tz[i]) * f;
      const m = Math.hypot(qx, qz) || 1;
      const ux = qx / m, uz = qz / m;
      // izquierda del sentido de marcha = (tz, -tx) girado: en un mundo con +x adelante, la izquierda es -z
      return { x: px + uz * d, z: pz - ux * d, y: y[i] + (y[k] - y[i]) * f, tx: ux, tz: uz, w: w[i] + (w[k] - w[i]) * f, rumbo: Math.atan2(-ux, -uz) };
    },
    // Dónde está (x, z) respecto de la pista: s (distancia sobre la vuelta) y d (corrimiento lateral).
    // `pista` es la muestra de la vuelta anterior (para buscar cerca y no confundir tramos que pasan cerca).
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
      else buscar(cerca - 40, cerca + 40);
      // ajuste fino sobre el tramo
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
      // lado: proyección sobre la izquierda del sentido de marcha
      const d = (px - p.x) * p.tz - (pz - p.z) * p.tx;
      return { s, d, i: mod(Math.round(s / paso), cant), y: p.y, w: p.w };
    },
    // casilleros de largada (atrás de la línea, de a dos)
    largada(lugar) {
      const fila = Math.floor(lugar / 2);
      const lado = lugar % 2 ? -1 : 1;
      const s = -7 - fila * 6.5 - (lugar % 2) * 2.2;
      const p = this.punto(s, lado * 3.4);
      return { ...p, s };
    },
  };
  return pista;
}

// Cuánto avanzó un kart en toda la carrera (vueltas completas + metros de la vuelta).
export const avanceTotal = (vuelta, s, L) => vuelta * L + s;
