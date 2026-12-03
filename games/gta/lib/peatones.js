// Peatones, policía y patrulleros. Corre en el servidor (todos ven lo mismo); el cliente solo dibuja
// e interpola. Estados de un NPC y la animación que le corresponde en el cliente:
//   pasea (camina) · charla (habla/quieto) · huye (corre) · golpe (golpe) · enojado (enojado)
//   pelea (corre/piña o apunta) · vuela (vuela) · tirado (tumba) · levanta (levanta) · muerto (muerto)
import { NPCS, SECRETOS } from '../../../shared/public/npcs.js';
import { RETIRADOS } from '../../../shared/public/npcs-retirados.js';
import { HISTORICOS } from './elenco-historico.js';
import { NODOS, mover, libre, alturaSuelo, seVen, distanciaRayo, nodoCercano, AUTOS, azar } from './mapa.js';
import { ARMAS } from './armas.js';
import { MODELOS } from '../client/src/modelos-ligeros.js';

export const ELENCO = [...new Map([...NPCS, ...SECRETOS, ...RETIRADOS, ...HISTORICOS].map((n) => [n.id, n])).values()];
export const IDS = ELENCO.map((n) => n.id);
// los que tienen modelo 3D con esqueleto compatible con las animaciones (el resto se vería rígido)
// todos los que tienen modelo (Esteban, el Guardián y Pedro usan sus animaciones propias: ver client/src/juego/especiales.js).
// Poppy no: es solo el rival del basket (su skin se borró).
export const CAMINANTES = IDS.filter((id) => MODELOS[id] && id !== 'poppy');
export const CIVILES = 22;
const G = 22;                       // gravedad de los que salen volando
const DURA = { golpe: .55, enojado: .9, tirado: 2.3, levanta: 2.6, muerto: 18, charla: 6 };
export const POLIS_POR_NIVEL = [0, 1, 2, 4, 6, 8];

const rnd = (r) => { r.azar = ((r.azar || 1) * 1103515245 + 12345) >>> 0; return (r.azar >>> 8) / 16777216; };

export function crearPeaton(r, i, extra = {}) {
  const id = (r.npcSeq = (r.npcSeq || 0) + 1);
  const nodo = extra.nodo ?? Math.floor(rnd(r) * NODOS.length);
  const n = NODOS[nodo];
  const skin = extra.skin || CAMINANTES[Math.floor(rnd(r) * CAMINANTES.length)];
  return {
    id, skin, tipo: 'civil', x: n.x + (rnd(r) - .5) * 2, z: n.z + (rnd(r) - .5) * 2, y: 0, yaw: rnd(r) * 6.28,
    hp: 80, max: 80, estado: 'pasea', desde: 0, nodo, sig: n.vecinos[Math.floor(rnd(r) * n.vecinos.length)], prev: -1,
    valiente: rnd(r) < .4, arma: rnd(r) < .12 ? 'pistola' : 'punos', cd: 0, vel: 1.1 + rnd(r) * .6, var: Math.floor(rnd(r) * 3),
    ...extra,
  };
}

export function iniciarPeatones(r) {
  r.peatones = [];
  for (let i = 0; i < CIVILES; i++) r.peatones.push(crearPeaton(r, i));
  r.patrullas = [];
  r.calor = {};
}

const ponerEstado = (n, e, now) => { n.estado = e; n.desde = now; };
const jugadorCerca = (players, x, z, d) => players.some((p) => Math.hypot(p.x - x, p.z - z) < d);

// Alguien (o algo) lo lastimó. tipo: cuerpo | bala | explosion | auto
export function golpear(r, n, dano, atacante, now, { tipo = 'cuerpo', vel = null, desde = null } = {}) {
  if (n.hp <= 0 || n.estado === 'muerto') return { murio: false };
  n.hp = Math.max(0, n.hp - dano);
  n.flash = now;
  if (atacante) n.objetivo = n.tipo === 'mision' && n.rol === 'pasajero' ? null : atacante;
  if (vel) {
    // sale volando: la trayectoria la calcula el servidor y la ven todos igual
    n.vx = vel.x; n.vy = vel.y; n.vz = vel.z; n.y = Math.max(n.y || 0, alturaSuelo(n.x, n.z) + .2);
    ponerEstado(n, 'vuela', now);
    n.giro = (vel.x * 7 + vel.z * 3) % 2 > 0 ? 1 : -1;
  } else if (n.hp <= 0) {
    ponerEstado(n, 'muerto', now);
  } else if (tipo === 'explosion' || (tipo === 'cuerpo' && dano >= 30 && rnd(r) < .4)) {
    ponerEstado(n, 'tirado', now);
  } else {
    ponerEstado(n, 'golpe', now);
  }
  if (desde) { n.ultimoGolpe = { x: desde.x, z: desde.z }; asustar(r, desde.x, desde.z, tipo === 'cuerpo' ? 9 : 26, now, n); }
  return { murio: n.hp <= 0 };
}

