// Editor de videos verticales en three.js: compone tomas del juego (secuencias de cuadros) con títulos
// 3D extruidos, placas, partículas, zooms, cámara lenta, pantalla dividida y transiciones.
// Se maneja desde afuera: await window.__cargar(guion); await window.__cuadro(t) por cada cuadro.
import * as THREE from '/comun/vendor/three.module.min.js';
import { Font } from './addons/FontLoader.js';
import { TextGeometry } from './addons/TextGeometry.js';
import { RoomEnvironment } from './addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from './addons/RoundedBoxGeometry.js';
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { MeshoptDecoder } from '/comun/vendor/meshopt_decoder.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID } from '/comun/npcs.js';

const W = 1080, H = 1920, FPS = 30;
const lienzo = document.createElement('canvas');
document.body.appendChild(lienzo);
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
lienzo.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh';
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
camara.position.set(0, 0, 20);
const ALTO = 2 * 20 * Math.tan(THREE.MathUtils.degToRad(15)); // alto visible en z = 0
const ANCHO = ALTO * W / H;
const pmrem = new THREE.PMREMGenerator(renderer);
escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const sol = new THREE.DirectionalLight('#fff4e0', 2.2); sol.position.set(-3, 6, 10); escena.add(sol);
const contra = new THREE.DirectionalLight('#9fc8ff', 1.4); contra.position.set(5, -2, 6); escena.add(contra);
escena.add(new THREE.AmbientLight('#ffffff', 0.35));

const fuente = new Font(await (await fetch('./bc900.json')).json());

// ------------------------------------------------------------------ utilidades
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const atras = (x, s = 1.7) => { x = lim(x) - 1; return 1 + x * x * ((s + 1) * x + s); }; // ease-out-back
const elast = (x) => { x = lim(x); return x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1; };
const azar = (sem) => () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
const col = (c) => new THREE.Color(c);

// ------------------------------------------------------------------ tomas del juego
const cache = new Map();
const cargador = new THREE.TextureLoader();
function textura(url) {
  if (cache.has(url)) { const v = cache.get(url); cache.delete(url); cache.set(url, v); return v.p; }
  const v = {}; v.p = new Promise((ok) => cargador.load(url, (tx) => { tx.colorSpace = THREE.NoColorSpace; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; v.tx = tx; ok(tx); }, undefined, () => ok(null)));
  cache.set(url, v);
  while (cache.size > 60) { const [k, o] = cache.entries().next().value; cache.delete(k); o.tx?.dispose(); }
  return v.p;
}
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const FRAG = `
uniform sampler2D a; uniform sampler2D b; uniform float mezcla, zoom, rot, aberr, sat, luz, vig, radial, flash, opac, oscuro;
uniform vec2 centro, desp, recorte; varying vec2 vUv;
vec3 toma(vec2 uv){
  vec2 p = (uv - 0.5) * recorte;
  float c = cos(rot), s = sin(rot);
  p = vec2(c*p.x - s*p.y, s*p.x + c*p.y) / zoom + centro + desp;
  vec3 A = texture2D(a, p).rgb, B = texture2D(b, p).rgb;
  vec3 r = mix(A, B, mezcla);
  if (aberr > 0.0) { vec2 o = (p - 0.5) * aberr; r.r = mix(texture2D(a, p + o).r, texture2D(b, p + o).r, mezcla); r.b = mix(texture2D(a, p - o).b, texture2D(b, p - o).b, mezcla); }
  return r;
}
void main(){
  vec3 r = toma(vUv);
  if (radial > 0.0) { vec3 acc = r; for (int i = 1; i < 8; i++) { float k = float(i) / 8.0 * radial; acc += toma(mix(vUv, vec2(0.5), k)); } r = acc / 8.0; }
  float g = dot(r, vec3(0.299, 0.587, 0.114)); r = mix(vec3(g), r, sat) * luz;
  vec2 q = vUv - 0.5; r *= 1.0 - vig * smoothstep(0.25, 0.75, length(q * vec2(0.8, 1.1)));
  r = mix(r, vec3(1.0, 0.97, 0.9), flash); r *= 1.0 - oscuro;
  gl_FragColor = vec4(r, opac);
}`;
const negro = new THREE.DataTexture(new Uint8Array([8, 10, 24, 255]), 1, 1); negro.needsUpdate = true;
function nuevaPantalla() {
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: { a: { value: negro }, b: { value: negro }, mezcla: { value: 0 }, zoom: { value: 1 }, rot: { value: 0 }, aberr: { value: 0 }, sat: { value: 1 }, luz: { value: 1 }, vig: { value: 0.35 }, radial: { value: 0 }, flash: { value: 0 }, opac: { value: 1 }, oscuro: { value: 0 }, centro: { value: new THREE.Vector2(0.5, 0.5) }, desp: { value: new THREE.Vector2() }, recorte: { value: new THREE.Vector2(1, 1) } } });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO, ALTO), m);
  malla.renderOrder = -10; escena.add(malla); malla.visible = false;
  return malla;
}
const pantallas = [nuevaPantalla(), nuevaPantalla(), nuevaPantalla()];

