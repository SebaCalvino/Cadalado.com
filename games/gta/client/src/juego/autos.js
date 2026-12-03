// Autos: modelos armados con piezas (uno por tipo), manejo arcade para el que manejás vos y el tránsito
// local que respeta los semáforos. Los autos compartidos (estacionados, comprados, robados) los guarda la sala.
import * as T from 'three';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { CALLES, CARRIL, LIMITE, libre, alturaSuelo, rampaEn, RAMPAS } from '../../../lib/mapa.js';
import { COLORES_AUTO } from '../../../lib/precios.js';
import { faseSemaforo } from './ciudad.js';

// ancho, largo, alto de carrocería, velocidad máxima (m/s), aceleración, giro, agarre
export const TIPOS = {
  kart: { w: 1.4, l: 2.3, h: .55, max: 27, acel: 18, giro: 2.6, agarre: 7, peso: .6 },
  sedan: { w: 1.9, l: 4.3, h: .75, max: 34, acel: 13, giro: 1.9, agarre: 5.5, peso: 1 },
  taxi: { w: 1.9, l: 4.3, h: .75, max: 33, acel: 13, giro: 1.9, agarre: 5.5, peso: 1 },
  patrullero: { w: 1.95, l: 4.5, h: .78, max: 40, acel: 16, giro: 2, agarre: 6, peso: 1.1 },
  camioneta: { w: 2.1, l: 4.9, h: 1, max: 30, acel: 11, giro: 1.6, agarre: 4.8, peso: 1.5 },
  deportivo: { w: 1.95, l: 4.4, h: .6, max: 50, acel: 21, giro: 2.2, agarre: 6.5, peso: .9 },
};
export const tipoDe = (t) => TIPOS[t] || TIPOS.sedan;
export const colorAuto = (c) => (typeof c === 'string' ? c : COLORES_AUTO[(c ?? 0) % COLORES_AUTO.length]);

// ------------------------------------------------------------------ modelos
const geoCache = new Map(), matCache = new Map();
const caja = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
const mat = (k, f) => { if (!matCache.has(k)) matCache.set(k, f()); return matCache.get(k); };
export const MATS = {
  vidrio: () => mat('vidrio', () => new T.MeshLambertMaterial({ color: '#1d2733', emissive: '#0a1018', transparent: true, opacity: .55, depthWrite: false })),
  goma: () => mat('goma', () => new T.MeshLambertMaterial({ color: '#16171a' })),
  llanta: () => mat('llanta', () => new T.MeshLambertMaterial({ color: '#b9bec4' })),
  plastico: () => mat('plastico', () => new T.MeshLambertMaterial({ color: '#25272b' })),
  faro: () => mat('faro', () => new T.MeshBasicMaterial({ color: '#fff6d8' })),
  freno: () => mat('freno', () => new T.MeshBasicMaterial({ color: '#b3141b' })),
  azul: () => mat('azul', () => new T.MeshBasicMaterial({ color: '#2a5cff' })),
  rojo: () => mat('rojo', () => new T.MeshBasicMaterial({ color: '#ff2a2a' })),
  quemado: () => mat('quemado', () => new T.MeshLambertMaterial({ color: '#1e1b19' })),
  blanco: () => mat('blanco', () => new T.MeshLambertMaterial({ color: '#f2f2f0' })),
  amarillo: () => mat('amarilloTaxi', () => new T.MeshLambertMaterial({ color: '#ffd21f' })),
};
export const pintura = (c) => mat('p' + c, () => new T.MeshLambertMaterial({ color: c }));

