// Motor de Empujón: todos contra todos (o por equipos) arriba de edificios llenos de peligros. Puro (sin navegador):
// lo corre la compu en el modo local o el anfitrión online, 60 veces por segundo, y lo usan los tests.
// El piso es el plano x-z (y es la altura). Te movés, empujás (mantener = más fuerte), agarrás y revoleás, y saltás.
// Reglas: 'puntos' (tirar a alguien da un punto y te hace crecer; caer no te saca; el que va primero lleva la corona)
// o 'ultimo' (último en pie: el que cae queda afuera hasta la ronda siguiente; gana el primero en ganar 3 rondas, o el que más ganó cuando se acaba el tiempo).
// Modos: 'todos' o 'equipos' (de 1v1 a 4v4: a los compañeros no se los empuja ni se los agarra).
export const PASO = 1 / 60;
// Mapas: el piso son "piezas" (rectángulos o un círculo). Encima: obstáculos (cajas a las que te podés subir),
// vidrios o tablas que se rompen si te quedás encima, cintas que te llevan, una grúa que barre y un piso que gira.
export const MAPAS = {
  terraza: {
    nombre: 'La Terraza', desc: 'Aires, tanque y claraboyas que se rompen',
    piezas: [{ x: 0, z: 0, w: 22, l: 14 }],
    obstaculos: [{ x: -6, z: -3, w: 1.8, l: 1.2, h: 1.1, tipo: 'aire' }, { x: 5.5, z: 3.8, w: 1.8, l: 1.2, h: 1.1, tipo: 'aire' }, { x: 7, z: -3.8, w: 2.2, l: 2.2, h: 2.4, tipo: 'tanque' }, { x: -2.5, z: 4.6, w: .9, l: .9, h: 1.7, tipo: 'chimenea' }],
    rompibles: [{ x: -1.2, z: -2.2, w: 2.4, l: 2.4, tipo: 'vidrio' }, { x: 2.4, z: .8, w: 2.4, l: 2.4, tipo: 'vidrio' }, { x: -7, z: 3.4, w: 2.4, l: 2.4, tipo: 'vidrio' }],
  },
  obra: {
    nombre: 'La Obra', desc: 'Dos losas, una viga y la grúa que barre todo',
    piezas: [{ x: -7.5, z: 0, w: 10, l: 12 }, { x: 7.5, z: 0, w: 10, l: 12 }, { x: 0, z: 0, w: 5.2, l: 1.8 }],
    obstaculos: [{ x: -9.5, z: 3.5, w: 1.6, l: 1.6, h: 1.2, tipo: 'ladrillos' }, { x: 9.5, z: -3.5, w: 1.6, l: 1.6, h: 1.2, tipo: 'ladrillos' }, { x: 6, z: 4, w: 1.2, l: 2.4, h: .7, tipo: 'tablones' }],
    grua: { x: 0, z: 0, largo: 12, vel: .55 },
  },
  fabrica: {
    nombre: 'La Fábrica', desc: 'Cintas que te llevan derecho al borde',
    piezas: [{ x: 0, z: 0, w: 24, l: 14 }],
    obstaculos: [{ x: -8, z: 0, w: 1.4, l: 1.4, h: 1.4, tipo: 'cajas' }, { x: 8.5, z: 0, w: 1.4, l: 1.4, h: 1.4, tipo: 'cajas' }, { x: 0, z: 0, w: 2.6, l: 1.2, h: .9, tipo: 'mesa' }],
    cintas: [{ x: 0, z: -4, w: 24, l: 2.6, vx: 2.6, vz: 0 }, { x: 0, z: 4, w: 24, l: 2.6, vx: -2.6, vz: 0 }],
  },
  plato: {
    nombre: 'El Plato', desc: 'Un plato que gira sobre el Barrio Chino',
    piezas: [{ x: 0, z: 0, r: 9 }],
    giro: .32,
  },
  puente: {
    nombre: 'El Puente', desc: 'Angosto, sobre lava, con tablas flojas',
    piezas: [{ x: 0, z: 0, w: 30, l: 7.5 }],
    obstaculos: [{ x: -5, z: 2.2, w: 1.2, l: 1.2, h: 1, tipo: 'cajas' }, { x: 6, z: -2.2, w: 1.2, l: 1.2, h: 1, tipo: 'cajas' }],
    rompibles: [{ x: -10, z: 0, w: 2.2, l: 7.5, tipo: 'tabla' }, { x: 0, z: 0, w: 2.2, l: 7.5, tipo: 'tabla' }, { x: 10, z: 0, w: 2.2, l: 7.5, tipo: 'tabla' }],
  },
};
export const OBJETOS = ['guante', 'banana', 'bomba'];
export const ESTADOS = ['quieto', 'corre', 'carga', 'empuja', 'agarra', 'agarrado', 'aturdido', 'salta', 'cae', 'fuera', 'festeja', 'triste', 'resbala'];
export const BOTONES = ['empujar', 'agarrar', 'salto'];
export const NIVELES = [
  { nombre: 'Fácil', reaccion: .45, borde: .4, apunte: .4, agarra: .05, carga: .2, esquiva: 0, vel: .82 },
  { nombre: 'Normal', reaccion: .25, borde: .7, apunte: .7, agarra: .12, carga: .45, esquiva: .2, vel: .93 },
  { nombre: 'Difícil', reaccion: .13, borde: .9, apunte: .88, agarra: .2, carga: .7, esquiva: .45, vel: 1 },
  { nombre: 'Leyenda', reaccion: .06, borde: 1, apunte: 1, agarra: .28, carga: .9, esquiva: .7, vel: 1.06 },
];
export const RONDAS_GANAR = 3;
const G = 22, ESCALA_MAX = 1.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function angDif(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

export function nuevaPartida({ mapa = 'terraza', jugadores = [], minutos = 3, dificultad = 1, modo = 'todos', reglas = 'puntos', r = Math.random } = {}) {
  const M = MAPAS[mapa] || MAPAS.terraza;
  const m = {
    t: 0, mapa: MAPAS[mapa] ? mapa : 'terraza', M, dificultad, modo: modo === 'equipos' ? 'equipos' : 'todos', reglas: reglas === 'ultimo' ? 'ultimo' : 'puntos',
    fase: 'cuenta', faseT: 0, duracion: minutos * 60, tiempo: minutos * 60, area: 1, rondaT: 0, ronda: 1, rondas: {}, marcador: [0, 0], ganadorEq: null, ganadorRonda: null,
    jug: [], objetos: [], trampas: [], bombas: [], rotos: (M.rompibles || []).map(() => ({ carga: 0, roto: 0 })), ev: [], evN: 0, oN: 0, proxObjeto: 6, ranking: [], r,
  };
  for (const j of jugadores) agregarJugador(m, j);
  return m;
}
export const buscar = (m, id) => m.jug.find((j) => j.id === id);
function evento(m, e) { m.evN += 1; m.ev.push({ ...e, n: m.evN, t: m.t }); }
export const companeros = (m, a, b) => m.modo === 'equipos' && a.eq === b.eq;

// ---------------------------------------------------------------- el piso
// ¿hay piso en (x, z)? Las piezas se achican hacia el centro con m.area; los vidrios rotos son agujeros.
function enPieza(p, x, z, a, margen) {
  if (p.r) return Math.hypot(x - p.x * a, z - p.z * a) <= p.r * a - margen;
  return Math.abs(x - p.x * a) <= p.w / 2 * a - margen && Math.abs(z - p.z * a) <= p.l / 2 * a - margen;
}
export const enCaja = (c, x, z, margen = 0) => Math.abs(x - c.x) <= c.w / 2 + margen && Math.abs(z - c.z) <= c.l / 2 + margen;
export function dentro(m, x, z, margen = 0) {
  if (!m.M.piezas.some((p) => enPieza(p, x, z, m.area, margen))) return false;
  const rs = m.M.rompibles || [];
  for (let i = 0; i < rs.length; i++) if (m.rotos[i]?.roto > 0 && enCaja(rs[i], x, z, -.15)) return false;
  return true;
}
// lo que falta para el borde (se prueba alrededor) y para dónde queda "afuera"
export function borde(m, x, z) {
  let mejor = { falta: 5.4, ox: 0, oz: 0 };
  if (!dentro(m, x, z)) return { falta: -1, ox: Math.cos(Math.atan2(z, x)), oz: Math.sin(Math.atan2(z, x)) };
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    for (let d = .3; d < mejor.falta; d += .3) if (!dentro(m, x + c * d, z + s * d)) { mejor = { falta: d, ox: c, oz: s }; break; }
  }
  return mejor;
}
// altura del piso donde estás: 0 (piso), la de arriba de un obstáculo, o -Infinity (vacío)
function alturaPiso(m, x, z, y) {
  let h = dentro(m, x, z, -.2) ? 0 : -Infinity;
  for (const o of m.M.obstaculos || []) if (enCaja(o, x, z) && o.h <= y + .3) h = Math.max(h, o.h);
  return h;
}
function lugarLibre(m, margen = 2) {
  for (let k = 0; k < 60; k++) {
    const p = m.M.piezas[Math.floor(m.r() * m.M.piezas.length)];
    const x = (p.x + (p.r ? (m.r() - .5) * p.r * 1.4 : (m.r() - .5) * p.w * .85)) * m.area;
    const z = (p.z + (p.r ? (m.r() - .5) * p.r * 1.4 : (m.r() - .5) * p.l * .85)) * m.area;
    if (dentro(m, x, z, k > 40 ? .6 : margen) && !(m.M.obstaculos || []).some((o) => enCaja(o, x, z, .6)) && !(m.M.rompibles || []).some((o) => enCaja(o, x, z, .3)) && m.jug.every((o) => o.est === 'fuera' || Math.hypot(o.x - x, o.z - z) > 1.6)) return { x, z };
  }
  return { x: m.M.piezas[0].x * m.area, z: m.M.piezas[0].z * m.area };
}