// ------------------------------------------------------------------ textos 3D
const MATS = {
  blanco: () => [new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.05, emissive: '#ffffff', emissiveIntensity: 0.18 }), new THREE.MeshStandardMaterial({ color: '#c41e2e', roughness: 0.3, metalness: 0.4 })],
  oro: () => [new THREE.MeshStandardMaterial({ color: '#ffd36e', roughness: 0.2, metalness: 1, emissive: '#7a4a08', emissiveIntensity: 0.35 }), new THREE.MeshStandardMaterial({ color: '#b26a10', roughness: 0.3, metalness: 1 })],
  rojo: () => [new THREE.MeshStandardMaterial({ color: '#ff3a4a', roughness: 0.3, metalness: 0.2, emissive: '#7a0010', emissiveIntensity: 0.4 }), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.1 })],
  hielo: () => [new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: 0.1, metalness: 0.3, emissive: '#3a9ad8', emissiveIntensity: 0.35 }), new THREE.MeshStandardMaterial({ color: '#2a6fb4', roughness: 0.2, metalness: 0.6 })],
  verde: () => [new THREE.MeshStandardMaterial({ color: '#7dff9a', roughness: 0.3, metalness: 0.2, emissive: '#0a5a22', emissiveIntensity: 0.4 }), new THREE.MeshStandardMaterial({ color: '#0f6b38', roughness: 0.3, metalness: 0.5 })],
};
const SOMBRA = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.55, depthWrite: false });
function textoMalla(texto, { tam = 0.8, prof = 0.28, estilo = 'blanco', ancho = ANCHO * 0.8, interlinea = 1.08 } = {}) {
  const g = new THREE.Group(), lineas = String(texto).toUpperCase().split('\n');
  const mats = MATS[estilo]();
  let maxW = 0; const hijos = [];
  lineas.forEach((l, i) => {
    const geo = new TextGeometry(l, { font: fuente, size: tam, depth: prof, curveSegments: 5, bevelEnabled: true, bevelThickness: tam * 0.05, bevelSize: tam * 0.035, bevelSegments: 2 });
    geo.computeBoundingBox(); const bb = geo.boundingBox;
    geo.translate(-(bb.max.x + bb.min.x) / 2, -tam * 0.36, -prof / 2);
    const m = new THREE.Mesh(geo, mats); const s = new THREE.Mesh(geo, SOMBRA);
    s.position.set(tam * 0.05, -tam * 0.07, -prof * 0.9); s.scale.set(1.02, 1.02, 1);
    const fila = new THREE.Group(); fila.add(s, m); fila.position.y = -(i - (lineas.length - 1) / 2) * tam * interlinea;
    maxW = Math.max(maxW, bb.max.x - bb.min.x); g.add(fila); hijos.push(fila);
  });
  const esc = Math.min(1, ancho / maxW);
  g.scale.setScalar(esc);
  g.userData = { alto: lineas.length * tam * interlinea * esc, ancho: maxW * esc, filas: hijos };
  return g;
}
function placa(texto, { tam = 0.36, fondo = '#151a3c', borde = '#ffd36e', estilo = 'blanco' } = {}) {
  const t = textoMalla(texto, { tam, prof: 0.08, estilo, ancho: ANCHO * 0.82 });
  const w = t.userData.ancho + tam * 1.3, h = t.userData.alto + tam * 0.8;
  const g = new THREE.Group();
  const caja = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.16, 4, Math.min(h / 2.2, 0.28)), new THREE.MeshStandardMaterial({ color: fondo, roughness: 0.4, metalness: 0.2, emissive: fondo, emissiveIntensity: 0.4 }));
  const aro = new THREE.Mesh(new RoundedBoxGeometry(w + 0.1, h + 0.1, 0.12, 4, Math.min(h / 2.2, 0.3)), new THREE.MeshStandardMaterial({ color: borde, roughness: 0.25, metalness: 1, emissive: borde, emissiveIntensity: 0.25 }));
  aro.position.z = -0.03; t.position.z = 0.12;
  g.add(aro, caja, t);
  return g;
}

