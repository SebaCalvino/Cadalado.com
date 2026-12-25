// Personajes con modelo propio hecho en Meshy: GLB con esqueleto Mixamo y sus animaciones.
// Devuelve la misma interfaz que crearPersona (grupo, cabeza, manos, animar, decir, dispose, listo),
// así los juegos no notan la diferencia. Las animaciones usan nombres de huesos de Mixamo, así que
// las de un personaje sirven para cualquier otro modelo con el mismo esqueleto.
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.js';
import { clone as clonarEsqueleto } from './vendor/SkeletonUtils.js';
import { travieso, voltereta } from './gestos.js';

const ALTO = 1.85; // misma altura que el resto del elenco
const cache = new Map();
let qMuslo = null, qRodilla = null; // giros para sentarse (sobre la pose de los huesos)

// Biblioteca común: las animaciones de cada modelo de Meshy sirven para todos (mismo esqueleto Mixamo).
const BIBLIOTECA = ['anim-julo', 'anim-angeles', 'anim-glinsky', 'anim-faur', 'anim-volcho', 'anim-mati', 'anim-olcho', 'anim-dobro', 'anim-sandra', 'anim-franba', 'anim-elidiprimio', 'anim-marti', 'anim-teo', 'anim-maica', 'anim-ferchus', 'anim-dorin'];
let biblioteca = null;
function cargarBiblioteca() {
  biblioteca ??= Promise.all(BIBLIOTECA.map((n) => cargar(new URL(`./modelos/${n}.glb`, import.meta.url).href).catch(() => ({ animations: [] }))))
    .then((gs) => { const m = new Map(); for (const g of gs) for (const a of g.animations) if (!m.has(a.name)) m.set(a.name, a); return m; });
  return biblioteca;
}

// Qué animación usa cada estado de los juegos (con alternativas por si falta alguna).
// Cada personaje puede elegir las suyas con look.clips = { estado: 'Nombre' }.
const CLIPS = {
  quieto: ['Short_Breathe_and_Look_Around', 'Long_Breathe_and_Look_Around', 'Idle'],
  habla: ['Talk_with_Hands_Open', 'Talk_with_Left_Hand_Raised', 'Stand_Talking_Angry', 'Talk_Passionately'],
  saluda: ['Waving', 'Wave', 'Talk_with_Left_Hand_Raised', 'Talk_with_Hands_Open'],
  voltereta: ['Run_and_Jump', 'Run_and_Leap', 'Hop_with_Arms_Raised'],
  camina: ['Walking'],
  corre: ['RunFast', 'Running'], // la corrida de Julo
  corre2: ['run_fast_2', 'Run_03', 'Run_02', 'run_fast_5'],
  trota: ['Running'],
  atras: ['Walk_Backward', 'Walk_Backward_inplace'],
  salto: ['Jump_Over_Obstacle_2', 'Jump_Over_Obstacle', 'Run_and_Jump', 'Run_and_Leap'],
  festeja: ['Hop_with_Arms_Raised', 'All_Night_Dance', 'Clapping_Run', 'Cheer_with_Both_Hands'],
  baila: ['Hip_Hop_Dance_4', 'Hip_Hop_Dance_1', 'Breakdance_1990', 'All_Night_Dance', 'Cardio_Dance', 'FunnyDancing_02', 'ymca_dance', 'Shake_It_Off_Dance', 'Denim_Pop_Dance', 'Step_Hip_Hop_Dance', 'FunnyDancing_03', 'Boom_Dance', 'Hip_Hop_Dance_3', 'Ferchus_Breakdance'],
  tiktok: ['Hip_Hop_Dance_3', 'Hip_Hop_Dance_4', 'Boom_Dance'], // baila y se graba con el celular en la mano (pose de selfie, abajo)
  musculos: ['Show_Both_Arm_Muscles'],
  pavoneo: ['Proud_Strut'],
  flexiones: ['push_up', 'situps'],
  abdominales: ['situps'],
  vertical: ['One_Arm_Handstand'],
  parkour: ['Parkour_Vault_with_Roll', 'Run_Jump_and_Roll', 'Unarmed_Vault', 'Parkour_Vault_2', 'Handstand_Flip', 'Jump_Down_from_Wall'],
  mortal: ['Backflip_and_Hooks', 'Handstand_Flip', 'Run_Jump_and_Roll'],
  muerto: ['Shot_and_Blown_Back', 'dying_backwards', 'Shot_and_Fall_Backward', 'Shot_and_Fall_Forward'],
  golpe: ['Shot_and_Blown_Back'],
  pina: ['Punch_Combo', 'Punch_Combo_1', 'Left_Hook_from_Guard', 'Jumping_Punch', 'Punch_Combo_5', 'Right_Hand_Sword_Slash', 'Elbow_Strike', 'Counterstrike', 'Punch_Combo_4'],
  patada: ['Boxing_Guard_Right_Straight_Kick', 'Large_step_then_high_kick', 'Rising_Flying_Kick', 'Spartan_Kick', 'Step_Step_Turn_Kick', 'Sweeping_Kick', 'Step_in_High_Kick', 'Sweep_Kick', 'Roundhouse_Kick'],
  duerme: ['Wake_Up_and_Look_Up'], // su primer cuadro es acostado: dormido se queda ahí
  despierta: ['Wake_Up_and_Look_Up'],
  dispara: ['Run_and_Shoot', 'Rifle_Charge_inplace'],
  apunta: ['Run_and_Shoot', 'Rifle_Charge_inplace'],
  recarga: ['Standing_Reload', 'Kneeling_Reload', 'Running_Reload', 'Running_Reload_inplace'],
  granada: ['Crouch_Pull_and_Throw'],
  armaCamina: ['Rifle_Charge_inplace', 'Walking'],
  armaCorre: ['Rifle_Charge_inplace', 'Rifle_Charge', 'Run_and_Shoot', 'RunFast'], // corre con el arma en las manos (no flotando)
  armaAtras: ['Walk_Backward_with_Gun_inplace', 'Walk_Backward_While_Shooting', 'Walk_Backward'],
  armaLado: ['Walk_Left_with_Gun_inplace'],
  agachadoLado: ['Crouch_Walk_Left_with_Gun_inplace'],
  salto2: ['Vault_with_Rifle', 'Unarmed_Vault'],
};
// En estos estados se elige al azar entre todas las animaciones que haya (cada baile es distinto).
const VARIADOS = new Set(['baila', 'pina', 'patada', 'habla', 'muerto', 'parkour', 'salto']);
export const SENTADO = { muslo: -Math.PI / 2, rodilla: Math.PI / 2 };
const UNA_VEZ = new Set(['muerto', 'golpe', 'pina', 'patada', 'granada', 'recarga', 'salto', 'voltereta', 'parkour', 'mortal', 'despierta']);
const QUEDA = new Set(['muerto']); // se queda en el último cuadro
const alias = { idle: 'quieto', caminar: 'camina', correr: 'corre', morir: 'muerto', muerte: 'muerto', celebrar: 'festeja', disparar: 'dispara', recargar: 'recarga', curar: 'recarga', cura: 'recarga', cae: 'golpe', buceo: 'parkour' };