function piezas(tipo) {
  if (geoCache.has(tipo)) return geoCache.get(tipo);
  const s = tipoDe(tipo), w = s.w, l = s.l, h = s.h, piso = tipo === 'kart' ? .18 : tipo === 'camioneta' ? .45 : .32;
  const cuerpo = [], vidrio = [], negro = [], faros = [], frenos = [], extra = [];
  if (tipo === 'kart') {
    cuerpo.push(caja(w * .8, .22, l * .9, 0, piso + .1, 0), caja(w * .55, .3, .5, 0, piso + .3, l * .38));
    negro.push(caja(.45, .5, .35, 0, piso + .45, -l * .18), caja(.06, .4, .06, 0, piso + .45, .25), caja(.38, .05, .05, 0, piso + .66, .22), caja(w * .95, .14, .3, 0, piso + .18, -l * .46));
  } else {
    const capot = tipo === 'deportivo' ? .25 : .3, cabL = tipo === 'camioneta' ? l * .42 : l * .45, cabZ = tipo === 'camioneta' ? l * .08 : -l * .05;
    cuerpo.push(caja(w, h, l, 0, piso + h / 2, 0));
    // cabina con parabrisas inclinado
    const ch = tipo === 'deportivo' ? .48 : tipo === 'camioneta' ? .75 : .62;
    const cab = new T.BoxGeometry(w * .86, ch, cabL, 1, 1, 1);
    const p = cab.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) * (tipo === 'deportivo' ? .62 : .78) - (tipo === 'deportivo' ? .2 : 0));
    cab.computeVertexNormals(); cab.translate(0, piso + h + ch / 2, cabZ);
    vidrio.push(cab);
    cuerpo.push(caja(w * .88, .06, cabL * (tipo === 'deportivo' ? .58 : .74), 0, piso + h + ch, cabZ - (tipo === 'deportivo' ? .2 : 0)));
    if (tipo === 'camioneta') { negro.push(caja(w * .96, .08, l * .36, 0, piso + h + .02, -l * .3)); cuerpo.push(caja(.08, .35, l * .36, w / 2 - .04, piso + h + .17, -l * .3), caja(.08, .35, l * .36, -w / 2 + .04, piso + h + .17, -l * .3), caja(w, .35, .08, 0, piso + h + .17, -l * .48)); }
    negro.push(caja(w * 1.02, .18, .2, 0, piso + .1, l / 2), caja(w * 1.02, .18, .2, 0, piso + .1, -l / 2));
    faros.push(caja(.36, .14, .05, w * .32, piso + h * .62, l / 2 + .01), caja(.36, .14, .05, -w * .32, piso + h * .62, l / 2 + .01));
    frenos.push(caja(.34, .12, .05, w * .33, piso + h * .66, -l / 2 - .01), caja(.34, .12, .05, -w * .33, piso + h * .66, -l / 2 - .01));
    if (tipo === 'deportivo') negro.push(caja(w * .9, .05, .3, 0, piso + h + .3, -l / 2 + .2), caja(.06, .3, .06, w * .35, piso + h + .15, -l / 2 + .2), caja(.06, .3, .06, -w * .35, piso + h + .15, -l / 2 + .2));
    void capot;
  }
  const r = tipo === 'kart' ? .22 : tipo === 'camioneta' ? .42 : .34;
  const ruedas = [[w / 2 - .02, l * .33], [-w / 2 + .02, l * .33], [w / 2 - .02, -l * .33], [-w / 2 + .02, -l * .33]].map(([x, z]) => ({ x, z, r }));
  const out = {
    cuerpo: mergeGeometries(cuerpo), vidrio: vidrio.length ? mergeGeometries(vidrio) : null, negro: mergeGeometries(negro),
    faros: faros.length ? mergeGeometries(faros) : null, frenos: frenos.length ? mergeGeometries(frenos) : null,
    rueda: new T.CylinderGeometry(r, r, tipo === 'kart' ? .22 : .26, 12).rotateZ(Math.PI / 2), llanta: new T.CylinderGeometry(r * .55, r * .55, tipo === 'kart' ? .23 : .27, 8).rotateZ(Math.PI / 2),
    ruedas, piso, extra,
    asiento: piso + (tipo === 'kart' ? .05 : .2), conductor: tipo === 'kart' ? [0, 0, -.1] : [-w * .22, 0, -.15],
  };
  geoCache.set(tipo, out);
  return out;
}