// ------------------------------------------------------------------ partículas
function confeti(n, sem, colores, { forma = 'caja', tam = 0.09 } = {}) {
  const geo = forma === 'regalo' ? new THREE.BoxGeometry(1, 1, 1) : forma === 'copo' ? new THREE.OctahedronGeometry(0.6, 0) : new THREE.BoxGeometry(1, 0.45, 0.08);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 }), n);
  const r = azar(sem), datos = [];
  for (let i = 0; i < n; i++) { m.setColorAt(i, col(colores[i % colores.length])); datos.push({ a: r() * Math.PI * 2, v: 3 + r() * 7, vz: r() * 4, w: new THREE.Vector3(r() * 9, r() * 9, r() * 9), s: tam * (0.6 + r() * 0.9), sube: r() }); }
  m.userData.datos = datos; m.frustumCulled = false;
  return m;
}
const obj = new THREE.Object3D();
function moverConfeti(m, dt, x, y, { grav = -7, cono = 1, arriba = 0.6 } = {}) {
  m.userData.datos.forEach((d, i) => {
    const vx = Math.cos(d.a) * d.v * cono, vy = Math.sin(d.a) * d.v * cono + d.v * arriba;
    const arr = Math.max(0, 1 - dt * 0.4);
    obj.position.set(x + vx * dt * arr, y + vy * dt + 0.5 * grav * dt * dt, 1 + d.vz * dt);
    obj.rotation.set(d.w.x * dt, d.w.y * dt, d.w.z * dt);
    obj.scale.setScalar(d.s * (dt < 0 ? 0 : 1) * lim(2 - dt * 0.6));
    obj.updateMatrix(); m.setMatrixAt(i, obj.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
}
function nieve(n, sem) {
  const r = azar(sem), pos = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) base.push([r() * ANCHO * 1.2 - ANCHO * 0.6, r() * ALTO, r() * 6 - 2, 0.3 + r() * 0.8, r() * 6]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
  p.userData = { base }; p.frustumCulled = false;
  return p;
}
function moverNieve(p, t) {
  const a = p.geometry.attributes.position;
  p.userData.base.forEach(([x, y, z, v, f], i) => { a.setXYZ(i, x + Math.sin(t * 0.8 + f) * 0.3, ((y - t * v) % ALTO + ALTO) % ALTO - ALTO / 2, z); });
  a.needsUpdate = true;
}

// ------------------------------------------------------------------ modelos de Meshy (los mismos del juego)
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function modelo(c) {
  const g = new THREE.Group(), pivote = new THREE.Group(); g.add(pivote);
  if (c.quien === 'ferchus' || c.quien === 'elidiprimio') {
    const { travesuras, alBailar, alGesto, contagia, ...look } = POR_ID[c.quien].look;
    const p = crearPersona(THREE, { ...look, estiloNpc: 'navidad' }, { sombras: false });
    await p.listo; pivote.add(p.grupo);
    p.grupo.traverse((o) => { if (o.isSprite) o.visible = false; });
    g.userData.animar = (dt, loc) => { if (c.clips && !g.userData.puesto) { p.clip(c.clips, { vez: false }); g.userData.puesto = true; } p.animar(c.clips ? 'clip' : (c.estado || 'quieto'), dt); p.grupo.traverse((o) => { if (o.isSprite) o.visible = false; }); };
    pivote.scale.setScalar((c.alto || 4) / 1.8);
  } else {
    const r = await gltf.loadAsync(c.quien === 'reno' ? '/saco/modelos/reno.glb' : '/saco/modelos/trineo.glb');
    const m = r.scene; pivote.add(m);
    const bb = new THREE.Box3().setFromObject(m), tam = bb.getSize(new THREE.Vector3());
    const esc = (c.alto || 3) / (c.quien === 'trineo' ? Math.max(tam.y, tam.x * 0.45) : tam.y);
    m.scale.setScalar(esc); m.position.set(-(bb.min.x + bb.max.x) / 2 * esc, -bb.min.y * esc, -(bb.min.z + bb.max.z) / 2 * esc);
    if (r.animations.length) {
      const mixer = new THREE.AnimationMixer(m);
      const clip = r.animations.find((a) => a.name === (c.clip || 'deer_run')) || r.animations[0];
      mixer.clipAction(clip).play(); mixer.timeScale = c.vel || 1;
      g.userData.animar = (dt) => mixer.update(dt);
    }
  }
  pivote.position.y = -(c.alto || 4) / 2;
  return g;
}
const FONDO_FRAG = `uniform vec3 a; uniform vec3 b; uniform float t; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec3 c = mix(b, a, smoothstep(0.0, 1.0, vUv.y)); float r = length((vUv - vec2(0.5, 0.42)) * vec2(1.0, 1.7));
  c += vec3(1.0, 0.82, 0.55) * 0.35 * (1.0 - smoothstep(0.0, 0.55, r));
  vec2 g = floor(vUv * vec2(18.0, 32.0)); vec2 f = fract(vUv * vec2(18.0, 32.0)) - 0.5; float k = h(g);
  if (k > 0.86) { float tw = 0.5 + 0.5 * sin(t * (1.0 + k * 3.0) + k * 40.0); c += vec3(1.0, 0.85, 0.6) * (1.0 - smoothstep(0.0, 0.32, length(f))) * 0.5 * tw; }
  gl_FragColor = vec4(c, 1.0); }`;
function fondo(c) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO * 2.2, ALTO * 2.2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FONDO_FRAG, depthWrite: false,
    uniforms: { a: { value: col(c.arriba || '#4a1a6a').convertLinearToSRGB() }, b: { value: col(c.abajo || '#0c2a5a').convertLinearToSRGB() }, t: { value: 0 } } }));
  m.position.z = -8; m.renderOrder = -5;
  const g = new THREE.Group(); g.add(m);
  if (c.pedestal !== false) {
    const ped = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.5, 48), new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.6, emissive: '#5a7ab0', emissiveIntensity: 0.25 }));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.07, 10, 64), new THREE.MeshStandardMaterial({ color: '#ffd36e', metalness: 1, roughness: 0.2, emissive: '#7a4a08', emissiveIntensity: 0.5 }));
    aro.rotation.x = Math.PI / 2; aro.position.y = 0.24; ped.add(base, aro);
    ped.position.set(0, c.pisoY ?? -2.6, -1.5); g.add(ped); g.userData.ped = ped;
  }
  g.userData.mat = m.material;
  return g;
}

