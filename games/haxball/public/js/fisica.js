// Física del haxball, igual a la del HaxBall original: discos (jugadores y pelota) con masa y rebote,
// estadios con planos, segmentos (redes curvas), postes, y el saque con barrera en el medio.
// Pura (sin navegador): la usa el anfitrión para simular, y los tests. Paso fijo de 1/60 s.

export const JUG = { radio: 15, rebote: 0.5, invMasa: 0.5, freno: 0.96, acel: 0.1, acelPateando: 0.07, frenoPateando: 0.96, patada: 5 };
export const PEL = { radio: 10, rebote: 0.5, invMasa: 1, freno: 0.99 };
export const R_JUG = JUG.radio;
export const R_PEL = PEL.radio;
export const COLOR = { rojo: '#E56E56', azul: '#5689E5' };

// Reglas de la sala, como en las salas personalizadas del HaxBall: tamaño de pelota, comba, velocidad y patada.
export const REGLAS = {
  pelota: { chica: { nombre: 'Chica', v: 7 }, normal: { nombre: 'Normal', v: 10 }, grande: { nombre: 'Grande', v: 14 }, gigante: { nombre: 'Gigante', v: 20 } },
  comba: { no: { nombre: 'Sin comba', v: 0 }, normal: { nombre: 'Normal', v: 1 }, mucha: { nombre: 'Mucha', v: 2 } },
  velocidad: { lenta: { nombre: 'Lenta', v: 0.8 }, normal: { nombre: 'Normal', v: 1 }, rapida: { nombre: 'Rápida', v: 1.25 } },
  patada: { suave: { nombre: 'Suave', v: 0.8 }, normal: { nombre: 'Normal', v: 1 }, fuerte: { nombre: 'Fuerte', v: 1.35 } },
};
export const REGLAS_BASE = { pelota: 'normal', comba: 'normal', velocidad: 'normal', patada: 'normal' };
export function limpiarReglas(r = {}) {
  const out = {};
  for (const k of Object.keys(REGLAS_BASE)) out[k] = Object.hasOwn(REGLAS[k], r?.[k]) ? r[k] : REGLAS_BASE[k];
  return out;
}
// en números, para la física
export function reglasDe(r) {
  const l = limpiarReglas(r);
  return { rPel: REGLAS.pelota[l.pelota].v, comba: REGLAS.comba[l.comba].v, vel: REGLAS.velocidad[l.velocidad].v, patada: REGLAS.patada[l.patada].v };
}
const BASE_NUM = reglasDe(REGLAS_BASE);
// Comba: mientras llevás la pelota dominada (pegada a vos, sin que se te vaya ni la toque otro) se va
// "cargando" y se pone roja de a poco. Cuanto más roja está cuando pateás, más dobla. La curva cierra hacia
// adentro (para el lado contrario al que te movías) y después se va apagando junto con el rojo.
//   dom: distancia (entre bordes) a la que cuenta como dominada · sube: carga por paso (60 por segundo:
//   ~1,6 s para ponerse roja del todo) · suelta: lo que se apaga por paso si se te separa un poco
//   max: el efecto con la pelota roja del todo · minimo: si está más blanca que esto, sale derecha (sin comba)
export const COMBA = { dura: 0.99, max: 0.0154, dom: 14, sube: 1 / 95, suelta: 0.955, minimo: 0.08 };
// lo rojo que se ve la pelota: la carga mientras la llevás, y después el efecto que le queda mientras dobla
export const rojoPelota = (p, comba = 1) => Math.min(1, Math.max(p.carga || 0, comba ? Math.abs(p.efecto || 0) / (COMBA.max * comba) : 0));

