// El basket de Poppy: el partido, sin navegador (lo corre el anfitrión y lo usan los tests). Paso fijo de 1/60 s.
// Cancha FIBA/NBA de verdad (28,65 × 15,24 m, aro a 3,05 m). x = largo, z = ancho, y = alto.
// El equipo 0 ataca el aro de +x; el 1, el de −x. En el modo inframundo el equipo 1 es uno solo: Poppy.
//
// Tiros como el 2K: mantené el tiro y soltá con el medidor en la franja verde. Según dónde y cómo tirás sale
// bandeja, volcada, tiro de media, triple, tiro hacia atrás (fadeaway) o tiro en carrera. La pelota vuela de
// verdad: si el tiro es malo, se apunta a un costado del aro y rebota en el aro y el tablero con física.

export const PASO = 1 / 60;
export const G = 9.8;
export const L = 28.65, A = 15.24;
export const HX = 12.75;            // centro del aro (en x)
export const ARO_Y = 3.05, ARO_R = 0.23, R_PEL = 0.12;
export const TABLERO_X = 13.105, TABLERO_W = 1.83, TABLERO_Y0 = 2.9, TABLERO_Y1 = 3.97;
export const TRIPLE = 7.24, TRIPLE_ESQ = 6.71;
export const ALTO_POPPY = 4;
export const NIVELES = [
  { id: 0, nombre: 'Fácil' },
  { id: 1, nombre: 'Normal' },
  { id: 2, nombre: 'Difícil' },
  { id: 3, nombre: 'Pesadilla' },
  { id: 4, nombre: 'El 23' },
  { id: 5, nombre: 'Imposible' },
];
// Lo que puede Poppy en cada nivel (velocidad, tiro, tapón, robo, cuánto tarda en reaccionar y si vuela desde la línea)
const POPPY = [
  { vel: 5.2, tiro: 0.42, tapon: 0.22, robo: 0.14, reac: 0.55, vuelo: 0, triple: 0.0, giro: 0.2 },
  { vel: 6.3, tiro: 0.55, tapon: 0.38, robo: 0.2, reac: 0.38, vuelo: 0.1, triple: 0.08, giro: 0.35 },
  { vel: 7.3, tiro: 0.68, tapon: 0.55, robo: 0.28, reac: 0.24, vuelo: 0.3, triple: 0.18, giro: 0.5 },
  { vel: 8.4, tiro: 0.8, tapon: 0.72, robo: 0.36, reac: 0.14, vuelo: 0.55, triple: 0.3, giro: 0.7 },
  { vel: 9.4, tiro: 0.9, tapon: 0.86, robo: 0.45, reac: 0.07, vuelo: 0.85, triple: 0.42, giro: 0.9 },
  // Imposible: 6 metros y ultra instinto (se la pasa a sí mismo, hace jueguitos, te baila y aprende cómo jugás)
  { vel: 10.2, tiro: 0.96, tapon: 0.92, robo: 0.5, reac: 0.04, vuelo: 0.95, triple: 0.55, giro: 0.96, ultra: true },
];
export const altoPoppy = (nivel) => (nivel >= 5 ? 6 : ALTO_POPPY);
// Bots comunes: fácil, normal, difícil, leyenda
const BOT = [
  { tiro: 0.7, reac: 0.5, robo: 0.4, ayuda: 0.3, pase: 0.5 },
  { tiro: 0.85, reac: 0.32, robo: 0.7, ayuda: 0.55, pase: 0.75 },
  { tiro: 0.97, reac: 0.2, robo: 1, ayuda: 0.75, pase: 0.9 },
  { tiro: 1.07, reac: 0.12, robo: 1.25, ayuda: 0.9, pase: 1 },
];
export const TIPOS = {
  bandeja: 'Bandeja', volcada: 'Volcada', media: 'Tiro de media', triple: 'Triple', fadeaway: 'Tiro hacia atrás',
  carrera: 'Tiro en carrera', gancho: 'Gancho', aleyhop: 'Alley-oop', libre: 'Tiro libre', vuelo: 'Volcada desde la línea',
};

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const aroX = (eq) => (eq === 0 ? HX : -HX);
// semilla chica y propia (así anfitrión y tests repiten)
function rng(semilla) { let s = semilla >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s) => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);

// Las virtudes de cada personaje (siempre las mismas para el mismo personaje)
export function virtudes(npc) {
  const r = rng(hash(npc));
  const v = () => 0.62 + r() * 0.33;
  return { tiro: v(), triple: v(), volcada: v(), defensa: v(), robo: v(), velocidad: v(), manejo: v() };
}

// ---------------------------------------------------------------- armar el partido
// jugadores: [{ id, eq, npc, poppy? }]; humanos: [{ hid, eq, id (jugador que maneja al empezar), cambia }]
export function nuevoPartido({ modo = 'clasico', jugadores, humanos = [], minutos = 4, dificultad = 1, nivel = 2, semilla = 1 }) {
  // valores raros (de una versión vieja guardada en el navegador, por ejemplo) no pueden romper el partido:
  // antes un nivel fuera de rango hacía fallar cada cuadro y el juego quedaba congelado en 30.0
  const entero = (v, min, max, def) => { v = Math.round(Number(v)); return Number.isFinite(v) && v >= min && v <= max ? v : def; };
  nivel = entero(nivel, 0, NIVELES.length - 1, 2); dificultad = entero(dificultad, 0, 3, 1); minutos = entero(minutos, 1, 12, 4);
  semilla = Number.isFinite(Number(semilla)) ? Number(semilla) : 1;
  const m = {
    modo, minutos, dificultad, nivel, azar: rng(semilla),
    jug: [], pel: { x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: 0, duenio: null, estado: 'salto', tiro: null, pase: null, ultimo: null, ultimoEq: null, quieta: 0 },
    marcador: [0, 0], cuarto: 1, cuartos: 4, tiempo: (minutos * 60) / 4, reloj24: 24, fase: 'salto', faseT: 0,
    posesion: 0, mando: {}, ev: [], evN: 0, racha: {}, fuego: null, ganador: null, t: 0,
    stats: {},
    estilo: { lados: { '-1': 0, 0: 0, 1: 0 }, zonas: { cerca: 0, media: 0, triple: 0 }, tiros: 0, leido: false },
  };
  for (const j of jugadores) {
    const poppy = !!j.poppy;
    const vir = poppy ? { tiro: 0.75 + nivel * 0.05, triple: 0.6 + nivel * 0.08, volcada: 1, defensa: 0.7 + nivel * 0.08, robo: 0.9, velocidad: 1, manejo: 0.5 + nivel * 0.12 } : virtudes(j.npc);
    m.jug.push({
      id: j.id, eq: j.eq, npc: j.npc, poppy, vir,
      x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, ang: j.eq === 0 ? 0 : Math.PI,
      alto: poppy ? altoPoppy(nivel) : 1.85 + (vir.volcada - 0.75) * 0.25, r: poppy ? (nivel >= 5 ? 1.05 : 0.85) : 0.38,
      energia: 1, accion: null, accionT: 0, carga: 0, cargando: false, tipoTiro: null, mareado: 0, sinRobo: 0, ia: { t: 0, plan: null },
      anim: 'quieto', puntos: 0,
    });
    m.stats[j.id] = { pts: 0, reb: 0, ast: 0, tap: 0, rob: 0, tri: 0 };
  }
  for (const h of humanos) m.mando[h.hid] = h.id ?? m.jug.find((j) => j.eq === h.eq)?.id;
  m.humanos = humanos;
  ubicarSalto(m);
  return m;
}
const evento = (m, e) => { m.evN += 1; m.ev.push({ n: m.evN, t: m.t, ...e }); if (m.ev.length > 14) m.ev.shift(); };
export const deEquipo = (m, eq) => m.jug.filter((j) => j.eq === eq);
const porId = (m, id) => m.jug.find((j) => j.id === id);
const esPoppyMode = (m) => m.modo === 'inframundo';

// salto inicial: uno de cada equipo en el círculo, los demás alrededor
function ubicarSalto(m) {
  for (const eq of [0, 1]) {
    const lista = deEquipo(m, eq), s = eq === 0 ? -1 : 1;
    lista.forEach((j, i) => {
      if (i === 0) { j.x = s * 0.9; j.z = 0; }
      else { const a = (i / lista.length) * Math.PI * 1.2 - Math.PI * 0.6; j.x = s * (3 + Math.cos(a) * 2); j.z = Math.sin(a) * 4.5; }
      j.vx = j.vz = j.vy = j.y = 0; j.ang = eq === 0 ? 0 : Math.PI; j.accion = null; j.cargando = false; j.carga = 0;
    });
  }
  Object.assign(m.pel, { x: 0, y: 2.2, z: 0, vx: 0, vy: 0, vz: 0, duenio: null, estado: 'salto', tiro: null, pase: null });
  m.fase = 'salto'; m.faseT = 0;
}
// después de un doble, o de un error: la pelota al equipo `eq`, que saca desde su fondo
function saque(m, eq, desdeX = null) {
  const lista = deEquipo(m, eq);
  const sacador = lista.slice().sort((a, b) => Math.abs(a.x + aroX(eq)) - Math.abs(b.x + aroX(eq)))[0] || lista[0];
  if (!sacador) return;
  const x = desdeX ?? -aroX(eq) * 0.93;
  sacador.x = clamp(x, -L / 2 + 0.6, L / 2 - 0.6); sacador.z = clamp(sacador.z, -3, 3);
  darPelota(m, sacador);
  m.posesion = eq; m.reloj24 = 24;
  m.fase = 'juego';
}
function darPelota(m, j) {
  const p = m.pel;
  p.duenio = j.id; p.estado = 'control'; p.tiro = null; p.pase = null; p.vx = p.vy = p.vz = 0; p.quieta = 0;
  p.ultimo = j.id; p.ultimoEq = j.eq;
  if (m.posesion !== j.eq) { m.posesion = j.eq; m.reloj24 = 24; }
  // el que la agarra pasa a ser el jugador de la persona de ese equipo que "cambia" sola
  for (const h of m.humanos || []) {
    if (!h.cambia) continue;
    const ocupado = (id) => Object.entries(m.mando).some(([hid, x]) => hid !== h.hid && x === id);
    if (h.eq === j.eq) { if (!ocupado(j.id)) m.mando[h.hid] = j.id; }
    else {
      // en defensa: al que está más cerca del que tiene la pelota
      const d = m.jug.filter((o) => o.eq === h.eq && !ocupado(o.id)).sort((a, b) => dist(a.x, a.z, j.x, j.z) - dist(b.x, b.z, j.x, j.z))[0];
      if (d) m.mando[h.hid] = d.id;
    }
  }
}
export const esDeHumano = (m, id) => Object.values(m.mando).includes(id);
const esBot = (m, j) => !esDeHumano(m, j.id);