export function agregarJugador(m, { id, bot = false, eq = null }) {
  if (buscar(m, id)) return buscar(m, id);
  const l = lugarLibre(m);
  const j = { id, bot, eq: m.modo === 'equipos' ? (eq === 1 ? 1 : 0) : null, x: l.x, z: l.z, y: 0, vx: 0, vz: 0, vy: 0, ang: m.r() * Math.PI * 2, est: 'quieto', t: 0, escala: 1, puntos: 0, caidas: 0, racha: 0, carga: 0, cd: 0, invul: 1.5, aturdido: 0, agarra: null, agarradoPor: null, forcejeo: 0, guante: 0, ultimoToque: null, respawn: 0, eliminado: false, gruaCd: 0, prev: {}, ia: null };
  // en último en pie, el que llega con la ronda empezada espera a la siguiente
  if (m.reglas === 'ultimo' && (m.fase === 'juego' || m.fase === 'entre')) Object.assign(j, { est: 'fuera', eliminado: true, respawn: Infinity, y: -9 });
  m.jug.push(j);
  m.rondas[id] ??= 0;
  return j;
}
export function quitarJugador(m, id) {
  const j = buscar(m, id);
  if (!j) return;
  soltarAgarre(m, j);
  for (const o of m.jug) if (o.agarra === id) soltarAgarre(m, o);
  m.jug = m.jug.filter((o) => o !== j);
}
export function lider(m) {
  let mejor = null;
  if (m.reglas === 'ultimo') { for (const j of m.jug) if ((m.rondas[j.id] || 0) > 0 && (!mejor || m.rondas[j.id] > m.rondas[mejor.id])) mejor = j; return mejor; }
  for (const j of m.jug) if (j.puntos > 0 && (!mejor || j.puntos > mejor.puntos)) mejor = j;
  return mejor;
}
export function ordenar(m) {
  const rk = (j) => (m.reglas === 'ultimo' ? m.rondas[j.id] || 0 : 0);
  return [...m.jug].sort((a, b) => rk(b) - rk(a) || b.puntos - a.puntos || a.caidas - b.caidas).map((j) => ({ id: j.id, puntos: j.puntos, caidas: j.caidas, rondas: m.rondas[j.id] || 0 }));
}
export const vivos = (m) => m.jug.filter((j) => !j.eliminado);