export const ESTADIOS = [
  { id: 'classic', nombre: 'Classic', ancho: 420, alto: 200, campoW: 370, campoH: 170, arco: 64, saque: 75, esquina: 0 },
  { id: 'easy', nombre: 'Easy', ancho: 420, alto: 200, campoW: 370, campoH: 170, arco: 90, saque: 75, esquina: 0 },
  { id: 'small', nombre: 'Small', ancho: 420, alto: 200, campoW: 320, campoH: 130, arco: 55, saque: 70, esquina: 0 },
  { id: 'big', nombre: 'Big', ancho: 600, alto: 270, campoW: 550, campoH: 240, arco: 80, saque: 80, esquina: 0 },
  { id: 'rounded', nombre: 'Rounded', ancho: 420, alto: 200, campoW: 370, campoH: 170, arco: 64, saque: 75, esquina: 75 },
  { id: 'bigEasy', nombre: 'Big Easy', ancho: 600, alto: 270, campoW: 550, campoH: 240, arco: 95, saque: 80, esquina: 0 },
  { id: 'bigRounded', nombre: 'Big Rounded', ancho: 600, alto: 270, campoW: 550, campoH: 240, arco: 80, saque: 75, esquina: 100 },
  { id: 'huge', nombre: 'Huge', ancho: 750, alto: 350, campoW: 700, campoH: 320, arco: 100, saque: 80, esquina: 0 },
  // los de cadalado
  { id: 'futsal', nombre: 'Futsal', ancho: 480, alto: 235, campoW: 430, campoH: 205, arco: 70, saque: 70, esquina: 0, nuevo: true, estilo: 'futsal', pelota: '#FFD84A' },
  { id: 'futsal7', nombre: 'Futsal x7', ancho: 660, alto: 310, campoW: 610, campoH: 280, arco: 85, saque: 85, esquina: 0, nuevo: true, estilo: 'futsal', pelota: '#FFD84A' },
  { id: 'pasillo', nombre: 'Pasillo', ancho: 650, alto: 150, campoW: 600, campoH: 120, arco: 58, saque: 60, esquina: 0, nuevo: true },
  { id: 'jaula', nombre: 'La Jaula', ancho: 380, alto: 380, campoW: 330, campoH: 330, arco: 90, saque: 75, esquina: 90, nuevo: true },
  { id: 'pilares', nombre: 'Pilares', ancho: 600, alto: 270, campoW: 550, campoH: 240, arco: 80, saque: 80, esquina: 40, nuevo: true,
    obstaculos: [[-230, -110, 20], [-230, 110, 20], [230, -110, 20], [230, 110, 20], [0, -170, 22], [0, 170, 22]] },
  { id: 'flipper', nombre: 'Flipper', ancho: 480, alto: 240, campoW: 430, campoH: 210, arco: 70, saque: 70, esquina: 60, nuevo: true,
    obstaculos: [[-140, -75, 11], [-140, 75, 11], [140, -75, 11], [140, 75, 11], [-250, 0, 11], [250, 0, 11], [0, -140, 11], [0, 140, 11], [-70, -150, 9], [70, 150, 9], [-70, 150, 9], [70, -150, 9]] },
  { id: 'gigante', nombre: 'Gigante', ancho: 900, alto: 430, campoW: 850, campoH: 400, arco: 120, saque: 95, esquina: 120, nuevo: true },
];

// Un arco de círculo se aproxima con tramos rectos (suficiente para chocar y para dibujar).
function arcoTramos(x0, y0, x1, y1, grados, n = 10) {
  const a = (grados * Math.PI) / 180;
  const f = 1 / Math.tan(a / 2);
  const tx = (x1 - x0) / 2, ty = (y1 - y0) / 2;
  const cx = x0 + tx - ty * f, cy = y0 + ty + tx * f;
  const r = Math.hypot(x0 - cx, y0 - cy);
  let a0 = Math.atan2(y0 - cy, x0 - cx), a1 = Math.atan2(y1 - cy, x1 - cx);
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = a0 + (d * i) / n; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return pts;
}