// ---------------------------------------------------------------- tiros
// dónde se tira: puntos (2 o 3) y la distancia al aro
export function puntosDesde(eq, x, z) {
  const ax = aroX(eq), d = dist(x, z, ax, 0);
  if (Math.abs(z) > TRIPLE_ESQ && Math.abs(ax - x) < 4.3) return { pts: 3, d };
  return { pts: d > TRIPLE ? 3 : 2, d };
}
// qué tiro sale según lo que hace el jugador
function tipoDeTiro(m, j, inp) {
  const ax = aroX(j.eq), d = dist(j.x, j.z, ax, 0);
  const hacia = (ax - j.x) / (d || 1), haciaZ = -j.z / (d || 1);
  const v = Math.hypot(j.vx, j.vz), avance = v > 0.5 ? (j.vx * hacia + j.vz * haciaZ) / v : 0;
  const { pts } = puntosDesde(j.eq, j.x, j.z);
  if (j.poppy && d < 6.2 && (d < 3.2 || inp?.sprint || avance > 0.3)) return d > 4.2 ? 'vuelo' : 'volcada';
  if (d < 1.9) return j.vir.volcada > 0.78 && (inp?.sprint || avance > 0.5) ? 'volcada' : 'bandeja';
  if (d < 3.4 && avance > 0.45) return inp?.sprint && j.vir.volcada > 0.82 && j.energia > 0.25 ? 'volcada' : 'bandeja';
  if (d < 4.6 && avance > 0.6 && v > 3) return 'carrera';
  if (d < 3.4) return 'gancho';
  if (pts === 3) return 'triple';
  if (avance < -0.45 && v > 1.2) return 'fadeaway';
  return 'media';
}
// cuánto tarda el medidor en llenarse y dónde está la franja verde
export const MEDIDOR = { bandeja: 0.42, volcada: 0.36, vuelo: 0.5, media: 0.62, triple: 0.7, fadeaway: 0.66, carrera: 0.5, gancho: 0.5, aleyhop: 0.3 };
export const VERDE = 0.82;
const ANCHO_VERDE = 0.07;
// el defensor que más molesta el tiro (0 a 1) y si salta para taparlo
function marca(m, j) {
  let peor = 0, quien = null;
  for (const d of m.jug) {
    if (d.eq === j.eq) continue;
    const dd = dist(d.x, d.z, j.x, j.z);
    const alcance = 1.2 + d.r + (d.alto - 1.9) * 0.6 * (d.poppy ? POPPY[m.nivel].tapon : 1);
    let k = clamp(1 - (dd - d.r - j.r) / alcance, 0, 1);
    // si el defensor está entre el tirador y el aro molesta más; si está atrás, casi nada
    const ax = aroX(j.eq);
    const delante = ((d.x - j.x) * (ax - j.x) + (d.z - j.z) * -j.z) >= 0;
    if (!delante) k *= 0.35;
    k *= 0.6 + 0.4 * d.vir.defensa + (d.y > 0.2 ? 0.25 : 0);
    if (d.poppy) {
      k = Math.min(1, k * (0.45 + POPPY[m.nivel].tapon * 0.75));
      // si ya te leyó y tirás de tu lugar de siempre, te lo cierra más
      if (POPPY[m.nivel].ultra && esDeHumano(m, j.id)) { const pr = preferencia(m), zona = dist(j.x, j.z, aroX(j.eq), 0) < 3.5 ? 'cerca' : puntosDesde(j.eq, j.x, j.z).pts === 3 ? 'triple' : 'media'; if (pr.zona === zona) k = Math.min(1, k * (1 + 0.45 * pr.conf)); }
    }
    if (k > peor) { peor = k; quien = d; }
  }
  return { k: clamp(peor, 0, 1), quien };
}
function empezarTiro(m, j, inp) {
  j.cargando = true; j.carga = 0; j.tipoTiro = tipoDeTiro(m, j, inp);
  // las volcadas y bandejas: arranca el salto ya; los tiros: un saltito
  j.accion = 'tiro'; j.accionT = 0;
}
function soltarTiro(m, j) {
  const p = m.pel, tipo = j.tipoTiro || 'media';
  j.cargando = false; j.accionT = 0;
  // los tiros en suspensión saltan (las bandejas y volcadas tienen su propio vuelo)
  if (j.y === 0 && ['media', 'triple', 'fadeaway', 'gancho', 'carrera'].includes(tipo)) j.vy = j.poppy ? 3 : 2.6;
  const ax = aroX(j.eq), d = dist(j.x, j.z, ax, 0);
  const { pts } = puntosDesde(j.eq, j.x, j.z);
  const val = j.carga;
  const dif = Math.abs(val - VERDE);
  const anchoVerde = ANCHO_VERDE * (j.poppy ? 1.4 : 0.8 + j.vir.tiro * 0.4) * (m.fuego === j.id ? 1.6 : 1);
  const timing = dif < anchoVerde ? 'perfecto' : dif < anchoVerde * 2.6 ? 'bueno' : val < VERDE ? 'temprano' : 'tarde';
  const { k: contest, quien: marcador } = marca(m, j);
  // Poppy en Imposible aprende de dónde y cómo tirás las personas (y después te cierra ahí)
  if (esDeHumano(m, j.id)) {
    const E = m.estilo, lado = Math.abs(j.z) < 1.5 ? 0 : Math.sign(j.z) * (j.eq === 0 ? 1 : -1);
    E.lados[lado] += 1; E.zonas[d < 3.5 ? 'cerca' : pts === 3 ? 'triple' : 'media'] += 1; E.tiros += 1;
    if (!E.leido && E.tiros >= 5 && m.nivel >= 5 && preferencia(m).conf > 0.45) { E.leido = true; evento(m, { k: 'leido' }); }
  }
  // base según el tiro y la distancia
  const virt = tipo === 'triple' ? j.vir.triple : tipo === 'volcada' || tipo === 'vuelo' ? j.vir.volcada : j.vir.tiro;
  let base = { bandeja: 0.72, volcada: 0.93, vuelo: 0.82, gancho: 0.55, carrera: 0.55, media: 0.5, fadeaway: 0.44, triple: 0.38, aleyhop: 0.9 }[tipo] ?? 0.45;
  if (tipo === 'media' || tipo === 'triple' || tipo === 'fadeaway') base -= clamp((d - 5) * 0.025, -0.06, 0.2);
  if (d > 9.5) base -= (d - 9.5) * 0.09; // desde la mitad de la cancha, casi imposible
  let prob = base * (0.55 + virt * 0.6) * (0.65 + 0.35 * j.energia);
  prob *= { perfecto: 1.55, bueno: 1.05, temprano: 0.62, tarde: 0.55 }[timing];
  prob *= 1 - contest * (tipo === 'fadeaway' ? 0.45 : tipo === 'volcada' || tipo === 'vuelo' ? 0.35 : 0.7);
  if (m.fuego === j.id) prob *= 1.25;
  if (j.poppy) {
    prob *= 0.08 + POPPY[m.nivel].tiro * 0.97;
    // en los niveles bajos, con gente encima, se le complica (en los altos le da igual)
    const encima = m.jug.filter((o) => o.eq !== j.eq && dist(o.x, o.z, j.x, j.z) < 2).length;
    prob *= 1 - encima * 0.12 * (1 - POPPY[m.nivel].tiro);
  }
  // los verdes (perfecto) casi siempre entran si no te tapan del todo; como en el 2K
  if (timing === 'perfecto' && contest < 0.55 && tipo !== 'vuelo' && !(j.poppy && m.nivel < 2)) prob = Math.max(prob, 0.9);
  prob = clamp(prob, 0.02, 0.985);
  // tapón: si el que marca está en el aire, cerca y le da el alcance
  let tapon = false;
  if (marcador && marcador.y > 0.15) {
    const alcanceDef = marcador.alto * 1.28 + marcador.y, alturaSuelta = j.alto * (tipo === 'volcada' || tipo === 'vuelo' ? 1.35 : 1.12) + j.y;
    const dd = dist(marcador.x, marcador.z, j.x, j.z);
    if (dd < 1.1 + marcador.r + (marcador.poppy ? 0.8 : 0) && alcanceDef > alturaSuelta - 0.25) {
      const chance = (marcador.poppy ? POPPY[m.nivel].tapon : 0.32 * marcador.vir.defensa * (m.humanos.some((h) => m.mando[h.hid] === marcador.id) ? 1.4 : BOT[m.dificultad].robo)) * (j.poppy ? 0.45 : 1);
      tapon = m.azar() < chance;
    }
  }
  const entra = !tapon && m.azar() < prob;
  // de dónde sale la pelota
  const sx = j.x + Math.cos(j.ang) * 0.3, sz = j.z + Math.sin(j.ang) * 0.3;
  const sy = j.alto * (tipo === 'volcada' || tipo === 'vuelo' ? 1.22 : 1.08) + j.y;
  p.duenio = null; p.estado = 'tiro'; p.ultimo = j.id; p.ultimoEq = j.eq; p.quieta = 0;
  p.tiro = { por: j.id, eq: j.eq, pts: tipo === 'vuelo' || tipo === 'volcada' ? 2 : pts, tipo, entra, timing, contest, t: 0, aroTocado: false, tapon, xDesde: j.x, zDesde: j.z };
  stats(m, j.id);
  evento(m, { k: 'tiro', id: j.id, tipo, timing, contest: Math.round(contest * 100) / 100, eq: j.eq, entra, pts: p.tiro.pts, carga: Math.round(val * 100) / 100 });
  if (tapon) {
    // ¡TAPÓN! la pelota sale volando para otro lado
    const dir = Math.atan2(j.z - marcador.z, j.x - marcador.x) + (m.azar() - 0.5);
    Object.assign(p, { x: sx, y: sy, z: sz, vx: Math.cos(dir) * 6.5, vy: 2.5 + m.azar() * 2.5, vz: Math.sin(dir) * 6.5, estado: 'suelta', tiro: null });
    p.ultimo = marcador.id; p.ultimoEq = marcador.eq;
    m.stats[marcador.id].tap += 1;
    evento(m, { k: 'tapon', id: marcador.id, a: j.id, poppy: marcador.poppy });
    return;
  }
  if (tipo === 'volcada' || tipo === 'vuelo' || tipo === 'aleyhop') {
    // la volcada: el jugador vuela al aro y la mete con fuerza (si falla, la escupe el aro)
    j.accion = 'volcada'; j.accionT = 0; j.volcada = { x0: j.x, z0: j.z, tipo, entra };
    p.estado = 'volcada';
    return;
  }
  // a dónde apunta: el centro del aro si entra; si no, al borde (rebota de verdad)
  let tx = ax, tz = 0;
  if (!entra) {
    const corto = timing === 'temprano', largo = timing === 'tarde';
    const ang = Math.atan2(-sz, ax - sx);
    const off = 0.26 + m.azar() * 0.17;
    const delta = corto ? -off : largo ? off : (m.azar() < 0.5 ? -1 : 1) * off;
    const lado = (m.azar() - 0.5) * (corto || largo ? 0.3 : 0.6);
    tx = ax + Math.cos(ang) * delta - Math.sin(ang) * lado; tz = 0 + Math.sin(ang) * delta + Math.cos(ang) * lado;
  }
  // tiro con arco: tiempo de vuelo según la distancia; llega al aro desde arriba
  const dd = dist(sx, sz, tx, tz);
  const T = tipo === 'bandeja' || tipo === 'gancho' ? 0.55 + dd * 0.12 : 0.62 + dd * 0.072;
  const ty = ARO_Y + (entra ? 0.02 : 0.05);
  Object.assign(p, { x: sx, y: sy, z: sz, vx: (tx - sx) / T, vz: (tz - sz) / T, vy: (ty - sy + 0.5 * G * T * T) / T });
  p.tiro.T = T;
}
function stats(m, id) { m.stats[id] ??= { pts: 0, reb: 0, ast: 0, tap: 0, rob: 0, tri: 0 }; }
// lo que aprendió Poppy: el lado y la zona preferidos y qué tan seguro está (0 a 1)
export function preferencia(m) {
  const E = m.estilo; if (!E || E.tiros < 3) return { lado: 0, zona: null, conf: 0 };
  const lados = Object.entries(E.lados).sort((a, b) => b[1] - a[1]), zonas = Object.entries(E.zonas).sort((a, b) => b[1] - a[1]);
  return { lado: Number(lados[0][0]), zona: zonas[0][0], conf: Math.min(1, ((lados[0][1] + zonas[0][1]) / (2 * E.tiros) - 0.33) * 1.5 * Math.min(1, E.tiros / 8)) };
}