// ------------------------------------------------------------------ guion
let G = null;
const capas = [];
window.__cargar = async (guion) => {
  G = guion;
  for (const c of capas) escena.remove(c.obj);
  capas.length = 0;
  for (const [i, c] of (G.capas || []).entries()) {
    let o = null;
    if (c.tipo === 'titulo') o = textoMalla(c.texto, c);
    else if (c.tipo === 'placa') o = placa(c.texto, c);
    else if (c.tipo === 'confeti') o = confeti(c.n || 90, 11 + i * 7, c.colores || ['#ffd36e', '#ff3a4a', '#ffffff', '#3ad07a', '#6ec8ff'], c);
    else if (c.tipo === 'nieve') o = nieve(c.n || 160, 3 + i);
    else if (c.tipo === 'contador') o = new THREE.Group();
    else if (c.tipo === 'modelo') o = await modelo(c);
    else if (c.tipo === 'fondo') o = fondo(c);
    if (o) { o.visible = false; escena.add(o); }
    capas.push({ ...c, obj: o, ultimo: null });
  }
  // precarga las primeras tomas
  await Promise.all((G.clips || []).slice(0, 2).map((c) => textura(url(c, c.f || 0))));
  return true;
};
const url = (c, n) => `/estudio/crudo/${c.src}/c${String(Math.max(0, Math.round(n))).padStart(5, '0')}.jpg`;
function valor(v, u) { return Array.isArray(v) ? v[0] + (v[1] - v[0]) * u : v; }

