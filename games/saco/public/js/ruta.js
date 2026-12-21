// El robo del saco: el recorrido y las reglas de la persecución. Todo lo de acá es puro (sin navegador):
// lo usan el juego y los tests.
//
// El recorrido es de ida, por un pueblo navideño cerrado (casas a los dos lados), y tiene tres actos:
//   I.   Main Street: de los boxes del taller por la calle principal. Bifurcación 1: la vuelta larga
//        por el mercado o el callejón de los caramelos.
//   II.  Frozen Square: los gigantes de hielo se asoman entre las casas, golpean la calle y tiran rocas.
//        Bifurcación 2: la vuelta larga o el callejón del hielo.
//   III. Castle Hill: el gran gigante cruza la avenida y al final está el castillo de Navidad, la meta.
//        Si Elidiprimio entra con el saco, se escapó.
// Por las rutas largas va Elidiprimio y se le caen los regalos. Los atajos son más cortos y tienen
// polvo de estrellas (para el vuelo de los renos), pero ningún regalo.
// El kart usa la misma física que La Carrera de Elidiprimio: este módulo le arma una "pista" que sabe
// por cuál camino va.

export const DS = 1; // metros entre muestras
export const ATAJO = 100000; // las distancias del atajo j van corridas en ATAJO * (j + 1)

// [x, z, medio ancho]. Sale de los boxes hacia +x. Calles angostas: lo que se luce es la decoración.
export const PUNTOS_RUTA = [
  [-50, 0, 5], [0, 0, 5], [70, 0, 5], [115, 12, 5], [142, 45, 5], [148, 90, 5],
  [156, 118, 5], // bifurcación 1 (derecho: el callejón)
  [180, 142, 5], [218, 165, 5], [250, 200, 5], [256, 252, 5], [226, 287, 5], [182, 300, 5],
  [152, 318, 5], // se juntan
  [146, 350, 5], [146, 390, 5.2], // fin de Main Street
  [160, 430, 5.2], [195, 455, 5.2], [240, 462, 5.2],
  [290, 470, 5.2], // bifurcación 2 (derecho: el callejón del hielo)
  [342, 488, 5.2], [370, 535, 5.2], [366, 595, 5.2], [325, 630, 5.2],
  [262, 632, 5.2], // se juntan
  [238, 660, 5.2], [232, 700, 5.2], // fin de la plaza
  [222, 745, 5.5], [195, 780, 5.5], [162, 805, 5.5], [140, 845, 5.5], [145, 895, 5.5],
  [170, 935, 5.5], [200, 965, 6], [210, 1010, 6], [210, 1060, 6.5],
];
export const PUNTOS_ATAJOS = [
  // Candy Lane: el callejón de los caramelos
  [[148, 96, 3.6], [150, 118, 3.6], [151, 165, 3.4], [153, 225, 3.4], [152, 292, 3.6], [152, 318, 3.6], [151, 330, 3.6]],
  // Icicle Alley: el callejón del hielo
  [[262, 466.8, 3.6], [282, 471, 3.6], [293, 488, 3.6], [296, 520, 3.4], [295, 575, 3.4], [284, 612, 3.6], [266, 630, 3.6], [252, 636, 3.6]],
];
export const NOMBRES_ATAJO = ['Candy Lane', 'Icicle Alley'];
export const ACTOS = [
  { n: 'I', nombre: 'Main Street', lema: 'He’s getting away' },
  { n: 'II', nombre: 'Frozen Square', lema: 'The ice giants are awake' },
  { n: 'III', nombre: 'Castle Hill', lema: 'Stop him before the gate' },
];
// los puntos donde termina cada acto (en PUNTOS_RUTA)
const FIN_ACTO = [[146, 372], [238, 660]];
export const S_META_DESDE_FIN = 48; // la meta (la puerta del palacio) queda a esta distancia del final
export const CADA_REGALO = 19; // cada cuántos metros se le cae uno a Elidiprimio
export const RADIO_REGALO = 2.4;
export const RADIO_ATRAPA = 2.7;