// ---------------------------------------------------------------- un paso de 1/60 s
export function paso(m, entradas = new Map()) {
  m.t += PASO; m.faseT += PASO;
  if (m.ev.length && m.t - m.ev[0].t > 1) m.ev = m.ev.filter((e) => m.t - e.t <= 1);
  if (m.fase === 'cuenta' && m.faseT >= 3) { m.fase = 'juego'; m.faseT = 0; m.rondaT = 0; evento(m, { k: 'arranca', ronda: m.ronda }); }
  if (m.fase === 'entre' && m.faseT >= 3.5) nuevaRonda(m);
  if (m.fase === 'juego') {
    m.rondaT += PASO;
    if (m.reglas === 'puntos') {
      m.tiempo -= PASO;
      const finalT = Math.min(60, m.duracion * .5);
      achicar(m, clamp((finalT - m.tiempo) / finalT, 0, 1));
      if (m.tiempo <= 0) return terminar(m);
    } else {
      // último en pie: el reloj corre igual (cuando se acaba, la partida termina con esa ronda) y a los 40 s se achica
      m.tiempo = Math.max(0, m.tiempo - PASO);
      achicar(m, clamp((m.rondaT - (m.tiempo <= 0 ? 10 : 40)) / 30, 0, 1));
    }
  }
  const lid = lider(m);
  for (const j of m.jug) {
    j.t += PASO;
    if (j.cd > 0) j.cd -= PASO;
    if (j.invul > 0) j.invul -= PASO;
    if (j.guante > 0) j.guante -= PASO;
    if (j.gruaCd > 0) j.gruaCd -= PASO;
    j.corona = j === lid;
    let inp = entradas.get(j.id) || { x: 0, z: 0 };
    if (j.bot) inp = pensarBot(m, j);
    if (m.fase === 'cuenta' || m.fase === 'entre') inp = { x: 0, z: 0 };
    if (m.fase === 'fin') { inp = { x: 0, z: 0 }; festejo(m, j); }
    controlar(m, j, inp);
  }
  separar(m);
  peligros(m);
  objetos(m);
  if (m.fase === 'juego') {
    m.proxObjeto -= PASO;
    if (m.proxObjeto <= 0 && m.objetos.length < 3) { m.proxObjeto = 8 + m.r() * 6; const l = lugarLibre(m, 2.5); m.oN++; m.objetos.push({ id: m.oN, tipo: OBJETOS[Math.floor(m.r() * OBJETOS.length)], x: l.x, z: l.z }); }
    if (m.reglas === 'ultimo') revisarRonda(m);
  }
}
function achicar(m, k) {
  const area = 1 - .45 * k;
  if (area < .999 && m.area >= .999) evento(m, { k: 'achica' });
  m.area = area;
}
function terminar(m) {
  m.tiempo = Math.max(0, m.tiempo); m.fase = 'fin'; m.faseT = 0; m.ranking = ordenar(m);
  if (m.modo === 'equipos') m.ganadorEq = m.marcador[0] === m.marcador[1] ? null : m.marcador[0] > m.marcador[1] ? 0 : 1;
  for (const j of m.jug) soltarAgarre(m, j);
  evento(m, { k: 'fin', ranking: m.ranking.slice(0, 3), ganadorEq: m.ganadorEq, marcador: [...m.marcador] });
}
// último en pie: ¿queda uno solo (o un solo equipo)?
function revisarRonda(m) {
  if (m.jug.length < 2) return;
  const vs = vivos(m);
  const quedan = new Set(vs.map((j) => (m.modo === 'equipos' ? 'eq' + j.eq : j.id)));
  if (quedan.size > 1) return;
  const g = [...quedan][0] || null;
  if (g) {
    m.rondas[g] = (m.rondas[g] || 0) + 1;
    if (m.modo === 'equipos') { m.marcador[g === 'eq1' ? 1 : 0] = m.rondas[g]; for (const j of vs) m.rondas[j.id] = (m.rondas[j.id] || 0) + 1; }
  }
  m.ganadorRonda = g;
  evento(m, { k: 'rondaFin', ganador: g, ronda: m.ronda });
  for (const j of vs) { soltarAgarre(m, j); j.est = 'festeja'; j.t = 0; }
  if ((g && m.rondas[g] >= RONDAS_GANAR) || m.tiempo <= 0) {
    return terminar(m);
  }
  m.fase = 'entre'; m.faseT = 0;
}
function nuevaRonda(m) {
  m.ronda++; m.fase = 'cuenta'; m.faseT = 0; m.area = 1; m.rondaT = 0; m.ganadorRonda = null;
  m.objetos = []; m.trampas = []; m.bombas = []; m.rotos = (m.M.rompibles || []).map(() => ({ carga: 0, roto: 0 }));
  for (const j of m.jug) Object.assign(j, { est: 'fuera', y: -9 });
  for (const j of m.jug) {
    soltarAgarre(m, j);
    const l = lugarLibre(m);
    Object.assign(j, { x: l.x, z: l.z, y: 0, vx: 0, vz: 0, vy: 0, est: 'quieto', t: 0, eliminado: false, respawn: 0, invul: 1, aturdido: 0, carga: 0, guante: 0, escala: 1, racha: 0, ultimoToque: null, prev: {}, ia: null });
  }
  evento(m, { k: 'ronda', ronda: m.ronda });
}
function festejo(m, j) {
  if (m.faseT < .5 || ['festeja', 'triste', 'cae', 'fuera'].includes(j.est)) return;
  const puesto = m.ranking.findIndex((x) => x.id === j.id);
  const gano = m.modo === 'equipos' ? (m.ganadorEq === null ? puesto < 3 : j.eq === m.ganadorEq) : puesto >= 0 && puesto < 3;
  j.est = gano ? 'festeja' : 'triste'; j.t = 0;
}