// Esteban tiene su propio esqueleto (Principal → Peito → Cabeca, Braco.L/R, Perna.L/R): sus animaciones
// se arman acá girando esos huesos sobre su pose de reposo (los brazos y las piernas se balancean en su eje X,
// como en la corrida que trae el modelo). Devuelve clips con nombre 'Esteban…' (ver look.clips en npcs.js).
function clipsEsteban(THREE, raiz) {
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
  const EJE = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  const q = new THREE.Quaternion();
  // giros: { hueso: (k, t) => [[eje, ángulo], …] } (k va de 0 a 1 en la duración), muestreados a 30 cuadros por segundo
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
      pistas.push(new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, tiempos, valores));
    }
    // saltitos: la raíz sube y baja
    if (pos && huesos.raiz) {
      const p0 = huesos.raiz.position.clone(), valores = [];
      for (const t of tiempos) { const d = pos(t / dur, t); valores.push(p0.x, p0.y + d, p0.z); }
      pistas.push(new THREE.VectorKeyframeTrack(`${huesos.raiz.name}.position`, tiempos, valores));
    }
    return new THREE.AnimationClip(nombre, dur, pistas);
  };
  const S = (k, f = 1) => Math.sin(k * Math.PI * 2 * f);
  const quieto = { brazoI: (k) => [['x', S(k) * .05]], brazoD: (k) => [['x', -S(k) * .05]], piernaI: () => [], piernaD: () => [] };
  const arco = (k) => Math.sin(k * Math.PI);
  const cae = (k) => Math.min(1, k * 1.6);
  return [
    armar('EstebanQuieto', 3, { ...quieto, cabeza: (k) => [['y', S(k) * .25], ['x', S(k, 2) * .04]], torso: (k) => [['x', S(k, 2) * .015]] }),
    armar('EstebanCamina', 1.1, { brazoI: (k) => [['x', S(k) * .55]], brazoD: (k) => [['x', -S(k) * .55]], piernaI: (k) => [['x', -S(k) * .5]], piernaD: (k) => [['x', S(k) * .5]], cabeza: () => [] }),
    armar('EstebanHabla', 2.4, { ...quieto, brazoD: (k) => [['x', .7 + S(k, 2) * .25]], cabeza: (k) => [['x', S(k, 3) * .1], ['y', S(k) * .15]] }),
    armar('EstebanSaluda', 1.6, { ...quieto, brazoD: (k) => [['z', 2.7 + S(k, 3) * .3]], cabeza: (k) => [['z', S(k) * .1]] }),
    armar('EstebanFesteja', 1.2, { brazoI: (k) => [['z', -2.6 - S(k, 2) * .3]], brazoD: (k) => [['z', 2.6 + S(k, 2) * .3]], cabeza: (k) => [['x', -.15 + S(k, 2) * .1]], piernaI: () => [], piernaD: () => [] }, { pos: (k) => Math.abs(S(k, 2)) * .5 }),
    armar('EstebanBaila', 2, { brazoI: (k) => [['x', S(k, 2) * 1.3]], brazoD: (k) => [['x', -S(k, 2) * 1.3]], piernaI: (k) => [['x', Math.max(0, S(k, 2)) * -.6]], piernaD: (k) => [['x', Math.max(0, -S(k, 2)) * -.6]], cabeza: (k) => [['z', S(k, 2) * .25], ['y', S(k) * .3]], torso: (k) => [['y', S(k) * .25]] }, { pos: (k) => Math.abs(S(k, 2)) * .25 }),
    armar('EstebanSalta', .8, { brazoI: (k) => [['z', -arco(k) * 2.2]], brazoD: (k) => [['z', arco(k) * 2.2]], piernaI: (k) => [['x', -arco(k) * .5]], piernaD: (k) => [['x', -arco(k) * .5]], cabeza: () => [] }, { pos: (k) => arco(k) * 1.6 }),
    armar('EstebanPina', .5, { ...quieto, brazoD: (k) => [['x', arco(k) * 1.6]], torso: (k) => [['y', -arco(k) * .35]] }),
    armar('EstebanPatada', .6, { ...quieto, piernaD: (k) => [['x', arco(k) * 1.3]], brazoI: (k) => [['x', arco(k) * .6]] }),
    armar('EstebanGolpe', .5, { ...quieto, torso: (k) => [['x', arco(k) * .35]], cabeza: (k) => [['x', arco(k) * .3]] }),
    armar('EstebanCae', 1, { raiz: (k) => [['x', cae(k) * 1.5]], brazoI: (k) => [['z', -cae(k) * 1.2]], brazoD: (k) => [['z', cae(k) * 1.2]] }),
    // para Cada Lado Kombat y La Canchita: guardia con gancho de izquierda, agacharse, mareado, levantarse y cabezazo
    armar('EstebanGancho', .9, { brazoD: () => [['x', 1.1]], brazoI: (k) => [['x', 1.1 + (k > .15 && k < .7 ? Math.sin(((k - .15) / .55) * Math.PI) * .6 : 0)], ['z', k > .15 && k < .7 ? -Math.sin(((k - .15) / .55) * Math.PI) * .5 : 0]], torso: (k) => [['y', k > .15 && k < .7 ? Math.sin(((k - .15) / .55) * Math.PI) * .3 : 0]], piernaI: () => [['x', .15]], piernaD: () => [['x', -.15]] }),
    armar('EstebanAgacha', 1, { brazoI: () => [['x', 1.0]], brazoD: () => [['x', 1.0]], torso: () => [['x', .35]], piernaI: () => [['x', .6]], piernaD: () => [['x', -.2]] }, { pos: () => -1.1 }),
    armar('EstebanMareado', 2.4, { brazoI: (k) => [['z', -.3 - S(k) * .2]], brazoD: (k) => [['z', .3 + S(k) * .2]], cabeza: (k) => [['z', S(k, 2) * .35], ['x', .15]], torso: (k) => [['z', S(k) * .12]], piernaI: () => [], piernaD: () => [] }),
    armar('EstebanLevanta', .8, { raiz: (k) => [['x', (1 - k) * 1.5]], brazoI: (k) => [['z', -(1 - k) * 1.2]], brazoD: (k) => [['z', (1 - k) * 1.2]] }),
    armar('EstebanCabezazo', .5, { ...quieto, torso: (k) => [['x', arco(k) * .7]], cabeza: (k) => [['x', arco(k) * .3]] }),
  ];
}
// Esteban no tiene las animaciones de Mixamo que piden los juegos: cada nombre se traduce a la suya.
const ALIAS_ESTEBAN = [
  [/Left_Hook_from_Guard/, 'EstebanGancho'],
  [/Head_Down_Charge/, 'EstebanCabezazo'],
  [/Crouch/, 'EstebanAgacha'],
  [/Wake_Up/, 'EstebanLevanta'],
  [/Headache|Unsteady|Stagger/, 'EstebanMareado'],
  [/Walk/, 'EstebanCamina'],
  [/Run|run_fast/, 'ArmatureAction'],
  [/Kick/, 'EstebanPatada'],
  [/Punch|Hook|Elbow|Slash|Strike|Counter/, 'EstebanPina'],
  [/Jump|Leap|Flip|Vault|Roll/, 'EstebanSalta'],
  [/Blown_Back/, 'EstebanGolpe'],
  [/Shot|Knock|dying|Fall/, 'EstebanCae'],
  [/Dance|Breakdance/, 'EstebanBaila'],
  [/Cheer|Hop|Muscle|Clap|Strut/, 'EstebanFesteja'],
  [/Talk/, 'EstebanHabla'],
  [/Wav/, 'EstebanSaluda'],
  [/Idle|Breathe/, 'EstebanQuieto'],
];
// El Guardián del labo trae sus propias animaciones (de piezas, sin esqueleto): cada pedido se traduce a una de esas.
const ALIAS_GUARDIAN = [
  [/Walk|Run|run_fast|Strut|Charge/, 'wardenwalk.new'],
  [/Kick|Elbow|Slash|Head_Down/, 'wardenmeleeattack.new'],
  [/Punch|Hook|Strike|Counter|Blown_Back/, 'wardenattack.new'],
  [/Shoot|Rifle|Throw|Reload/, 'wardensonicboom.new'],
  [/Shot|Knock|dying|Fall/, 'wardendespawn.new'],
  [/Wake_Up|Jump|Leap|Flip|Vault|Roll/, 'wardenspawn.new'],
  [/Dance|Breakdance/, 'wardenhopak.new'],
  [/Cheer|Hop|Muscle|Clap|Talk/, 'wardenscream.new'],
  [/Idle|Breathe|Wav|Headache|Unsteady|Stagger|Crouch/, 'wardensniff.new'],
];
const ALIAS = { esteban: ALIAS_ESTEBAN, guardian: ALIAS_GUARDIAN };
const aliasDe = (modelo, nombre) => ALIAS[modelo]?.find(([re]) => re.test(String(nombre)))?.[1] || null;
const aliasEsteban = (nombre) => aliasDe('esteban', nombre);