// Las tres dificultades. min: regalos para poder frenarlo. vel: qué tan rápido va Elidiprimio.
// carbon: cada cuántos segundos tira bolsas de carbón (Infinity: nunca). trampa: chance de que un regalo
// sea trampa. pierde: regalos que se caen con cada golpe. aviso: segundos que avisa un gigante antes de
// golpear. bolas: bolas de nieve al empezar. niebla: hasta dónde se ve.
export const DIFICULTADES = {
  facil: { id: 'facil', nombre: 'Elf', min: 14, crucero: 29, galleta: 19, vel: 0.95, carbon: 8, trampa: 0, pierde: 1, aviso: 1.5, bolas: 2, niebla: 1, par: 88 },
  normal: { id: 'normal', nombre: 'Santa', min: 22, crucero: 28.6, galleta: 14, vel: 1.012, carbon: 5, trampa: 0.14, pierde: 2, aviso: 1.15, bolas: 1, niebla: 1, par: 82 },
  dificil: { id: 'dificil', nombre: 'Blizzard', min: 30, crucero: 28.3, galleta: 10, vel: 1.045, carbon: 3.4, trampa: 0.24, pierde: 3, aviso: 0.9, bolas: 0, niebla: 0.7, par: 78 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

// Un camino abierto (no da la vuelta) muestreado cada DS metros. Tiene la misma forma que las pistas de los karts.
export function crearCamino(P, nombre = 'camino') {
  const n = P.length;
  const fino = [];
  for (let i = 0; i < n - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)];
    for (let k = 0; k < 60; k++) fino.push([0, 1, 2].map((j) => catmull(a[j], b[j], c[j], d[j], k / 60)));
  }
  fino.push(P[n - 1].slice(0, 3));
  const acum = [0];
  for (let i = 1; i < fino.length; i++) acum.push(acum[i - 1] + Math.hypot(fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]));
  const L = acum[fino.length - 1];
  const cant = Math.floor(L / DS) + 1;
  const paso = L / (cant - 1);
  const x = new Float32Array(cant), z = new Float32Array(cant), y = new Float32Array(cant), w = new Float32Array(cant);
  const tx = new Float32Array(cant), tz = new Float32Array(cant), curva = new Float32Array(cant), pe = new Float32Array(cant);
  let j = 0;
  for (let i = 0; i < cant; i++) {
    const s = i * paso;
    while (j < fino.length - 2 && acum[j + 1] < s) j++;
    const f = clamp((s - acum[j]) / (acum[j + 1] - acum[j] || 1), 0, 1);
    const a = fino[j], b = fino[j + 1];
    x[i] = a[0] + (b[0] - a[0]) * f;
    z[i] = a[1] + (b[1] - a[1]) * f;
    w[i] = a[2] + (b[2] - a[2]) * f;
  }
  for (let i = 0; i < cant; i++) {
    const a = Math.max(0, i - 1), b = Math.min(cant - 1, i + 1);
    const dx = x[b] - x[a], dz = z[b] - z[a], m = Math.hypot(dx, dz) || 1;
    tx[i] = dx / m;
    tz[i] = dz / m;
  }
  for (let i = 0; i < cant; i++) {
    const a = Math.max(0, i - 6), b = Math.min(cant - 1, i + 6);
    const cruz = tx[a] * tz[b] - tz[a] * tx[b];
    curva[i] = Math.asin(clamp(cruz, -1, 1)) / (Math.max(1, b - a) * paso);
  }
  return {
    nombre, L, cant, paso, x, y, z, w, tx, tz, curva, pe,
    sRampa: -1, iRampa: -1, planeo: false, viaducto: false,
    cajas: [], turbos: [], fichas: [],
    // punto a la distancia s (se recorta a los extremos), corrido d metros a la izquierda
    punto(s, d = 0) {
      const u = clamp(s, 0, L) / paso;
      const i = Math.min(cant - 2, Math.floor(u)), k = i + 1, f = u - i;
      const px = x[i] + (x[k] - x[i]) * f, pz = z[i] + (z[k] - z[i]) * f;
      const qx = tx[i] + (tx[k] - tx[i]) * f, qz = tz[i] + (tz[k] - tz[i]) * f;
      const m = Math.hypot(qx, qz) || 1;
      const ux = qx / m, uz = qz / m;
      return { x: px + uz * d, z: pz - ux * d, y: 0, tx: ux, tz: uz, w: w[i] + (w[k] - w[i]) * f, pe: 0, rumbo: Math.atan2(-ux, -uz) };
    },
    proyectar(px, pz, cerca = null) {
      let mejor = 0, md = Infinity;
      const desde = cerca == null ? 0 : Math.max(0, cerca - 45), hasta = cerca == null ? cant - 1 : Math.min(cant - 1, cerca + 45);
      for (let i = desde; i <= hasta; i++) {
        const dd = (x[i] - px) ** 2 + (z[i] - pz) ** 2;
        if (dd < md) { md = dd; mejor = i; }
      }
      const sobre = (a, b) => {
        const ex = x[b] - x[a], ez = z[b] - z[a];
        const l2 = ex * ex + ez * ez || 1;
        const t = clamp(((px - x[a]) * ex + (pz - z[a]) * ez) / l2, 0, 1);
        return { t, dist: (px - x[a] - ex * t) ** 2 + (pz - z[a] - ez * t) ** 2, a };
      };
      const r1 = mejor < cant - 1 ? sobre(mejor, mejor + 1) : null, r2 = mejor > 0 ? sobre(mejor - 1, mejor) : null;
      const r = !r2 || (r1 && r1.dist <= r2.dist) ? r1 : r2;
      const s = (r.a + r.t) * paso;
      const p = this.punto(s);
      const d = (px - p.x) * p.tz - (pz - p.z) * p.tx;
      return { s, d, i: Math.round(s / paso), y: 0, w: p.w, pe: 0 };
    },
  };
}