// ---------------------------------------------------------------- pases
function pasar(m, j, a, alto = false) {
  const p = m.pel;
  const sx = j.x, sz = j.z, sy = j.alto * 0.8;
  // se pasa adelante del compañero si está corriendo
  const lead = alto ? 0.55 : 0.28;
  const tx = clamp(a.x + a.vx * lead, -L / 2 + 0.5, L / 2 - 0.5), tz = clamp(a.z + a.vz * lead, -A / 2 + 0.5, A / 2 - 0.5), ty = alto ? ARO_Y + 0.3 : a.alto * 0.7;
  const d = dist(sx, sz, tx, tz);
  const T = alto ? 0.55 + d * 0.05 : clamp(d / 15, 0.18, 1.2);
  Object.assign(p, { x: sx, y: sy, z: sz, vx: (tx - sx) / T, vz: (tz - sz) / T, vy: (ty - sy + 0.5 * G * T * T) / T });
  p.duenio = null; p.estado = 'pase'; p.pase = { de: j.id, a: a.id, eq: j.eq, t: 0, T, alto }; p.ultimo = j.id; p.ultimoEq = j.eq;
  j.accion = 'pase'; j.accionT = 0;
  evento(m, { k: alto ? 'aleyhopPase' : 'pase', id: j.id, a: a.id });
}
// a quién pasar: el compañero más libre para el lado que apunta (o el mejor si no apunta)
function mejorPase(m, j, dx = 0, dz = 0) {
  let mejor = null, nota = -1e9;
  const dl = Math.hypot(dx, dz);
  for (const c of m.jug) {
    if (c.eq !== j.eq || c.id === j.id) continue;
    const d = dist(c.x, c.z, j.x, j.z);
    if (d < 1.2) continue;
    let n = libre(m, c) * 3 - d * 0.08;
    // y que no haya nadie en la línea de pase
    n -= lineaTapada(m, j, c) * 4;
    const ax = aroX(j.eq); n += (1 - dist(c.x, c.z, ax, 0) / 25) * 1.2;
    if (dl > 0.3) { const cos = ((c.x - j.x) * dx + (c.z - j.z) * dz) / (d * dl); n += cos * 4; }
    if (n > nota) { nota = n; mejor = c; }
  }
  return mejor;
}
function libre(m, j) { let min = 99; for (const o of m.jug) if (o.eq !== j.eq) min = Math.min(min, dist(o.x, o.z, j.x, j.z) - o.r * (o.poppy ? 1.8 : 1)); return clamp(min / 4, 0, 1); }
function lineaTapada(m, a, b) {
  let peor = 0;
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
  for (const o of m.jug) {
    if (o.eq === a.eq) continue;
    const t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / l2, 0, 1);
    const d = dist(o.x, o.z, a.x + dx * t, a.z + dz * t);
    peor = Math.max(peor, clamp(1 - (d - o.r) / (o.poppy ? 1.9 : 1), 0, 1) * (t > 0.08 && t < 0.95 ? 1 : 0.2));
  }
  return peor;
}

