// El robo del saco: el recorrido por el pueblo nevado y las reglas de la persecución.
// Todo lo de acá es puro (sin navegador): lo usan el juego y los tests.
//
// El recorrido es de ida (de los boxes a la salida del pueblo) y tiene dos caminos en el medio:
// la ruta larga, que da la vuelta por la plaza (por ahí se escapa Elidiprimio y se le caen los regalos),
// y el atajo por la laguna congelada, más corto pero sin regalos. El kart usa la misma física que en
// La Carrera de Elidiprimio: este módulo le arma una "pista" que sabe por cuál de los dos caminos va.

export const DS = 1; // metros entre muestras
export const ATAJO = 100000; // las distancias del atajo van corridas en este número (para no confundirlas)

// [x, z, medio ancho]. Sale de los boxes hacia +x.
export const PUNTOS_RUTA = [
  [-60, 0, 8.5],
  [0, 0, 8.5],
  [70, 0, 8.5],
  [115, 15, 8],
  [140, 50, 8],
  [148, 100, 8],
  [150, 160, 8], // A: la bifurcación (derecho es el atajo, a la izquierda la ruta larga)
  [180, 200, 8],
  [240, 230, 8],
  [270, 270, 8],
  [260, 320, 8],
  [210, 350, 8],
  [165, 370, 8],
  [150, 395, 8], // B: se juntan los dos caminos
  [150, 440, 8],
  [135, 490, 8],
  [95, 520, 8],
  [40, 525, 8],
  [-10, 505, 8],
  [-40, 470, 8.5],
  [-50, 420, 9],
  [-50, 360, 9],
];
export const PUNTOS_ATAJO = [
  [150, 150, 5],
  [150, 160, 5],
  [151, 220, 4.6],
  [152, 280, 4.4],
  [151, 340, 4.6],
  [150, 395, 5],
  [150, 405, 5],
];
export const S_META_DESDE_FIN = 45; // la meta (la boca del túnel) queda a esta distancia del final
export const REGALOS_MIN = 15; // cuántos hay que recuperar para que el robo cuente como frustrado
export const CADA_REGALO = 26; // cada cuántos metros se le cae uno a Elidiprimio
export const RADIO_REGALO = 2.4;
export const RADIO_ATRAPA = 2.7;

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
  const camino = {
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
  return camino;
}