export function crearModeloAuto(tipo, color) {
  const g = new T.Group(), p = piezas(tipo), cuerpo = new T.Group();
  g.add(cuerpo);
  const pint = tipo === 'patrullero' ? MATS.blanco() : tipo === 'taxi' ? MATS.amarillo() : pintura(colorAuto(color));
  const mc = new T.Mesh(p.cuerpo, pint); cuerpo.add(mc);
  if (p.vidrio) cuerpo.add(new T.Mesh(p.vidrio, MATS.vidrio()));
  cuerpo.add(new T.Mesh(p.negro, MATS.plastico()));
  if (p.faros) cuerpo.add(new T.Mesh(p.faros, MATS.faro()));
  if (p.frenos) cuerpo.add(new T.Mesh(p.frenos, MATS.freno()));
  const s = tipoDe(tipo);
  if (tipo === 'patrullero') {
    const franja = new T.Mesh(new T.BoxGeometry(s.w + .02, .22, s.l * .7), pintura('#1d2d5c')); franja.position.set(0, p.piso + s.h * .45, 0); cuerpo.add(franja);
    const az = new T.Mesh(new T.BoxGeometry(.5, .14, .25), MATS.azul()), ro = new T.Mesh(new T.BoxGeometry(.5, .14, .25), MATS.rojo());
    az.position.set(.28, p.piso + s.h + .72, -.15); ro.position.set(-.28, p.piso + s.h + .72, -.15); cuerpo.add(az, ro);
    g.userData.sirena = [az, ro];
  }
  if (tipo === 'taxi') {
    const cartel = new T.Mesh(new T.BoxGeometry(.7, .2, .3), MATS.faro()); cartel.position.set(0, p.piso + s.h + .72, -.15); cuerpo.add(cartel);
    const cuadros = new T.Mesh(new T.BoxGeometry(s.w + .02, .12, s.l * .55), MATS.plastico()); cuadros.position.set(0, p.piso + s.h * .55, 0); cuerpo.add(cuadros);
  }
  const ruedas = p.ruedas.map((r, i) => {
    const piv = new T.Group(); piv.position.set(r.x, r.r, r.z);
    const rueda = new T.Group(); rueda.add(new T.Mesh(p.rueda, MATS.goma()), new T.Mesh(p.llanta, MATS.llanta()));
    piv.add(rueda); g.add(piv);
    return { piv, rueda, adelante: i < 2 };
  });
  g.userData = { ...g.userData, tipo, cuerpo, ruedas, pint: mc, asiento: p.asiento, conductor: p.conductor, giro: 0 };
  return g;
}
export function pintarAuto(g, color) { if (g.userData.tipo !== 'patrullero' && g.userData.tipo !== 'taxi') g.userData.pint.material = pintura(colorAuto(color)); }
export function quemarAuto(g, si) {
  g.userData.pint.material = si ? MATS.quemado() : g.userData.tipo === 'patrullero' ? MATS.blanco() : g.userData.tipo === 'taxi' ? MATS.amarillo() : pintura(colorAuto(g.userData.color));
}
// ruedas que giran y doblan, carrocería que se inclina un poco
export function animarAuto(g, speed, giro, dt, t = 0) {
  const u = g.userData, s = tipoDe(u.tipo);
  for (const r of u.ruedas) {
    r.rueda.rotation.x += speed * dt / (r.piv.position.y || .3);
    if (r.adelante) r.piv.rotation.y = giro * .45;
  }
  u.giro += ((-giro * Math.min(1, Math.abs(speed) / 20) * .06) - u.giro) * Math.min(1, dt * 6);
  u.cuerpo.rotation.z = u.giro / s.peso;
  if (u.sirena) { const on = Math.floor(t * 6) % 2; u.sirena[0].visible = !!on; u.sirena[1].visible = !on; }
}
// de noche las luces brillan más
export function lucesAutos(noche) {
  MATS.faro().color.setScalar(.75 + noche * .6);
  MATS.freno().color.setRGB(.7 + noche * .5, .08, .1);
}