// Los civiles alrededor salen corriendo (los valientes y armados se meten)
export function asustar(r, x, z, radio, now, excepto = null) {
  for (const o of r.peatones) {
    if (o === excepto || o.tipo !== 'civil' || o.hp <= 0) continue;
    if (!['pasea', 'charla'].includes(o.estado)) continue;
    if (Math.hypot(o.x - x, o.z - z) > radio) continue;
    o.huyeDe = { x, z };
    ponerEstado(o, 'huye', now);
  }
}

function caminarHacia(n, tx, tz, vel, dt) {
  const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
  if (d < .05) return d;
  n.yaw = Math.atan2(dx, dz);
  const paso = Math.min(d, vel * dt);
  const antes = n.x + n.z;
  mover(n, dx / d * paso, dz / d * paso, .38);
  n.trabado = Math.abs(n.x + n.z - antes) < paso * .2 ? (n.trabado || 0) + dt : 0;
  return d;
}

function pasear(r, n, dt, now) {
  const dest = NODOS[n.sig];
  if (!dest) { n.sig = nodoCercano(n.x, n.z); return; }
  const d = caminarHacia(n, dest.x, dest.z, n.vel, dt);
  if (d < .8 || n.trabado > 2) {
    n.trabado = 0;
    const llegado = n.sig, opciones = dest.vecinos.filter((v) => v !== n.nodo);
    n.prev = n.nodo; n.nodo = llegado;
    n.sig = (opciones.length ? opciones : dest.vecinos)[Math.floor(rnd(r) * (opciones.length || dest.vecinos.length))];
    if (rnd(r) < .12) ponerEstado(n, 'charla', now);
  }
}

// Busca el jugador objetivo (por id público) entre los que están en la ciudad
const buscar = (players, id) => players.find((p) => p.id === id && p.hp > 0);

function pelear(r, n, players, dt, now, danar) {
  const t = buscar(players, n.objetivo);
  const limite = n.tipo === 'poli' ? 90 : n.tipo === 'mision' ? 70 : 45;
  if (!t || Math.hypot(t.x - n.x, t.z - n.z) > limite || (n.tipo === 'civil' && now - n.desde > 25)) {
    n.objetivo = null;
    if (n.tipo === 'civil') { n.huyeDe = null; n.sig = nodoCercano(n.x, n.z); ponerEstado(n, 'pasea', now); }
    else if (n.tipo === 'poli') ponerEstado(n, 'pasea', now);
    else ponerEstado(n, 'charla', now);
    return;
  }
  const dx = t.x - n.x, dz = t.z - n.z, d = Math.hypot(dx, dz);
  n.yaw = Math.atan2(dx, dz);
  const armado = n.arma && n.arma !== 'punos' && !t.car;
  n.cd = Math.max(0, n.cd - dt);
  if (armado && d < 24 && seVen(n, t)) {
    n.apunta = true;
    if (d > 9) caminarHacia(n, t.x, t.z, 2.2, dt);
    if (n.cd <= 0) {
      n.cd = n.tipo === 'poli' ? .95 : 1.25;
      const pega = rnd(r) < (d < 10 ? .55 : .35);
      if (pega) danar(t.id, n.tipo === 'poli' ? 8 : 7, n);
      n.tiro = { a: t.id, pega, t: now };
    }
    return;
  }
  n.apunta = false;
  if (t.car != null) {
    // en auto no lo alcanza a pie: se queda mirando (la policía sigue corriendo)
    if (n.tipo === 'poli') caminarHacia(n, t.x, t.z, 5.4, dt);
    return;
  }
  if (d > 1.45) caminarHacia(n, t.x, t.z, n.tipo === 'mision' && n.rol === 'rival' ? 4.2 : 4.8, dt);
  else if (n.cd <= 0) {
    n.cd = n.tipo === 'mision' && n.rol === 'rival' ? .85 : 1.05;
    n.pina = now;
    danar(t.id, n.tipo === 'poli' ? 11 : n.rol === 'rival' ? 9 + n.ronda * 2 : 9, n);
  }
}