// cuál atajo es una distancia corrida (-1: la ruta)
export const cualAtajo = (s) => (s >= ATAJO / 2 ? Math.floor((s + ATAJO / 2) / ATAJO) - 1 : -1);

// La "pista" que maneja el kart: la ruta y los atajos juntos. k.i también va corrida, así se sabe en
// qué camino está.
export function crearRecorrido() {
  const ruta = crearCamino(PUNTOS_RUTA, 'ruta');
  const atajos = PUNTOS_ATAJOS.map((P, j) => {
    const c = crearCamino(P, 'atajo' + j);
    const sA = ruta.proyectar(c.x[10], c.z[10]).s;
    const sB = ruta.proyectar(c.x[c.cant - 11], c.z[c.cant - 11]).s;
    return { c, j, off: ATAJO * (j + 1), sA, sB, iA: Math.round(sA / ruta.paso), iB: Math.round(sB / ruta.paso) };
  });
  const actos = [0, ...FIN_ACTO.map(([x, z]) => ruta.proyectar(x, z).s)];
  const sMeta = ruta.L - S_META_DESDE_FIN;
  const rec = {
    ruta, atajos, actos, sMeta,
    // compatibilidad con el recorrido de un solo atajo
    atajo: atajos[0].c, sA: atajos[0].sA, sB: atajos[0].sB,
    L: ruta.L, paso: ruta.paso, cant: ruta.cant, curva: ruta.curva, pe: ruta.pe, w: ruta.w,
    sRampa: -1, planeo: false,
    enAtajo: (s) => s >= ATAJO / 2,
    cualAtajo,
    // en qué acto está (0, 1 o 2) un punto de la ruta o de un atajo
    acto(s) {
      const e = rec.equivalente(s);
      return e >= actos[2] ? 2 : e >= actos[1] ? 1 : 0;
    },
    punto(s, d = 0) {
      const j = cualAtajo(s);
      return j >= 0 ? atajos[j].c.punto(s - atajos[j].off, d) : ruta.punto(s, d);
    },
    proyectar(px, pz, cerca = null) {
      const corrido = (a, q) => ({ ...q, s: q.s + a.off, i: q.i + a.off });
      const j = cerca == null ? -1 : cualAtajo(cerca);
      if (j >= 0) {
        const a = atajos[j];
        const qa = a.c.proyectar(px, pz, cerca - a.off);
        // en las puntas del atajo se vuelve a la ruta cuando está más cerca de ella
        if (qa.s > a.c.L - 40 || qa.s < 40) {
          const qm = ruta.proyectar(px, pz, qa.s < 40 ? a.iA : a.iB);
          if (Math.abs(qm.d) < Math.abs(qa.d)) return qm;
        }
        return corrido(a, qa);
      }
      const qm = ruta.proyectar(px, pz, cerca);
      // en una bifurcación: si va más derecho por el atajo que por la ruta, entra al atajo
      for (const a of atajos) {
        if (qm.s > a.sA - 5 && qm.s < a.sA + 70) {
          const qa = a.c.proyectar(px, pz);
          if (qa.s > 12 && qa.s < a.c.L * 0.5 && Math.abs(qa.d) < Math.abs(qm.d) && Math.abs(qm.d) > qm.w * 0.45) return corrido(a, qa);
        }
      }
      return qm;
    },
    // en qué punto de la ruta "equivale" estar: en un atajo, lo que falta para llegar a su punta se descuenta
    equivalente(s) {
      const j = cualAtajo(s);
      if (j < 0) return s;
      const a = atajos[j];
      return a.sB - Math.max(0, a.c.L - 10 - (s - a.off));
    },
    largada(lugar) {
      const s = 34 - lugar * 9;
      const p = ruta.punto(s, lugar === 0 ? 0 : 2.6);
      return { ...p, s };
    },
  };
  return rec;
}