// ---------------------------------------------------------------- animaciones de Mixamo en otros esqueletos
// Pedro Grinfeld tiene un esqueleto "AdvancedSkeleton" (Root_M, Chest_M, Shoulder_R…). Las animaciones de la
// biblioteca (Mixamo) se le pasan cuando un juego las pide: se reproducen en un esqueleto de Mixamo de muestra y,
// cuadro por cuadro, cada hueso copia cuánto giró desde su pose de reposo (en el espacio del personaje), así no
// importa que los huesos de los dos esqueletos estén orientados distinto. Queda guardado por modelo.
const MAPA_ADVANCED = {
  Hips: 'Root_M', Spine: 'Spine1_M', Spine2: 'Chest_M', Neck: 'Neck_M', Head: 'Head_M',
  LeftShoulder: 'Scapula_L', LeftArm: 'Shoulder_L', LeftForeArm: 'Elbow_L', LeftHand: 'Wrist_L',
  RightShoulder: 'Scapula_R', RightArm: 'Shoulder_R', RightForeArm: 'Elbow_R', RightHand: 'Wrist_R',
  LeftUpLeg: 'Hip_L', LeftLeg: 'Knee_L', LeftFoot: 'Ankle_L', LeftToeBase: 'Toes_L',
  RightUpLeg: 'Hip_R', RightLeg: 'Knee_R', RightFoot: 'Ankle_R', RightToeBase: 'Toes_R',
};
// Los modelos navideños de Meshy (Ferchus y Elidiprimio) traen esqueleto de Mixamo, pero con los huesos
// orientados distinto que los de la biblioteca: copiar los giros tal cual les doblaba los pies y les torcía los
// brazos. Se pasan con el mismo método, tomando de muestra el modelo original del personaje.
const MAPA_MIXAMO = Object.fromEntries(['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'].map((n) => [n, n]));
const retargets = new Map(); // modelo → Map(nombre de clip → clip pasado)
let esqueletoMuestra = null;
function cargarMuestra() {
  esqueletoMuestra ??= cargar(new URL('./modelos/teo.glb', import.meta.url).href);
  return esqueletoMuestra;
}
function crearRetarget(THREE, modelo, destinoRaiz, muestraEscena, mapa = MAPA_ADVANCED) {
  const fuente = clonarEsqueleto(muestraEscena);
  const huesosF = {}, huesosD = {};
  fuente.traverse((o) => { if (o.isBone) huesosF[o.name.replace(/^mixamorig:?/, '')] = o; });
  destinoRaiz.traverse((o) => {
    if (!o.isBone) return;
    const nombre = o.name.replace(/^mixamorig:?/, '');
    const base = Object.values(mapa).find((n) => nombre === n || o.name.startsWith(n + '_') || o.name === n);
    if (base && !huesosD[base]) huesosD[base] = o;
  });
  const pares = Object.entries(mapa).filter(([f, d]) => huesosF[f] && huesosD[d]).map(([f, d]) => ({ f: huesosF[f], d: huesosD[d] }));
  // orden: padres antes que hijos (por profundidad en el árbol del destino)
  const prof = (o) => { let n = 0; for (let p = o.parent; p; p = p.parent) n++; return n; };
  pares.sort((a, b) => prof(a.d) - prof(b.d));
  // poses de reposo, en el espacio de cada personaje (relativo a su raíz)
  const enRaiz = (o, raiz, q = new THREE.Quaternion()) => { raiz.updateMatrixWorld(true); const inv = raiz.getWorldQuaternion(new THREE.Quaternion()).invert(); return q.copy(inv.multiply(o.getWorldQuaternion(new THREE.Quaternion()))); };
  for (const p of pares) { p.fBind = enRaiz(p.f, fuente); p.dBind = enRaiz(p.d, destinoRaiz); p.dLocalBind = p.d.quaternion.clone(); p.padreBind = enRaiz(p.d.parent, destinoRaiz); }
  // Las poses de reposo no son iguales (la muestra está en T y Pedro con los brazos bajos): antes de copiar
  // los giros, cada hueso del destino se "endereza" para apuntar hacia donde apunta el de la muestra.
  // Si no, a los brazos se les sumaba la bajada dos veces y quedaban cruzados adelante.
  const enRaizPos = (o, raiz) => { const inv = raiz.matrixWorld.clone().invert(); return o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); };
  fuente.updateMatrixWorld(true); destinoRaiz.updateMatrixWorld(true);
  for (const p of pares) {
    const hijo = pares.find((c) => c !== p && c.d.parent && (c.d.parent === p.d || c.d.parent.parent === p.d));
    if (hijo) {
      const dirF = enRaizPos(hijo.f, fuente).sub(enRaizPos(p.f, fuente)).normalize();
      const dirD = enRaizPos(hijo.d, destinoRaiz).sub(enRaizPos(p.d, destinoRaiz)).normalize();
      p.corr = new THREE.Quaternion().setFromUnitVectors(dirD, dirF);
    }
  }
  // los que no tienen hijo (manos, cabeza, puntas de pie) siguen la corrección de su padre
  for (const p of pares) if (!p.corr) p.corr = pares.find((c) => c.d === p.d.parent || c.d === p.d.parent?.parent)?.corr?.clone() || new THREE.Quaternion();
  for (const p of pares) p.dBindT = p.corr.clone().multiply(p.dBind);
  const caderaF = huesosF.Hips, caderaD = huesosD[mapa.Hips];
  const yF = caderaF ? caderaF.getWorldPosition(new THREE.Vector3()).y - fuente.getWorldPosition(new THREE.Vector3()).y : 1;
  const yD = caderaD ? caderaD.getWorldPosition(new THREE.Vector3()).y - destinoRaiz.getWorldPosition(new THREE.Vector3()).y : 1;
  const posF0 = caderaF?.position.clone(), posD0 = caderaD?.position.clone();
  const mixer = new THREE.AnimationMixer(fuente);
  const tmp = new THREE.Quaternion(), mundo = new Map();
  const cacheModelo = retargets.get(modelo) || new Map(); retargets.set(modelo, cacheModelo);
  return (clip) => {
    if (cacheModelo.has(clip.name)) return cacheModelo.get(clip.name);
    const fps = 30, n = Math.max(2, Math.round(clip.duration * fps) + 1), tiempos = new Float32Array(n);
    const valores = pares.map(() => new Float32Array(n * 4)), caderaPos = new Float32Array(n * 3);
    mixer.stopAllAction(); const accion = mixer.clipAction(clip); accion.play();
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * clip.duration; tiempos[i] = t;
      mixer.setTime(t); fuente.updateMatrixWorld(true);
      mundo.clear();
      pares.forEach((p, k) => {
        // cuánto giró el hueso de muestra desde su reposo, aplicado al reposo del hueso destino
        const qF = enRaiz(p.f, fuente, new THREE.Quaternion());
        const delta = qF.multiply(tmp.copy(p.fBind).invert());
        const qD = delta.multiply(p.dBindT);
        mundo.set(p.d, qD.clone());
        // local = (mundo del padre)⁻¹ · mundo propio; si el padre no se mueve, se usa su reposo
        const padre = mundo.get(p.d.parent) || p.padreBind;
        const local = tmp.copy(padre).invert().multiply(qD);
        valores[k].set([local.x, local.y, local.z, local.w], i * 4);
      });
      // la cadera sube y baja como en la muestra (escalada a la altura de este personaje)
      if (caderaF && caderaD) {
        // altura de la cadera relativa a la raíz de cada personaje: el cambio de la muestra, escalado a este
        const yFt = caderaF.getWorldPosition(new THREE.Vector3()).y - fuente.getWorldPosition(new THREE.Vector3()).y;
        const dyRaiz = (yFt - yF) * (yD / Math.max(.01, yF));
        const escPadre = caderaD.parent.getWorldScale(new THREE.Vector3()).y; // dyRaiz está en unidades del mundo del destino
        caderaPos.set([posD0.x, posD0.y + dyRaiz / Math.max(1e-6, escPadre), posD0.z], i * 3);
      }
    }
    accion.stop(); mixer.uncacheAction(clip);
    const pistas = pares.map((p, k) => new THREE.QuaternionKeyframeTrack(`${p.d.name}.quaternion`, tiempos, valores[k]));
    // (la altura de la cadera no se copia: con proporciones distintas hundía al personaje en el piso)
    const nuevo = new THREE.AnimationClip(clip.name, clip.duration, pistas);
    cacheModelo.set(clip.name, nuevo);
    return nuevo;
  };
}
// Un Map que trae las animaciones de la biblioteca recién cuando se piden (y pasadas al esqueleto del personaje)
function bibliotecaPasada(lib, propias, pasar) {
  return {
    has: (n) => propias.has(n) || lib.has(n),
    get(n) { if (propias.has(n)) return propias.get(n); const c = lib.get(n); return c ? pasar(c) : undefined; },
    set: (n, c) => propias.set(n, c),
  };
}