function controlar(m, j, inp) {
  const prev = j.prev; j.prev = { ...inp };
  const apreto = (k) => inp[k] && !prev[k];
  const solto = (k) => !inp[k] && prev[k];
  if (j.est === 'fuera') {
    j.respawn -= PASO;
    if (j.respawn <= 0 && m.fase === 'juego') { const l = lugarLibre(m); Object.assign(j, { x: l.x, z: l.z, y: 3, vx: 0, vz: 0, vy: 0, est: 'salta', t: 0, invul: 1.6 }); evento(m, { k: 'vuelve', a: j.id }); }
    return;
  }
  if (j.est === 'cae') {
    j.vy -= G * PASO; j.x += j.vx * PASO; j.z += j.vz * PASO; j.y += j.vy * PASO;
    if (j.y < -9) caer(m, j);
    return;
  }
  if (j.est === 'agarrado') {
    const h = buscar(m, j.agarradoPor);
    if (!h || h.agarra !== j.id || h.est === 'cae' || h.est === 'fuera') liberar(m, j);
    else {
      if (apreto('empujar') || apreto('agarrar') || apreto('salto')) j.forcejeo -= 1;
      if (j.forcejeo <= 0) { soltarAgarre(m, h); j.aturdido = 0; j.est = 'quieto'; evento(m, { k: 'zafa', a: j.id }); }
      else { j.x = h.x + Math.cos(h.ang) * .95 * h.escala; j.z = h.z + Math.sin(h.ang) * .95 * h.escala; j.y = h.y + .35; j.vx = h.vx; j.vz = h.vz; j.ang = h.ang + Math.PI; }
      return;
    }
  }
  // altura: piso, arriba de un obstáculo o vacío
  const piso = alturaPiso(m, j.x, j.z, j.y);
  if (j.y > piso + .001 || j.vy > 0) {
    j.vy -= G * PASO; j.y += j.vy * PASO;
    if (j.y <= piso) { j.y = piso; j.vy = 0; if (j.est === 'salta') j.est = 'quieto'; }
  } else j.y = piso;
  if (j.y < -.05) { soltarAgarre(m, j); j.est = 'cae'; j.t = 0; j.vy = Math.min(j.vy, 0); evento(m, { k: 'borde', a: j.id }); return; }
  const enPiso = j.y <= piso + .001;
  if (j.aturdido > 0) {
    j.aturdido -= PASO;
    j.x += j.vx * PASO; j.z += j.vz * PASO;
    const roce = j.est === 'resbala' ? .985 : .95;
    j.vx *= roce; j.vz *= roce;
    if (j.est === 'resbala') j.ang += PASO * 12;
    if (j.aturdido <= 0 && ['aturdido', 'resbala', 'empuja'].includes(j.est)) j.est = 'quieto';
    return;
  }
  if (m.fase === 'fin' || m.fase === 'entre' || j.est === 'festeja') { j.vx *= .9; j.vz *= .9; j.x += j.vx * PASO; j.z += j.vz * PASO; return; }
  let dx = inp.x || 0, dz = inp.z || 0;
  const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; }
  const vmax = 5.6 / (1 + (j.escala - 1) * .45) * (j.agarra ? .62 : 1) * (j.est === 'carga' ? .55 : 1) * (j.bot ? NIVELES[m.dificultad].vel : 1);
  const k = Math.min(1, PASO * (enPiso ? 10 : 3));
  const kk = Math.hypot(j.vx, j.vz) > vmax * 1.3 ? k * .25 : k;
  j.vx += (dx * vmax - j.vx) * kk; j.vz += (dz * vmax - j.vz) * kk;
  j.x += j.vx * PASO; j.z += j.vz * PASO;
  if (l > .2) j.ang += angDif(j.ang, Math.atan2(dz, dx)) * Math.min(1, PASO * 14);
  if (apreto('salto') && enPiso && !j.agarra) { j.vy = 6.8; j.y += .01; j.est = 'salta'; j.t = 0; evento(m, { k: 'salto', a: j.id }); }
  if (apreto('agarrar') && !j.agarra && j.cd <= 0) agarrar(m, j);
  if (j.agarra) {
    if (solto('agarrar') || j.t > 2.6) revolear(m, j);
    else { j.est = 'agarra'; return; }
  }
  if (inp.empujar && j.cd <= 0 && !j.agarra) { j.carga = Math.min(1, j.carga + PASO / .8); j.est = 'carga'; }
  if (solto('empujar') && j.est === 'carga') empujon(m, j, j.carga);
  if (j.est === 'carga' && !inp.empujar) j.est = 'quieto';
  if (!['carga', 'salta', 'agarra'].includes(j.est)) j.est = Math.hypot(j.vx, j.vz) > .6 ? 'corre' : 'quieto';
}