// ------------------------------------------------------------------ Elidiprimio y los regalos

export const azar = (semilla) => () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);

export function crearLadron(rec, dif = DIFICULTADES.normal, s = 34) {
  return {
    ...rec.ruta.punto(s), s, d: 0, v: 0, h: rec.ruta.punto(s).rumbo, inmune: 0,
    proximo: 60, turbo: 0, aturdido: 0, escapo: false, regalos: 0, azar: azar(1234), fase: 0,
    dif, carbon: dif.carbon, tira: 0,
  };
}

// Qué tan rápido va según cuánto le lleva al que lo persigue (en metros de ruta).
export function velocidadLadron(ventaja, curva = 0, dif = DIFICULTADES.normal) {
  // se ajusta a lo que le lleva: si lo dejan muy atrás afloja (la persecución siempre está viva)
  let v = ventaja > 150 ? 19.5 : ventaja > 100 ? 22 : ventaja > 60 ? 24.8 : ventaja > 30 ? 26.6 : 27.6;
  const c = Math.abs(curva);
  if (c > 0.012) v *= clamp(1 - (c - 0.012) * 8, 0.7, 1);
  return v * dif.vel;
}

// Avanza a Elidiprimio. Devuelve los eventos:
//   { tipo: 'regalo', regalo }  se le cayó un regalo (o una trampa, con regalo.trampa)
//   { tipo: 'carbon', bolsa }   tiró una bolsa de carbón para atrás
//   { tipo: 'meta' }            llegó a la puerta del palacio
// listo: Papá Noel ya tiene los regalos para poder frenarlo. Mientras no los tenga, Elidiprimio se le
// escapa con turbo de caramelo cada vez que lo alcanza (lo deja juntar regalos, pero no agarrarlo).
export function moverLadron(L, rec, ventaja, dt, arrancado = true, listo = false) {
  const ev = [];
  if (L.escapo) return ev;
  const i = Math.min(rec.ruta.cant - 1, Math.floor(L.s / rec.ruta.paso) + 12);
  let vObj = arrancado ? velocidadLadron(ventaja, rec.ruta.curva[i], L.dif) : 0;
  if (arrancado && !listo && ventaja < 12) vObj = Math.max(vObj, ventaja < 0 ? 36 : 33);
  // si Papá Noel lo pasó (por un atajo), apura para volver a pasarlo: ahí se lo puede agarrar
  if (arrancado && listo && ventaja < 0) vObj = Math.max(vObj, 30.5);
  if (L.inmune > 0) L.inmune -= dt;
  if (L.aturdido > 0) { vObj *= .8; L.aturdido = Math.max(0, L.aturdido - dt); }
  else if (L.turbo > 0) { vObj = 36; L.turbo -= dt; }
  L.v += clamp(vObj - L.v, -(L.aturdido > 0 ? 40 : 18) * dt, 15 * dt);
  L.s += L.v * dt;
  if (arrancado) L.fase += dt;
  // zigzaguea un poco (no va por el medio como un tren)
  const p0 = rec.ruta.punto(L.s);
  L.d = Math.sin(L.fase * 0.7) * (p0.w - 3) * 0.55;
  const p = rec.ruta.punto(L.s, L.d);
  L.x = p.x; L.z = p.z; L.y = p.y; L.h = p.rumbo;
  if (L.tira > 0) L.tira -= dt;
  if (!arrancado) return ev;
  if (L.s >= L.proximo && L.s < rec.sMeta - 40) {
    L.proximo += CADA_REGALO;
    ev.push({ tipo: 'regalo', regalo: soltarRegalo(L, rec, L.azar() < L.dif.trampa && L.regalos >= 3) });
  }
  // las bolsas de carbón: solo si lo vienen siguiendo de cerca (entre 12 y 70 metros)
  L.carbon -= dt;
  if (L.carbon <= 0 && ventaja > 12 && ventaja < 70 && L.aturdido <= 0 && L.s < rec.sMeta - 60) {
    L.carbon = L.dif.carbon * (0.8 + L.azar() * 0.5);
    L.tira = 0.6;
    ev.push({ tipo: 'carbon', bolsa: tirarCarbon(L, rec) });
  }
  if (L.s >= rec.sMeta) {
    L.escapo = true;
    ev.push({ tipo: 'meta' });
  }
  return ev;
}