// Cada cuadro de una pista tiene que traer sus valores completos (4 por giro, 3 por posición o escala).
export function pistaSana(t) {
  const n = t.times?.length || 0, v = t.values?.length || 0;
  if (!n) return false;
  const tam = t.ValueTypeName === 'quaternion' ? 4 : t.ValueTypeName === 'vector' ? 3 : 0;
  return tam ? v === n * tam : v % n === 0;
}

function cargar(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((ok, mal) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(url, (g) => {
      // Esteban: su corrida empuja el cuerpo hacia adelante (el juego ya lo mueve): queda en el lugar
      for (const clip of g.animations) clip.tracks = clip.tracks.filter((t) => !/^Principal[^.]*\.position$/.test(t.name));
      // Una pista con más (o menos) valores que tiempos deja a three.js en un bucle infinito al animarla y
      // se cuelga la pestaña (le pasó a un personaje al caminar en La Canchita). Esas pistas no se usan.
      for (const clip of g.animations) clip.tracks = clip.tracks.filter((t) => {
        const ok = pistaSana(t);
        if (!ok) console.warn(`[modelo3d] pista rota en ${url.replace(/.*\//, '')} (${clip.name}): ${t.name}`);
        return ok;
      });
      // Animaciones "en el lugar": la cadera no se desplaza (el juego mueve al personaje).
      for (const clip of g.animations) for (const t of clip.tracks) {
        if (!/Hips\.position$/.test(t.name)) continue;
        const v = t.values, x0 = v[0], z0 = v[2];
        for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
      }
      ok(g);
    }, undefined, mal)));
  }
  return cache.get(url);
}