async function pintarToma(pant, c, t, extra = {}) {
  const loc = t - c.t, u = lim(loc / c.d);
  const e = c.curva === 'lineal' ? u : suave(u);
  // cuadro de la fuente: velocidad constante o rampa de cámara lenta [v0, v1]
  let fr;
  if (Array.isArray(c.vel)) { const v0 = c.vel[0], v1 = c.vel[1]; fr = (c.f || 0) + FPS * c.d * (v0 * u + (v1 - v0) * u * u / 2); }
  else fr = (c.f || 0) + loc * FPS * (c.vel ?? 1);
  if (c.congelar != null && loc >= c.congelar) fr = (c.f || 0) + c.congelar * FPS * (c.vel ?? 1);
  const f0 = Math.floor(fr), mz = fr - f0;
  const [A, B] = await Promise.all([textura(url(c, f0)), mz > 0.01 ? textura(url(c, f0 + 1)) : null]);
  const un = pant.material.uniforms;
  un.a.value = A || negro; un.b.value = B || A || negro; un.mezcla.value = B ? mz : 0;
  un.zoom.value = valor(c.zoom ?? 1, e) * (extra.zoom || 1);
  const ce = c.centro ? [valor(c.centro[0], e), valor(c.centro[1], e)] : [0.5, 0.5];
  un.centro.value.set(ce[0], ce[1]);
  un.rot.value = valor(c.rot ?? 0, e) + (extra.rot || 0);
  un.sat.value = valor(c.sat ?? 1.08, e); un.luz.value = valor(c.luz ?? 1, e);
  un.vig.value = c.vig ?? 0.35; un.aberr.value = (c.aberr || 0) + (extra.aberr || 0); un.radial.value = extra.radial || 0;
  un.flash.value = extra.flash || 0; un.oscuro.value = extra.oscuro || 0; un.opac.value = extra.opac ?? 1;
  un.desp.value.set(extra.dx || 0, extra.dy || 0);
  const r = c.rect; // pantalla dividida: [x, y, w, h] en fracciones de la pantalla (y desde arriba)
  if (r) {
    pant.scale.set(r[2], r[3], 1); pant.position.set((r[0] + r[2] / 2 - 0.5) * ANCHO, -(r[1] + r[3] / 2 - 0.5) * ALTO, (c.z || 0) + 0.01);
    // conserva la proporción: recorta la toma en vez de estirarla
    const m = Math.max(r[2], r[3]);
    un.recorte.value.set(r[2] / m, r[3] / m);
  } else { pant.scale.set(1, 1, 1); pant.position.set(0, 0, 0); un.recorte.value.set(1, 1); }
  pant.rotation.set(extra.rx || 0, extra.ry || 0, 0);
  pant.visible = true;
}

