// Personajes del club con esqueleto propio (no Mixamo). En el GTA se usan sus modelos originales
// (/comun/modelos), que traen sus animaciones, y cada estado del GTA se traduce a una de ellas:
// - Esteban: esqueleto simple (Principal, Peito, Cabeca, Braco, Perna). Sus animaciones se arman girando esos huesos,
//   igual que en los otros juegos (shared/public/modelo3d.js), y corre con la animación que trae el modelo.
// - Guardián: piezas sueltas con animaciones propias (sin esqueleto).
// - Pedro: esqueleto "AdvancedSkeleton". Las animaciones del GTA se le pasan desde un esqueleto de Mixamo de muestra.
// - Poppy: esqueleto propio con sus animaciones (quieto, camina, corre, susto).
import * as T from 'three';
import { clone as clonarEsqueleto } from '/comun/vendor/SkeletonUtils.js';

// medirPose: la malla viene en otra escala que el esqueleto · ocultar: mallas sueltas (el disco de sombra de Esteban)
// acostar: no tiene animación de quedar tirado (se lo acuesta entero) · girar: viene mirando para atrás
export const ESPECIALES = {
  esteban: { medirPose: true, ocultar: true },
  guardian: { girar: Math.PI },
  pedro: {},
  poppy: { medirPose: true, acostar: true },
};

const ESTADOS = ['quieto', 'camina', 'corre', 'sprint', 'salto', 'cae', 'pina', 'pina2', 'patada', 'batazo', 'golpe', 'tumba', 'levanta', 'muerto', 'muerto2', 'vuela', 'enojado', 'habla', 'festeja', 'baila', 'baila2', 'baila3', 'rifle', 'granada', 'huye'];
const grupos = (g) => Object.fromEntries(Object.entries(g).flatMap(([clip, estados]) => estados.map((e) => [e, clip])));
const ALIAS = {
  guardian: grupos({
    'wardensniff.new': ['quieto', 'habla'],
    'wardenwalk.new': ['camina', 'corre', 'sprint', 'huye', 'rifle'],
    'wardenspawn.new': ['salto', 'levanta'],
    'wardenattack.new': ['pina', 'pina2', 'golpe'],
    'wardenmeleeattack.new': ['patada', 'batazo'],
    'wardensonicboom.new': ['granada'],
    'wardendespawn.new': ['cae', 'tumba', 'muerto', 'muerto2', 'vuela'],
    'wardenscream.new': ['enojado', 'festeja'],
    'wardenhopak.new': ['baila', 'baila2', 'baila3'],
  }),
  poppy: grupos({
    quieto: ['quieto', 'habla', 'levanta'],
    camina: ['camina', 'rifle'],
    corre4: ['corre', 'sprint'],
    corre2: ['huye'],
    corre3: ['salto', 'baila', 'baila2', 'baila3'],
    susto: ['festeja', 'enojado', 'pina', 'pina2', 'patada', 'batazo', 'golpe', 'granada', 'cae', 'tumba', 'muerto', 'muerto2', 'vuela'],
  }),
  esteban: grupos({
    EstebanQuieto: ['quieto'],
    EstebanCamina: ['camina'],
    ArmatureAction: ['corre', 'sprint', 'huye', 'rifle'],
    EstebanSalta: ['salto'],
    EstebanPina: ['pina', 'pina2', 'batazo', 'granada'],
    EstebanPatada: ['patada'],
    EstebanGolpe: ['golpe'],
    EstebanCae: ['cae', 'tumba', 'muerto', 'muerto2', 'vuela'],
    EstebanLevanta: ['levanta'],
    EstebanHabla: ['habla', 'enojado'],
    EstebanFesteja: ['festeja'],
    EstebanBaila: ['baila', 'baila2', 'baila3'],
  }),
};