// ------------------------------------------------------------------ manejo (solo el auto que maneja este navegador)
const fwd = (yaw) => [Math.sin(yaw), Math.cos(yaw)];
export class Manejo {
  constructor(auto) {
    this.a = auto; // { id, tipo, x, z, yaw, speed, hp }
    this.s = tipoDe(auto.tipo);
    this.lat = 0; this.y = alturaSuelo(auto.x, auto.z); this.vy = 0; this.suelo = this.y; this.aire = false; this.giro = 0; this.pitch = 0;
    this.salida = null; this.nitro = 1;
  }
  // in: { acel, freno, giro (-1..1), mano, nitro }  → devuelve eventos { choque, salto }
  paso(dt, inp, obstaculos = []) {
    const a = this.a, s = this.s, ev = {};
    const [fx, fz] = fwd(a.yaw);
    let max = s.max * (inp.nitro && this.nitro > 0 ? 1.28 : 1);
    if (inp.nitro && this.nitro > 0 && inp.acel) { this.nitro = Math.max(0, this.nitro - dt * .3); ev.nitro = true; } else this.nitro = Math.min(1, this.nitro + dt * .08);
    if (a.hp != null && a.hp < 30) max *= .7;
    if (!this.aire) {
      if (inp.acel) a.speed += (a.speed < 0 ? s.acel * 2 : s.acel * (1 - Math.max(0, a.speed) / max * .7) * (ev.nitro ? 1.6 : 1)) * dt;
      else if (inp.freno) a.speed -= (a.speed > .5 ? s.acel * 2.2 : s.acel * .6) * dt;
      else a.speed -= Math.sign(a.speed) * Math.min(Math.abs(a.speed), (2.5 + Math.abs(a.speed) * .05) * dt);
      if (inp.mano) a.speed -= Math.sign(a.speed) * Math.min(Math.abs(a.speed), 9 * dt);
      a.speed = Math.max(-s.max * .35, Math.min(max, a.speed));
      if (a.speed > max) a.speed -= (a.speed - max) * dt * 2;
      // giro: más lento a velocidad alta; con freno de mano el auto derrapa (la velocidad lateral tarda en irse)
      this.giro += ((inp.giro || 0) - this.giro) * Math.min(1, dt * 7);
      const k = Math.min(1, Math.abs(a.speed) / 6) * (1 / (1 + Math.abs(a.speed) / 45));
      const dyaw = this.giro * s.giro * k * Math.sign(a.speed) * dt * (inp.mano ? 1.45 : 1);
      a.yaw += dyaw;
      this.lat += -dyaw * a.speed * (inp.mano ? .9 : .35);
      this.lat -= this.lat * Math.min(1, dt * (inp.mano ? 1.2 : s.agarre));
      ev.derrape = Math.abs(this.lat) > 4;
    }
    const vx = fx * a.speed + fz * this.lat, vz = fz * a.speed - fx * this.lat;
    // movimiento con choques (punta, centro y cola)
    const r = s.w / 2 * .92, alto = this.aire ? this.y + .3 : 0;
    const ox = a.x, oz = a.z;
    const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / .3));
    let choco = false;
    for (let i = 0; i < n; i++) {
      const nx = a.x + vx * dt / n, nz = a.z + vz * dt / n;
      if (this.cabe(nx, nz, a.yaw, r, alto, obstaculos)) { a.x = nx; a.z = nz; continue; }
      if (this.cabe(nx, a.z, a.yaw, r, alto, obstaculos)) { a.x = nx; choco = 'roce'; continue; }
      if (this.cabe(a.x, nz, a.yaw, r, alto, obstaculos)) { a.z = nz; choco = 'roce'; continue; }
      choco = 'fuerte'; break;
    }
    if (choco) {
      const v = Math.hypot(vx, vz), real = Math.hypot(a.x - ox, a.z - oz) / dt;
      const perdida = Math.max(0, v - real);
      if (choco === 'fuerte' || perdida > 6) { ev.choque = perdida; a.speed = -a.speed * .25; this.lat *= .3; }
      else a.speed *= 1 - Math.min(.5, dt * 2.5);
    }
    // alto: el piso, las rampas y los saltos
    const suelo = alturaSuelo(a.x, a.z), rp = rampaEn(a.x, a.z);
    if (!this.aire) {
      const subida = (suelo - this.suelo) / Math.max(dt, 1e-3);
      if (suelo < this.y - .25 && Math.abs(a.speed) > 9) { this.aire = true; this.vy = Math.max(0, this.vyRampa || 0); this.salida = { x: a.x, z: a.z, rampa: this.ultimaRampa }; }
      else { this.y = suelo; this.vyRampa = subida; }
      if (rp) this.ultimaRampa = RAMPAS.indexOf(rp);
      else if (!this.aire) this.ultimaRampa = null;
      this.pitch += (Math.atan2(subida / Math.max(1, Math.abs(a.speed)), 1) * Math.sign(a.speed) - this.pitch) * Math.min(1, dt * 8);
    }
    if (this.aire) {
      this.vy -= 22 * dt; this.y += this.vy * dt;
      this.pitch += (-.25 - this.pitch) * dt * .8;
      if (this.y <= suelo) {
        this.y = suelo; this.aire = false;
        const dist = Math.hypot(a.x - this.salida.x, a.z - this.salida.z);
        ev.aterrizo = { dist, rampa: this.salida.rampa, golpe: -this.vy };
        if (-this.vy > 14) ev.choque = Math.max(ev.choque || 0, (-this.vy - 14) * 1.5);
        this.vy = 0; this.pitch = 0;
      }
    }
    this.suelo = suelo;
    a.vx = vx; a.vz = vz;
    if (Math.abs(a.x) > LIMITE - 2 || Math.abs(a.z) > LIMITE - 2) { a.x = Math.max(-LIMITE + 2, Math.min(LIMITE - 2, a.x)); a.z = Math.max(-LIMITE + 2, Math.min(LIMITE - 2, a.z)); a.speed *= .5; }
    return ev;
  }
  cabe(x, z, yaw, r, alto, obstaculos) {
    const [fx, fz] = fwd(yaw), m = this.s.l / 2 - r * .9;
    for (const k of [-m, 0, m]) {
      const px = x + fx * k, pz = z + fz * k;
      if (!libre(px, pz, r, alto)) return false;
      for (const o of obstaculos) if (Math.hypot(o.x - px, o.z - pz) < o.r + r) return false;
    }
    return true;
  }
}