export function crearPersonaModelo(THREE, look, opciones = {}, { sprite, liberarSprite }) {
  const { nombre = '', colorNombre = '#ffffff', sombras = true, tamCartel = 0.65, tamGlobo = 0.5 } = opciones;
  qMuslo ??= new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), SENTADO.muslo);
  qRodilla ??= new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), SENTADO.rodilla);
  const url = new URL(`./modelos/${look.modelo}.glb`, import.meta.url).href;
  const grupo = new THREE.Group();
  const cuerpo = new THREE.Group(); cuerpo.rotation.y = Math.PI; // los modelos miran a +Z; el contrato es -Z
  grupo.add(cuerpo);
  // puntos de enganche que los juegos usan desde el principio (se pegan a los huesos al cargar)
  const cabeza = new THREE.Group(), manoI = new THREE.Group(), manoD = new THREE.Group();
  cabeza.position.y = 1.55; manoI.position.set(-.3, .9, 0); manoD.position.set(.3, .9, 0);
  grupo.add(cabeza, manoI, manoD);
  const celular = new THREE.Group();
  {
    const cuerpoCel = new THREE.Mesh(new THREE.BoxGeometry(.11, .21, .016), new THREE.MeshStandardMaterial({ color: '#16161a', roughness: .35, metalness: .4 }));
    const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(.096, .19), new THREE.MeshBasicMaterial({ color: '#ff3b8b' }));
    pantalla.position.z = .0085;
    const luz = new THREE.Mesh(new THREE.CircleGeometry(.007, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    luz.position.set(.034, .085, -.0085); luz.rotation.y = Math.PI;
    cuerpoCel.add(pantalla, luz);
    celular.add(cuerpoCel); celular.visible = false; celular.userData.pantalla = pantalla;
  }
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(.4, 24), new THREE.MeshBasicMaterial({ color: '#17191e', transparent: true, opacity: .17, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = .008; grupo.add(sombra);
  // brillo dorado (Mati, el easter egg)
  let aura = null;
  if (look.dorado) {
    aura = new THREE.Group(); grupo.add(aura);
    const m = new THREE.MeshStandardMaterial({ color: '#ffda5b', emissive: '#c38b20', emissiveIntensity: .7 });
    for (let i = 0; i < 12; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.035), m); o.userData.a = (i * Math.PI) / 6; aura.add(o); }
  }
  const cartel = nombre ? sprite(THREE, nombre, colorNombre, 'rgba(20,20,19,.76)', tamCartel) : null;
  if (cartel) { cartel.position.y = 2.13; grupo.add(cartel); }

  let mixer = null, acciones = {}, actual = null, estadoActual = '', huesos = {}, alturaCadera = .95;
  const subclips = new Map();
  const brazos = {};
  let liberado = false;
  let todas = new Map(); // todas las animaciones (propias y de la biblioteca), por nombre
  let globo = null, globoHasta = 0, hablaHasta = 0, reloj = 0, transcurrido = 0, zzz = false;
  const trav = travieso(look);
  const navideño = look.modelo.endsWith('-navidad');
  const muestraUrl = navideño ? new URL(`./modelos/${look.modelo.replace(/-navidad$/, '')}.glb`, import.meta.url).href : null;
  const listo = Promise.all([cargar(url), cargarBiblioteca(), look.retarget ? cargarMuestra() : navideño ? cargar(muestraUrl).catch(() => cargarMuestra()) : null]).then(([g, lib, muestra]) => {
    if (liberado) return;
    const m = clonarEsqueleto(g.scene);
    if (look.girar) m.rotation.y = look.girar; // modelos que vienen mirando para atrás (el Warden)
    const caja = new THREE.Box3().setFromObject(m);
    // modelos cuyo archivo trae la malla en otra escala que el esqueleto (Esteban): se mide como se ve armado
    if (look.medirPose) {
      m.updateMatrixWorld(true);
      const posada = new THREE.Box3();
      m.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingBox(); posada.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
      if (!posada.isEmpty()) caja.copy(posada);
    }
    const k = ALTO / Math.max(.5, caja.max.y - caja.min.y);
    m.scale.setScalar(k);
    m.traverse((o) => {
      if (o.isMesh) { o.castShadow = sombras; o.frustumCulled = false; }
      // el disco de sombra que trae el modelo de Esteban (ya ponemos la nuestra)
      if (o.isMesh && !o.isSkinnedMesh && look.modelo === 'esteban') o.visible = false;
      if (o.isBone) huesos[o.name.replace(/^mixamorig:?/, '')] = o; // el cargador le saca los ':' al nombre
    });
    // esqueleto AdvancedSkeleton (Pedro): los enganches de cabeza y manos van a sus huesos equivalentes
    if (look.retarget) m.traverse((o) => { if (!o.isBone) return; if (/^Head_M/.test(o.name)) huesos.Head ??= o; if (/^Wrist_L/.test(o.name)) huesos.LeftHand ??= o; if (/^Wrist_R/.test(o.name)) huesos.RightHand ??= o; if (/^Root_M/.test(o.name)) huesos.Hips ??= o; });
    cuerpo.add(m);
    mixer = new THREE.AnimationMixer(m);
    // Esteban y el Guardián no usan la biblioteca (no tienen esqueleto de Mixamo): solo lo suyo (y los alias).
    // Pedro sí, pasada a su esqueleto cuando se pide (look.retarget).
    const sinBiblioteca = look.modelo === 'esteban' || look.modelo === 'guardian';
    if (look.retarget && muestra) {
      m.updateMatrixWorld(true);
      todas = bibliotecaPasada(lib, new Map(), crearRetarget(THREE, look.modelo, m, muestra.scene));
    } else if (navideño && muestra) {
      m.updateMatrixWorld(true);
      todas = bibliotecaPasada(lib, new Map(), crearRetarget(THREE, look.modelo, m, muestra.scene, MAPA_MIXAMO));
    } else todas = new Map(sinBiblioteca ? [] : lib);
    for (const a of g.animations) todas.set(a.name, a); // las propias primero
    if (look.modelo === 'esteban') for (const c of clipsEsteban(THREE, m)) todas.set(c.name, c);
    for (const [estado, lista] of Object.entries(CLIPS)) {
      // la animación propia del personaje (look.clips) va primero; en los variados entran todas
      // (puede ser una lista: el personaje alterna entre sus propias animaciones, como los bailes de Ferchus)
      const propia = look.clips?.[estado];
      const propias = Array.isArray(propia) ? propia.filter((n) => todas.has(n)) : propia ? [propia] : [];
      const nombres = propias.length ? [...propias, ...lista.filter((n) => !propias.includes(n))] : lista;
      const clips = nombres.map((n) => todas.get(n)).filter(Boolean);
      if (!clips.length) continue;
      const usar = propias.length > 1 ? clips.slice(0, propias.length) : VARIADOS.has(estado) && !propias.length ? clips : [clips[0]];
      acciones[estado] = usar.map((clip) => {
        const a = mixer.clipAction(clip);
        if (UNA_VEZ.has(estado)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
        return a;
      });
    }
    // enganches pegados a los huesos reales
    m.updateMatrixWorld(true);
    // los enganches compensan la escala real del hueso (la del modelo y la del esqueleto)
    const escalaDe = (h) => 1 / h.getWorldScale(new THREE.Vector3()).x;
    if (huesos.Head) { cabeza.position.set(0, 0, 0); huesos.Head.add(cabeza); cabeza.scale.setScalar(escalaDe(huesos.Head)); }
    // kipá (Faur): sobre la coronilla, un poco hacia atrás, pegada al hueso de arriba de la cabeza
    const tope = huesos.HeadTop_End || huesos.Head;
    if (look.kipa && tope) {
      const kp = new THREE.Group(); tope.add(kp); kp.scale.setScalar(escalaDe(tope));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 6, 0, Math.PI * 2, 0, Math.PI * .28), new THREE.MeshStandardMaterial({ color: look.kipa, roughness: .8 }));
      cap.position.set(0, -.1, -.05); cap.rotation.x = -.4; kp.add(cap);
    }
    // en los huesos de Mixamo la mano apunta hacia los dedos (+Y): el enganche se gira para que -Z siga los dedos
    if (huesos.LeftHand) { manoI.position.set(0, 0, 0); manoI.rotation.set(Math.PI / 2, 0, 0); huesos.LeftHand.add(manoI); manoI.scale.setScalar(escalaDe(huesos.LeftHand)); }
    if (huesos.RightHand) { manoD.position.set(0, 0, 0); manoD.rotation.set(Math.PI / 2, 0, 0); huesos.RightHand.add(manoD); manoD.scale.setScalar(escalaDe(huesos.RightHand)); }

    for (const [lado, prefijo, sufijo] of [['izquierda', 'Left', 'L'], ['derecha', 'Right', 'R']]) {
      const hombro = huesos[prefijo + 'Arm'] || Object.values(huesos).find((h) => h.name.startsWith('Shoulder_' + sufijo + '_'));
      const codo = huesos[prefijo + 'ForeArm'] || Object.values(huesos).find((h) => h.name.startsWith('Elbow_' + sufijo + '_'));
      const mano = huesos[prefijo + 'Hand'];
      if (hombro && codo && mano) brazos[lado] = { hombro, codo, mano, dedo: huesos[prefijo + 'HandMiddle1'] || huesos[prefijo + 'HandIndex1'] };
    }

    // Dos personajes tienen brazos rígidos. El punto de agarre acompaña el
    // segmento que realmente mueve su geometría, en vez de quedar fijo al torso.
    if (look.modelo === 'esteban' || look.modelo === 'guardian') {
      const esteban = look.modelo === 'esteban';
      for (const [lado, gancho, nombre] of [
        ['izquierda', manoI, esteban ? /^Braco\.?L/ : /^left_elbow_58$/],
        ['derecha', manoD, esteban ? /^Braco\.?R/ : /^right_elbow_55$/],
      ]) {
        let articulacion;
        m.traverse((o) => { if (!articulacion && nombre.test(o.name)) articulacion = o; });
        if (!articulacion) continue;
        const punto = articulacion.getWorldPosition(new THREE.Vector3());
        const abajo = new THREE.Vector3(0, -1, 0);
        abajo.transformDirection(grupo.matrixWorld).multiplyScalar((esteban ? .49 : .28) * grupo.getWorldScale(new THREE.Vector3()).y);
        articulacion.add(gancho);
        gancho.position.copy(articulacion.worldToLocal(punto.add(abajo)));
        gancho.scale.setScalar(escalaDe(articulacion));
        brazos[lado] = { hombro: articulacion, mano: gancho };
      }
    }

    if (huesos.Hips) alturaCadera = huesos.Hips.getWorldPosition(new THREE.Vector3()).y - grupo.position.y;
    poner(estadoActual || 'quieto', 0);
    mixer.update(0);
  });

  // Apunta un hueso hacia una dirección del mundo: mide hacia dónde va (del hueso a su hijo) y lo gira lo justo.
  // (no se asume ningún eje: los esqueletos de Meshy no tienen los huesos alineados igual que Mixamo)
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), ARRIBA = new THREE.Vector3(0, 1, 0);
  function apuntar(hueso, hijo, dir) {
    hueso.updateWorldMatrix(true, true);
    hueso.getWorldPosition(_v2); hijo.getWorldPosition(_v1);
    _v1.sub(_v2).normalize();
    hueso.getWorldQuaternion(_q1);
    _q2.setFromUnitVectors(_v1, dir).multiply(_q1); // rotación nueva en el mundo
    hueso.parent.getWorldQuaternion(_q1).invert();
    hueso.quaternion.copy(_q1.multiply(_q2));
    hueso.updateWorldMatrix(false, true);
  }
  const _der = new THREE.Vector3(), _ade = new THREE.Vector3(), _d = new THREE.Vector3(), _mano = new THREE.Vector3(), _cara = new THREE.Vector3();
  function selfie(t) {
    huesos.RightArm.getWorldPosition(_der); huesos.LeftArm.getWorldPosition(_v2);
    _der.sub(_v2); _der.y = 0; _der.normalize(); // hacia la derecha del personaje
    _ade.crossVectors(ARRIBA, _der).normalize(); // hacia adelante
    const vaiven = Math.sin(t * 2.2) * .12; // la mano se mueve un poco, como cuando grabás
    apuntar(huesos.RightArm, huesos.RightForeArm, _d.copy(_ade).multiplyScalar(.85).addScaledVector(_der, .3 + vaiven).addScaledVector(ARRIBA, .02).normalize());
    if (huesos.RightHand) apuntar(huesos.RightForeArm, huesos.RightHand, _d.copy(_ade).multiplyScalar(.9).addScaledVector(_der, -.12 + vaiven * .5).addScaledVector(ARRIBA, .42).normalize());
    const dedo = huesos.RightHandMiddle1 || huesos.RightHandIndex1;
    if (dedo) apuntar(huesos.RightHand, dedo, _d.copy(ARRIBA).multiplyScalar(.9).addScaledVector(_ade, .25).addScaledVector(_der, -.2).normalize());
    // el celular, en la mano y con la pantalla hacia la cara
    (huesos.RightHand || huesos.RightForeArm).getWorldPosition(_mano);
    _mano.addScaledVector(ARRIBA, .07 * grupo.scale.y);
    (huesos.Head || huesos.Neck).getWorldPosition(_cara);
    if (celular.parent !== grupo) grupo.add(celular);
    celular.position.copy(grupo.worldToLocal(_mano.clone()));
    celular.lookAt(_cara);
  }

  let estadoClip = '';
  function poner(estado, fundido = .22) {
    if (estado === 'clip') return; // suena una animación puntual (api.clip): no se pisa
    const lista = acciones[estado] || acciones.quieto;
    if (!lista) return;
    // al entrar a un estado se elige una variante; mientras dure se mantiene
    if (estado === estadoClip && actual && lista.includes(actual)) return;
    estadoClip = estado;
    const a = lista[opciones.animacionesSincronizadas ? 0 : Math.floor(Math.random() * lista.length)];
    a.timeScale = 1;
    if (estado === 'duerme') { a.time = 0; a.timeScale = 0; } // acostado, quieto (respira con el cuerpo)
    if (a === actual) return;
    a.reset().play();
    if (actual) actual.crossFadeTo(a, fundido, false);
    actual = a;
  }

  const api = {
    grupo, cabeza, altura: 2, listo,
    manos: { izquierda: manoI, derecha: manoD },
    brazos,
    expresar() {},
    // Una animación puntual por nombre (la primera de la lista que exista), estirada para durar `dur` segundos.
    // desde/hasta: qué parte del clip (0 a 1). congelar: queda quieta en `desde` (poses como agacharse).
    // Mientras suena, animar('clip', dt) solo avanza el tiempo. Devuelve false si el modelo no la tiene.
    clip(nombres, { dur = 0, desde = 0, hasta = 1, vez = true, fundido = .1, congelar = false, ida = false } = {}) {
      if (!mixer) return false;
      const lista = Array.isArray(nombres) ? nombres : [nombres];
      let c = lista.map((n) => todas.get(n)).find(Boolean);
      if (!c && ALIAS[look.modelo]) c = lista.map((n) => todas.get(aliasDe(look.modelo, n))).find(Boolean);
      if (!c) return false;
      // en bucle sobre un pedazo del clip (ida y vuelta, como respirar en guardia): se arma un sub-clip
      if (!vez && !congelar && (desde > 0 || hasta < 1)) {
        const clave = `${c.name}|${desde}|${hasta}`;
        if (!subclips.has(clave)) subclips.set(clave, THREE.AnimationUtils.subclip(c, clave, Math.floor(desde * c.duration * 30), Math.max(Math.floor(desde * c.duration * 30) + 2, Math.ceil(hasta * c.duration * 30)), 30));
        c = subclips.get(clave); desde = 0; hasta = 1;
      }
      const a = mixer.clipAction(c);
      a.reset();
      a.setLoop(vez ? THREE.LoopOnce : ida ? THREE.LoopPingPong : THREE.LoopRepeat, Infinity); a.clampWhenFinished = vez;
      a.time = desde * c.duration;
      a.timeScale = congelar ? 0 : dur ? ((hasta - desde) * c.duration) / dur : 1;
      a.play();
      if (actual && actual !== a) actual.crossFadeTo(a, fundido, false);
      actual = a; estadoClip = 'clip';
      return true;
    },
    tieneClip: (n) => todas.has(n) || (!!ALIAS[look.modelo] && todas.has(aliasDe(look.modelo, n))),
    gesto(id) { trav.pedir(id); },
    decir(texto, seg = 4.5) {
      if (globo) { grupo.remove(globo); liberarSprite(globo); }
      globo = sprite(THREE, texto, '#141413', '#ffffff', tamGlobo, true);
      globo.position.y = 2.2 + tamCartel + globo.scale.y / 2; grupo.add(globo); globoHasta = reloj + seg;
      hablaHasta = reloj + Math.min(seg, 3.5);
    },
    animar(estado = 'quieto', dt = 0) {
      if (estado && typeof estado === 'object') {
        const e = estado;
        estado = e.muerto || e.vivo === false ? 'muerto' : e.caido ? 'tirado' : e.golpe ? 'golpe'
          : e.festeja ? 'festeja' : e.recargando ? 'recarga' : e.curando ? 'cura' : e.dispara ? 'dispara'
          : e.corre && e.apunta ? 'armaCorre' : e.corre ? 'corre' : e.mueve || e.velocidad > .05 ? (e.apunta ? 'armaCamina' : 'camina') : e.apunta ? 'apunta' : 'quieto';
      }
      estado = alias[estado] || estado;
      dt = Math.max(0, Math.min(dt, .1)); reloj += dt;
      estado = trav.filtrar(estado, dt, reloj); // gestos pedidos y travesuras
      const sentado = estado === 'sentado', tirado = estado === 'tirado';
      let clip = sentado ? 'quieto' : tirado ? 'muerto' : estado === 'apose' ? null : estado;
      if (clip === 'quieto' && reloj < hablaHasta && acciones.habla) clip = 'habla';
      // dormir: acostado quieto (con Zzz) y al final se despierta
      if (estado === 'duerme') {
        if (transcurrido > 6.4 && acciones.despierta) clip = 'despierta';
        if (!zzz) { zzz = true; api.decir('Zzz… zzz…', 6.2); }
      } else zzz = false;
      if (estado !== estadoActual) {
        transcurrido = 0; estadoActual = estado;
        // algunos dicen algo cuando arrancan a bailar (Elidiprimio: "dale MXD")
        if (estado === 'baila' && look.alBailar?.length) api.decir(look.alBailar[Math.floor(Math.random() * look.alBailar.length)], 3);
        // y frases propias al arrancar otros gestos (look.alGesto = { tiktok: [...] })
        const dice = look.alGesto?.[estado];
        if (dice?.length && Math.random() < .8) api.decir(dice[Math.floor(Math.random() * dice.length)], 3);
        celular.visible = estado === 'tiktok';
      } else transcurrido += dt;
      if (mixer) {
        if (clip) { poner(clip); mixer.update(dt); }
        else { mixer.stopAllAction(); actual = null; }
        // TikTok: sobre el baile, el brazo derecho estirado adelante y arriba (selfie) con el celular mirando a la cara
        if (estado === 'tiktok' && huesos.RightArm && huesos.RightForeArm && huesos.LeftArm) selfie(reloj);
        // sentado: piernas dobladas a 90° sobre la animación de parado
        if (sentado && huesos.LeftUpLeg) {
          for (const l of ['Left', 'Right']) {
            huesos[l + 'UpLeg'].quaternion.multiply(qMuslo);
            huesos[l + 'Leg'].quaternion.multiply(qRodilla);
          }
        }
      }
      cuerpo.position.y = sentado ? .55 - alturaCadera : estado === 'duerme' ? Math.sin(reloj * 2) * .01 : 0;
      cuerpo.position.z = 0;
      if (tirado && !acciones.muerto?.length) { cuerpo.rotation.x = Math.PI / 2; cuerpo.position.y = .17; } else cuerpo.rotation.x = 0;
      if (estado === 'voltereta' && !/Roll|Flip/i.test(actual?.getClip().name || '')) voltereta(cuerpo, transcurrido / 1.05, .9, .75); // vuelta carnero encima del salto
      if (aura) aura.children.forEach((c, i) => { const a = c.userData.a + reloj; c.position.set(Math.cos(a) * .48, .3 + (i % 4) * .4 + Math.sin(reloj * 2 + i) * .09, Math.sin(a) * .48); c.rotation.y += dt; });
      if (globo && reloj > globoHasta) { grupo.remove(globo); liberarSprite(globo); globo = null; }
    },
    dispose() {
      if (liberado) return;
      liberado = true;
      // geometrías y materiales son del modelo compartido: solo se sacan los carteles y la sombra
      if (globo) liberarSprite(globo);
      if (cartel) liberarSprite(cartel);
      sombra.geometry.dispose(); sombra.material.dispose();
      mixer?.stopAllAction(); grupo.removeFromParent();
    },
  };
  return api;
}