// ---------------------------------------------------------------- empujar, agarrar, revolear
function frente(m, j, alcance, cono = 1.05) {
  let mejor = null, md = Infinity;
  for (const o of m.jug) {
    if (o === j || ['cae', 'fuera', 'agarrado'].includes(o.est) || o.invul > 0 || companeros(m, j, o)) continue;
    const d = dist(j, o);
    if (d > alcance + .35 * o.escala) continue;
    if (Math.abs(angDif(j.ang, Math.atan2(o.z - j.z, o.x - j.x))) > cono) continue;
    if (Math.abs(o.y - j.y) > 1.4) continue;
    if (d < md) { md = d; mejor = o; }
  }
  return mejor;
}
function golpear(m, a, o, fuerza, aturde) {
  const ang = Math.atan2(o.z - a.z, o.x - a.x);
  const f = fuerza * (1 + (a.escala - 1) * .8) / (1 + (o.escala - 1) * .9);
  o.vx = Math.cos(ang) * f; o.vz = Math.sin(ang) * f;
  o.aturdido = aturde; o.est = 'aturdido'; o.t = 0;
  o.ultimoToque = { id: a.id, t: m.t };
  o.carga = 0;
  if (o.agarra) soltarAgarre(m, o);
}
export function empujon(m, j, carga = 0) {
  j.est = 'empuja'; j.t = 0; j.cd = .42 + carga * .25;
  j.vx += Math.cos(j.ang) * (3 + carga * 3); j.vz += Math.sin(j.ang) * (3 + carga * 3);
  const o = frente(m, j, (1.25 + carga * .45) * j.escala);
  const guante = j.guante > 0;
  if (o) { golpear(m, j, o, (8.5 + carga * 9) * (guante ? 1.8 : 1), .3 + carga * .35); evento(m, { k: 'empujon', a: j.id, b: o.id, fuerte: carga > .6 || guante, guante }); }
  else evento(m, { k: 'aire', a: j.id });
  j.aturdido = .18; j.carga = 0;
}
function agarrar(m, j) {
  const o = frente(m, j, 1.15 * j.escala, .9);
  j.cd = .35;
  if (!o || o.agarra) { evento(m, { k: 'aire', a: j.id }); return; }
  soltarAgarre(m, o);
  j.agarra = o.id; j.t = 0; j.est = 'agarra';
  o.agarradoPor = j.id; o.est = 'agarrado'; o.t = 0; o.forcejeo = 5 + Math.round(j.escala * 2); o.carga = 0;
  o.ultimoToque = { id: j.id, t: m.t };
  evento(m, { k: 'agarra', a: j.id, b: o.id });
}
function revolear(m, j) {
  const o = buscar(m, j.agarra);
  j.agarra = null; j.cd = .5; j.est = 'empuja'; j.t = 0;
  if (!o) return;
  o.agarradoPor = null;
  const f = 12 * (1 + (j.escala - 1) * .6) / (1 + (o.escala - 1) * .7);
  o.vx = Math.cos(j.ang) * f; o.vz = Math.sin(j.ang) * f; o.vy = 4; o.y += .4;
  o.aturdido = .6; o.est = 'aturdido'; o.t = 0;
  o.ultimoToque = { id: j.id, t: m.t };
  evento(m, { k: 'revolea', a: j.id, b: o.id });
}
function soltarAgarre(m, j) {
  if (j.agarra) { const o = buscar(m, j.agarra); if (o && o.agarradoPor === j.id) liberar(m, o); j.agarra = null; }
  if (j.agarradoPor) { const h = buscar(m, j.agarradoPor); if (h && h.agarra === j.id) h.agarra = null; j.agarradoPor = null; if (j.est === 'agarrado') j.est = 'quieto'; }
}
function liberar(m, o) { o.agarradoPor = null; if (o.est === 'agarrado') { o.est = 'aturdido'; o.aturdido = .2; } }

function caer(m, j) {
  j.caidas++;
  let quien = j.ultimoToque && m.t - j.ultimoToque.t < 5 && j.ultimoToque.id !== j.id ? buscar(m, j.ultimoToque.id) : null;
  if (quien && companeros(m, quien, j)) quien = null;
  const corona = j.corona && m.reglas === 'puntos';
  if (quien && m.fase === 'juego') {
    quien.puntos += corona ? 2 : 1; quien.racha++;
    quien.escala = Math.min(ESCALA_MAX, quien.escala + .08);
    if (m.modo === 'equipos' && m.reglas === 'puntos') m.marcador[quien.eq] += corona ? 2 : 1;
    evento(m, { k: 'tirada', a: quien.id, b: j.id, corona, racha: quien.racha });
  } else evento(m, { k: 'cayo', b: j.id });
  j.escala = 1 + (j.escala - 1) * .5; j.racha = 0; j.guante = 0;
  const afuera = m.reglas === 'ultimo' && m.fase === 'juego';
  Object.assign(j, { est: 'fuera', respawn: afuera ? Infinity : 1.6, eliminado: afuera || j.eliminado, vx: 0, vz: 0, vy: 0, y: -9, ultimoToque: null, aturdido: 0, carga: 0 });
  if (afuera) evento(m, { k: 'eliminado', a: j.id, quedan: vivos(m).length });
}

// nadie atraviesa a nadie, ni a los obstáculos
function separar(m) {
  const js = m.jug.filter((j) => !['cae', 'fuera', 'agarrado'].includes(j.est));
  for (let i = 0; i < js.length; i++) for (let k = i + 1; k < js.length; k++) {
    const a = js[i], b = js[k];
    if (Math.abs(a.y - b.y) > 1.2) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = .42 * (a.escala + b.escala);
    if (d >= min || d === 0) continue;
    const e = min - d, nx = dx / d, nz = dz / d, pa = b.escala / (a.escala + b.escala);
    a.x -= nx * e * pa; a.z -= nz * e * pa; b.x += nx * e * (1 - pa); b.z += nz * e * (1 - pa);
  }
  // obstáculos: si estás por debajo de su altura, te frena (de arriba te podés parar)
  for (const j of js) for (const o of m.M.obstaculos || []) {
    if (j.y >= o.h - .05) continue;
    const rad = .32 * j.escala;
    const px = (o.w / 2 + rad) - Math.abs(j.x - o.x), pz = (o.l / 2 + rad) - Math.abs(j.z - o.z);
    if (px <= 0 || pz <= 0) continue;
    if (px < pz) { const s = Math.sign(j.x - o.x) || 1; j.x += s * px; if (j.vx * s < 0) j.vx *= -.3; }
    else { const s = Math.sign(j.z - o.z) || 1; j.z += s * pz; if (j.vz * s < 0) j.vz *= -.3; }
  }
}