const cache = new Map();
export function estadio(id) {
  const e = ESTADIOS.find((x) => x.id === id) || ESTADIOS[0];
  if (cache.has(e.id)) return cache.get(e.id);
  const { ancho, alto, campoW: W, campoH: H, arco: A, esquina: C } = e;
  const est = { ...e, segPelota: [], redes: [], postes: [], dibujo: [], salida: Math.min(0.75 * W, 400) };
  const seg = (pts, lista, vis = true) => { for (let i = 0; i < pts.length - 1; i++) lista.push({ x0: pts[i][0], y0: pts[i][1], x1: pts[i + 1][0], y1: pts[i + 1][1] }); if (vis) est.dibujo.push(pts); };
  // redes de los dos arcos (como HaxBall: curva, fondo recto, curva)
  for (const [x, t, color] of [[W, 1, '#CCCCFF'], [-W, -1, '#FFCCCC']]) {
    const a = [x + 8 * t, -A], s = [x + 8 * t, A], c = [x + 30 * t, -A + 22], f = [x + 30 * t, A - 22];
    seg([...arcoTramos(a[0], a[1], c[0], c[1], 90 * t)], est.redes);
    seg([f, c], est.redes, false); est.dibujo.push([f, c]);
    seg([...arcoTramos(f[0], f[1], s[0], s[1], 90 * t)], est.redes);
    est.postes.push({ x, y: -A, r: 8, color }, { x, y: A, r: 8, color });
  }
  // obstáculos fijos en la cancha (pilares, hongos del flipper): rebotan como los postes
  for (const [x, y, r] of e.obstaculos || []) est.postes.push({ x, y, r, color: '#3b4136', obstaculo: true });
  // la pelota no sale de la cancha (salvo por la boca de los arcos)
  seg([[W, -H], [W, -A]], est.segPelota, false); seg([[W, A], [W, H]], est.segPelota, false);
  seg([[-W, H], [-W, A]], est.segPelota, false); seg([[-W, -A], [-W, -H]], est.segPelota, false);
  if (C > 0) {
    seg(arcoTramos(-W + C, -H, -W, -H + C, -90), est.segPelota, false);
    seg(arcoTramos(-W + C, H, -W, H - C, 90), est.segPelota, false);
    seg(arcoTramos(W - C, H, W, H - C, -90), est.segPelota, false);
    seg(arcoTramos(W - C, -H, W, -H + C, 90), est.segPelota, false);
  }
  est.limiteJug = { x: ancho, y: alto };
  cache.set(e.id, est);
  return est;
}

// Mundo: { est, pelota, jug: Map(id → {x,y,vx,vy,equipo,patea,pateo}), saque: 'rojo'|'azul'|null, pausa }
export function nuevoMundo(idEstadio = 'classic', reglas = null) {
  return { est: estadio(idEstadio), reglas: reglasDe(reglas), pelota: { x: 0, y: 0, vx: 0, vy: 0, efecto: 0 }, jug: new Map(), saque: 'rojo', pausa: 0, gol: null };
}

// Salida con posiciones, como en un partido: arquero, defensa, medio y ataque, cada equipo en su mitad.
// Cuántos van en cada línea (del arco hacia adelante) según cuántos son en el equipo.
const LINEAS = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [1, 2, 1], 5: [1, 2, 2], 6: [1, 2, 1, 2], 7: [1, 3, 3], 8: [1, 3, 2, 2], 9: [1, 3, 3, 2], 10: [1, 4, 3, 2] };
export function formacion(n, est) {
  const W = est.campoW, H = est.campoH;
  if (n <= 1) return [[Math.min(est.salida, W * 0.5), 0]];
  const lineas = LINEAS[n] || (() => { const l = [1]; let resto = n - 1; while (resto > 0) { const c = Math.min(4, resto); l.push(c); resto -= c; } return l; })();
  // el de más adelante queda afuera del círculo del medio
  const adelante = Math.max(W * 0.2, est.saque + R_JUG + 8), atras = W * 0.66;
  const pos = [];
  lineas.forEach((c, i) => {
    const x = i === 0 ? W - R_JUG - 12 : lineas.length === 2 ? (adelante + atras) / 2 : atras - ((i - 1) / (lineas.length - 2)) * (atras - adelante);
    const sep = Math.min(110, (2 * H - 2 * R_JUG - 20) / Math.max(1, c));
    for (let k = 0; k < c; k++) pos.push([x, (k - (c - 1) / 2) * sep]);
  });
  // si alguno cae arriba de un obstáculo (Pilares, Flipper), se corre un poco hacia adelante o atrás
  const libre = ([x, y]) => est.postes.every((q) => Math.hypot(-x - q.x, y - q.y) >= R_JUG + q.r + 2 && Math.hypot(x - q.x, y - q.y) >= R_JUG + q.r + 2);
  return pos.map(([x, y]) => {
    if (libre([x, y])) return [x, y];
    for (let d = 8; d < 120; d += 8) for (const nx of [x - d, x + d]) if (nx > est.saque + R_JUG && nx < W - R_JUG && libre([nx, y])) return [nx, y];
    return [x, y];
  });
}
export function acomodar(mundo, saca = 'rojo') {
  for (const eq of ['rojo', 'azul']) {
    // el arquero: un bot si hay (así las personas juegan de campo); después por id, para que todos lo vean igual
    const ids = [...mundo.jug.keys()].filter((id) => mundo.jug.get(id).equipo === eq).sort((a, b) => (b.startsWith('bot') - a.startsWith('bot')) || (a < b ? -1 : 1));
    const pos = formacion(ids.length, mundo.est);
    ids.forEach((id, k) => {
      const j = mundo.jug.get(id), [x, y] = pos[k];
      j.x = x * (eq === 'rojo' ? -1 : 1); j.y = y; j.vx = j.vy = 0;
    });
  }
  Object.assign(mundo.pelota, { x: 0, y: 0, vx: 0, vy: 0, efecto: 0, carga: 0, dueno: '' });
  mundo.saque = saca;
}