// Una ráfaga no encadena frenazos. Sigue tirando regalos al recibir el impacto.
export const FRENO_NIEVE = .45;
export function impactoNieve(L) {
  if (L.inmune > 0) return false;
  L.aturdido = FRENO_NIEVE;
  L.inmune = 1.8;
  return true;
}
let nCosa = 0;
// Un regalo sale volando del saco: sube, cae atrás y para un costado, siempre adentro de la calle.
export function soltarRegalo(L, rec, trampa = false) {
  const r = L.azar;
  const w = rec.ruta.punto(L.s).w;
  const dObj = clamp((r() * 2 - 1) * (w - 1.6), -(w - 1.6), w - 1.6);
  const vuelo = 0.9;
  L.regalos++;
  return {
    id: ++nCosa,
    s: L.s - 1.4, d: L.d, h: 1.6,
    vs: L.v * 0.45, vd: ((L.regalos === 1 ? 1.8 : dObj) - L.d) / vuelo, vh: 4.6,
    suelo: false, tomado: false, t: 0, trampa,
    color: Math.floor(r() * 5),
  };
}

// Los regalos que se le caen al trineo con un golpe: salen para adelante y para los costados.
export function regalosDelGolpe(k, rec, n, r = Math.random) {
  const out = [];
  const s0 = rec.equivalente(k.s);
  const w = rec.ruta.punto(s0).w;
  for (let i = 0; i < n; i++) {
    const dObj = clamp((r() * 2 - 1) * (w - 1.6), -(w - 1.6), w - 1.6);
    out.push({
      id: ++nCosa, s: s0 + 2, d: clamp(k.d || 0, -(w - 1.2), w - 1.2), h: 1.2,
      vs: 9 + r() * 7, vd: (dObj - (k.d || 0)) / 1.1, vh: 5 + r() * 2,
      suelo: false, tomado: false, t: 0, trampa: false, perdido: true, espera: 0.7,
      color: Math.floor(r() * 5),
    });
  }
  return out;
}