function huir(r, n, dt, now) {
  const de = n.huyeDe || { x: n.x + 1, z: n.z };
  let dx = n.x - de.x, dz = n.z - de.z;
  const d = Math.hypot(dx, dz) || 1;
  if (n.trabado > .6) { const a = Math.atan2(dx, dz) + (rnd(r) < .5 ? 1.6 : -1.6); dx = Math.sin(a); dz = Math.cos(a); n.trabado = 0; }
  caminarHacia(n, n.x + dx / d * 4, n.z + dz / d * 4, 5.2, dt);
  if (now - n.desde > 7 + n.var * 2) { n.huyeDe = null; n.sig = nodoCercano(n.x, n.z); ponerEstado(n, 'pasea', now); }
}

function volar(r, n, dt, now) {
  const piso = alturaSuelo(n.x, n.z);
  const choco = mover(n, n.vx * dt, n.vz * dt, .35, n.y - piso > 2 ? n.y : 0);
  if (choco) { n.vx *= -.25; n.vz *= -.25; }
  n.vy -= G * dt;
  n.y += n.vy * dt;
  if (n.y <= piso && n.vy < 0) {
    n.y = piso;
    if (Math.hypot(n.vx, n.vz) > 4 && n.vy < -6) { n.vy = -n.vy * .25; n.vx *= .5; n.vz *= .5; return; } // rebota una vez
    n.vx = n.vz = n.vy = 0;
    ponerEstado(n, n.hp <= 0 ? 'muerto' : 'tirado', now);
  }
}

// Reacción después de que lo tiran o lo golpean
function reaccionar(r, n, now) {
  if (n.tipo === 'poli' || n.tipo === 'mision' && n.rol !== 'pasajero') { ponerEstado(n, n.objetivo ? 'pelea' : 'charla', now); return; }
  if (n.objetivo && (n.valiente || n.arma !== 'punos')) ponerEstado(n, 'enojado', now);
  else { n.huyeDe = n.ultimoGolpe || { x: n.x + 1, z: n.z }; ponerEstado(n, 'huye', now); }
}

// ------------------------------------------------------------------ policía
export function subirCalor(r, id, cuanto, now) {
  if (!id) return;
  const c = (r.calor[id] ||= { nivel: 0, visto: now });
  c.nivel = Math.min(5, c.nivel + cuanto);
  c.visto = now;
}

function nodoAparecer(r, p, players, min = 45, max = 90) {
  for (let i = 0; i < 40; i++) {
    const n = NODOS[Math.floor(rnd(r) * NODOS.length)], d = Math.hypot(n.x - p.x, n.z - p.z);
    if (d > min && d < max && !jugadorCerca(players, n.x, n.z, min * .8)) return n.id;
  }
  return null;
}