// ---------------------------------------------------------------- el paso
// entradas: Map(hid → { x, z, sprint, tiro, pase, mov, alto, cambiar, robo })
export function paso(m, entradas = new Map()) {
  const dt = PASO;
  m.t += dt; m.faseT += dt;
  if (m.fase === 'fin') { for (const j of m.jug) moverJugador(m, j, { x: 0, z: 0 }, dt); return; }
  // quién maneja a quién: personas primero, el resto lo piensan los bots
  const mandos = new Map();
  for (const [hid, id] of Object.entries(m.mando)) {
    const inp = entradas.get(hid);
    const j = porId(m, id);
    if (!j) continue;
    if (inp?.cambiar && !m.cambio?.[hid] && m.pel.duenio !== j.id && j.eq !== (porId(m, m.pel.duenio)?.eq ?? -1)) cambiarJugador(m, hid, j);
    m.cambio ??= {}; m.cambio[hid] = !!inp?.cambiar;
    mandos.set(m.mando[hid], inp || { x: 0, z: 0 });
  }
  // momentos sin juego (canasta, cuarto, salto)
  if (m.fase === 'canasta' && m.faseT > 1.6) { saque(m, m.ultimoAnoto === 0 ? 1 : 0); }
  if (m.fase === 'cuarto' && m.faseT > 3) { ubicarSalto(m); m.fase = 'juego'; saque(m, m.cuarto % 2 === 0 ? 1 : 0, 0); }
  if (m.fase === 'salto') saltoInicial(m);
  const enJuego = m.fase === 'juego';
  if (enJuego) {
    m.tiempo -= dt;
    if (m.pel.estado === 'control' || m.pel.estado === 'pase') m.reloj24 -= dt;
    if (m.reloj24 <= 0 && m.pel.estado !== 'tiro') { evento(m, { k: 'reloj24', eq: m.posesion }); perder(m, m.posesion); }
    if (m.tiempo <= 0 && m.pel.estado !== 'tiro' && m.pel.estado !== 'volcada') { finCuarto(m); return; }
  }
  for (const j of m.jug) {
    let inp = mandos.get(j.id);
    if (!inp) inp = j.poppy ? pensarPoppy(m, j, dt) : pensarBot(m, j, dt);
    jugar(m, j, inp, dt);
  }
  separar(m);
  pelota(m, dt);
  // en llamas
  if (m.fuego && !porId(m, m.fuego)) m.fuego = null;
}
function cambiarJugador(m, hid, actual) {
  // al compañero más cerca de la pelota (que no maneje otra persona)
  const ocupados = new Set(Object.entries(m.mando).filter(([h]) => h !== hid).map(([, id]) => id));
  const p = m.pel;
  const c = m.jug.filter((j) => j.eq === actual.eq && j.id !== actual.id && !ocupados.has(j.id)).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z))[0];
  if (c) { m.mando[hid] = c.id; evento(m, { k: 'cambio', hid, id: c.id }); }
}
function saltoInicial(m) {
  const p = m.pel;
  // la pelota sube y la pelean los dos del medio
  if (m.faseT < 0.6) { p.y = 2.2 + m.faseT * 3; return; }
  const a = deEquipo(m, 0)[0], b = deEquipo(m, 1)[0];
  if (!a || !b) { saque(m, a ? 0 : 1, 0); return; }
  const fa = a.alto + a.vir.volcada + m.azar() * 0.6, fb = b.alto + b.vir.volcada + m.azar() * 0.6;
  const gana = fa >= fb ? a : b;
  gana.vy = 3.6; gana.accion = 'salto'; gana.accionT = 0;
  const comp = deEquipo(m, gana.eq).filter((j) => j !== gana)[0] || gana;
  m.fase = 'juego';
  pasar(m, gana, comp);
  evento(m, { k: 'salto', eq: gana.eq });
}
function perder(m, eq) {
  // pelota para el otro equipo desde el costado más cercano
  const otro = eq === 0 ? 1 : 0;
  const p = m.pel;
  const lista = deEquipo(m, otro).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z));
  if (!lista.length) return;
  const j = lista[0];
  j.x = clamp(p.x, -L / 2 + 1, L / 2 - 1); j.z = clamp(p.z, -A / 2 + 0.6, A / 2 - 0.6);
  darPelota(m, j);
}
function finCuarto(m) {
  const empate = m.marcador[0] === m.marcador[1];
  if (m.cuarto < m.cuartos || empate) {
    m.cuarto += 1;
    if (m.cuarto > m.cuartos) { m.tiempo = 60; evento(m, { k: 'alargue' }); } else { m.tiempo = (m.minutos * 60) / 4; evento(m, { k: 'cuarto', n: m.cuarto }); }
    m.reloj24 = 24; m.fase = 'cuarto'; m.faseT = 0;
    for (const j of m.jug) { j.cargando = false; j.accion = null; j.energia = Math.min(1, j.energia + 0.35); }
    m.pel.duenio = null; m.pel.estado = 'muerta';
    return;
  }
  m.fase = 'fin'; m.faseT = 0; m.tiempo = 0;
  m.ganador = m.marcador[0] > m.marcador[1] ? 0 : 1;
  m.pel.duenio = null; m.pel.estado = 'muerta';
  evento(m, { k: 'final', ganador: m.ganador, marcador: [...m.marcador] });
}

