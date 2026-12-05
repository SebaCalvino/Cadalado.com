// Motor de las portadas: arma una escena 3D con los personajes de cadalado (con sus modelos y animaciones),
// le suma luces, efectos y el título, y avisa (window.__listo) cuando se puede sacar la foto.
import * as H from '/__portada/herramientas.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID } from '/comun/npcs.js';
import { ESCENAS } from '/__portada/escenas.js';

const { THREE } = H;
const W = 1600, Hh = 900;
const $ = (s) => document.querySelector(s);
const id = new URLSearchParams(location.search).get('j');
const SIN_TEXTO = new URLSearchParams(location.search).has('sin'); // versión para miniaturas: solo la imagen, sin títulos
const ESC = Math.max(1, +(new URLSearchParams(location.search).get('e') || 1)); // escala de salida (2 = 3200x1800)
const cfg = ESCENAS[id];
if (!cfg) throw new Error('No existe la portada ' + id);

// ---------------------------------------------------------------- fondo y decorado 2D
$('#fondo').style.background = cfg.fondo || '#000';
$('#grade').style.background = cfg.grade || 'transparent';
{ const cv = $('#bg'); cv.width = W * ESC; cv.height = Hh * ESC; const cx = cv.getContext('2d'); cx.scale(ESC, ESC); cfg.decor?.(cx, W, Hh); }

// ---------------------------------------------------------------- escena 3D
const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(ESC); renderer.setSize(W, Hh, false); renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = cfg.exposicion ?? 1.1;
const escena = new THREE.Scene();
if (cfg.niebla) escena.fog = new THREE.Fog(cfg.niebla[0], cfg.niebla[1], cfg.niebla[2]);
const cam = cfg.camara || { pos: [0, 1.1, -7], mira: [0, 1.2, 0], fov: 32 };
const camara = new THREE.PerspectiveCamera(cam.fov || 32, W / Hh, 0.1, 200);
H.colocar(camara, ...cam.pos); camara.lookAt(-cam.mira[0], cam.mira[1], cam.mira[2]);
if (cam.roll) camara.rotateZ(cam.roll);
camara.updateProjectionMatrix();

console.log('paso: escena lista'); cfg.luces?.(H, escena);
cfg.props?.(H, escena);

// los personajes: se cargan todos, se acomodan y se dejan congelados en una pose
const personas = [];
for (const q of cfg.personajes || []) {
  const n = POR_ID[q.id];
  if (!n) { console.warn('no existe', q.id); continue; }
  const { contagia, alBailar, alGesto, ...look } = n.look;
  const p = crearPersona(THREE, { ...look, travesuras: {}, ...(q.look || {}) }, { sombras: false });
  personas.push({ q, p });
}
console.log('paso: personajes creados', personas.length);
await Promise.all(personas.map(({ p }) => p.listo.catch(() => {})));
console.log('paso: modelos cargados');
for (const { q, p } of personas) {
  p.grupo.traverse((o) => { if (o.isSprite) o.visible = false; });
  const anim = q.anim || 'g-quieto';
  p.animar(anim, 0);
  const pasos = Math.max(1, Math.round((q.t ?? 0.6) * 30));
  for (let i = 0; i < pasos; i++) p.animar(anim, 1 / 30);
  p.grupo.scale.setScalar(q.esc || 1);
  H.colocar(p.grupo, q.x || 0, q.y || 0, q.z || 0);
  p.grupo.rotation.y = q.rot || 0;
  if (q.inclinar) p.grupo.rotation.z = q.inclinar;
  if (q.cabeceo) p.grupo.rotation.x = q.cabeceo;
  escena.add(p.grupo);
  p.grupo.traverse((o) => { if (o.isMesh && q.brillo) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(q.brillo); o.material.emissiveIntensity = 0.35; } });
}
cfg.despues?.(H, escena, personas);
console.log('paso: render'); renderer.render(escena, camara);

// ---------------------------------------------------------------- textos
const extrusion = (color, prof) => Array.from({ length: prof }, (_, i) => `0 ${i + 1}px 0 ${color}`).concat([`0 ${prof + 8}px 26px rgba(0,0,0,.65)`]).join(',');
const T = SIN_TEXTO ? null : cfg.titulo;
if (SIN_TEXTO) document.querySelector('.base').style.display = 'none';
if (T) {
  const el = $('#titulo'); el.style.cssText = `left:${T.x ?? 70}px;${T.arriba != null ? `top:${T.arriba}px` : `top:auto;bottom:${T.abajo ?? 70}px`};align-items:${T.alinear || 'flex-start'};${T.estilo || ''}`;
  el.innerHTML = T.lineas.map((l) => `<div class="tl" style="font-size:${l.tam}px;${l.margen ? `margin-top:${l.margen}px;` : ''}${l.estilo || ''}"><span class="ext" style="color:${l.ext};text-shadow:${extrusion(l.ext, l.prof ?? 10)}">${l.txt}</span><span class="cara" style="background-image:linear-gradient(${l.grad})">${l.txt}</span></div>`).join('');
}
const fx = $('#fx');
for (const e of SIN_TEXTO ? [] : cfg.textos || []) {
  const d = document.createElement('div'); d.className = e.clase || 'peque'; d.innerHTML = e.html; d.style.cssText = `left:${e.x ?? 0}px;top:${e.y ?? 0}px;${e.estilo || ''}`;
  if (e.rot) d.style.transform = `rotate(${e.rot}deg)`;
  $('#poster').appendChild(d);
}
for (const e of SIN_TEXTO ? [] : cfg.html || []) { const d = document.createElement('div'); d.innerHTML = e; $('#poster').appendChild(d.firstElementChild); }

await Promise.all(['900 italic 100px "Barlow Condensed"', '800 italic 40px "Barlow Condensed"', '700 20px "JetBrains Mono"', '100px Bangers', '100px Anton'].map((f) => document.fonts.load(f).catch(() => {})));
await document.fonts.ready;
// con las fuentes ya cargadas, se vuelve a medir el degradado de los títulos
requestAnimationFrame(() => requestAnimationFrame(() => { window.__listo = true; }));