// La "pista" que maneja el kart: la ruta y el atajo juntos. Las distancias del atajo van corridas en ATAJO.
// k.i (la muestra donde quedó el kart) también va corrida, así se sabe en qué camino está.
export function crearRecorrido() {
  const ruta = crearCamino(PUNTOS_RUTA, 'ruta');
  const atajo = crearCamino(PUNTOS_ATAJO, 'atajo');
  const sA = ruta.proyectar(atajo.x[10], atajo.z[10]).s;
  const sB = ruta.proyectar(atajo.x[atajo.cant - 11], atajo.z[atajo.cant - 11]).s;
  const iA = Math.round(sA / ruta.paso), iB = Math.round(sB / ruta.paso);
  const sMeta = ruta.L - S_META_DESDE_FIN;
  const rec = {
    ruta, atajo, sA, sB, sMeta,
    L: ruta.L, paso: ruta.paso, cant: ruta.cant, curva: ruta.curva, pe: ruta.pe, w: ruta.w,
    sRampa: -1, planeo: false,
    enAtajo: (s) => s >= ATAJO / 2,
    punto(s, d = 0) {
      return s >= ATAJO / 2 ? atajo.punto(s - ATAJO, d) : ruta.punto(s, d);
    },
    proyectar(px, pz, cerca = null) {
      const deAtajo = (q) => ({ ...q, s: q.s + ATAJO, i: q.i + ATAJO });
      if (cerca != null && cerca >= ATAJO / 2) {
        const qa = atajo.proyectar(px, pz, cerca - ATAJO);
        // en las puntas del atajo se vuelve a la ruta cuando está más cerca de ella
        if (qa.s > atajo.L - 40 || qa.s < 40) {
          const qm = ruta.proyectar(px, pz, qa.s < 40 ? iA : iB);
          if (Math.abs(qm.d) < Math.abs(qa.d)) return qm;
        }
        return deAtajo(qa);
      }
      const qm = ruta.proyectar(px, pz, cerca);
      // en la bifurcación: si va más derecho por el atajo que por la ruta, entra al atajo
      if (qm.s > sA - 5 && qm.s < sA + 70) {
        const qa = atajo.proyectar(px, pz);
        if (qa.s > 12 && qa.s < atajo.L * 0.5 && Math.abs(qa.d) < Math.abs(qm.d)) return deAtajo(qa);
      }
      return qm;
    },
    // en qué punto de la ruta "equivale" estar: en el atajo, lo que falta para llegar a B se descuenta de sB
    equivalente(s) {
      if (s < ATAJO / 2) return s;
      return sB - Math.max(0, atajo.L - 10 - (s - ATAJO));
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

const azar = (semilla) => () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);

export function crearLadron(rec, s = 34) {
  return { s, d: 0, v: 0, h: rec.ruta.punto(s).rumbo, x: 0, z: 0, y: 0, proximo: 60, turbo: 0, escapo: false, regalos: 0, azar: azar(1234), fase: 0 };
}

// Qué tan rápido va según cuánto le lleva al que lo persigue (en metros de ruta).
export function velocidadLadron(ventaja, curva = 0) {
  let v = ventaja > 140 ? 23.5 : ventaja > 70 ? 25.8 : ventaja > 30 ? 27 : 27.6;
  const c = Math.abs(curva);
  if (c > 0.012) v *= clamp(1 - (c - 0.012) * 8, 0.7, 1);
  return v;
}

// Avanza a Elidiprimio. Devuelve los eventos: { tipo: 'regalo', regalo } cuando se le cae uno, 'meta' al llegar.
export function moverLadron(L, rec, ventaja, dt, arrancado = true) {
  const ev = [];
  if (L.escapo) return ev;
  const i = Math.min(rec.ruta.cant - 1, Math.floor(L.s / rec.ruta.paso) + 12);
  let vObj = arrancado ? velocidadLadron(ventaja, rec.ruta.curva[i]) : 0;
  if (L.turbo > 0) { vObj = 36; L.turbo -= dt; }
  L.v += clamp(vObj - L.v, -18 * dt, 15 * dt);
  L.s += L.v * dt;
  L.fase += dt;
  // zigzaguea un poco (no va por el medio como un tren)
  const p0 = rec.ruta.punto(L.s);
  L.d = Math.sin(L.fase * 0.7) * (p0.w - 3) * 0.55;
  const p = rec.ruta.punto(L.s, L.d);
  L.x = p.x; L.z = p.z; L.y = p.y; L.h = p.rumbo;
  if (L.s >= L.proximo && L.s < rec.sMeta - 40) {
    L.proximo += CADA_REGALO;
    ev.push({ tipo: 'regalo', regalo: soltarRegalo(L, rec) });
  }
  if (L.s >= rec.sMeta) {
    L.escapo = true;
    ev.push({ tipo: 'meta' });
  }
  return ev;
}

let nRegalo = 0;
// Un regalo sale volando del saco: sube, cae atrás y para un costado, siempre adentro de la calle.
export function soltarRegalo(L, rec) {
  const r = L.azar;
  const w = rec.ruta.punto(L.s).w;
  const dObj = clamp((r() * 2 - 1) * (w - 1.6), -(w - 1.6), w - 1.6);
  const vuelo = 0.9;
  L.regalos++;
  return {
    id: ++nRegalo,
    s: L.s - 1.4, d: L.d, h: 1.6,
    vs: L.v * 0.45, vd: (dObj - L.d) / vuelo, vh: 4.6,
    suelo: false, tomado: false, t: 0,
    color: Math.floor(r() * 5),
  };
}

// El regalo en el aire (rebota una vez al caer).
export function moverRegalo(g, rec, dt) {
  g.t += dt;
  if (g.suelo) return;
  g.s += g.vs * dt;
  g.d += g.vd * dt;
  g.vh -= 12 * dt;
  g.h += g.vh * dt;
  const w = rec.ruta.punto(g.s).w;
  g.d = clamp(g.d, -(w - 1.2), w - 1.2);
  if (g.h <= 0) {
    g.h = 0;
    if (g.vh < -3) { g.vh *= -0.32; g.vs *= 0.5; g.vd *= 0.4; }
    else { g.suelo = true; g.vh = g.vs = g.vd = 0; }
  }
}

export function dondeRegalo(g, rec) {
  const p = rec.ruta.punto(g.s, g.d);
  return { x: p.x, y: g.h, z: p.z };
}

// ¿Lo agarra el kart? Solo cuando está cerca del piso (los que van por el aire se esquivan solos).
export function tocaRegalo(g, k, rec) {
  if (g.tomado || g.h > 2.3) return false; // también se atajan en el aire (Papá Noel estira el brazo)
  const p = dondeRegalo(g, rec);
  return Math.hypot(p.x - k.x, p.z - k.z) < RADIO_REGALO;
}

export const tocaLadron = (L, k) => !L.escapo && Math.hypot(L.x - k.x, L.z - k.z) < RADIO_ATRAPA && Math.abs((L.y || 0) - (k.y || 0)) < 1.5;