// ---------------------------------------------------------------- un jugador (persona o bot) hace lo suyo
function velMax(m, j, inp) {
  const vel = j.poppy ? POPPY[m.nivel].vel : 4.6 + j.vir.velocidad * 1.6;
  let v = vel * (inp.sprint && j.energia > 0.05 ? 1.33 : 1) * (0.72 + 0.28 * Math.min(1, j.energia * 2));
  if (m.pel.duenio === j.id) v *= 0.9;
  if (j.cargando) v *= 0.35;
  if (j.mareado > 0) v *= 0.15;
  if (m.fuego === j.id) v *= 1.08;
  return v;
}
function moverJugador(m, j, inp, dt) {
  let ix = inp.x || 0, iz = inp.z || 0;
  const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
  const vm = velMax(m, j, inp);
  // aceleración (rápida, como en los juegos de básquet)
  const acel = j.poppy ? 18 : 22;
  const tx = ix * vm, tz = iz * vm;
  const ex = tx - j.vx, ez = tz - j.vz, el = Math.hypot(ex, ez), maxd = acel * dt;
  if (el > maxd) { j.vx += (ex / el) * maxd; j.vz += (ez / el) * maxd; } else { j.vx = tx; j.vz = tz; }
  if (j.accion === 'volcada') return;
  j.x += j.vx * dt; j.z += j.vz * dt;
  // adentro de la cancha (con un poco de margen afuera)
  j.x = clamp(j.x, -L / 2 - 1.2, L / 2 + 1.2); j.z = clamp(j.z, -A / 2 - 1.2, A / 2 + 1.2);
  const v = Math.hypot(j.vx, j.vz);
  if (v > 0.3) {
    // mira hacia donde va (los que defienden miran al de la pelota)
    let objetivo = Math.atan2(j.vz, j.vx);
    const dueno = porId(m, m.pel.duenio);
    if (dueno && dueno.eq !== j.eq && dist(dueno.x, dueno.z, j.x, j.z) < 4) objetivo = Math.atan2(dueno.z - j.z, dueno.x - j.x);
    let d = objetivo - j.ang; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    j.ang += d * Math.min(1, dt * (j.poppy ? 8 : 12));
  }
  // aire: correr gasta, caminar recupera
  j.energia = clamp(j.energia + (inp.sprint && v > 2 ? -0.11 : 0.06) * dt, 0, 1);
}
function jugar(m, j, entrada, dt) {
  const p = m.pel, tengo = p.duenio === j.id, enJuego = m.fase === 'juego';
  // lo que estaba apretado en el paso anterior (para saber cuándo se aprieta y cuándo se suelta)
  const pr = j.prev || {};
  const inp = { ...entrada, _tiroAntes: pr.tiro, _paseAntes: pr.pase, _movAntes: pr.mov, _altoAntes: pr.alto, _roboAntes: pr.robo, _saltoAntes: pr.salto };
  // sin la pelota, las mismas teclas defienden: pase (J) roba y tiro (K) salta
  if (!tengo && !esBot(m, j)) { inp.robo = inp.robo || inp.pase; inp.salto = inp.salto || inp.tiro; inp.pase = false; inp.tiro = false; }
  j.accionT += dt; j.mareado = Math.max(0, j.mareado - dt); j.sinRobo = Math.max(0, j.sinRobo - dt);
  // salto (tapón, rebote, tiro)
  if (j.y > 0 || j.vy > 0) { j.y += j.vy * dt; j.vy -= G * 1.25 * dt; if (j.y <= 0) { j.y = 0; j.vy = 0; if (j.accion === 'salto' || j.accion === 'tapon') j.accion = null; } }
  // volcada: vuela al aro (la cámara y la animación hacen el resto)
  j.prev = { tiro: !!inp.tiro, pase: !!inp.pase, mov: !!inp.mov, alto: !!inp.alto, robo: !!inp.robo, salto: !!inp.salto };
  if (j.accion === 'volcada') { volcando(m, j, dt); return; }
  if (j.accion === 'baile') { if (j.accionT > 1.8 || (m.fase === 'juego' && j.accionT > 0.6)) j.accion = null; else { j.vx = j.vz = 0; return; } }
  if (j.accion === 'jueguitos') {
    // jueguitos: se queda quieto haciendo malabares (y si llegás, se la robás más fácil)
    j.vx *= 0.8; j.vz *= 0.8;
    if (p.duenio !== j.id || j.accionT > 1.9 || m.fase !== 'juego') j.accion = null; else { p.x = j.x + Math.cos(j.ang) * 0.5; p.z = j.z + Math.sin(j.ang) * 0.5; return; }
  }
  if (!enJuego) { moverJugador(m, j, m.fase === 'canasta' ? inp : { x: 0, z: 0 }, dt); return; }
  // movimientos con la pelota (L): cruce, giro y paso atrás
  if (j.accion === 'cruce' || j.accion === 'giro' || j.accion === 'pasoAtras') {
    const dur = j.accion === 'giro' ? 0.5 : j.accion === 'pasoAtras' ? 0.4 : 0.32;
    if (j.accionT < dur) {
      const k = j.accion === 'pasoAtras' ? 1 - j.accionT / dur : 1;
      j.x += j.movDir.x * j.movVel * k * dt; j.z += j.movDir.z * j.movVel * k * dt;
      if (j.accion === 'giro') j.ang += dt * Math.PI * 4;
      return;
    }
    j.accion = null;
  }
  moverJugador(m, j, inp, dt);
  if ((j.accion === 'pase' && j.accionT > 0.25) || (j.accion === 'tiro' && !j.cargando && j.accionT > 0.5) || (j.accion === 'robo' && j.accionT > 0.3)) j.accion = null;
  if (tengo) {
    j.x = clamp(j.x, -L / 2 + 0.3, L / 2 - 0.3); j.z = clamp(j.z, -A / 2 + 0.3, A / 2 - 0.3);
    p.x = j.x + Math.cos(j.ang) * 0.35; p.z = j.z + Math.sin(j.ang) * 0.35;
    // tiro: mantener carga el medidor, soltar tira
    if (inp.tiro && !j.cargando && !inp._tiroAntes) empezarTiro(m, j, inp);
    if (j.cargando) {
      j.carga += dt / (MEDIDOR[j.tipoTiro] || 0.6);
      // las volcadas, bandejas: el salto sale con la carga
      if (!inp.tiro || j.carga >= 1.08) soltarTiro(m, j);
    } else if (inp.pase && !inp._paseAntes && m.jug.some((c) => c.eq === j.eq && c !== j)) {
      const a = mejorPase(m, j, inp.x, inp.z);
      if (a) pasar(m, j, a, false);
    } else if (inp.alto && !inp._altoAntes) {
      // alley-oop: al compañero que corre al aro (o al más cerca del aro)
      const ax = aroX(j.eq);
      const a = m.jug.filter((c) => c.eq === j.eq && c !== j).sort((x, y) => dist(x.x, x.z, ax, 0) - dist(y.x, y.z, ax, 0))[0];
      if (a) pasar(m, j, a, dist(a.x, a.z, ax, 0) < 5.5);
    } else if (inp.mov && !inp._movAntes && j.energia > 0.08) movimiento(m, j, inp);
  } else {
    j.cargando = false;
    // sin pelota: J roba, K salta (tapón o rebote)
    if (inp.robo && !inp._roboAntes && j.sinRobo <= 0) robar(m, j);
    if (inp.salto && !inp._saltoAntes && j.y === 0 && j.mareado <= 0) {
      j.vy = j.poppy ? 4.6 : 3.4 + j.vir.volcada * 1.4; j.accion = 'tapon'; j.accionT = 0;
    }
  }
  j.prev = { tiro: !!inp.tiro, pase: !!inp.pase, mov: !!inp.mov, alto: !!inp.alto, robo: !!inp.robo, salto: !!inp.salto };
}
// el movimiento sale según para dónde apretás respecto del aro: de costado cruce, adelante giro, atrás paso atrás
function movimiento(m, j, inp) {
  const ax = aroX(j.eq), d = dist(j.x, j.z, ax, 0) || 1;
  const hx = (ax - j.x) / d, hz = -j.z / d;
  let ix = inp.x || 0, iz = inp.z || 0; const l = Math.hypot(ix, iz);
  if (l < 0.2) { ix = hx; iz = hz; } else { ix /= l; iz /= l; }
  const avance = ix * hx + iz * hz;
  j.accion = avance > 0.55 ? 'giro' : avance < -0.45 ? 'pasoAtras' : 'cruce';
  j.accionT = 0;
  j.movDir = j.accion === 'pasoAtras' ? { x: -hx, z: -hz } : { x: ix, z: iz };
  j.movVel = j.accion === 'giro' ? 5.5 : j.accion === 'pasoAtras' ? 6 : 7.5;
  j.energia = Math.max(0, j.energia - 0.06);
  // al defensor que está encima le puede romper los tobillos
  for (const o of m.jug) {
    if (o.eq === j.eq || dist(o.x, o.z, j.x, j.z) > 2) continue;
    const manejo = j.vir.manejo * (j.poppy ? 1.2 : 1) * (m.fuego === j.id ? 1.2 : 1);
    const chance = (j.accion === 'cruce' ? 0.38 : j.accion === 'giro' ? 0.3 : 0.22) * manejo * (o.poppy ? 0.35 : 1.15 - o.vir.defensa * 0.5);
    if (m.azar() < chance) { o.mareado = 0.9; evento(m, { k: 'tobillos', id: j.id, a: o.id }); }
  }
  evento(m, { k: 'mov', id: j.id, mov: j.accion });
}
function robar(m, j) {
  j.sinRobo = esDeHumano(m, j.id) ? 0.55 : 0.9; j.accion = 'robo'; j.accionT = 0;
  const p = m.pel, dueno = porId(m, p.duenio);
  if (!dueno || dueno.eq === j.eq) return;
  const d = dist(dueno.x, dueno.z, j.x, j.z);
  if (d > 1.5 + (j.poppy ? 1 : 0)) return;
  // de frente se roba mejor que de atrás; una persona que aprieta J tiene buena chance (los bots, según el nivel)
  const humano = esDeHumano(m, j.id);
  const base = j.poppy ? POPPY[m.nivel].robo : humano ? 0.3 + 0.2 * j.vir.robo : 0.1 + 0.15 * j.vir.robo;
  const chance = Math.min(0.85, base * (1.2 - dueno.vir.manejo * 0.5) * (dueno.cargando ? 1.4 : 1) * (dueno.poppy ? 0.75 : 1) * (d < 1 ? 1.15 : 1) * (dueno.accion === 'jueguitos' ? 2.6 : 1));
  if (m.azar() < chance) {
    p.duenio = null; p.estado = 'suelta'; p.vx = (j.x - dueno.x) * 1.5 + (m.azar() - 0.5); p.vz = (j.z - dueno.z) * 1.5 + (m.azar() - 0.5); p.vy = 1.6;
    p.ultimo = j.id; p.ultimoEq = j.eq; dueno.cargando = false;
    m.stats[j.id].rob += 1;
    evento(m, { k: 'robo', id: j.id, a: dueno.id, poppy: j.poppy });
  } else evento(m, { k: 'manotazo', id: j.id });
}
function volcando(m, j, dt) {
  const v = j.volcada, ax = aroX(j.eq), p = m.pel;
  const dur = v.tipo === 'vuelo' ? 0.95 : 0.6;
  const k = Math.min(1, j.accionT / dur);
  // vuela en arco hasta abajo del aro
  const fx = ax - Math.sign(ax) * 0.45, fz = 0;
  j.x = v.x0 + (fx - v.x0) * k; j.z = v.z0 + (fz - v.z0) * k;
  j.ang = Math.atan2(-j.z, ax - j.x) || j.ang;
  const subida = (j.poppy ? 0.4 : ARO_Y + 0.35 - j.alto * 1.25);
  j.y = Math.max(0, Math.sin(k * Math.PI * 0.62) * Math.max(0.5, subida + (v.tipo === 'vuelo' ? 0.4 : 0)));
  p.x = j.x + Math.cos(j.ang) * 0.3; p.z = j.z + Math.sin(j.ang) * 0.3; p.y = j.alto * 1.2 + j.y;
  if (k >= 1 && !v.listo) {
    v.listo = true;
    if (v.entra) {
      Object.assign(p, { x: ax, y: ARO_Y - 0.15, z: 0, vx: 0, vy: -4, vz: 0 });
      anotar(m, p.tiro);
    } else {
      // la escupe el aro
      const fuerza = j.poppy ? 3 + (1 - POPPY[m.nivel].tiro) * 6 : 3;
      Object.assign(p, { x: ax - Math.sign(ax) * 0.2, y: ARO_Y + 0.1, z: 0, vx: -Math.sign(ax) * (fuerza + m.azar() * 2), vy: 3.5, vz: (m.azar() - 0.5) * 4, estado: 'suelta' });
      evento(m, { k: 'aro', fuerte: true });
      // Poppy en los niveles bajos se cae del aro y tarda en volver
      if (j.poppy) j.mareado = 1.4 * (1 - POPPY[m.nivel].tiro);
    }
    j.colgado = 0.45; // se cuelga del aro un ratito
  }
  if (v.listo) {
    j.colgado -= dt;
    if (j.colgado <= 0) { j.accion = null; j.volcada = null; j.vy = -1; j.y = Math.max(j.y, 0.6); j.vx = j.vz = 0; }
  }
}
// los cuerpos no se pisan (Poppy empuja a todos)
function separar(m) {
  const js = m.jug;
  for (let a = 0; a < js.length; a++) for (let b = a + 1; b < js.length; b++) {
    const A = js[a], B = js[b];
    if (A.accion === 'volcada' || B.accion === 'volcada') continue;
    const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), r = A.r + B.r;
    if (d >= r || d === 0) continue;
    // el giro pasa entre los defensores
    if ((A.accion === 'giro' && A.eq !== B.eq) || (B.accion === 'giro' && A.eq !== B.eq)) continue;
    const ma = A.poppy ? 6 : 1, mb = B.poppy ? 6 : 1, s = (r - d) / d;
    A.x -= dx * s * (mb / (ma + mb)); A.z -= dz * s * (mb / (ma + mb));
    B.x += dx * s * (ma / (ma + mb)); B.z += dz * s * (ma / (ma + mb));
  }
}