// ------------------------------------------------------------------ tránsito local
// Cada navegador mueve sus propios autos de fondo por los carriles (no se sincronizan: son decorado
// que se puede chocar y robar; al robarlo pasa a ser un auto de la sala).
const TIPOS_TRANSITO = ['sedan', 'sedan', 'taxi', 'camioneta', 'deportivo', 'sedan', 'kart', 'taxi'];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const yawDe = (dx, dz) => Math.atan2(dx, dz);
// carril: a la derecha de la dirección de marcha
const carril = (eje, dx, dz) => eje + (dx ? -dx : dz) * CARRIL;

export class Transito {
  constructor(escena) { this.escena = escena; this.autos = []; this.seq = 0; }
  ajustar(cantidad, centro) {
    while (this.autos.length > cantidad) this.sacar(this.autos[this.autos.length - 1]);
    let intentos = 0;
    while (this.autos.length < cantidad && intentos++ < 40) this.sumar(centro, this.autos.length < 2 ? 30 : 60);
  }
  sumar(centro, minimo = 60) {
    const vertical = Math.random() < .5, calle = CALLES[Math.floor(Math.random() * CALLES.length)];
    const [dx, dz] = vertical ? DIRS[2 + (Math.random() < .5 ? 0 : 1)] : DIRS[Math.random() < .5 ? 0 : 1];
    const t = (Math.random() - .5) * 380;
    const x = vertical ? carril(calle, 0, dz) : t, z = vertical ? t : carril(calle, dx, 0);
    const d = Math.hypot(x - centro.x, z - centro.z);
    if (d < minimo || d > 150 || this.autos.some((a) => Math.hypot(a.x - x, a.z - z) < 12)) return;
    const tipo = TIPOS_TRANSITO[Math.floor(Math.random() * TIPOS_TRANSITO.length)], color = Math.floor(Math.random() * COLORES_AUTO.length);
    const malla = crearModeloAuto(tipo, color); malla.userData.color = color;
    this.escena.add(malla);
    const a = { id: 't' + (++this.seq), tipo, color, x, z, dx, dz, yaw: yawDe(dx, dz), speed: 0, max: 9 + Math.random() * 5, malla, eje: vertical ? calle : calle, quieto: 0, bocina: 0 };
    this.autos.push(a);
  }
  sacar(a) { a.malla.removeFromParent(); this.autos.splice(this.autos.indexOf(a), 1); }
  // obstáculos: [{x,z,r}] (jugadores, mi auto, autos de la sala) · t: hora del servidor
  actualizar(dt, t, centro, obstaculos) {
    const fase = faseSemaforo(t);
    for (const a of [...this.autos]) {
      if (Math.hypot(a.x - centro.x, a.z - centro.z) > 170) { this.sacar(a); continue; }
      if (a.choque > 0) { a.choque -= dt; a.speed *= .9; this.ubicar(a, dt); continue; }
      const eje = a.dx ? 'x' : 'z', pos = a.dx ? a.x : a.z, dir = a.dx || a.dz;
      // próxima esquina en la dirección de marcha
      let prox = null;
      for (const c of CALLES) if ((c - pos) * dir > 2) { if (prox == null || Math.abs(c - pos) < Math.abs(prox - pos)) prox = c; }
      let objetivo = a.max;
      if (prox != null) {
        const falta = Math.abs(prox - pos) - 11;
        const luz = fase[eje];
        if (luz !== 'verde' && falta > 0 && falta < 22) objetivo = Math.min(objetivo, Math.max(0, (falta - 1) * 1.1));
      }
      // algo adelante: frenar
      const [fx, fz] = [a.dx, a.dz];
      for (const o of [...obstaculos, ...this.autos]) {
        if (o === a) continue;
        const rx = o.x - a.x, rz = o.z - a.z, adelante = rx * fx + rz * fz, costado = Math.abs(rx * fz - rz * fx);
        if (adelante > 0 && adelante < 14 && costado < 2.2) objetivo = Math.min(objetivo, Math.max(0, (adelante - 5.5) * 1.2));
      }
      if (objetivo < 1 && a.speed < 1) a.quieto += dt; else a.quieto = 0;
      a.speed += Math.max(-14 * dt, Math.min(6 * dt, objetivo - a.speed));
      if (a.speed < 0) a.speed = 0;
      const antes = a.dx ? a.x : a.z;
      a.x += a.dx * a.speed * dt; a.z += a.dz * a.speed * dt;
      // al acercarse a una esquina decide si dobla; dobla justo al cruzar el carril nuevo (sin saltos)
      if (prox != null && a.plan?.c !== prox) {
        const opciones = (a.dx ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]).filter(([ndx, ndz]) => {
          const otro = a.dx ? a.z : a.x, futuro = otro + (ndx || ndz) * 30;
          return Math.abs(futuro) < 204;
        });
        const borde = !CALLES.some((c) => (c - prox) * dir > 2);
        const dobla = opciones.length && (borde || Math.random() < .35);
        const [ndx, ndz] = dobla ? opciones[Math.floor(Math.random() * opciones.length)] : [0, 0];
        a.plan = { c: prox, ndx, ndz, en: dobla ? (a.dx ? carril(prox, 0, ndz) : carril(prox, ndx, 0)) : null };
      }
      const ahora = a.dx ? a.x : a.z;
      if (a.plan?.en != null && (a.plan.en - antes) * (a.plan.en - ahora) <= 0) {
        if (a.dx) a.x = a.plan.en; else a.z = a.plan.en;
        a.dx = a.plan.ndx; a.dz = a.plan.ndz; a.speed *= .65; a.plan = null;
      }
      if (Math.abs(a.x) > 212 || Math.abs(a.z) > 212) { this.sacar(a); continue; }
      this.ubicar(a, dt);
    }
  }
  ubicar(a, dt) {
    const quiere = yawDe(a.dx, a.dz);
    let d = quiere - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    a.yaw += d * Math.min(1, dt * 6);
    a.malla.position.set(a.x, alturaSuelo(a.x, a.z), a.z); a.malla.rotation.y = a.yaw;
    animarAuto(a.malla, a.speed, Math.max(-1, Math.min(1, d * 2)), dt);
  }
  // un choque: el auto se frena, se corre un poco y toca bocina
  chocado(a, vx, vz) { a.choque = 1.2; a.x += vx * .08; a.z += vz * .08; a.speed = 0; a.bocina = 1; }
  cercano(p, max = 6) { let m = null, d = max; for (const a of this.autos) { const e = Math.hypot(a.x - p.x, a.z - p.z); if (e < d) { d = e; m = a; } } return m; }
}
