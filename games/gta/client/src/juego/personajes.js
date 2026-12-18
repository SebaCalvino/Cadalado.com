// Personajes: modelo del club (GLB liviano con rig Mixamo) + paquete de animaciones del GTA.
// Las poses que no vienen en el paquete (sentado al volante, apuntar) se arman girando huesos hacia una
// dirección en el espacio del mundo: así sirven para cualquier modelo sin conocer sus ejes.
import * as T from 'three';
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { MeshoptDecoder } from '/comun/vendor/meshopt_decoder.js';
import { clone as clonarEsqueleto } from '/comun/vendor/SkeletonUtils.js';
import { modeloVisual } from '/comun/estilos-npc.js';
import { MODELOS } from '../modelos-ligeros.js';
import { ESPECIALES, huesosEspeciales, clipsEspeciales } from './especiales.js';

export const ALTO = 1.8;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const cargarGLB = (url) => { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); };
let paquete = null;
export const cargarMovimientos = () => (paquete ||= cargarGLB('/gta/ligero/modelos/movimientos.glb'));
// Personajes con esqueleto propio (no Mixamo): se usan sus modelos originales del club, que traen sus animaciones
// (o se arman, como en los otros juegos), y cada estado del GTA se traduce a una de ellas. Ver especiales.js.
export const tieneModelo = (id) => !!MODELOS[id] || !!ESPECIALES[id];
const urlModelo = (id, estiloNpc) => {
  if (ESPECIALES[id]) return `/comun/modelos/${id}.glb`;
  return `/gta/ligero/modelos/${modeloVisual(MODELOS[id], estiloNpc)}.glb`;
};
export const precargar = (id) => (tieneModelo(id) ? cargarGLB(urlModelo(id)).catch(() => null) : Promise.resolve(null));

const base = (n) => n.replace(/^mixamorig\d*:?/, '').replace(/_\d+$/, '');
const UNA_VEZ = new Set(['salto', 'pina', 'pina2', 'patada', 'batazo', 'golpe', 'tumba', 'levanta', 'muerto', 'muerto2', 'vuela', 'granada', 'cae']);
const QUEDA = new Set(['tumba', 'muerto', 'muerto2', 'vuela', 'cae']); // se quedan en el último cuadro
const TIRADO = new Set(['tumba', 'muerto', 'muerto2', 'vuela', 'levanta']);
const clipsPorRig = new Map();

// Clips del paquete pasados a los nombres de huesos de este modelo
function clipsPara(modelo, anims) {
  const huesos = {};
  modelo.traverse((o) => { if (o.isBone) huesos[base(o.name)] = o.name; });
  const firma = Object.values(huesos).sort().join('|');
  if (clipsPorRig.has(firma)) return clipsPorRig.get(firma);
  const out = {};
  for (const c of anims) {
    const tracks = [];
    for (const t of c.tracks) {
      const [nodo, prop] = [t.name.slice(0, t.name.lastIndexOf('.')), t.name.slice(t.name.lastIndexOf('.') + 1)];
      const destino = huesos[base(nodo)];
      if (!destino || prop !== 'quaternion') continue;
      const k = t.clone(); k.name = destino + '.quaternion'; tracks.push(k);
    }
    out[c.name] = new T.AnimationClip(c.name, c.duration, tracks);
  }
  clipsPorRig.set(firma, out);
  return out;
}