// choque disco-disco (HaxBall): reparte la separación por masa y rebota con el producto de los coeficientes
function discos(a, b, ra, rb, ia, ib, ba, bb) {
  const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy, r = ra + rb;
  if (!(d2 > 0 && d2 <= r * r)) return false;
  const im = ia + ib;
  if (im === 0) return false;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ka = ia / im;
  let sol = r - d;
  const fa = sol * ka;
  a.x += nx * fa; a.y += ny * fa; sol -= fa; b.x -= nx * sol; b.y -= ny * sol;
  let p = nx * (a.vx - b.vx) + ny * (a.vy - b.vy);
  if (p < 0) {
    p *= ba * bb + 1;
    const pa = ka * p;
    a.vx -= nx * pa; a.vy -= ny * pa;
    const pb = p - pa;
    b.vx += nx * pb; b.vy += ny * pb;
  }
  return true;
}
// disco contra un tramo fijo (de los dos lados; las puntas son vértices)
function tramo(d, r, s, rebote) {
  const ex = s.x1 - s.x0, ey = s.y1 - s.y0, l2 = ex * ex + ey * ey;
  let t = l2 ? ((d.x - s.x0) * ex + (d.y - s.y0) * ey) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = s.x0 + ex * t, py = s.y0 + ey * t, dx = d.x - px, dy = d.y - py, dist = Math.hypot(dx, dy);
  if (dist >= r || dist === 0) return;
  const nx = dx / dist, ny = dy / dist;
  d.x += nx * (r - dist); d.y += ny * (r - dist);
  const v = d.vx * nx + d.vy * ny;
  if (v < 0) { d.vx -= nx * v * (1 + rebote); d.vy -= ny * v * (1 + rebote); }
}
function planos(d, r, lx, ly, rebote) {
  if (d.x - r < -lx) { d.x = -lx + r; if (d.vx < 0) d.vx = -d.vx * rebote; }
  if (d.x + r > lx) { d.x = lx - r; if (d.vx > 0) d.vx = -d.vx * rebote; }
  if (d.y - r < -ly) { d.y = -ly + r; if (d.vy < 0) d.vy = -d.vy * rebote; }
  if (d.y + r > ly) { d.y = ly - r; if (d.vy > 0) d.vy = -d.vy * rebote; }
}