// ---------------------------------------------------------------- la pelota
function pelota(m, dt) {
  const p = m.pel;
  if (p.estado === 'control' || p.estado === 'volcada' || p.estado === 'muerta') { if (p.estado === 'muerta') caer(m, p, dt); return; }
  if (p.estado === 'salto') return;
  // vuelo
  p.vy -= G * dt;
  const px = p.x, py = p.y, pz = p.z;
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  if (p.estado === 'tiro') {
    const t = p.tiro; t.t += dt;
    for (const s of [1, -1]) {
      const ax = s * HX;
      // ¿pasó por adentro del aro bajando?
      if (py >= ARO_Y && p.y < ARO_Y && dist(p.x, p.z, ax, 0) < ARO_R - R_PEL * 0.35 && p.vy < 0) {
        if (t.entra || dist(p.x, p.z, ax, 0) < ARO_R - R_PEL * 0.5) { anotar(m, t); return; }
      }
    }
    if (!t.entra) choques(m, p, dt);
    // si "entra", que no se pierda por el redondeo: cuando llega al aro, cae adentro
    if (t.entra && t.T && t.t > t.T + 0.15) { const ax = aroX(t.eq); Object.assign(p, { x: ax, z: 0, y: ARO_Y - 0.05, vx: 0, vz: 0, vy: -2 }); anotar(m, t); return; }
    if (t.t > 0.25 && p.vy < 0 && p.y < ARO_Y - 0.4 && !t.entra) { p.estado = 'suelta'; evento(m, { k: 'errado', id: t.por, eq: t.eq }); }
  } else choques(m, p, dt);
  if (p.estado === 'pase') {
    const ps = p.pase; ps.t += dt;
    // intercepción: el defensor que está en la línea la puede cortar
    for (const o of m.jug) {
      if (o.eq === ps.eq) continue;
      const d = dist(o.x, o.z, p.x, p.z);
      const alcance = o.r + (o.poppy ? 0.55 : 0.4);
      if (d < alcance && p.y < o.alto * 1.25 + o.y && p.y > 0.3 && ps.t > 0.08) {
        const chance = (o.poppy ? 0.1 + POPPY[m.nivel].robo * 1.2 : 0.06 + o.vir.robo * 0.1) * dt * 8;
        if (m.azar() < chance) { darPelota(m, o); m.stats[o.id].rob += 1; evento(m, { k: 'robo', id: o.id, pase: true }); return; }
      }
    }
    const a = porId(m, ps.a);
    if (a && !(ps.auto && ps.t < 0.5) && dist(a.x, a.z, p.x, p.z) < 1.15 + (a.poppy ? 0.4 : 0) && p.y < a.alto * 1.3 + a.y + 0.5) {
      const ax = aroX(a.eq);
      if (ps.alto && dist(a.x, a.z, ax, 0) < (ps.auto ? 7 : 5.5)) {
        // ¡alley-oop! la agarra en el aire y la clava
        darPelota(m, a); a.vy = 4.2; a.tipoTiro = 'aleyhop'; a.carga = VERDE; a.cargando = true;
        m.asistencia = { de: ps.de, t: m.t };
        soltarTiro(m, a);
        return;
      }
      darPelota(m, a);
      m.asistencia = { de: ps.de, t: m.t };
      return;
    }
    if (ps.t > ps.T + 0.5) p.estado = 'suelta';
  }
  if (p.estado === 'suelta' || (p.estado === 'tiro' && p.tiro && !p.tiro.entra && p.tiro.t > 0.3)) rebote(m, p, dt);
  // afuera
  if ((Math.abs(p.x) > L / 2 + 0.05 || Math.abs(p.z) > A / 2 + 0.05) && p.y < 1.2 && p.estado !== 'tiro') {
    evento(m, { k: 'afuera', eq: p.ultimoEq });
    perder(m, p.ultimoEq ?? m.posesion);
  }
  // pelota quieta en el piso mucho tiempo: al que esté más cerca
  if (p.estado === 'suelta' && p.y < 0.2 && Math.hypot(p.vx, p.vz) < 0.3) { p.quieta += dt; if (p.quieta > 2.5) { const j = m.jug.slice().sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z))[0]; if (j) darPelota(m, j); } }
}
function caer(m, p, dt) { p.vy -= G * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.y < R_PEL) { p.y = R_PEL; p.vy = Math.abs(p.vy) * 0.7; p.vx *= 0.9; p.vz *= 0.9; } }
function choques(m, p) {
  // piso
  if (p.y < R_PEL) { p.y = R_PEL; if (p.vy < 0) p.vy = -p.vy * 0.72; p.vx *= 0.92; p.vz *= 0.92; if (Math.abs(p.vy) > 1.2) evento(m, { k: 'pique', fuerza: Math.min(1, Math.abs(p.vy) / 6) }); }
  for (const s of [1, -1]) {
    const ax = s * HX;
    // tablero
    const bx = s * TABLERO_X;
    if (Math.abs(p.z) < TABLERO_W / 2 && p.y > TABLERO_Y0 && p.y < TABLERO_Y1 && Math.abs(p.x - bx) < R_PEL && Math.sign(p.vx) === s) {
      p.x = bx - s * R_PEL; p.vx = -p.vx * 0.62; p.vz *= 0.9; evento(m, { k: 'tablero' });
    }
    // aro (un círculo): el punto del aro más cerca de la pelota
    const dx = p.x - ax, dz = p.z, dh = Math.hypot(dx, dz) || 1e-6;
    const cx = ax + (dx / dh) * ARO_R, cz = (dz / dh) * ARO_R;
    const nx = p.x - cx, ny = p.y - ARO_Y, nz = p.z - cz, nd = Math.hypot(nx, ny, nz);
    if (nd < R_PEL + 0.01 && nd > 0) {
      const ux = nx / nd, uy = ny / nd, uz = nz / nd;
      const vn = p.vx * ux + p.vy * uy + p.vz * uz;
      if (vn < 0) {
        p.vx -= 1.55 * vn * ux; p.vy -= 1.55 * vn * uy; p.vz -= 1.55 * vn * uz;
        p.x = cx + ux * (R_PEL + 0.012); p.y = ARO_Y + uy * (R_PEL + 0.012); p.z = cz + uz * (R_PEL + 0.012);
        if (p.tiro) p.tiro.aroTocado = true;
        evento(m, { k: 'aro' });
      }
    }
    // la red frena lo que pasa por adentro
  }
}
function rebote(m, p, dt) {
  // el que llega primero (con altura) la agarra
  let mejor = null, nota = 1e9;
  // interferencia: nadie la toca arriba del aro mientras baja de un tiro
  for (const s of [1, -1]) if (p.tiro && p.y > ARO_Y - 0.15 && dist(p.x, p.z, s * HX, 0) < ARO_R + 0.45) return;
  if (p.estado === 'tiro' && p.vy > 0) return;
  for (const j of m.jug) {
    if (j.accion === 'volcada' || j.mareado > 0) continue;
    const d = dist(j.x, j.z, p.x, p.z);
    const alcance = (j.poppy ? (POPPY[m.nivel].ultra ? 5.4 : 2.2 + 2.6 * POPPY[m.nivel].tapon) : j.alto * 1.22) + j.y;
    if (d < j.r + 0.5 && p.y < alcance && p.y > 0) {
      const n = d - (j.poppy ? (POPPY[m.nivel].tapon - 0.55) * 1.4 : 0) + (m.azar() * 0.45);
      if (n < nota) { nota = n; mejor = j; }
    }
  }
  if (mejor && (p.estado === 'suelta' || p.tiro?.t > 0.3)) {
    const ofensivo = mejor.eq === p.ultimoEq;
    if (p.estado !== 'pase') { m.stats[mejor.id].reb += 1; evento(m, { k: 'rebote', id: mejor.id, ofensivo }); }
    darPelota(m, mejor);
    if (ofensivo) m.reloj24 = Math.max(m.reloj24, 14);
  }
}
function anotar(m, t) {
  const p = m.pel;
  p.estado = 'muerta'; p.duenio = null; p.vx *= 0.2; p.vz *= 0.2; p.vy = Math.min(p.vy, -1.5);
  const tirador = porId(m, t.por);
  m.marcador[t.eq] += t.pts;
  m.ultimoAnoto = t.eq;
  if (tirador) { tirador.puntos += t.pts; m.stats[t.por].pts += t.pts; if (t.pts === 3) m.stats[t.por].tri = (m.stats[t.por].tri || 0) + 1; }
  // Poppy en Imposible te baila después de meter
  if (tirador?.poppy && POPPY[m.nivel].ultra && m.azar() < 0.6) { tirador.accion = 'baile'; tirador.accionT = 0; tirador.volcada = null; evento(m, { k: 'baile' }); }
  let asist = null;
  if (m.asistencia && m.t - m.asistencia.t < 4 && m.asistencia.de !== t.por && porId(m, m.asistencia.de)?.eq === t.eq) { asist = m.asistencia.de; m.stats[asist].ast += 1; }
  m.asistencia = null;
  // racha: 3 seguidos del mismo y se prende fuego (hasta que anote el otro equipo)
  for (const k of Object.keys(m.racha)) if (porId(m, k)?.eq !== t.eq) delete m.racha[k];
  m.racha[t.por] = (m.racha[t.por] || 0) + 1;
  for (const k of Object.keys(m.racha)) if (k !== t.por) m.racha[k] = 0;
  let prendido = false;
  if (m.fuego && porId(m, m.fuego)?.eq !== t.eq) m.fuego = null;
  if (m.racha[t.por] >= 3 && m.fuego !== t.por) { m.fuego = t.por; prendido = true; }
  evento(m, { k: 'canasta', id: t.por, eq: t.eq, pts: t.pts, tipo: t.tipo, asist, swish: !t.aroTocado, poppy: !!tirador?.poppy, fuego: prendido, marcador: [...m.marcador] });
  m.fase = 'canasta'; m.faseT = 0;
}