// ------------------------------------------------------------------ figura simple (personajes sin modelo, y mientras carga)
const caras = new Map();
function texturaCara(p) {
  const key = p.id || JSON.stringify(p.look); if (caras.has(key)) return caras.get(key);
  const l = p.look || {}, c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = l.piel || '#e9be9c'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = l.pelo?.color || '#35291f'; if (l.pelo?.estilo !== 'calvo') g.fillRect(0, 0, 64, 14);
  g.fillStyle = '#fff'; g.fillRect(12, 26, 14, 11); g.fillRect(38, 26, 14, 11); g.fillStyle = l.ojos || '#362c28'; g.fillRect(17, 27, 7, 9); g.fillRect(40, 27, 7, 9);
  g.strokeStyle = '#744d3f'; g.lineWidth = 2; g.beginPath(); g.arc(32, 42, 9, .3, Math.PI - .3); g.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; caras.set(key, t); return t;
}
const geoCaja = new T.BoxGeometry(1, 1, 1), matsSimples = new Map();
const matSimple = (c) => { if (!matsSimples.has(c)) matsSimples.set(c, new T.MeshLambertMaterial({ color: c })); return matsSimples.get(c); };
function figura(p) {
  const l = p.look || {}, g = new T.Group();
  const caja = (padre, c, w, h, d, x, y, z) => { const m = new T.Mesh(geoCaja, matSimple(c)); m.scale.set(w, h, d); m.position.set(x, y, z); padre.add(m); return m; };
  const torso = caja(g, l.ropa?.remera || '#c8f449', .5, .62, .3, 0, 1.12, 0);
  const cabeza = caja(g, l.piel || '#ebc5a7', .36, .38, .34, 0, 1.63, 0);
  const cara = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshLambertMaterial({ map: texturaCara(p) })); cara.position.z = .51; cabeza.add(cara);
  if (l.pelo?.estilo !== 'calvo') caja(g, l.pelo?.color || '#302522', .38, .1, .36, 0, 1.85, 0);
  const brazos = [-1, 1].map((s) => { const piv = new T.Group(); piv.position.set(s * .33, 1.4, 0); g.add(piv); caja(piv, l.piel || '#ebc5a7', .14, .6, .16, 0, -.28, 0); return piv; });
  const piernas = [-1, 1].map((s) => { const piv = new T.Group(); piv.position.set(s * .13, .82, 0); g.add(piv); caja(piv, l.ropa?.pantalon || '#30465b', .18, .8, .2, 0, -.4, 0); return piv; });
  g.userData = { brazos, piernas, torso, cabeza };
  return g;
}
function animarFigura(f, estado, t, k = 0) {
  const { brazos, piernas } = f.userData;
  const anda = ['camina', 'corre', 'sprint', 'huye', 'rifle'].includes(estado), vel = estado === 'camina' ? 7 : 12;
  piernas.forEach((p, i) => (p.rotation.x = anda ? Math.sin(t * vel + i * Math.PI) * .7 : estado === 'auto' ? -1.5 : 0));
  brazos.forEach((b, i) => (b.rotation.x = ['pina', 'pina2', 'batazo'].includes(estado) && i === 1 ? -1.6 * Math.sin(Math.min(1, k * 2) * Math.PI) : estado === 'apunta' && i === 1 ? -1.5 : estado === 'auto' ? -1.1 : estado === 'baila' || estado === 'festeja' ? -2.6 + Math.sin(t * 8 + i) * .5 : anda ? Math.sin(t * vel + i * Math.PI) * -.6 : 0));
  f.rotation.x = TIRADO.has(estado) && estado !== 'levanta' ? -Math.PI / 2 : 0;
  f.position.y = TIRADO.has(estado) && estado !== 'levanta' ? .2 : estado === 'auto' ? -.35 : 0;
}

// ------------------------------------------------------------------ el cuerpo
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion();
function apuntarHueso(hueso, hijo, dir, peso = 1) {
  if (!hueso || !hijo) return;
  hueso.getWorldPosition(v1); hijo.getWorldPosition(v2);
  const actual = v2.sub(v1).normalize();
  q1.setFromUnitVectors(actual, dir);
  hueso.getWorldQuaternion(q2);
  q1.multiply(q2); // nueva orientación en el mundo
  hueso.parent.getWorldQuaternion(q3).invert();
  q3.multiply(q1);
  hueso.quaternion.slerp(q3, peso);
  hueso.updateMatrixWorld(true);
}