// entradas: Map(id → { x, y, patea }) con x,y en -1..1. Devuelve 'rojo' | 'azul' si alguien hizo un gol.
export function paso(mundo, entradas) {
  const p = mundo.pelota, est = mundo.est, R = mundo.reglas || BASE_NUM, R_PEL = R.rPel;
  const js = [...mundo.jug.entries()];
  for (const [id, j] of js) {
    const e = entradas.get(id) || { x: 0, y: 0, patea: false };
    let ix = Math.sign(e.x || 0) * Math.min(1, Math.abs(e.x || 0)), iy = Math.sign(e.y || 0) * Math.min(1, Math.abs(e.y || 0));
    const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    const ac = (e.patea ? JUG.acelPateando : JUG.acel) * R.vel;
    j.vx += ix * ac; j.vy += iy * ac;
    j.patea = !!e.patea;
    // patada: una por apretada, si la pelota está a menos de 4 del borde
    if (e.patea && !j.pateo) {
      const dx = p.x - j.x, dy = p.y - j.y, d = Math.hypot(dx, dy);
      if (d - R_JUG - R_PEL < 4) {
        const ux = dx / d, uy = dy / d, fuerza = JUG.patada * R.patada * PEL.invMasa;
        p.vx += ux * fuerza; p.vy += uy * fuerza;
        // comba: SOLO si la venía llevando dominada y la pelota está roja. La fuerza es lo roja que está; el lado
        // lo da hacia dónde te movías (si ibas derecho, cierra hacia el centro). Blanca: sale derecha.
        const carga = R.comba && p.dueno === id ? p.carga || 0 : 0;
        if (carga >= COMBA.minimo) {
          const lat = -(ux * j.vy - uy * j.vx);
          const lado = Math.abs(lat) > 0.15 ? Math.sign(lat) : Math.sign(ux || 1) * (p.y < 0 ? 1 : -1);
          p.efecto = lado * COMBA.max * carga * R.comba;
        } else p.efecto = 0;
        p.carga = 0; p.dueno = '';
        j.pateo = true; mundo.ultimoToque = id;
        if (mundo.saque) mundo.saque = null;
      }
    }
    if (!e.patea) j.pateo = false;
  }
  // mover y frenar
  for (const [, j] of js) { j.x += j.vx; j.y += j.vy; const f = j.patea ? JUG.frenoPateando : JUG.freno; j.vx *= f; j.vy *= f; }
  // la comba gira de a poco la dirección de la pelota (sin cambiarle la velocidad) y se va apagando
  if (p.efecto) {
    const c = Math.cos(p.efecto), sn = Math.sin(p.efecto), vx = p.vx * c - p.vy * sn;
    p.vy = p.vx * sn + p.vy * c; p.vx = vx;
    p.efecto *= COMBA.dura; if (Math.abs(p.efecto) < 1e-4) p.efecto = 0;
  }
  p.x += p.vx; p.y += p.vy; p.vx *= PEL.freno; p.vy *= PEL.freno;
  // choques entre discos
  for (let i = 0; i < js.length; i++) {
    for (let k = i + 1; k < js.length; k++) discos(js[i][1], js[k][1], R_JUG, R_JUG, JUG.invMasa, JUG.invMasa, JUG.rebote, JUG.rebote);
    if (discos(js[i][1], p, R_JUG, R_PEL, JUG.invMasa, PEL.invMasa, JUG.rebote, PEL.rebote)) { mundo.ultimoToque = js[i][0]; p.efecto = 0; if (mundo.saque) mundo.saque = null; }
  }
  // postes (masa infinita)
  for (const q of est.postes) {
    const poste = { x: q.x, y: q.y, vx: 0, vy: 0 };
    if (discos(p, poste, R_PEL, q.r, PEL.invMasa, 0, PEL.rebote, 0.5)) p.efecto = 0;
    for (const [, j] of js) discos(j, { x: q.x, y: q.y, vx: 0, vy: 0 }, R_JUG, q.r, JUG.invMasa, 0, JUG.rebote, 0.5);
  }
  // redes (solo la pelota) y bordes de la cancha para la pelota
  for (const s of est.redes) tramo(p, R_PEL, s, PEL.rebote * 0.1);
  for (const s of est.segPelota) tramo(p, R_PEL, s, PEL.rebote * 1);
  // planos de arriba y abajo para la pelota (rebote como las paredes de HaxBall)
  if (p.y - R_PEL < -est.campoH) { p.y = -est.campoH + R_PEL; if (p.vy < 0) p.vy = -p.vy * PEL.rebote; p.efecto = (p.efecto || 0) * 0.4; }
  if (p.y + R_PEL > est.campoH) { p.y = est.campoH - R_PEL; if (p.vy > 0) p.vy = -p.vy * PEL.rebote; p.efecto = (p.efecto || 0) * 0.4; }
  planos(p, R_PEL, est.ancho, est.alto, 0);
  for (const [, j] of js) {
    planos(j, R_JUG, est.ancho, est.alto, 0);
    // saque: nadie pasa a la otra mitad; el que no saca tampoco entra al círculo
    if (mundo.saque) {
      const lado = j.equipo === 'rojo' ? -1 : 1;
      const dentro = Math.hypot(j.x, j.y) < est.saque + R_JUG;
      if (j.equipo !== mundo.saque) {
        if (dentro) { const d = Math.hypot(j.x, j.y) || 1; j.x = (j.x / d) * (est.saque + R_JUG); j.y = (j.y / d) * (est.saque + R_JUG); }
        if (j.x * lado < R_JUG) { j.x = lado * R_JUG; if (j.vx * lado < 0) j.vx = 0; }
      } else if (!(Math.hypot(j.x, j.y) < est.saque) && j.x * lado < R_JUG) { j.x = lado * R_JUG; if (j.vx * lado < 0) j.vx = 0; }
    }
  }
  // pelota dominada: si uno solo la tiene pegada y es el mismo de antes, se va cargando (y poniendo roja).
  // Si la agarra otro arranca de cero; si la disputan dos se apaga rápido; si se le separa, se apaga de a poco.
  if (R.comba) {
    let cerca = null, n = 0;
    for (const [id, j] of js) {
      const gap = Math.hypot(p.x - j.x, p.y - j.y) - R_JUG - R_PEL;
      if (gap < COMBA.dom) { n++; if (!cerca || gap < cerca.gap) cerca = { id, gap }; }
    }
    if (n === 1 && cerca.id === p.dueno) p.carga = Math.min(1, (p.carga || 0) + COMBA.sube);
    else if (n === 1) { p.dueno = cerca.id; p.carga = 0; }
    else if (n > 1) p.carga = Math.max(0, (p.carga || 0) - 0.08);
    else if (p.carga) p.carga *= COMBA.suelta;
    if (p.carga && p.carga < 0.01) p.carga = 0;
  }
  // gol: la pelota cruza la línea entre los postes
  if (!mundo.gol && Math.abs(p.y) < est.arco && Math.abs(p.x) > est.campoW) { mundo.gol = p.x < 0 ? 'azul' : 'rojo'; return mundo.gol; }
  return null;
}