function tickPolicia(r, players, dt, now) {
  for (const p of players) {
    const c = r.calor[p.id];
    if (!c || c.nivel <= 0) continue;
    const polis = r.peatones.filter((n) => n.tipo === 'poli' && n.objetivo === p.id && n.hp > 0);
    // ¿lo ve algún policía?
    if (polis.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 45 && seVen(n, p))) c.visto = now;
    if (now - c.visto > 11) { c.nivel = Math.max(0, c.nivel - dt / 6); if (c.nivel < .05) c.nivel = 0; }
    const quiere = POLIS_POR_NIVEL[Math.ceil(c.nivel)] || 0;
    const llegando = r.patrullas.filter((v) => v.objetivo === p.id).length * 2;
    if (polis.length + llegando < quiere && now > (c.proximo || 0)) {
      c.proximo = now + 3.5;
      if (c.nivel >= 2.5 && r.patrullas.length < 4) {
        // patrullero que viene por la calle y deja dos policías
        const nodo = nodoAparecer(r, p, players, 70, 130);
        if (nodo != null) {
          const n = NODOS[nodo];
          r.patrullas.push({ id: (r.npcSeq = (r.npcSeq || 0) + 1), x: n.x, z: n.z, yaw: 0, speed: 0, objetivo: p.id, desde: now });
        }
      } else {
        const nodo = nodoAparecer(r, p, players);
        if (nodo != null) r.peatones.push(crearPeaton(r, 0, { nodo, tipo: 'poli', arma: c.nivel >= 2 ? 'pistola' : 'punos', objetivo: p.id, estado: 'pelea', hp: 100, max: 100, valiente: true }));
      }
    }
    for (const n of polis) if (n.estado === 'pasea' || n.estado === 'charla') ponerEstado(n, 'pelea', now);
  }
  // patrulleros: van hacia el jugador; cerca, frenan y bajan los policías (el auto queda para robar)
  for (const v of [...r.patrullas]) {
    const p = players.find((x) => x.id === v.objetivo);
    const c = p && r.calor[p.id];
    if (!p || !c || c.nivel <= 0) { r.patrullas.splice(r.patrullas.indexOf(v), 1); continue; }
    const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz);
    const quiere = Math.atan2(dx, dz);
    let giro = quiere - v.yaw; giro = Math.atan2(Math.sin(giro), Math.cos(giro));
    v.yaw += Math.max(-1.8 * dt, Math.min(1.8 * dt, giro));
    v.speed = Math.min(17, v.speed + 9 * dt);
    const antes = { x: v.x, z: v.z };
    mover(v, Math.sin(v.yaw) * v.speed * dt, Math.cos(v.yaw) * v.speed * dt, 1.1);
    const avanzo = Math.hypot(v.x - antes.x, v.z - antes.z);
    if (avanzo < v.speed * dt * .3) { v.trabado = (v.trabado || 0) + dt; v.yaw += 2.2 * dt; v.speed *= .5; }
    // atropella a los que estén en el camino
    for (const n of r.peatones) if (n.tipo === 'civil' && n.hp > 0 && n.estado !== 'vuela' && Math.hypot(n.x - v.x, n.z - v.z) < 1.6 && v.speed > 8) golpear(r, n, 40, null, now, { tipo: 'auto', vel: { x: Math.sin(v.yaw) * v.speed * .8, y: 5, z: Math.cos(v.yaw) * v.speed * .8 } });
    if (d < 13 || v.trabado > 3 || now - v.desde > 40) {
      r.patrullas.splice(r.patrullas.indexOf(v), 1);
      for (const s of [-1, 1]) {
        const x = v.x + Math.cos(v.yaw) * s * 1.8, z = v.z - Math.sin(v.yaw) * s * 1.8;
        const n = crearPeaton(r, 0, { tipo: 'poli', arma: 'pistola', objetivo: p.id, hp: 100, max: 100, valiente: true });
        Object.assign(n, libre(x, z) ? { x, z } : { x: v.x, z: v.z }, { estado: 'pelea', desde: now });
        r.peatones.push(n);
      }
      sumarAuto(r, { tipo: 'patrullero', x: v.x, z: v.z, yaw: v.yaw, color: 0, temporal: true });
    }
  }
}

// Agrega un auto compartido (patrulleros que quedan, autos robados del tránsito, comprados)
export function sumarAuto(r, a) {
  const id = (r.autoSeq = Math.max(r.autoSeq || 0, AUTOS.length + 100) + 1);
  const v = { id, tipo: a.tipo, color: a.color ?? 0, x: a.x, y: 0, z: a.z, yaw: a.yaw, speed: 0, owner: a.owner ?? null, hp: 100, modificado: true, temporal: !!a.temporal, desde: a.ahora ?? 0 };
  r.vehiculos[id] = v;
  // si hay demasiados temporales, se va el más viejo que nadie maneja
  const temp = Object.values(r.vehiculos).filter((x) => x.temporal && !x.owner);
  if (temp.length > 14) delete r.vehiculos[temp.sort((a, b) => a.desde - b.desde)[0].id];
  return v;
}