window.__cuadro = async (t) => {
  // tomas activas (hasta 3: la de salida, la de entrada y una dividida)
  pantallas.forEach((p) => { p.visible = false; });
  const activas = (G.clips || []).filter((c) => t >= c.t - (c.entra || 0) && t < c.t + c.d);
  const sacude = sacudida(t);
  let i = 0;
  for (const c of activas.slice(0, 3)) {
    const ex = { dx: sacude[0], dy: sacude[1] };
    const pe = t - c.t; // progreso de la transición de entrada
    const T = c.trans || 'corte', dur = c.dtrans || 0.28;
    if (pe < dur && T !== 'corte') {
      const u = pe / dur;
      if (T === 'zoom') { ex.zoom = 1 + (1 - u) * 0.6; ex.radial = (1 - u) * 0.35; ex.flash = (1 - u) * 0.35; }
      else if (T === 'flash') ex.flash = 1 - suave(u);
      else if (T === 'barrido') { ex.dx += (1 - suave(u)) * -0.9 * (c.lado || 1); ex.radial = (1 - u) * 0.2; ex.aberr = (1 - u) * 0.04; }
      else if (T === 'giro') ex.ry = (1 - suave(u)) * -Math.PI / 2;
      else if (T === 'negro') ex.oscuro = 1 - suave(u);
    }
    const ps = c.t + c.d - t, dsal = c.dsal || 0;
    if (dsal && ps < dsal) { const u = 1 - ps / dsal; if (c.sal === 'negro') ex.oscuro = suave(u); else if (c.sal === 'blanco') ex.flash = suave(u); else if (c.sal === 'zoom') { ex.zoom = 1 + u * u * 0.8; ex.radial = u * 0.35; } }
    if (c.pulso) for (const p of c.pulso) { const d = t - p; if (d >= 0 && d < 0.35) { ex.zoom = (ex.zoom || 1) * (1 + 0.12 * (1 - d / 0.35)); ex.aberr = (ex.aberr || 0) + 0.02 * (1 - d / 0.35); } }
    await pintarToma(pantallas[i++], c, t, ex);
  }
  // capas
  for (const c of capas) {
    const o = c.obj; if (!o) continue;
    const loc = t - c.t, vivo = loc >= 0 && loc < c.d;
    o.visible = vivo; if (!vivo) continue;
    const ent = c.dent ?? 0.45, sal = c.dsal ?? 0.3;
    const ue = lim(loc / ent), us = lim((loc - (c.d - sal)) / sal);
    const [x, y] = c.pos || [0, c.y ?? 0];
    if (c.tipo === 'titulo' || c.tipo === 'placa' || c.tipo === 'contador') {
      if (c.tipo === 'contador') {
        const txt = c.texto.replace('{n}', () => String(Math.round(valor(c.valores, lim((loc - (c.desde || 0)) / (c.cuenta || c.d))))).padStart(c.ceros || 0, '0'));
        if (txt !== c.ultimo) { o.clear(); o.add(c.placa ? placa(txt, c) : textoMalla(txt, c)); c.ultimo = txt; }
      }
      let s = 1, rx = 0, ry = 0, rz = 0, dy = 0, dx = 0;
      const e = c.ent || 'golpe';
      if (e === 'golpe') { s = 1 + (1 - atras(ue, 2.2)) * -1 + (1 - suave(ue * 1.6)) * 1.4; s = ue < 1 ? lim(2.6 - 1.6 * atras(ue, 1.5), 0, 3) : 1; }
      else if (e === 'cae') { dy = (1 - elast(ue)) * ALTO * 0.6; rx = (1 - suave(ue)) * -1.2; }
      else if (e === 'sube') { dy = -(1 - atras(ue)) * ALTO * 0.5; }
      else if (e === 'gira') { ry = (1 - atras(ue, 1.4)) * -Math.PI * 0.9; s = 0.4 + 0.6 * atras(ue); }
      else if (e === 'pop') { s = atras(ue, 2.6); }
      else if (e === 'lado') { dx = (1 - atras(ue, 1.3)) * ANCHO * (c.lado || -1); rz = (1 - suave(ue)) * 0.3 * (c.lado || -1); }
      // vida: balanceo suave y latido
      const vida = loc * (c.ritmo || 1);
      ry += Math.sin(vida * 1.6 + x) * 0.07 * (c.balanceo ?? 1); rx += Math.sin(vida * 1.1) * 0.04 * (c.balanceo ?? 1);
      if (c.latido) for (const b of c.latido) { const d = t - b; if (d >= 0 && d < 0.3) s *= 1 + 0.12 * (1 - d / 0.3); }
      // salida
      if (us > 0) { const so = c.salida || 'encoge'; if (so === 'encoge') { s *= 1 - suave(us); rz += us * 0.4; } else if (so === 'vuela') { dy += suave(us) * ALTO * 0.7; rx -= us; } else if (so === 'lado') dx += suave(us) * ANCHO * 1.2; }
      o.position.set(x + dx, y + dy, c.z ?? 2);
      o.rotation.set(rx, ry, rz + (c.inclina || 0));
      o.scale.setScalar(Math.max(0.0001, s) * (c.escala || 1));
    } else if (c.tipo === 'confeti') moverConfeti(o, loc, x, y, c);
    else if (c.tipo === 'nieve') moverNieve(o, loc);
    else if (c.tipo === 'fondo') { o.userData.mat.uniforms.t.value = loc; o.position.z = c.z ?? 0; if (o.userData.ped) o.userData.ped.rotation.y = loc * 0.3; }
    else if (c.tipo === 'modelo') {
      const dt = c.ultimoT == null ? 1 / 30 : Math.max(0, t - c.ultimoT); c.ultimoT = t;
      o.userData.animar?.(dt, loc);
      const ue = lim(loc / (c.dent ?? 0.6)), us = lim((loc - (c.d - (c.dsal ?? 0.3))) / (c.dsal ?? 0.3));
      const ent = c.ent || 'sube';
      let dy = 0, s = 1, dx = 0;
      if (ent === 'sube') dy = -(1 - atras(ue, 1.2)) * 6; else if (ent === 'pop') s = atras(ue, 2); else if (ent === 'lado') dx = (1 - atras(ue, 1.1)) * ANCHO * (c.lado || 1);
      if (us > 0) s *= 1 - suave(us);
      o.position.set(x + dx + valor(c.mueveX || 0, lim(loc / c.d)), y + dy, c.z ?? 0);
      o.rotation.set(c.inclina || 0, (c.rot0 ?? (c.quien === 'ferchus' || c.quien === 'elidiprimio' ? Math.PI : 0)) + loc * (c.giro ?? 0.6), 0);
      o.scale.setScalar(Math.max(0.0001, s));
    }
  }
  // destellos de pantalla completa
  let fl = 0; for (const f of G.flashes || []) { const d = t - f; if (d >= 0 && d < 0.25) fl = Math.max(fl, 1 - d / 0.25); }
  if (fl) for (const p of pantallas) if (p.visible) p.material.uniforms.flash.value = Math.max(p.material.uniforms.flash.value, fl * 0.8);
  renderer.render(escena, camara);
  return true;
};
function sacudida(t) {
  let dx = 0, dy = 0;
  for (const s of G.sacudidas || []) { const [t0, f = 1] = Array.isArray(s) ? s : [s]; const d = t - t0; if (d >= 0 && d < 0.45) { const a = (1 - d / 0.45) * 0.022 * f; dx += Math.sin(d * 90) * a; dy += Math.cos(d * 70) * a; } }
  return [dx, dy];
}
window.__listo = true;