// Bots: juegan bien pero desordenados, como personas. Cada uno tiene su personalidad (sale de su id):
// unos son más "pelota-dependientes" y van a presionar aunque no sean los más cercanos, otros se abren o se
// quedan atrás; nadie se para en una línea perfecta y se van moviendo solos por su zona.
// t: el reloj del partido en segundos (el mismo en todas las pantallas, así la predicción coincide).
const semilla = (id, k) => { let h = 2166136261 ^ k; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
function personalidad(id) {
  return { ganas: semilla(id, 1), deriva: 0.5 + semilla(id, 2), fase: semilla(id, 3) * 6.28, lado: semilla(id, 4) - 0.5, punteria: semilla(id, 5), vago: semilla(id, 6) };
}
export function pensarBot(mundo, id, t = 0) {
  const j = mundo.jug.get(id), p = mundo.pelota, est = mundo.est, R_PEL = (mundo.reglas || BASE_NUM).rPel;
  if (!j) return { x: 0, y: 0, patea: false };
  const yo = personalidad(id);
  const ataque = j.equipo === 'rojo' ? 1 : -1;
  const arcoRival = { x: ataque * (est.campoW + 10), y: 0 }, arcoPropio = { x: -ataque * est.campoW, y: 0 };
  const compas = [...mundo.jug.entries()].filter(([, o]) => o.equipo === j.equipo);
  const dist = (o) => Math.hypot(o.x - p.x, o.y - p.y);
  // en el saque, del equipo que saca va el bot más cerca (no esperan a que toque una persona)
  const candidatos = mundo.saque === j.equipo && compas.some(([cid]) => cid.startsWith('bot')) ? compas.filter(([cid]) => cid.startsWith('bot')) : compas;
  const orden = [...candidatos].sort((a, b) => dist(a[1]) - dist(b[1]));
  const puesto = orden.findIndex(([cid]) => cid === id);
  // ¿la tiene un compañero? (pegada a él, o la viene llevando dominada): entonces no se la saca ni lo choca
  const gapPel = (o) => dist(o) - R_JUG - R_PEL;
  // (una persona siempre tiene prioridad; entre bots, el que está más cerca de la pelota)
  const portador = compas.find(([cid, o]) => cid !== id && (!cid.startsWith('bot') || dist(o) < dist(j)) && (gapPel(o) < 10 || (p.dueno === cid && gapPel(o) < 40)));
  const todos = [...mundo.jug.values()].sort((a, b) => dist(a) - dist(b));
  const laTieneElRival = !!todos[0] && todos[0].equipo !== j.equipo && gapPel(todos[0]) < 30;
  // va a la pelota el más cerca; con equipos grandes, también el segundo si tiene ganas, pero solo para
  // presionar cuando la tiene el rival (nunca encima de un compañero)
  const yoVoy = !portador && (puesto === 0 || (!mundo.saque && laTieneElRival && compas.length >= 4 && puesto === 1 && yo.ganas > 0.45 && dist(j) < 170));
  compas.sort((a, b) => dist(a[1]) - dist(b[1]));
  let tx, ty, patea = false;
  if (yoVoy) {
    const ax = arcoRival.x - p.x, ay = arcoRival.y - p.y, al = Math.hypot(ax, ay) || 1;
    const bx = p.x - (ax / al) * (R_JUG + R_PEL + 6), by = p.y - (ay / al) * (R_JUG + R_PEL + 6);
    const detras = ((j.x - p.x) * ax + (j.y - p.y) * ay) / al < 0;
    if (detras) { tx = p.x; ty = p.y; } else { tx = bx; ty = by + (j.y < p.y ? -24 : 24); }
    // el segundo no se pisa con el primero: se tira un poco al costado
    if (puesto === 1) { ty += (yo.lado > 0 ? 1 : -1) * 34; tx -= ataque * 18; }
    // patea si está bien parado; los apurados a veces le pegan medio de costado (como cualquiera)
    const cerca = dist(j) < R_JUG + R_PEL + 3;
    patea = cerca && (detras || Math.sin(t * 3.1 + yo.fase) > 0.7 - yo.ganas * 0.3) && (al < est.campoW * 0.9 || Math.sin(t * 7 + yo.fase) > 0.6);
  } else {
    // los demás: cada uno en su zona, pero sin formar filas y moviéndose solos (como una persona que acompaña)
    const resto = compas.map(([cid]) => cid).filter((cid) => cid !== compas[0]?.[0] && cid.startsWith('bot')).sort();
    const k = Math.max(0, resto.indexOf(id)), m = resto.length;
    const ox = Math.sin(t * 0.37 * yo.deriva + yo.fase) * 46 * yo.deriva, oy = Math.cos(t * 0.29 * yo.deriva + yo.fase * 1.7) * 60 * yo.deriva;
    if (m <= 1) { tx = arcoPropio.x * 0.55 + p.x * 0.45 + ox; ty = p.y * 0.6 + oy; }
    else if (k === 0) {
      // arquero: sobre la línea siguiendo la pelota (y sale un poco si la pelota viene)
      const sale = Math.max(0, 1 - Math.abs(p.x - arcoPropio.x) / (est.campoW * 0.6)) * 40;
      tx = -ataque * (est.campoW - 26 - sale); ty = Math.max(-est.arco, Math.min(est.arco, p.y * 0.7 + oy * 0.2));
    } else {
      const filas = Math.ceil((m - 1) / 3), fila = Math.floor((k - 1) / 3), enFila = Math.min(3, m - 1 - fila * 3), col = (k - 1) % 3;
      const fondo = filas > 1 ? fila / (filas - 1) : 0.4;
      // la zona de cada uno, corrida a su gusto (nadie queda alineado con otro)
      const baseX = -ataque * est.campoW * (0.62 - fondo * 0.95) + ataque * yo.lado * 70;
      const baseY = (enFila === 1 ? 0 : (col / (enFila - 1) - 0.5) * est.campoH * 1.25) + yo.lado * 55;
      // cuánto lo arrastra la pelota depende de cada uno (los "pelota-dependientes" se van encima)
      const tira = 0.25 + yo.ganas * 0.35;
      tx = baseX + (p.x - baseX) * tira + ox; ty = baseY + (p.y - baseY) * (tira + 0.08) + oy;
      // el vago se queda mirando, el ansioso pica al espacio cuando ataca su equipo
      if (yo.vago > 0.8) { tx = j.x + (tx - j.x) * 0.4; ty = j.y + (ty - j.y) * 0.4; }
      if (yo.ganas > 0.6 && (p.x - arcoPropio.x) * ataque > est.campoW) tx += ataque * 60;
      // el que queda cerca de la pelota también la va a buscar
      if (!portador && dist(j) < 60 + yo.ganas * 50 && !mundo.saque) { tx = p.x - ataque * 14; ty = p.y; patea = dist(j) < R_JUG + R_PEL + 3 && (j.x - p.x) * ataque < 0; }
    }
    // si un compañero la lleva: se abre para recibir un pase (adelante y al costado) en vez de ir encima
    if (portador) {
      const c = portador[1], lado = Math.sign(j.y - c.y) || (yo.lado > 0 ? 1 : -1);
      if (Math.hypot(tx - c.x, ty - c.y) < 110) { tx = c.x + ataque * (50 + yo.ganas * 60); ty = c.y + lado * (90 + yo.deriva * 30); }
      patea = false;
    }
    // no se para en el lugar exacto: frena antes y se acomoda de a poco
    if (Math.hypot(tx - j.x, ty - j.y) < 12 + yo.deriva * 10) return { x: 0, y: 0, patea };
  }
  // nunca se lleva puesto a un compañero que tiene la pelota: si queda cerca, se corre para afuera
  if (portador) {
    const c = portador[1], ex = j.x - c.x, ey = j.y - c.y, ed = Math.hypot(ex, ey) || 1;
    if (ed < 75) { tx = j.x + (ex / ed) * 60; ty = j.y + (ey / ed) * 60; patea = false; }
  }
  // tampoco corre en línea recta perfecta: un leve zigzag
  let dx = tx - j.x, dy = ty - j.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) return { x: 0, y: 0, patea };
  const zig = Math.sin(t * 4 + yo.fase) * 0.18;
  const ux = dx / d, uy = dy / d;
  return { x: ux - uy * zig, y: uy + ux * zig, patea };
}