// Huesos equivalentes a los de Mixamo (para la cabeza, las manos, el arma, la gorra y las poses)
const MAPA_ADVANCED = {
  Hips: 'Root_M', Spine: 'Spine1_M', Spine2: 'Chest_M', Neck: 'Neck_M', Head: 'Head_M',
  LeftShoulder: 'Scapula_L', LeftArm: 'Shoulder_L', LeftForeArm: 'Elbow_L', LeftHand: 'Wrist_L',
  RightShoulder: 'Scapula_R', RightArm: 'Shoulder_R', RightForeArm: 'Elbow_R', RightHand: 'Wrist_R',
  LeftUpLeg: 'Hip_L', LeftLeg: 'Knee_L', LeftFoot: 'Ankle_L', LeftToeBase: 'Toes_L',
  RightUpLeg: 'Hip_R', RightLeg: 'Knee_R', RightFoot: 'Ankle_R', RightToeBase: 'Toes_R',
};
const POR_NOMBRE = {
  esteban: { Hips: /^Principal/, Spine: /^Peito/, Head: /^Cabeca/ },
  poppy: { Hips: /^pelvis/, Head: /^head_/ },
};
export function huesosEspeciales(id, raiz) {
  const h = {};
  raiz.traverse((o) => {
    if (!o.isBone) return;
    if (id === 'pedro') {
      for (const [mx, d] of Object.entries(MAPA_ADVANCED)) if (o.name === d || o.name.startsWith(d + '_')) h[mx] ??= o;
    } else for (const [mx, re] of Object.entries(POR_NOMBRE[id] || {})) if (re.test(o.name)) h[mx] ??= o;
  });
  return h;
}

// Clips por estado (cada estado con su propio clip, así uno que se repite y otro que va una vez no se pisan)
const porModelo = new Map();
export async function clipsEspeciales(id, raiz, propias, paquete, { cargarGLB, clipsPara }) {
  if (porModelo.has(id)) return porModelo.get(id);
  let out;
  if (id === 'pedro') out = await retargetPedro(raiz, paquete, cargarGLB, clipsPara);
  else {
    const todas = new Map(propias.map((c) => [c.name, c]));
    if (id === 'esteban') {
      // su corrida empuja el cuerpo hacia adelante (el juego ya lo mueve): queda en el lugar
      const corre = todas.get('ArmatureAction');
      if (corre) todas.set('ArmatureAction', new T.AnimationClip('ArmatureAction', corre.duration, corre.tracks.filter((t) => !/^Principal[^.]*\.position$/.test(t.name))));
      for (const c of clipsEsteban(raiz)) todas.set(c.name, c);
    }
    out = {};
    for (const estado of ESTADOS) {
      const c = todas.get(ALIAS[id]?.[estado]);
      if (c) out[estado] = new T.AnimationClip(estado, c.duration, c.tracks);
    }
  }
  porModelo.set(id, out);
  return out;
}