// ---------------------------------------------------------------- peligros del mapa
export const anguloGrua = (m) => (m.M.grua ? m.t * m.M.grua.vel : 0);
function peligros(m) {
  const M = m.M;
  const enJuego = (j) => !['cae', 'fuera', 'agarrado'].includes(j.est);
  // cintas: te llevan
  for (const c of M.cintas || []) for (const j of m.jug) if (enJuego(j) && j.y < .05 && enCaja({ x: c.x * m.area, z: c.z * m.area, w: c.w * m.area, l: c.l }, j.x, j.z)) { j.x += c.vx * PASO; j.z += c.vz * PASO; }
  // el plato gira: los que están arriba giran con él
  if (M.giro) { const w = M.giro * PASO, cw = Math.cos(w), sw = Math.sin(w); for (const j of m.jug) if (enJuego(j) && j.y < .05) { const x = j.x, z = j.z; j.x = x * cw - z * sw; j.z = x * sw + z * cw; j.ang += w; } }
  // la grúa: una viga que barre a la altura de la cintura (hay que saltarla)
  if (M.grua && m.fase === 'juego') {
    const a = anguloGrua(m), ca = Math.cos(a), sa = Math.sin(a), L = M.grua.largo;
    for (const j of m.jug) {
      if (!enJuego(j) || j.y > .85 || j.gruaCd > 0 || j.invul > 0) continue;
      const rx = j.x - M.grua.x, rz = j.z - M.grua.z;
      const largo = rx * ca + rz * sa, lado = -rx * sa + rz * ca;
      if (largo < .6 || largo > L || Math.abs(lado) > .5) continue;
      const f = 10 + largo * .35;
      if (j.agarra || j.agarradoPor) soltarAgarre(m, j);
      j.vx = -sa * f + ca * 2; j.vz = ca * f + sa * 2; j.vy = 4.5; j.y += .05; j.aturdido = .7; j.est = 'aturdido'; j.t = 0; j.gruaCd = 1;
      evento(m, { k: 'grua', a: j.id });
    }
  }
  // vidrios y tablas flojas: si te quedás encima, se rompen (y vuelven a los 7 segundos)
  (M.rompibles || []).forEach((rp, i) => {
    const r = m.rotos[i];
    if (r.roto > 0) { r.roto -= PASO; if (r.roto <= 0) { r.roto = 0; r.carga = 0; evento(m, { k: 'arreglado', i }); } return; }
    if (m.fase !== 'juego') return;
    let peso = 0;
    for (const j of m.jug) if (enJuego(j) && j.y < .05 && enCaja(rp, j.x, j.z)) peso += j.escala;
    if (peso) r.carga += PASO * peso / (rp.tipo === 'tabla' ? 1.6 : 1.1);
    else r.carga = Math.max(0, r.carga - PASO * .15);
    if (r.carga >= 1) { r.roto = 7; evento(m, { k: 'rompe', i, tipo: rp.tipo, x: rp.x, z: rp.z }); }
  });
}

// ---------------------------------------------------------------- objetos
function objetos(m) {
  for (const o of [...m.objetos]) {
    const j = m.jug.find((x) => !['cae', 'fuera', 'agarrado'].includes(x.est) && x.y < .5 && Math.hypot(x.x - o.x, x.z - o.z) < .8 * x.escala);
    if (!j) continue;
    m.objetos = m.objetos.filter((x) => x !== o);
    if (o.tipo === 'guante') j.guante = 8;
    if (o.tipo === 'banana') m.trampas.push({ x: j.x - Math.cos(j.ang) * 1.2, z: j.z - Math.sin(j.ang) * 1.2, de: j.id, t: 14 });
    if (o.tipo === 'bomba') m.bombas.push({ x: j.x + Math.cos(j.ang) * 3, z: j.z + Math.sin(j.ang) * 3, de: j.id, t: 1.5 });
    evento(m, { k: 'objeto', a: j.id, tipo: o.tipo });
  }
  for (const tr of [...m.trampas]) {
    tr.t -= PASO;
    const dueno = buscar(m, tr.de);
    const j = m.jug.find((x) => x.id !== tr.de && !(dueno && companeros(m, dueno, x)) && !['cae', 'fuera', 'agarrado', 'resbala'].includes(x.est) && x.y < .2 && Math.hypot(x.x - tr.x, x.z - tr.z) < .6);
    if (j) {
      const v = Math.max(4, Math.hypot(j.vx, j.vz)) * 1.7, ang = Math.atan2(j.vz, j.vx) || j.ang;
      j.vx = Math.cos(ang) * v; j.vz = Math.sin(ang) * v; j.est = 'resbala'; j.aturdido = 1; j.t = 0; j.ultimoToque = { id: tr.de, t: m.t };
      if (j.agarra) soltarAgarre(m, j);
      evento(m, { k: 'resbala', a: j.id, de: tr.de }); tr.t = 0;
    }
    if (tr.t <= 0) m.trampas = m.trampas.filter((x) => x !== tr);
  }
  for (const b of [...m.bombas]) {
    b.t -= PASO;
    if (b.t > 0) continue;
    m.bombas = m.bombas.filter((x) => x !== b);
    const duenio = buscar(m, b.de);
    for (const j of m.jug) {
      if (['cae', 'fuera'].includes(j.est) || j.invul > 0) continue;
      if (duenio && duenio !== j && companeros(m, duenio, j)) continue;
      const d = Math.hypot(j.x - b.x, j.z - b.z);
      if (d > 3.4) continue;
      const ang = Math.atan2(j.z - b.z, j.x - b.x) || 0, f = 6 + 12 * (1 - d / 3.4);
      if (j.agarradoPor || j.agarra) soltarAgarre(m, j);
      j.vx = Math.cos(ang) * f; j.vz = Math.sin(ang) * f; j.vy = 5; j.y += .05; j.aturdido = .7; j.est = 'aturdido'; j.t = 0;
      if (j.id !== b.de) j.ultimoToque = { id: b.de, t: m.t };
    }
    evento(m, { k: 'boom', x: b.x, z: b.z, de: b.de });
  }
}