// Estado compacto para la red (enteros por décimas). extra: datos sueltos (saque, gol…).
const n1 = (v) => Math.round(v * 10);
export function codificar(mundo, extra = '') {
  const p = mundo.pelota;
  return `M${extra}|${n1(p.x)},${n1(p.y)},${n1(p.vx)},${n1(p.vy)},${Math.round((p.efecto || 0) * 1e5)},${Math.round((p.carga || 0) * 1e3)},${String(p.dueno || '').replace(/[,|;:]/g, '')}|` + [...mundo.jug.entries()].map(([id, j]) => `${id}:${n1(j.x)},${n1(j.y)},${n1(j.vx)},${n1(j.vy)},${j.patea ? 1 : 0},${j.equipo[0]}`).join(';');
}
export function decodificar(s) {
  if (!s || s[0] !== 'M') return null;
  const [cab, pel, jugs] = s.split('|');
  const campos = pel.split(','), dueno = campos[6] || '';
  const [x, y, vx, vy, ef, ca] = campos.slice(0, 6).map(Number).map((v, i) => (i < 4 ? v / 10 : i === 4 ? (v || 0) / 1e5 : (v || 0) / 1e3));
  const jug = new Map();
  for (const t of (jugs || '').split(';')) {
    if (!t) continue;
    const i = t.lastIndexOf(':');
    const [jx, jy, jvx, jvy, k, e] = t.slice(i + 1).split(',');
    jug.set(t.slice(0, i), { x: jx / 10, y: jy / 10, vx: jvx / 10, vy: jvy / 10, patea: k === '1', equipo: e === 'r' ? 'rojo' : 'azul' });
  }
  return { extra: cab.slice(1), pelota: { x, y, vx, vy, efecto: ef || 0, carga: ca || 0, dueno }, jug };
}