// ------------------------------------------------------------------ Esteban: animaciones armadas girando sus huesos
function clipsEsteban(raiz) {
  const huesos = {};
  raiz.traverse((o) => {
    if (!o.isBone) return;
    const n = o.name;
    if (/^Principal/.test(n)) huesos.raiz = o;
    else if (/^Peito/.test(n)) huesos.torso = o;
    else if (/^Cabeca/.test(n)) huesos.cabeza = o;
    else if (/^Braco\.?L/.test(n)) huesos.brazoI = o;
    else if (/^Braco\.?R/.test(n)) huesos.brazoD = o;
    else if (/^Perna\.?L/.test(n)) huesos.piernaI = o;
    else if (/^Perna\.?R/.test(n)) huesos.piernaD = o;
  });
  if (!huesos.brazoI || !huesos.brazoD) return [];
  const EJE = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };
  const q = new T.Quaternion();
  const armar = (nombre, dur, giros, { pos } = {}) => {
    const n = Math.max(2, Math.round(dur * 30) + 1), tiempos = Array.from({ length: n }, (_, i) => (i / (n - 1)) * dur);
    const pistas = [];
    for (const [h, f] of Object.entries(giros)) {
      const b = huesos[h];
      if (!b) continue;
      const reposo = b.quaternion.clone(), valores = [];
      for (const t of tiempos) {
        const r = reposo.clone();
        for (const [eje, a] of f(t / dur, t)) r.multiply(q.setFromAxisAngle(EJE[eje], a));
        valores.push(r.x, r.y, r.z, r.w);
      }
      pistas.push(new T.QuaternionKeyframeTrack(`${b.name}.quaternion`, tiempos, valores));
    }
    if (pos && huesos.raiz) {
      const p0 = huesos.raiz.position.clone(), valores = [];
      for (const t of tiempos) { const d = pos(t / dur, t); valores.push(p0.x, p0.y + d, p0.z); }
      pistas.push(new T.VectorKeyframeTrack(`${huesos.raiz.name}.position`, tiempos, valores));
    }
    return new T.AnimationClip(nombre, dur, pistas);
  };
  const S = (k, f = 1) => Math.sin(k * Math.PI * 2 * f);
  const quieto = { brazoI: (k) => [['x', S(k) * .05]], brazoD: (k) => [['x', -S(k) * .05]], piernaI: () => [], piernaD: () => [] };
  const arco = (k) => Math.sin(k * Math.PI);
  const cae = (k) => Math.min(1, k * 1.6);
  return [
    armar('EstebanQuieto', 3, { ...quieto, cabeza: (k) => [['y', S(k) * .25], ['x', S(k, 2) * .04]], torso: (k) => [['x', S(k, 2) * .015]] }),
    armar('EstebanCamina', 1.1, { brazoI: (k) => [['x', S(k) * .55]], brazoD: (k) => [['x', -S(k) * .55]], piernaI: (k) => [['x', -S(k) * .5]], piernaD: (k) => [['x', S(k) * .5]], cabeza: () => [] }),
    armar('EstebanHabla', 2.4, { ...quieto, brazoD: (k) => [['x', .7 + S(k, 2) * .25]], cabeza: (k) => [['x', S(k, 3) * .1], ['y', S(k) * .15]] }),
    armar('EstebanFesteja', 1.2, { brazoI: (k) => [['z', -2.6 - S(k, 2) * .3]], brazoD: (k) => [['z', 2.6 + S(k, 2) * .3]], cabeza: (k) => [['x', -.15 + S(k, 2) * .1]], piernaI: () => [], piernaD: () => [] }, { pos: (k) => Math.abs(S(k, 2)) * .5 }),
    armar('EstebanBaila', 2, { brazoI: (k) => [['x', S(k, 2) * 1.3]], brazoD: (k) => [['x', -S(k, 2) * 1.3]], piernaI: (k) => [['x', Math.max(0, S(k, 2)) * -.6]], piernaD: (k) => [['x', Math.max(0, -S(k, 2)) * -.6]], cabeza: (k) => [['z', S(k, 2) * .25], ['y', S(k) * .3]], torso: (k) => [['y', S(k) * .25]] }, { pos: (k) => Math.abs(S(k, 2)) * .25 }),
    armar('EstebanSalta', .8, { brazoI: (k) => [['z', -arco(k) * 2.2]], brazoD: (k) => [['z', arco(k) * 2.2]], piernaI: (k) => [['x', -arco(k) * .5]], piernaD: (k) => [['x', -arco(k) * .5]], cabeza: () => [] }, { pos: (k) => arco(k) * 1.6 }),
    armar('EstebanPina', .5, { ...quieto, brazoD: (k) => [['x', arco(k) * 1.6]], torso: (k) => [['y', -arco(k) * .35]] }),
    armar('EstebanPatada', .6, { ...quieto, piernaD: (k) => [['x', arco(k) * 1.3]], brazoI: (k) => [['x', arco(k) * .6]] }),
    armar('EstebanGolpe', .5, { ...quieto, torso: (k) => [['x', arco(k) * .35]], cabeza: (k) => [['x', arco(k) * .3]] }),
    armar('EstebanCae', 1, { raiz: (k) => [['x', cae(k) * 1.5]], brazoI: (k) => [['z', -cae(k) * 1.2]], brazoD: (k) => [['z', cae(k) * 1.2]] }),
    armar('EstebanLevanta', .8, { raiz: (k) => [['x', (1 - k) * 1.5]], brazoI: (k) => [['z', -(1 - k) * 1.2]], brazoD: (k) => [['z', (1 - k) * 1.2]] }),
  ];
}