// ---------------------------------------------------------------- bots
// Lugares de ataque (relativos al aro que atacan): base, alas, esquinas y poste
const LUGARES = [[-7.6, 0], [-5.9, 4.9], [-5.9, -4.9], [-0.9, 6.7], [-2.6, -2.3]];
function lugarAtaque(m, j) {
  const companeros = deEquipo(m, j.eq);
  const i = companeros.indexOf(j);
  const [lx, lz] = LUGARES[i % LUGARES.length];
  const s = j.eq === 0 ? 1 : -1;
  return { x: aroX(j.eq) + s * lx, z: lz * s };
}
function haciaPunto(j, x, z, sprint = false, cerca = 0.35) {
  const dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz);
  if (d < cerca) return { x: 0, z: 0, sprint: false };
  const f = Math.min(1, d / 1.5);
  return { x: (dx / d) * f, z: (dz / d) * f, sprint: sprint && d > 3 };
}
// el bot "aprieta" el tiro y lo suelta cerca de la franja verde (los buenos, más cerca)
function cargarTiro(m, j, precision) {
  if (!j.cargando) return { tiro: true };
  j.ia.meta ??= VERDE + (m.azar() - 0.5) * 0.62 * Math.max(0.12, 1.28 - precision);
  if (j.carga >= j.ia.meta) { j.ia.meta = null; return { tiro: false }; }
  return { tiro: true };
}
export function pensarBot(m, j, dt) {
  const p = m.pel, ia = j.ia, B = BOT[m.dificultad] || BOT[1];
  const ax = aroX(j.eq), propio = -ax;
  const dueno = porId(m, p.duenio);
  // tiro en curso: terminarlo
  if (j.cargando) return { ...cargarTiro(m, j, B.tiro * j.vir.tiro), x: 0, z: 0 };
  ia.t -= dt;
  // me la pasan: voy a buscarla
  if (p.estado === 'pase' && p.pase?.a === j.id) {
    const resta = Math.max(0, p.pase.T - p.pase.t);
    return haciaPunto(j, p.x + p.vx * resta, p.z + p.vz * resta, true, 0.1);
  }
  // ¿pelota suelta? los dos más cerca van a buscarla
  if (!dueno && (p.estado === 'suelta' || (p.estado === 'tiro' && p.tiro?.t > 0.35))) {
    const yoDe = m.jug.filter((o) => o.eq === j.eq && !esDeHumano(m, o.id)).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z));
    if (yoDe.indexOf(j) < (m.jug.some((o) => o.poppy && o.eq !== j.eq) ? 3 : 2)) {
      const inp = haciaPunto(j, p.x + p.vx * 0.25, p.z + p.vz * 0.25, true, 0.05);
      if (dist(j.x, j.z, p.x, p.z) < 1.4 && p.y > j.alto * 1.05 && p.vy < 0.5 && j.y === 0) inp.salto = true;
      return inp;
    }
  }
  if (dueno && dueno.eq === j.eq) {
    if (dueno === j) return atacarConPelota(m, j, B, dt);
    // sin pelota en ataque: a su lugar, y de vez en cuando corta al aro
    if (ia.t <= 0) { ia.t = 1.5 + m.azar() * 2; ia.corte = m.azar() < 0.22 * B.ayuda; }
    if (ia.corte) return haciaPunto(j, ax - Math.sign(ax) * 1.4, (m.azar() - 0.5) * 0.4, true);
    const l = lugarAtaque(m, j);
    return haciaPunto(j, l.x, l.z, dist(j.x, j.z, l.x, l.z) > 5);
  }
  // defensa: cada uno marca a su hombre (por orden), entre él y el aro
  const rivales = deEquipo(m, j.eq === 0 ? 1 : 0), mios = deEquipo(m, j.eq);
  let hombre = rivales[mios.indexOf(j) % Math.max(1, rivales.length)] || rivales[0];
  if (!hombre) return { x: 0, z: 0 };
  // contra Poppy: dos encima del que tiene la pelota (Poppy) y el resto cierra la pintura
  const contraPoppy = hombre.poppy;
  const conPelota = dueno && dueno.eq !== j.eq ? dueno : null;
  // ayuda: si el de la pelota entra a la pintura, el más cerca cierra
  if (conPelota && conPelota !== hombre && dist(conPelota.x, conPelota.z, propio, 0) < 5 && m.azar() < B.ayuda * dt * 8) hombre = conPelota;
  const objetivo = hombre;
  const hd = dist(objetivo.x, objetivo.z, propio, 0) || 1;
  const sep = objetivo === conPelota ? (contraPoppy ? 1.6 + mios.indexOf(j) * 0.9 : 1.15) : 2.2;
  let tx = objetivo.x + ((propio - objetivo.x) / hd) * sep, tz = objetivo.z + ((0 - objetivo.z) / hd) * sep;
  if (contraPoppy) { const i = mios.indexOf(j); tz += (i - (mios.length - 1) / 2) * 1.1; }
  const inp = haciaPunto(j, tx, tz, dist(j.x, j.z, tx, tz) > 2.5, 0.15);
  // contesta el tiro: salta si el que tira está cerca (con reacción)
  if (conPelota && conPelota.cargando && dist(conPelota.x, conPelota.z, j.x, j.z) < 2.4 + (conPelota.poppy ? 0.5 : 0) && j.y === 0) {
    ia.saltar = (ia.saltar ?? B.reac * (0.6 + m.azar() * 0.8)) - dt;
    if (ia.saltar <= 0) { inp.salto = true; ia.saltar = null; }
  } else ia.saltar = null;
  // intenta robar de vez en cuando
  if (conPelota && dist(conPelota.x, conPelota.z, j.x, j.z) < 1.4 && m.azar() < dt * (conPelota.poppy ? 0.9 : 0.45) * B.robo) inp.robo = true;
  return inp;
}
function atacarConPelota(m, j, B, dt) {
  const ia = j.ia, ax = aroX(j.eq), d = dist(j.x, j.z, ax, 0);
  const lib = libre(m, j), { pts } = puntosDesde(j.eq, j.x, j.z);
  ia.decide = (ia.decide ?? B.reac) - dt;
  // espera un ratito antes de decidir (los bots buenos deciden rápido)
  const ir = haciaPunto(j, ax - Math.sign(ax) * 1.0, -j.z * 0.15, d > 6);
  if (ia.decide > 0) return ir;
  ia.decide = B.reac * (0.5 + m.azar());
  const urgencia = m.reloj24 < 5 || (m.tiempo < 4 && m.fase === 'juego');
  // cerca del aro y con lugar: a la bandeja o la volcada
  if (d < 3.2 && (lib > 0.25 || urgencia)) return { ...ir, tiro: true, sprint: true };
  // tiro abierto a buena distancia (los que tiran bien se animan de tres)
  const contraPoppy = m.jug.some((o) => o.poppy && o.eq !== j.eq);
  const buenTiro = pts === 3 ? j.vir.triple * B.tiro > 0.62 && lib > (contraPoppy ? 0.38 : 0.5) : lib > (contraPoppy ? 0.3 : 0.4) && d < 7;
  if ((buenTiro && m.azar() < 0.6) || urgencia) return { x: 0, z: 0, tiro: true };
  // presionado: movimiento o pase
  if (lib < 0.3) {
    if (m.azar() < 0.35 * j.vir.manejo) {
      const lado = m.azar() < 0.5 ? 1 : -1;
      return { x: -Math.sign(ax) * 0.1 * 0, z: lado, mov: true };
    }
    const a = mejorPase(m, j);
    if (a && libre(m, a) > lib && m.azar() < B.pase) return { x: 0, z: 0, pase: true };
    // alley-oop si hay uno cortando al aro
    const corta = m.jug.find((c) => c.eq === j.eq && c !== j && dist(c.x, c.z, ax, 0) < 3.5 && Math.hypot(c.vx, c.vz) > 3);
    if (corta && m.azar() < 0.4 * B.pase) return { x: 0, z: 0, alto: true };
  }
  // pasarla de vez en cuando aunque no esté presionado (circula)
  if (m.azar() < 0.18 * B.pase && m.reloj24 < 18) return { x: 0, z: 0, pase: true };
  // si no, avanzar hacia el aro buscando el hueco
  let mejor = null, nota = -1e9;
  for (let a = -3; a <= 3; a++) {
    const ang = Math.atan2(-j.z, ax - j.x) + a * 0.35;
    const px = j.x + Math.cos(ang) * 2, pz = j.z + Math.sin(ang) * 2;
    let n = -dist(px, pz, ax, 0) * 0.4;
    for (const o of m.jug) if (o.eq !== j.eq) n -= Math.max(0, 2.4 - dist(o.x, o.z, px, pz)) * (o.poppy ? 2.5 : 1.2);
    if (Math.abs(pz) > A / 2 - 0.8) n -= 5;
    if (n > nota) { nota = n; mejor = { x: Math.cos(ang), z: Math.sin(ang) }; }
  }
  return { ...mejor, sprint: d > 4 && j.energia > 0.3 };
}

