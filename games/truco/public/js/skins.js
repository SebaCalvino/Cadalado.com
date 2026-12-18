// Las skins de cadalado sentadas a la mesa del truco.
// Los personajes 3D de TRUKEADOS (models.js) usan su propio lector de GLB; las skins de cadalado se leen con el
// GLTFLoader de cadalado y se arman como un Rig con los mismos huesos (Hips, Spine2, LeftArm…), así la mesa
// las sienta, les mueve los brazos y la cabeza y les pone la carita de las señas igual que a los de TRUKEADOS.
// Mixamo (casi todas): los huesos se llaman igual. Advanced Skeleton (Peter Griffin): se traducen los nombres.
// Las que no tienen un esqueleto de persona (Steve, el Warden) quedan paradas detrás de su silla, quietas.
import * as THREE from 'three';
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { clone as clonar } from '/comun/vendor/SkeletonUtils.js';
import { NPCS } from '/comun/npcs.js';
import { modeloVisual, tieneEstilos } from '/comun/estilos-npc.js';
import { Rig, EmojiFace } from './models.js';

const ALTURA = 1.72; // lo que mide parado un personaje de la mesa (en metros de la escena)
const cache = new Map();
const POR_ID = new Map(NPCS.map((n) => [n.id, n]));

// Advanced Skeleton → nombres de Mixamo
const ADVANCED = {
  Root_M: 'Hips', Spine1_M: 'Spine', Chest_M: 'Spine2', Neck_M: 'Neck', Head_M: 'Head',
  Scapula_L: 'LeftShoulder', Shoulder_L: 'LeftArm', Elbow_L: 'LeftForeArm', Wrist_L: 'LeftHand',
  Scapula_R: 'RightShoulder', Shoulder_R: 'RightArm', Elbow_R: 'RightForeArm', Wrist_R: 'RightHand',
  Hip_L: 'LeftUpLeg', Knee_L: 'LeftLeg', Ankle_L: 'LeftFoot', Toes_L: 'LeftToeBase',
  Hip_R: 'RightUpLeg', Knee_R: 'RightLeg', Ankle_R: 'RightFoot', Toes_R: 'RightToeBase',
};
const NECESARIOS = ['Hips', 'Spine', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

/** El archivo 3D de una skin de cadalado (o null si es una skin sin modelo). */
export function modeloDe(id) {
  const variante = /^(.+)-(original|navidad)$/.exec(id);
  const estilo = variante && tieneEstilos(variante[1]) ? variante[2] : '';
  const n = POR_ID.get(estilo ? variante[1] : id);
  return n?.look?.modelo ? { url: `/comun/modelos/${modeloVisual(n.look.modelo, estilo)}.glb`, girar: n.look.girar || 0 } : null;
}
export const nombreDe = (id) => POR_ID.get(id)?.nombre || id;
export const esSkin = (id) => !!modeloDe(id);

export function cargarSkin(id) {
  const m = modeloDe(id);
  if (!m) return Promise.reject(new Error('skin sin modelo: ' + id));
  if (!cache.has(m.url)) {
    const p = new GLTFLoader().loadAsync(m.url);
    p.catch(() => cache.delete(m.url));
    cache.set(m.url, p);
  }
  return cache.get(m.url).then((g) => ({ g, girar: m.girar }));
}

const nombreMixamo = (n) => {
  const s = String(n).replace(/^mixamorig[:_]?/, '');
  if (s !== n) return s.replace(/_\d+$/, '');
  const base = s.replace(/(_\d+)+$/, '');
  return ADVANCED[base] || null;
};

/** Un personaje de cadalado armado como Rig (misma interfaz que el de models.js). */
export class RigSkin extends Rig {
  constructor({ g, girar }) {
    // sin llamar al lector de TRUKEADOS: se arma todo acá (el constructor de Rig no se usa)
    const yo = Object.create(RigSkin.prototype);
    yo.armar(g, girar);
    return yo;
  }

  armar(g, girar) {
    const model = clonar(g.scene);
    const meshes = [];
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        meshes.push(o);
      }
    });
    this.meshes = meshes;
    this.mesh = meshes.find((m) => m.isSkinnedMesh) || meshes[0];
    const b = {};
    model.traverse((o) => {
      if (!o.isBone) return;
      const k = nombreMixamo(o.name);
      if (k && !b[k]) b[k] = o;
    });
    this.b = b;
    this.humano = NECESARIOS.every((k) => b[k]);
    // tamaño: lo que mide parado, igual para todos
    this.model = new THREE.Group();
    const giro = new THREE.Group();
    giro.rotation.y = girar;
    giro.add(model);
    this.model.add(giro);
    this.root = new THREE.Group();
    this.root.add(this.model);
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model, true);
    const alto = Math.max(0.2, box.max.y - box.min.y);
    const s = ALTURA / alto;
    this.model.scale.setScalar(s);
    this.model.position.y = -box.min.y * s; // los pies en el piso
    this.root.updateMatrixWorld(true);
    this.rest = new Map(Object.values(b).map((x) => [x, x.quaternion.clone()]));
    this.reachT = 0;
    this.lift = 0;
    this.forward = 0;
    this.cardsOffset = new THREE.Vector3();
    // la punta de la cabeza (para el cartel con el nombre)
    if (b.Head && !b.HeadTop_End) {
      const top = new THREE.Object3D();
      b.Head.add(top);
      const hw = b.Head.getWorldPosition(new THREE.Vector3());
      top.position.copy(b.Head.worldToLocal(new THREE.Vector3(hw.x, hw.y + 0.24, hw.z)));
      b.HeadTop_End = top;
    }
    if (!b.HeadTop_End) {
      const top = new THREE.Object3D();
      top.position.set(0, ALTURA + 0.05, 0);
      this.root.add(top);
      b.HeadTop_End = top;
    }
    if (!this.humano) {
      // sin esqueleto de persona: parado detrás de la silla
      this.model.position.z -= 0.25;
    }
    this.face = this.humano ? this.armarCara() : null;
  }

  // La carita de las señas, delante de la cara (se arma con el personaje quieto, mirando a +z).
  armarCara() {
    const head = this.b.Head;
    this.root.updateMatrixWorld(true);
    const hw = head.getWorldPosition(new THREE.Vector3());
    const box = new THREE.Box3().setFromObject(this.model, true);
    const frente = Math.min(box.max.z, hw.z + 0.16);
    const tam = 0.2; // de ancho, en metros
    const escala = head.getWorldScale(new THREE.Vector3()).x || 1;
    const r = tam / 1.35 / escala;
    const M = head.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeScale(1 / escala, 1 / escala, 1 / escala));
    const falso = { b: { Head: head }, mesh: { skeleton: { bones: [head], boneInverses: [M] } } };
    const p = new THREE.Vector3(hw.x, hw.y + 0.03, frente).multiplyScalar(escala);
    return new EmojiFace(falso, { p: [p.x, p.y, p.z], r });
  }

  pose(opts = {}) {
    if (this.humano) return super.pose(opts);
    this.model.updateMatrixWorld(true);
  }
  stand(opts = {}) {
    if (this.humano) return super.stand(opts);
  }
  hero() {
    if (this.humano) return super.hero();
  }
  at(name, out = new THREE.Vector3()) {
    const bone = this.b[name] || this.b.Hips || this.root;
    return bone.getWorldPosition(out);
  }

  dispose() {
    this.face?.dispose();
    // las texturas y geometrías son del molde compartido: no se tiran
  }
}