// ------------------------------------------------------------------ el tick
export function tickPeatones(r, ctx, players, danar) {
  const now = ctx.now / 1000, dt = Math.min(.35, Math.max(0, now - (r.ultimoTick ?? now)));
  r.ultimoTick = now;
  if (!dt) return;
  const vivos = players.filter((p) => p.hp > 0);
  for (const n of r.peatones) {
    n.cd = Math.max(0, (n.cd || 0) - dt);
    const t = now - n.desde;
    switch (n.estado) {
      case 'pasea': pasear(r, n, dt, now); break;
      case 'charla': if (n.tipo === 'civil' && t > DURA.charla + n.var * 2) ponerEstado(n, 'pasea', now); if (n.objetivo && n.tipo !== 'civil') ponerEstado(n, 'pelea', now); break;
      case 'huye': huir(r, n, dt, now); break;
      case 'golpe': if (t > DURA.golpe) reaccionar(r, n, now); break;
      case 'enojado': {
        const p = buscar(vivos, n.objetivo);
        if (p) n.yaw = Math.atan2(p.x - n.x, p.z - n.z);
        if (t > DURA.enojado) ponerEstado(n, p ? 'pelea' : 'pasea', now);
        break;
      }
      case 'pelea': pelear(r, n, vivos, dt, now, danar); break;
      case 'vuela': volar(r, n, dt, now); break;
      case 'tirado': if (t > DURA.tirado) ponerEstado(n, n.hp > 0 ? 'levanta' : 'muerto', now); break;
      case 'levanta': if (t > DURA.levanta) reaccionar(r, n, now); break;
      default: break;
    }
    if (n.estado !== 'vuela') n.y = alturaSuelo(n.x, n.z);
  }
  // los civiles se separan un poco entre sí
  for (let i = 0; i < r.peatones.length; i++) for (let j = i + 1; j < r.peatones.length; j++) {
    const a = r.peatones[i], b = r.peatones[j];
    if (a.hp <= 0 || b.hp <= 0 || a.estado === 'vuela' || b.estado === 'vuela') continue;
    const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
    if (d < .75 && d > 0) { const e = (.75 - d) / 2; mover(a, dx / d * e, dz / d * e, .38); mover(b, -dx / d * e, -dz / d * e, .38); }
  }
  tickPolicia(r, vivos, dt, now);
  // muertos que ya se llevaron, policías sin trabajo y civiles lejos: se renuevan cerca de alguien
  const civiles = r.peatones.filter((n) => n.tipo === 'civil').length;
  for (let i = r.peatones.length - 1; i >= 0; i--) {
    const n = r.peatones[i];
    const lejos = players.length && !jugadorCerca(players, n.x, n.z, 150);
    const muerto = n.estado === 'muerto' && now - n.desde > DURA.muerto;
    if (n.tipo === 'poli' && (muerto || ((!r.calor[n.objetivo] || r.calor[n.objetivo].nivel <= 0) && (lejos || !jugadorCerca(players, n.x, n.z, 70))))) { r.peatones.splice(i, 1); continue; }
    if (n.tipo === 'mision' && (muerto || n.borrar)) { r.peatones.splice(i, 1); continue; }
    if (n.tipo === 'civil' && (muerto || (lejos && n.estado !== 'muerto'))) {
      if (!players.length) continue;
      const p = players[Math.floor(rnd(r) * players.length)];
      const nodo = nodoAparecer(r, p, players, 40, 120);
      if (nodo == null) continue;
      r.peatones[i] = crearPeaton(r, 0, { nodo });
    }
  }
  while (r.peatones.filter((n) => n.tipo === 'civil').length < Math.min(CIVILES, civiles + 2) && players.length) {
    const p = players[Math.floor(rnd(r) * players.length)], nodo = nodoAparecer(r, p, players, 30, 110);
    if (nodo == null) break;
    r.peatones.push(crearPeaton(r, 0, { nodo }));
  }
}

const red = (v) => Math.round(v * 100) / 100;
export function vistaPeatones(r) {
  return (r.peatones || []).map((n) => ({
    id: n.id, skin: n.skin, tipo: n.tipo, x: red(n.x), z: red(n.z), y: red(n.y || 0), yaw: red(n.yaw), hp: n.hp, max: n.max,
    e: n.estado, d: Math.round(n.desde * 1000), v: n.var,
    ...(n.estado === 'vuela' ? { vx: red(n.vx), vy: red(n.vy), vz: red(n.vz), g: n.giro } : {}),
    ...(n.arma !== 'punos' ? { arma: n.arma } : {}), ...(n.apunta ? { ap: 1 } : {}), ...(n.objetivo ? { obj: n.objetivo } : {}),
    ...(n.pina ? { p: Math.round(n.pina * 1000) } : {}), ...(n.tiro ? { tiro: { a: n.tiro.a, pega: n.tiro.pega, t: Math.round(n.tiro.t * 1000) } } : {}),
    ...(n.rol ? { rol: n.rol, duenio: n.duenio } : {}), ...(n.flash ? { f: Math.round(n.flash * 1000) } : {}),
  }));
}
export const vistaPatrullas = (r) => (r.patrullas || []).map((v) => ({ id: v.id, x: red(v.x), z: red(v.z), yaw: red(v.yaw), s: red(v.speed) }));
export { azar, distanciaRayo };