// ---------------------------------------------------------------- Poppy
// se la tira a sí mismo contra el tablero (alley-oop solo): la pelota se puede cortar en el camino
function autoPase(m, j) {
  const p = m.pel, ax = aroX(j.eq), s = Math.sign(ax);
  const tx = ax - s * 0.9, tz = (m.azar() - 0.5) * 1.2, ty = ARO_Y + 0.9;
  const sx = j.x, sz = j.z, sy = j.alto * 0.85;
  const T = 0.85 + dist(sx, sz, tx, tz) * 0.04;
  Object.assign(p, { x: sx, y: sy, z: sz, vx: (tx - sx) / T, vz: (tz - sz) / T, vy: (ty - sy + 0.5 * G * T * T) / T });
  p.duenio = null; p.estado = 'pase'; p.pase = { de: j.id, a: j.id, eq: j.eq, t: 0, T, alto: true, auto: true }; p.ultimo = j.id; p.ultimoEq = j.eq;
  evento(m, { k: 'autoPase', id: j.id });
}
// Juega solo contra todos: en ataque es imparable (vuela desde la línea, gira, tira hacia atrás);
// en defensa cuida la pintura con los brazos larguísimos, tapa todo y corta pases.
export function pensarPoppy(m, j, dt) {
  const P = POPPY[m.nivel] || POPPY[2], ia = j.ia, p = m.pel;
  const ax = aroX(j.eq), propio = -ax;
  if (j.cargando) return { ...cargarTiro(m, j, P.tiro * 1.05), x: 0, z: 0, sprint: true };
  ia.t -= dt;
  // se la tiró a sí mismo contra el tablero: a buscarla para clavarla
  if (p.estado === 'pase' && p.pase?.a === j.id) { const resta = Math.max(0, p.pase.T - p.pase.t); return haciaPunto(j, p.x + p.vx * resta, p.z + p.vz * resta, true, 0.1); }
  if (j.accion === 'jueguitos') return { x: 0, z: 0 };
  if (p.duenio === j.id && P.ultra) {
    // ultra instinto: si nadie lo marca hace jueguitos; de media distancia se la pasa a sí mismo
    const d = dist(j.x, j.z, ax, 0);
    const cercano = Math.min(...m.jug.filter((o) => o.eq !== j.eq).map((o) => dist(o.x, o.z, j.x, j.z)));
    ia.show = (ia.show ?? 2) - dt;
    if (ia.show <= 0 && cercano > 2.8 && m.reloj24 > 9 && m.azar() < 0.55) { ia.show = 6 + m.azar() * 5; j.accion = 'jueguitos'; j.accionT = 0; evento(m, { k: 'jueguitos' }); return { x: 0, z: 0 }; }
    if (ia.show <= 0 && d > 6.5 && d < 14 && m.azar() < 0.55) { ia.show = 4 + m.azar() * 4; autoPase(m, j); return { x: 0, z: 0 }; }
    if (ia.show <= 0) ia.show = 0.4 + m.azar() * 0.6;
  }
  if (p.duenio === j.id) {
    const d = dist(j.x, j.z, ax, 0);
    const rivales = m.jug.filter((o) => o.eq !== j.eq);
    const cerca = rivales.filter((o) => dist(o.x, o.z, j.x, j.z) < 2.2).length;
    const enLaPintura = rivales.filter((o) => dist(o.x, o.z, ax, 0) < 4).length;
    ia.decide = (ia.decide ?? P.reac) - dt;
    const ir = haciaPunto(j, ax - Math.sign(ax) * 0.8, 0, true);
    if (ia.decide > 0) return ir;
    ia.decide = P.reac * (0.5 + m.azar() * 0.7);
    // vuela desde la línea de libres (como el 23)
    if (d < 6.2 && d > 4 && enLaPintura <= 2 && m.azar() < P.vuelo) return { ...ir, tiro: true, sprint: true };
    if (d < 3.4) return { ...ir, tiro: true, sprint: true };
    // mucha gente en la pintura: tiro hacia atrás desde media distancia, por arriba de todos
    if (enLaPintura >= 3 && d < 7.5 && m.azar() < 0.55) return { x: Math.sign(ax) * -1, z: 0, tiro: true };
    if (puntosDesde(j.eq, j.x, j.z).pts === 3 && m.azar() < P.triple * 0.5) return { x: 0, z: 0, tiro: true };
    // con gente encima: gira o cruza
    if (cerca >= 1 && m.azar() < P.giro) return { ...ir, mov: true };
    if (m.reloj24 < 3) return { x: 0, z: 0, tiro: true };
    return ir;
  }
  // pelota suelta: a buscarla (con esos brazos, es suya)
  if (!p.duenio && (p.estado === 'suelta' || (p.estado === 'tiro' && p.tiro?.t > 0.3))) {
    const inp = haciaPunto(j, p.x, p.z, true, 0.05);
    if (dist(j.x, j.z, p.x, p.z) < 2 && p.y > 3 && p.vy < 1 && j.y === 0) inp.salto = true;
    return inp;
  }
  // defensa: entre la pelota y el aro, más cerca del aro cuanto más lejos esté el de la pelota
  const dueno = porId(m, p.duenio);
  const obj = dueno || { x: p.x, z: p.z, cargando: false };
  const dObj = dist(obj.x, obj.z, propio, 0) || 1;
  const sep = clamp(dObj * 0.45, 1.4, 3.2);
  let tx = propio + ((obj.x - propio) / dObj) * Math.max(1.2, dObj - sep), tz = ((obj.z) / dObj) * Math.max(1.2, dObj - sep);
  // si ya te leyó, se corre hacia tu lado preferido
  if (P.ultra && dueno && esDeHumano(m, dueno.id)) { const pr = preferencia(m); tz += pr.lado * (dueno.eq === 0 ? 1 : -1) * 1.4 * pr.conf; }
  const inp = haciaPunto(j, tx, tz, true, 0.2);
  if (dueno && dueno.cargando && dist(dueno.x, dueno.z, j.x, j.z) < 3.2 && j.y === 0) {
    ia.saltar = (ia.saltar ?? P.reac * (0.5 + m.azar())) - dt;
    if (ia.saltar <= 0) { inp.salto = true; ia.saltar = null; }
  } else ia.saltar = null;
  if (dueno && dist(dueno.x, dueno.z, j.x, j.z) < 2.3 && m.azar() < dt * (0.6 + P.robo * 2.5)) inp.robo = true;
  return inp;
}

// ---------------------------------------------------------------- red: estado compacto
const r2 = (v) => Math.round(v * 100) / 100;
export function codificar(m) {
  const p = m.pel;
  return 'M' + JSON.stringify({
    j: m.jug.map((j) => [r2(j.x), r2(j.z), r2(j.y), r2(j.vx), r2(j.vz), r2(j.ang), j.accion ? ACC.indexOf(j.accion) : -1, r2(j.carga), j.cargando ? 1 : 0, r2(j.energia), j.mareado > 0 ? 1 : 0, j.tipoTiro ? Object.keys(MEDIDOR).indexOf(j.tipoTiro) : -1]),
    p: [r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vy), r2(p.vz), p.duenio ?? '', EST.indexOf(p.estado)],
    s: [m.marcador[0], m.marcador[1], m.cuarto, r2(m.tiempo), r2(m.reloj24), m.fase, r2(m.faseT), m.posesion, m.fuego || '', m.ganador ?? -1],
    md: m.mando, e: m.ev.slice(-8), st: m.fase === 'fin' ? m.stats : undefined,
  });
}
const ACC = ['tiro', 'volcada', 'cruce', 'giro', 'pasoAtras', 'pase', 'robo', 'salto', 'tapon', 'jueguitos', 'baile'];
const EST = ['control', 'tiro', 'pase', 'suelta', 'volcada', 'muerta', 'salto'];
// aplica lo que llega del anfitrión sobre un partido armado igual (base) y devuelve una vista
export function decodificar(s, base) {
  try {
    const d = JSON.parse(s.slice(1));
    const v = { ...base, jug: base.jug.map((j, i) => {
      const a = d.j[i]; if (!a) return j;
      return { ...j, x: a[0], z: a[1], y: a[2], vx: a[3], vz: a[4], ang: a[5], accion: a[6] >= 0 ? ACC[a[6]] : null, carga: a[7], cargando: !!a[8], energia: a[9], mareado: a[10] ? 0.5 : 0, tipoTiro: a[11] >= 0 ? Object.keys(MEDIDOR)[a[11]] : null };
    }) };
    v.pel = { x: d.p[0], y: d.p[1], z: d.p[2], vx: d.p[3], vy: d.p[4], vz: d.p[5], duenio: d.p[6] || null, estado: EST[d.p[7]] };
    [v.marcador, v.cuarto, v.tiempo, v.reloj24, v.fase, v.faseT, v.posesion, v.fuego, v.ganador] = [[d.s[0], d.s[1]], d.s[2], d.s[3], d.s[4], d.s[5], d.s[6], d.s[7], d.s[8] || null, d.s[9] >= 0 ? d.s[9] : null];
    v.mando = d.md || {}; v.ev = d.e || []; if (d.st) v.stats = d.st;
    return v;
  } catch { return null; }
}
export function codificarEntrada(e) {
  return 'I' + [r2(e.x || 0), r2(e.z || 0), (e.sprint ? 1 : 0) | (e.tiro ? 2 : 0) | (e.pase ? 4 : 0) | (e.mov ? 8 : 0) | (e.alto ? 16 : 0) | (e.cambiar ? 32 : 0) | (e.robo ? 64 : 0) | (e.salto ? 128 : 0)].join(',');
}
export function decodificarEntrada(s) {
  const [x, z, b] = s.slice(1).split(',').map(Number);
  return { x: clamp(x || 0, -1, 1), z: clamp(z || 0, -1, 1), sprint: !!(b & 1), tiro: !!(b & 2), pase: !!(b & 4), mov: !!(b & 8), alto: !!(b & 16), cambiar: !!(b & 32), robo: !!(b & 64), salto: !!(b & 128) };
}