// ---------------------------------------------------------------- bots
// Buscan a alguien (mejor si está cerca del borde o lleva la corona), se ponen del lado de adentro para tirarlo,
// a veces lo agarran y lo revolean, cuidan su borde (y los vidrios), saltan la grúa y van a buscar objetos.
export function pensarBot(m, j) {
  const N = NIVELES[m.dificultad] || NIVELES[1];
  const ia = (j.ia ??= { prox: 0, inp: { x: 0, z: 0 }, objetivo: null, hasta: 0, modo: 'buscar', grua: 0 });
  if (['cae', 'fuera', 'agarrado'].includes(j.est)) return j.est === 'agarrado' && m.r() < .12 * (1 + m.dificultad) ? { x: 0, z: 0, empujar: !j.prev.empujar } : { x: 0, z: 0 };
  // la grúa viene: saltar (decide una vez por pasada)
  if (m.M.grua && j.y < .05 && m.t > ia.grua) {
    const a = anguloGrua(m) + m.M.grua.vel * .3, rx = j.x - m.M.grua.x, rz = j.z - m.M.grua.z;
    const largo = rx * Math.cos(a) + rz * Math.sin(a), lado = -rx * Math.sin(a) + rz * Math.cos(a);
    if (largo > .5 && largo < m.M.grua.largo + .5 && Math.abs(lado) < .9) { ia.grua = m.t + .8; if (m.r() < N.esquiva + .3) return { ...ia.inp, salto: true }; }
  }
  if (j.agarra) {
    const b = borde(m, j.x, j.z);
    if (b.falta < 1.6 + (1 - N.apunte) || j.t > 1.6) return { x: b.ox, z: b.oz, agarrar: false };
    return { x: b.ox, z: b.oz, agarrar: true };
  }
  if (ia.modo === 'carga') {
    if (m.t < ia.hasta) { const o = buscar(m, ia.objetivo); return o ? { x: (o.x - j.x) * .3, z: (o.z - j.z) * .3, empujar: true } : { x: 0, z: 0, empujar: true }; }
    ia.modo = 'buscar'; ia.prox = m.t + N.reaccion * .5;
    return { x: 0, z: 0, empujar: false };
  }
  if (m.t < ia.prox) {
    // aunque no piense, si va derecho al vacío, frena
    if (!dentro(m, j.x + ia.inp.x * .9, j.z + ia.inp.z * .9, .3) && m.r() < N.borde) return { x: -ia.inp.x, z: -ia.inp.z };
    return ia.inp;
  }
  ia.prox = m.t + N.reaccion * (.7 + m.r() * .6);
  const b = borde(m, j.x, j.z);
  if (b.falta < 1.2 + N.borde * .9) { ia.inp = { x: -b.ox, z: -b.oz }; return ia.inp; }
  // parado en un vidrio que se está rompiendo: salir
  const rs = m.M.rompibles || [];
  const vidrio = rs.findIndex((rp, i) => enCaja(rp, j.x, j.z) && m.rotos[i].carga > .55 - N.borde * .3);
  if (vidrio >= 0 && m.r() < N.borde) { const rp = rs[vidrio]; const fx = j.x - rp.x, fz = j.z - rp.z; ia.inp = Math.abs(fx) / rp.w > Math.abs(fz) / rp.l ? { x: Math.sign(fx) || 1, z: 0 } : { x: 0, z: Math.sign(fz) || 1 }; return ia.inp; }
  const amenaza = m.jug.find((o) => o !== j && !companeros(m, j, o) && o.est === 'carga' && dist(o, j) < 2.5 && Math.abs(angDif(o.ang, Math.atan2(j.z - o.z, j.x - o.x))) < .6);
  if (amenaza && m.r() < N.esquiva) { const a = Math.atan2(j.z - amenaza.z, j.x - amenaza.x) + Math.PI / 2; ia.inp = { x: Math.cos(a), z: Math.sin(a), salto: m.r() < .4 }; return ia.inp; }
  const obj = m.objetos.find((o) => Math.hypot(o.x - j.x, o.z - j.z) < 4.5);
  if (obj && m.r() < .6) { ia.inp = { x: obj.x - j.x, z: obj.z - j.z }; return ia.inp; }
  let mejor = null, puntaje = -Infinity;
  for (const o of m.jug) {
    if (o === j || ['cae', 'fuera'].includes(o.est) || o.invul > 0 || companeros(m, j, o)) continue;
    const d = dist(j, o);
    if (d > 14 && mejor) continue;
    const bo = borde(m, o.x, o.z);
    const pts = -d * .6 + (4 - Math.min(4, bo.falta)) * 1.2 + (o.corona ? 3 : 0) + (o.bot ? 0 : .8) + (o.id === ia.objetivo ? 1 : 0);
    if (pts > puntaje) { puntaje = pts; mejor = o; }
  }
  if (!mejor) { ia.inp = { x: -j.x * .2, z: -j.z * .2 }; return ia.inp; }
  ia.objetivo = mejor.id;
  const bo = borde(m, mejor.x, mejor.z);
  const errA = (1 - N.apunte) * (m.r() - .5) * 2;
  const ox = bo.ox + errA, oz = bo.oz - errA;
  const px = mejor.x - ox * 1.15 * j.escala, pz = mejor.z - oz * 1.15 * j.escala;
  const d = dist(j, mejor), dp = Math.hypot(px - j.x, pz - j.z);
  if (d < 1.5 * j.escala && j.cd <= 0) {
    j.ang += angDif(j.ang, Math.atan2(mejor.z - j.z, mejor.x - j.x)) * .7;
    if (m.r() < N.agarra) return { x: mejor.x - j.x, z: mejor.z - j.z, agarrar: true };
    const carga = m.r() < N.carga ? .3 + m.r() * .6 : 0;
    if (carga > 0) { ia.modo = 'carga'; ia.hasta = m.t + carga * .8; return { x: 0, z: 0, empujar: true }; }
    ia.modo = 'buscar'; ia.inp = { x: 0, z: 0 };
    return { x: mejor.x - j.x, z: mejor.z - j.z, empujar: true };
  }
  // si el punto para ponerse está en el vacío, ir directo al rival
  ia.inp = dp > .4 && dentro(m, px, pz, .4) ? { x: px - j.x, z: pz - j.z } : { x: mejor.x - j.x, z: mejor.z - j.z };
  // el camino derecho pasa por el vacío (hueco entre losas): ir por el centro
  const mx = j.x + (mejor.x - j.x) * .5, mz = j.z + (mejor.z - j.z) * .5;
  if (!dentro(m, mx, mz, .3)) ia.inp = { x: -j.x * .5 + (mejor.x - j.x) * .2, z: -j.z };
  // trabado contra un obstáculo: correrse al costado
  if (Math.hypot(j.vx, j.vz) < .5 && j.est === 'corre') { const a = Math.atan2(ia.inp.z, ia.inp.x) + Math.PI / 2; ia.inp = { x: Math.cos(a), z: Math.sin(a), salto: m.r() < .3 }; }
  return ia.inp;
}