// La bolsa de carbón: Elidiprimio la tira para atrás, apuntando más o menos al medio de la calle.
export function tirarCarbon(L, rec) {
  const r = L.azar;
  const w = rec.ruta.punto(L.s).w;
  const dObj = clamp((r() * 2 - 1) * (w - 2.2), -(w - 2.2), w - 2.2);
  const atras = 14 + r() * 10; // cuántos metros detrás de él cae
  const h = 1.8, vh = 5.2;
  const vuelo = (vh + Math.sqrt(vh * vh + 2 * 12 * h)) / 12; // lo que tarda en caer (gravedad 12)
  // la bolsa queda quieta en el piso: en ese tiempo él avanzó L.v * vuelo, así que va para atrás
  return {
    id: ++nCosa, tipo: 'carbon',
    s: L.s - 0.8, d: L.d, h, sObj: L.s - atras, dObj,
    vs: -(atras - 0.8) / vuelo, vd: (dObj - L.d) / vuelo, vh,
    suelo: false, r: 1.15, t: 0,
  };
}

// El regalo (o la bolsa) en el aire, en coordenadas de la ruta (rebota una vez al caer).
export function moverRegalo(g, rec, dt) {
  g.t += dt;
  if (g.espera > 0) g.espera -= dt;
  if (g.suelo) return;
  g.s += g.vs * dt;
  g.d += g.vd * dt;
  g.vh -= 12 * dt;
  g.h += g.vh * dt;
  const w = rec.ruta.punto(g.s).w;
  g.d = clamp(g.d, -(w - 1.2), w - 1.2);
  if (g.h <= 0) {
    g.h = 0;
    if (g.vh < -3 && g.tipo !== 'carbon') { g.vh *= -0.32; g.vs *= 0.5; g.vd *= 0.4; }
    else { g.suelo = true; g.vh = g.vs = g.vd = 0; }
  }
}

export function dondeRegalo(g, rec) {
  const p = rec.ruta.punto(g.s, g.d);
  return { x: p.x, y: g.h, z: p.z };
}

// ¿Lo agarra el kart? También se atajan en el aire (Papá Noel estira el brazo). Los que se le
// acaban de caer tardan un ratito en poder agarrarse.
export function tocaRegalo(g, k, rec, radio = RADIO_REGALO) {
  if (g.tomado || g.h > 2.3 || g.espera > 0) return false;
  const p = dondeRegalo(g, rec);
  return Math.hypot(p.x - k.x, p.z - k.z) < radio;
}

export const tocaLadron = (L, k) => !L.escapo && Math.hypot(L.x - k.x, L.z - k.z) < RADIO_ATRAPA && Math.abs((L.y || 0) - (k.y || 0)) < 1.5;

// Las estrellas que llenan el polvo mágico. Los atajos traen más (el premio de cortar camino).
export function crearEstrellas(rec) {
  const out = [];
  const r = azar(77);
  const fila = (cam, s0, d0, d1, n, base) => {
    for (let i = 0; i < n; i++) {
      const s = s0 + i * 4;
      const w = cam.punto(s).w;
      const d = clamp(d0 + ((d1 - d0) * i) / Math.max(1, n - 1), -(w - 1.4), w - 1.4);
      out.push({ id: ++nCosa, s: base + s, d, tomada: false });
    }
  };
  // en la ruta: hileras sueltas, algunas cruzadas (hay que ir a buscarlas)
  for (let s = 120; s < rec.sMeta - 80; s += 95 + r() * 40) {
    const d0 = (r() * 2 - 1) * 5;
    fila(rec.ruta, s, d0, r() < 0.5 ? d0 : -d0, 4, 0);
  }
  // en los atajos: hileras largas por el medio
  for (const a of rec.atajos) for (let s = 30; s < a.c.L - 40; s += 45) fila(a.c, s, 0, 0, 5, a.off);
  return out;
}

// Los montones de nieve brillantes al costado: dan una bola de nieve cada uno.
export function crearMontones(rec) {
  const out = [];
  let lado = 1;
  for (let s = 160; s < rec.sMeta - 60; s += 130) {
    const w = rec.ruta.punto(s).w;
    out.push({ id: ++nCosa, s, d: lado * (w - 1.3), tomado: false });
    lado = -lado;
  }
  return out;
}

// La nota de la partida: estrellas (1 a 3) según si ganó, el tiempo y los regalos de más.
export function estrellasDe({ gano, t, regalos }, dif) {
  if (!gano) return 0;
  let n = 1;
  if (t <= dif.par) n++;
  if (regalos >= dif.min + 10) n++;
  return n;
}