// ------------------------------------------------------------------ Pedro: animaciones del GTA pasadas a su esqueleto
// Se reproducen en un esqueleto de Mixamo de muestra y, cuadro por cuadro, cada hueso de Pedro copia cuánto giró
// el de la muestra desde su reposo (en el espacio del personaje), igual que en shared/public/modelo3d.js.
const MUESTRA = '/gta/ligero/modelos/teo.glb';
async function retargetPedro(destino, paquete, cargarGLB, clipsPara) {
  const g = await cargarGLB(MUESTRA);
  const fuente = clonarEsqueleto(g.scene);
  const clipsMuestra = clipsPara(fuente, paquete);
  const huesosF = {}, huesosD = huesosEspeciales('pedro', destino);
  fuente.traverse((o) => { if (o.isBone) huesosF[o.name.replace(/^mixamorig\d*:?/, '').replace(/_\d+$/, '')] = o; });
  const pares = Object.keys(MAPA_ADVANCED).filter((k) => huesosF[k] && huesosD[k]).map((k) => ({ f: huesosF[k], d: huesosD[k] }));
  const prof = (o) => { let n = 0; for (let p = o.parent; p; p = p.parent) n++; return n; };
  pares.sort((a, b) => prof(a.d) - prof(b.d));
  const enRaiz = (o, raiz, q = new T.Quaternion()) => { const inv = raiz.getWorldQuaternion(new T.Quaternion()).invert(); return q.copy(inv.multiply(o.getWorldQuaternion(new T.Quaternion()))); };
  const enRaizPos = (o, raiz) => o.getWorldPosition(new T.Vector3()).applyMatrix4(raiz.matrixWorld.clone().invert());
  fuente.updateMatrixWorld(true); destino.updateMatrixWorld(true);
  for (const p of pares) { p.fBind = enRaiz(p.f, fuente); p.dBind = enRaiz(p.d, destino); p.padreBind = enRaiz(p.d.parent, destino); }
  // las poses de reposo no son iguales (la muestra en T, Pedro con los brazos bajos): cada hueso se endereza primero
  for (const p of pares) {
    const hijo = pares.find((c) => c !== p && c.d.parent && (c.d.parent === p.d || c.d.parent.parent === p.d));
    if (hijo) p.corr = new T.Quaternion().setFromUnitVectors(enRaizPos(hijo.d, destino).sub(enRaizPos(p.d, destino)).normalize(), enRaizPos(hijo.f, fuente).sub(enRaizPos(p.f, fuente)).normalize());
  }
  for (const p of pares) if (!p.corr) p.corr = pares.find((c) => c.d === p.d.parent || c.d === p.d.parent?.parent)?.corr?.clone() || new T.Quaternion();
  for (const p of pares) p.dBindT = p.corr.clone().multiply(p.dBind);
  const mixer = new T.AnimationMixer(fuente), tmp = new T.Quaternion(), mundo = new Map();
  const pasar = (clip) => {
    const n = Math.max(2, Math.round(clip.duration * 30) + 1), tiempos = new Float32Array(n);
    const valores = pares.map(() => new Float32Array(n * 4));
    mixer.stopAllAction(); const accion = mixer.clipAction(clip); accion.play();
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * clip.duration; tiempos[i] = t;
      mixer.setTime(t); fuente.updateMatrixWorld(true);
      mundo.clear();
      pares.forEach((p, k) => {
        const delta = enRaiz(p.f, fuente, new T.Quaternion()).multiply(tmp.copy(p.fBind).invert());
        const qD = delta.multiply(p.dBindT);
        mundo.set(p.d, qD.clone());
        const local = tmp.copy(mundo.get(p.d.parent) || p.padreBind).invert().multiply(qD);
        valores[k].set([local.x, local.y, local.z, local.w], i * 4);
      });
    }
    accion.stop(); mixer.uncacheAction(clip);
    return new T.AnimationClip(clip.name, clip.duration, pares.map((p, k) => new T.QuaternionKeyframeTrack(`${p.d.name}.quaternion`, tiempos, valores[k])));
  };
  // se pasan recién cuando se piden (cada una tarda unos milisegundos)
  const out = {};
  for (const [nombre, clip] of Object.entries(clipsMuestra)) {
    let hecho = null;
    Object.defineProperty(out, nombre, { enumerable: true, get: () => (hecho ||= pasar(clip)) });
  }
  return out;
}