// ------------------------------------------------------------------ qué skin tiene cada asiento
// La que eligió la persona en el menú (cos.skin, el servidor ya verificó que es suya). Los bots: Volcho y Olcho
// son ellos mismos; el resto, uno del elenco de cadalado según su nombre (siempre el mismo para el mismo nombre).
const NO_PARA_BOTS = new Set(['cyborg', 'paloma', 'guardian', 'esteban', 'pedro', 'trump', 'milei', 'netanyahu', 'charliekirk']);
const ELENCO = NPCS.filter((n) => n.look?.modelo && !NO_PARA_BOTS.has(n.id)).map((n) => n.id);
const hash = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return (h >>> 0) / 4294967296;
};
export function skinDeLaMesa(p) {
  if (!p) return null;
  if (tieneEstilos(p.cos?.skin)) {
    if (p.cos.estiloNpc === 'navidad') return `${p.cos.skin}-navidad`;
    if (p.cos.estiloNpc === 'original') return `${p.cos.skin}-original`;
  }
  if (p.cos?.skin && esSkin(p.cos.skin)) return p.cos.skin;
  const per = p.cos?.personaje;
  if (per && esSkin(per)) return per;
  if (p.bot && ELENCO.length) return ELENCO[Math.floor(hash(p.name || '') * ELENCO.length)];
  return null;
}