export class Cuerpo {
  constructor(personaje, { sombras = false } = {}) {
    this.personaje = personaje || { id: 'nadie', look: {} };
    this.grupo = new T.Group();
    this.interior = new T.Group(); this.grupo.add(this.interior);
    this.figura = figura(this.personaje); this.interior.add(this.figura);
    this.estado = 'quieto'; this.desde = 0; this.reloj = 0;
    this.sombras = sombras;
    this.pose = { auto: null, apunta: null, rifle: false };
    this.listo = this.cargar();
  }
  async cargar() {
    const id = tieneModelo(this.personaje.id) ? this.personaje.id : tieneModelo(this.personaje.look?.npc) ? this.personaje.look.npc : null;
    if (!id) return false;
    try {
      const esp = ESPECIALES[id];
      const [g, mov] = await Promise.all([cargarGLB(urlModelo(id, this.personaje.look?.estiloNpc)), cargarMovimientos()]);
      if (this.borrado) return false;
      const m = clonarEsqueleto(g.scene);
      const girar = esp ? esp.girar : this.personaje.look?.girar;
      if (girar) m.rotation.y = girar;
      if (esp?.ocultar) m.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; });
      const caja = new T.Box3().setFromObject(m);
      // modelos cuya malla viene en otra escala que el esqueleto: se miden como se ven armados
      if (esp?.medirPose) {
        m.updateMatrixWorld(true);
        const posada = new T.Box3();
        m.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingBox(); posada.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
        if (!posada.isEmpty()) caja.copy(posada);
      }
      const alto = caja.max.y - caja.min.y, k = ALTO / Math.max(.1, alto);
      m.scale.multiplyScalar(k); m.position.y -= caja.min.y * k;
      const mats = new Map();
      m.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = this.sombras; o.receiveShadow = false; o.frustumCulled = false;
        const simple = (mt) => { if (!mats.has(mt)) mats.set(mt, new T.MeshLambertMaterial({ map: mt.map, color: mt.color, transparent: mt.transparent, alphaTest: mt.alphaTest, side: mt.side })); return mats.get(mt); };
        o.material = Array.isArray(o.material) ? o.material.map(simple) : simple(o.material);
      });
      this.modelo = m; this.alturaBase = m.position.y;
      this.huesos = {}; m.traverse((o) => { if (o.isBone) this.huesos[base(o.name)] = o; });
      this.mixer = new T.AnimationMixer(m);
      if (esp) {
        Object.assign(this.huesos, huesosEspeciales(id, m));
        this.clips = await clipsEspeciales(id, m, g.animations, mov.animations, { cargarGLB, clipsPara });
        if (this.borrado) return false;
        this.acostar = !!esp.acostar;
      } else this.clips = clipsPara(m, mov.animations);
      this.acciones = {};
      this.interior.remove(this.figura); this.interior.add(m);
      this.figura = null;
      const e = this.estado; this.estado = ''; this.poner(e);
      if (this.alCargar) this.alCargar(this);
      return true;
    } catch (err) { console.warn('Modelo no disponible', id, err?.message); return false; }
  }
  accion(nombre) {
    if (!this.clips?.[nombre]) return null;
    if (!this.acciones[nombre]) {
      const a = this.mixer.clipAction(this.clips[nombre]);
      if (UNA_VEZ.has(nombre)) { a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; }
      this.acciones[nombre] = a;
    }
    return this.acciones[nombre];
  }
  // estado: nombre del clip (o 'auto' / 'apunta' que usan quieto + pose); opciones: velocidad, reiniciar, mezcla
  poner(estado, { velocidad = 1, reiniciar = false, mezcla = .18, desde = 0 } = {}) {
    if (estado === this.estado && !reiniciar) { if (this.actual) this.actual.timeScale = velocidad; return; }
    this.estado = estado; this.desde = this.reloj;
    if (!this.mixer) return;
    const clip = estado === 'auto' || estado === 'apunta' ? 'quieto' : estado === 'sprint' && !this.clips.sprint ? 'corre' : estado;
    const a = this.accion(clip) || this.accion('quieto');
    if (!a) return;
    if (this.actual && this.actual !== a) this.actual.fadeOut(mezcla);
    a.reset(); a.timeScale = velocidad; a.setEffectiveWeight(1); a.fadeIn(this.actual ? mezcla : 0); a.play();
    if (desde) a.time = Math.min(desde, a.getClip().duration - .01);
    this.actual = a;
  }
  terminado() { return this.actual ? !this.actual.isRunning() || this.actual.time >= this.actual.getClip().duration - .02 : this.reloj - this.desde > .8; }
  // pose.auto: { yaw, asiento } · pose.apunta: Vector3 (dirección) · pose.rifle
  actualizar(dt) {
    this.reloj += dt;
    if (this.figura) { animarFigura(this.figura, this.pose.auto ? 'auto' : this.pose.apunta ? 'apunta' : this.estado, this.reloj, (this.reloj - this.desde) / .5); return; }
    this.mixer.update(dt);
    const h = this.huesos;
    this.modelo.position.y = this.alturaBase;
    this.modelo.updateMatrixWorld(true);
    if (this.pose.auto) this.sentar();
    if (this.pose.apunta && !this.pose.auto) this.apuntar(this.pose.apunta, this.pose.rifle);
    if (TIRADO.has(this.estado) && !this.acostar) this.apoyarEnElPiso();
    if (this.acostar) {
      const tirado = TIRADO.has(this.estado) && this.estado !== 'levanta';
      this.interior.rotation.x = tirado ? -Math.PI / 2 : 0;
      this.interior.position.y = tirado ? .25 : 0;
    }
    void h;
  }
  sentar() {
    const h = this.huesos, yaw = this.grupo.rotation.y;
    const fw = v3.set(Math.sin(yaw), 0, Math.cos(yaw));
    const dir = (x, y, z) => new T.Vector3(fw.x * z + Math.cos(yaw) * x, y, fw.z * z - Math.sin(yaw) * x).normalize();
    apuntarHueso(h.Spine, h.Spine1 || h.Spine2, dir(0, 1, -.12));
    for (const s of ['Left', 'Right']) {
      const lado = s === 'Left' ? 1 : -1;
      apuntarHueso(h[s + 'UpLeg'], h[s + 'Leg'], dir(lado * .12, -.12, 1));
      apuntarHueso(h[s + 'Leg'], h[s + 'Foot'], dir(0, -1, .35));
      apuntarHueso(h[s + 'Arm'], h[s + 'ForeArm'], dir(lado * .1, -.45, .9));
      apuntarHueso(h[s + 'ForeArm'], h[s + 'Hand'], dir(-lado * .35, .05, 1));
    }
    // la cadera a la altura del asiento
    if (h.Hips) {
      h.Hips.getWorldPosition(v1); this.grupo.getWorldPosition(v2);
      const quiere = this.pose.auto.asiento ?? .55;
      this.modelo.position.y += (quiere - (v1.y - v2.y)) / (this.grupo.scale.y || 1);
    }
  }
  apuntar(dir, rifle) {
    const h = this.huesos;
    if (!h.RightArm || !h.RightForeArm) return;
    apuntarHueso(h.RightArm, h.RightForeArm, dir, .95);
    apuntarHueso(h.RightForeArm, h.RightHand, dir, .95);
    if (rifle && h.RightHand && h.LeftArm && h.LeftForeArm) {
      h.RightHand.getWorldPosition(v1);
      const meta = v1.clone().addScaledVector(dir, .38);
      h.LeftArm.getWorldPosition(v2);
      const d = meta.sub(v2).normalize();
      apuntarHueso(h.LeftArm, h.LeftForeArm, d.clone().lerp(new T.Vector3(0, -1, 0), .25).normalize(), .9);
      h.LeftForeArm.getWorldPosition(v2);
      apuntarHueso(h.LeftForeArm, h.LeftHand, v1.clone().addScaledVector(dir, .38).sub(v2).normalize(), .9);
    }
  }
  // Tirado: que no flote ni se hunda (cada modelo tiene otras proporciones)
  apoyarEnElPiso() {
    const h = this.huesos; let min = Infinity;
    this.grupo.getWorldPosition(v2);
    for (const k of ['Hips', 'Spine2', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'LeftLeg', 'RightLeg']) if (h[k]) { h[k].getWorldPosition(v1); min = Math.min(min, v1.y - v2.y); }
    if (min < Infinity) this.modelo.position.y += (.1 - min) / (this.grupo.scale.y || 1);
  }
  mano() { const b = this.huesos?.RightHand; if (!b) return null; return b.getWorldPosition(new T.Vector3()); }
  antebrazo() { const b = this.huesos?.RightForeArm; return b ? b.getWorldPosition(new T.Vector3()) : null; }
  cabeza() { const b = this.huesos?.Head; return b ? b.getWorldPosition(new T.Vector3()) : this.grupo.position.clone().setY(this.grupo.position.y + 1.6); }
  dispose() {
    this.borrado = true; this.mixer?.stopAllAction();
    this.grupo.removeFromParent();
  }
}