// ---------------------------------------------------------------- red
const FASES = ['cuenta', 'juego', 'fin', 'entre'];
const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10;
export function codificar(m) {
  return 'M' + JSON.stringify([
    FASES.indexOf(m.fase), r2(m.faseT), r1(m.tiempo), r2(m.area),
    m.jug.map((j) => [j.id, r2(j.x), r2(j.z), r1(j.y), r1(j.ang), ESTADOS.indexOf(j.est), r2(j.escala), j.puntos, j.caidas, (j.corona ? 1 : 0) | (j.guante > 0 ? 2 : 0) | (j.invul > 0 ? 4 : 0) | (j.eliminado ? 8 : 0), r1(j.carga), j.agarra || 0, r1(j.t), j.eq ?? -1]),
    m.objetos.map((o) => [o.id, OBJETOS.indexOf(o.tipo), r2(o.x), r2(o.z)]),
    m.trampas.map((t) => [r2(t.x), r2(t.z)]),
    m.bombas.map((b) => [r2(b.x), r2(b.z), r2(b.t)]),
    m.ev.slice(-8).map((e) => ({ ...e, t: undefined })),
    m.fase === 'fin' ? m.ranking.slice(0, 20).map((r) => [r.id, r.puntos, r.caidas, r.rondas]) : 0,
    [m.modo === 'equipos' ? 1 : 0, m.marcador, m.ganadorEq, m.reglas === 'ultimo' ? 1 : 0, m.ronda, m.reglas === 'ultimo' ? m.rondas : 0, r2(m.t), m.rotos.map((r) => (r.roto > 0 ? -1 : r1(r.carga))), m.ganadorRonda],
  ]);
}
export function decodificar(s, base) {
  try {
    const d = JSON.parse(s.slice(1));
    const x = d[10] || [0, [0, 0], null, 0, 1, 0, 0, [], null];
    return {
      mapa: base.mapa, M: base.M, fase: FASES[d[0]], faseT: d[1], tiempo: d[2], area: d[3],
      jug: d[4].map((f) => ({ id: f[0], x: f[1], z: f[2], y: f[3], ang: f[4], est: ESTADOS[f[5]] || 'quieto', escala: f[6], puntos: f[7], caidas: f[8], corona: !!(f[9] & 1), guante: f[9] & 2 ? 1 : 0, invul: f[9] & 4 ? 1 : 0, eliminado: !!(f[9] & 8), carga: f[10], agarra: f[11] || null, t: f[12], eq: f[13] >= 0 ? f[13] : null })),
      objetos: d[5].map((o) => ({ id: o[0], tipo: OBJETOS[o[1]], x: o[2], z: o[3] })),
      trampas: d[6].map((t) => ({ x: t[0], z: t[1] })),
      bombas: d[7].map((b) => ({ x: b[0], z: b[1], t: b[2] })),
      ev: d[8] || [], ranking: (d[9] || []).map((r) => ({ id: r[0], puntos: r[1], caidas: r[2], rondas: r[3] })),
      modo: x[0] ? 'equipos' : 'todos', marcador: x[1], ganadorEq: x[2], reglas: x[3] ? 'ultimo' : 'puntos', ronda: x[4], rondas: x[5] || {}, t: x[6],
      rotos: (x[7] || []).map((c) => (c < 0 ? { roto: 1, carga: 1 } : { roto: 0, carga: c })), ganadorRonda: x[8],
    };
  } catch {
    return null;
  }
}
export function codificarEntrada(e) {
  let b = 0;
  BOTONES.forEach((k, i) => { if (e[k]) b |= 1 << i; });
  return `I${Math.round((e.x || 0) * 10) / 10},${Math.round((e.z || 0) * 10) / 10},${b}`;
}
export function decodificarEntrada(s) {
  const [x, z, b] = s.slice(1).split(',').map(Number);
  const e = { x: clamp(x || 0, -1, 1), z: clamp(z || 0, -1, 1) };
  BOTONES.forEach((k, i) => { if (b & (1 << i)) e[k] = true; });
  return e;
}