// ------------------------------------------------------------------ extras sobre el cuerpo
// Gorra de policía (se engancha a la cabeza)
const gorra = (() => { const g = new T.Group(); const a = new T.Mesh(new T.CylinderGeometry(.16, .17, .12, 12), matSimple('#1d2d5c')); const v = new T.Mesh(new T.BoxGeometry(.26, .03, .14), matSimple('#121a33')); v.position.set(0, -.05, .12); const p = new T.Mesh(new T.BoxGeometry(.07, .05, .02), matSimple('#e8c04a')); p.position.set(0, .01, .17); g.add(a, v, p); return g; })();
export function ponerGorra(c) {
  const poner = () => {
    const head = c.huesos?.Head;
    const m = gorra.clone();
    if (head) {
      head.getWorldScale(v1); m.scale.setScalar(1 / v1.x);
      m.position.set(0, .17 / v1.y, .01 / v1.z); head.add(m);
    } else if (c.figura) { m.position.set(0, 1.9, 0); c.figura.add(m); }
  };
  if (c.modelo || c.figura) poner();
  c.alCargar = () => poner();
}

// Barra de vida flotante (solo cuando lo lastimaron hace poco)
export function barraVida() {
  const g = new T.Group();
  const fondo = new T.Mesh(new T.PlaneGeometry(.8, .09), new T.MeshBasicMaterial({ color: '#111', depthTest: false, transparent: true, opacity: .75 }));
  const barra = new T.Mesh(new T.PlaneGeometry(.76, .055), new T.MeshBasicMaterial({ color: '#c8f449', depthTest: false }));
  barra.position.z = .001; fondo.renderOrder = barra.renderOrder = 10; g.add(fondo, barra);
  g.userData.poner = (k) => { barra.scale.x = Math.max(.001, k); barra.position.x = -.38 * (1 - k); barra.material.color.set(k > .5 ? '#c8f449' : k > .25 ? '#ffc76e' : '#ff5a5a'); };
  return g;
}

// Cartel con el nombre (jugadores)
export function cartelNombre(texto, color = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48; const g = c.getContext('2d');
  g.font = '800 26px system-ui, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.65)'; g.strokeText(texto, 128, 24, 244); g.fillStyle = color; g.fillText(texto, 128, 24, 244);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(1.6, .3, 1); s.renderOrder = 11;
  return s;
}
