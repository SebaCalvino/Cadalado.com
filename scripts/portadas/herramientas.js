// Herramientas para armar las portadas de los juegos (se usan solo para generar las imágenes, no van al sitio).
// Convención: las coordenadas son "de pantalla": x positivo = hacia la derecha, y = arriba, z negativo = hacia la cámara.
// (El mundo de los modelos mira a -Z con la cámara en -Z, y ahí +X queda a la izquierda: por eso se invierte x al colocar.)
import * as THREE from '/comun/vendor/three.module.min.js';
export { THREE };

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o });
export const colocar = (obj, x = 0, y = 0, z = 0) => { obj.position.set(-x, y, z); return obj; };

export function tex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function caja(g, w, h, d, m, x, y, z, ry = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); colocar(o, x, y, z); o.rotation.y = ry; g.add(o); return o; }
export function cil(g, rt, rb, h, m, x, y, z, seg = 28) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); colocar(o, x, y, z); g.add(o); return o; }
export function esfera(g, r, m, x, y, z, sx = 1, sy = 1, sz = 1) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), m); colocar(o, x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; }
export function plano(g, w, h, m, x, y, z, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); colocar(o, x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; }

// luz de color en una posición de pantalla
export function luz(g, tipo, color, intensidad, x, y, z, extra = {}) {
  let l;
  if (tipo === 'dir') l = new THREE.DirectionalLight(color, intensidad);
  else if (tipo === 'punto') l = new THREE.PointLight(color, intensidad, extra.dist || 0, extra.decay ?? 1.6);
  else if (tipo === 'foco') { l = new THREE.SpotLight(color, intensidad, extra.dist || 0, extra.ang || 0.5, extra.pen ?? 0.5, 1.2); colocar(l.target, ...(extra.apunta || [0, 0, 0])); g.add(l.target); }
  else l = new THREE.HemisphereLight(color, extra.suelo || '#000000', intensidad);
  colocar(l, x, y, z); g.add(l); return l;
}

// brillo suave (aditivo) que siempre mira a la cámara
export function glow(g, color, tam, x, y, z, op = 0.8) {
  const t = tex(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.55)'); r.addColorStop(0.55, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.set(tam, tam, 1); colocar(s, x, y, z); g.add(s); return s;
}
// rayo de luz (plano alargado, aditivo). Se orienta con rz (radianes, 0 = vertical).
export function haz(g, color, ancho, largo, x, y, z, rz = 0, op = 0.35, ry = 0) {
  const t = tex(16, 256, (c, w, h) => { const r = c.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.35, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); const l = c.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(0,0,0,1)'); l.addColorStop(0.5, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = l; c.fillRect(0, 0, w, h); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshBasicMaterial({ map: t, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  colocar(m, x, y, z); m.rotation.z = -rz; m.rotation.y = ry; g.add(m); return m;
}
// chispas / polvo / confeti en un volumen
export function chispas(g, n, color, [x0, x1], [y0, y1], [z0, z1], tam = 0.1, op = 0.9, semilla = 7) {
  let s = semilla; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = -(x0 + r() * (x1 - x0)); pos[i * 3 + 1] = y0 + r() * (y1 - y0); pos[i * 3 + 2] = z0 + r() * (z1 - z0); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const t = tex(32, 32, (c) => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); });
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: t, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  g.add(p); return p;
}
// confeti de colores (cuadraditos que giran)
export function confeti(g, n, colores, [x0, x1], [y0, y1], [z0, z1], tam = 0.12, semilla = 11) {
  let s = semilla; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const geo = new THREE.PlaneGeometry(tam, tam * 0.6);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colores[i % colores.length], side: THREE.DoubleSide, fog: false }));
    colocar(m, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), z0 + r() * (z1 - z0)); m.rotation.set(r() * 6, r() * 6, r() * 6); g.add(m);
  }
}

// ---------------------------------------------------------------- objetos de los juegos
export function pelota(g, x, y, z, r = 0.38) {
  const t = tex(256, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; for (const [px, py] of [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192], [0, 128], [256, 128]]) { c.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; c.lineTo(px + Math.cos(a) * 30, py + Math.sin(a) * 30); } c.closePath(); c.fill(); } });
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 })); colocar(o, x, y, z); g.add(o); return o;
}
export function carta(g, texto, palo, x, y, z, rx = 0, ry = 0, rz = 0, esc = 1, roja = false, fondo = '#fffdf5') {
  const t = tex(160, 224, (c, w, h) => { c.fillStyle = fondo; c.fillRect(0, 0, w, h); c.strokeStyle = '#222'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = roja ? '#c8102e' : '#111'; c.font = 'bold 46px Georgia'; c.textAlign = 'left'; c.fillText(texto, 16, 56); c.font = '40px Georgia'; c.fillText(palo, 18, 100); c.font = '100px Georgia'; c.textAlign = 'center'; c.fillText(palo, w / 2, h / 2 + 40); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.7 * esc, 1.0 * esc, 0.02), [mat('#ddd'), mat('#ddd'), mat('#ddd'), mat('#ddd'), mat('#b0182c'), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })]);
  colocar(m, x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
}
export function ficha(g, color, x, y, z, rx = 0, rz = 0, r = 0.32) {
  const lado = tex(128, 32, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let i = 0; i < 8; i++) c.fillRect(i * 16 + 3, 0, 8, h); });
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 36), [new THREE.MeshStandardMaterial({ map: lado, roughness: 0.35, metalness: 0.2 }), mat(color, { roughness: 0.35 }), mat(color, { roughness: 0.35 })]);
  colocar(o, x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o;
}
export function pila(g, color, x, y, z, n = 6, r = 0.32) { for (let i = 0; i < n; i++) ficha(g, color, x, y + i * 0.11, z, 0, 0, r); }

// ruleta vista de arriba, dibujada en un disco
export function ruleta(g, x, y, z, r, rx = 0, ry = 0) {
  const t = tex(1024, 1024, (c, w, h) => {
    const cx = w / 2, cy = h / 2; c.fillStyle = '#2a1608'; c.beginPath(); c.arc(cx, cy, 512, 0, 7); c.fill();
    c.fillStyle = '#c9a64a'; c.beginPath(); c.arc(cx, cy, 500, 0, 7); c.fill(); c.fillStyle = '#4a2a10'; c.beginPath(); c.arc(cx, cy, 470, 0, 7); c.fill();
    const n = 37; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; c.fillStyle = i === 0 ? '#0a8a3a' : i % 2 ? '#b71c1c' : '#151515'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 430, a0, a1); c.closePath(); c.fill(); c.strokeStyle = '#c9a64a'; c.lineWidth = 3; c.stroke(); }
    c.fillStyle = '#3b2412'; c.beginPath(); c.arc(cx, cy, 300, 0, 7); c.fill(); c.fillStyle = '#c9a64a'; c.beginPath(); c.arc(cx, cy, 250, 0, 7); c.fill();
    const rg = c.createRadialGradient(cx, cy, 10, cx, cy, 240); rg.addColorStop(0, '#fff6c8'); rg.addColorStop(1, '#a8812d'); c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, 235, 0, 7); c.fill();
    c.strokeStyle = '#6b4a14'; c.lineWidth = 14; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.4; c.beginPath(); c.moveTo(cx - Math.cos(a) * 220, cy - Math.sin(a) * 220); c.lineTo(cx + Math.cos(a) * 220, cy + Math.sin(a) * 220); c.stroke(); }
  });
  const o = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.35, emissive: '#2a1a05', emissiveMap: t, emissiveIntensity: 0.5 }));
  colocar(o, x, y, z); o.rotation.set(rx, ry, 0); g.add(o); return o;
}

// pieza de ajedrez (tipo: peon, torre, alfil, caballo, reina, rey)
export function pieza(g, tipo, color, x, y, z, esc = 1) {
  const m = mat(color, { roughness: 0.25, metalness: 0.25 });
  const perfil = { peon: [[0, 0], [0.5, 0], [0.5, 0.1], [0.3, 0.2], [0.18, 0.7], [0.3, 0.8], [0.12, 0.9]], torre: [[0, 0], [0.55, 0], [0.55, 0.12], [0.38, 0.22], [0.34, 1.0], [0.46, 1.05], [0.46, 1.25], [0, 1.25]], alfil: [[0, 0], [0.5, 0], [0.5, 0.12], [0.3, 0.25], [0.18, 0.9], [0.34, 1.0], [0.12, 1.4]], caballo: [[0, 0], [0.52, 0], [0.52, 0.12], [0.32, 0.24], [0.3, 0.85], [0.4, 0.95], [0.18, 1.1], [0, 1.1]], reina: [[0, 0], [0.55, 0], [0.55, 0.12], [0.34, 0.26], [0.2, 1.15], [0.45, 1.3], [0.2, 1.55], [0, 1.6]], rey: [[0, 0], [0.55, 0], [0.55, 0.12], [0.36, 0.26], [0.22, 1.2], [0.44, 1.35], [0.3, 1.6], [0, 1.6]] }[tipo];
  const o = new THREE.Group();
  o.add(new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([r, h]) => new THREE.Vector2(r, h)), 32), m));
  if (tipo === 'peon') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), m); b.position.y = 1.0; o.add(b); }
  if (tipo === 'alfil') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), m); b.position.y = 1.5; o.add(b); }
  if (tipo === 'caballo') { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.62), m); c.position.set(0, 1.25, 0.12); c.rotation.x = 0.35; o.add(c); const h = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.5), m); h.position.set(0, 1.62, -0.2); h.rotation.x = -0.5; o.add(h); }
  if (tipo === 'rey') { const a = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), m); a.position.y = 1.85; o.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.1), m); b.position.y = 1.92; o.add(b); }
  if (tipo === 'reina') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), m); b.position.y = 1.72; o.add(b); }
  o.scale.setScalar(esc); colocar(o, x, y, z); g.add(o); return o;
}

// kart de juguete visto de frente (el piloto va "sentado" arriba)
export function kart(g, color, x, y, z, ry = 0, esc = 1) {
  const k = new THREE.Group(), c = mat(color, { roughness: 0.35, metalness: 0.2 }), neg = mat('#151515', { roughness: 0.8 }), cromo = mat('#cfd3d8', { metalness: 0.9, roughness: 0.25 });
  caja(k, 1.5, 0.16, 2.3, neg, 0, 0.22, 0);                       // piso
  caja(k, 1.3, 0.34, 1.2, c, 0, 0.42, 0.55);                      // motor (atrás)
  caja(k, 0.34, 0.3, 1.1, c, 0.62, 0.44, -0.1); caja(k, 0.34, 0.3, 1.1, c, -0.62, 0.44, -0.1); // pontones
  caja(k, 0.95, 0.2, 0.9, c, 0, 0.36, -1.25);                     // trompa
  caja(k, 1.4, 0.07, 0.5, c, 0, 0.45, -1.7);                      // alerón delantero
  caja(k, 1.7, 0.08, 0.5, c, 0, 1.1, 1.15); caja(k, 0.07, 0.6, 0.4, neg, 0.55, 0.8, 1.1); caja(k, 0.07, 0.6, 0.4, neg, -0.55, 0.8, 1.1); // alerón trasero
  const volante = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.04, 10, 28), neg); volante.position.set(0, 0.95, -0.55); volante.rotation.x = -0.9; k.add(volante);
  cil(k, 0.03, 0.03, 0.7, cromo, 0, 0.68, -0.58).rotation.x = -0.35;
  for (const [wx, wz, r] of [[0.85, -1.15, 0.3], [-0.85, -1.15, 0.3], [0.9, 0.95, 0.38], [-0.9, 0.95, 0.38]]) { const rueda = cil(k, r, r, 0.34, neg, wx, r, wz); rueda.rotation.z = Math.PI / 2; const ll = cil(k, r * 0.55, r * 0.55, 0.36, cromo, wx, r, wz); ll.rotation.z = Math.PI / 2; }
  cil(k, 0.1, 0.1, 0.5, cromo, 0.35, 0.5, 1.8).rotation.x = Math.PI / 2; cil(k, 0.1, 0.1, 0.5, cromo, -0.35, 0.5, 1.8).rotation.x = Math.PI / 2; // caños de escape
  k.scale.setScalar(esc); k.rotation.y = ry; colocar(k, x, y, z); g.add(k); return k;
}

export function paracaidas(g, color, x, y, z, esc = 1, ry = 0) {
  const p = new THREE.Group();
  const t = tex(256, 128, (c, w, h) => { const n = 8; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? color : '#ffffff'; c.fillRect((i * w) / n, 0, w / n + 1, h); } });
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1.6, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2.1), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.7 }));
  cupula.scale.set(1, 0.7, 1); cupula.position.y = 2.6; p.add(cupula);
  const lm = new THREE.LineBasicMaterial({ color: '#f3f3f3' });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * 1.5, 2.45, Math.sin(a) * 1.5), new THREE.Vector3(Math.cos(a) * 0.12, 1.55, Math.sin(a) * 0.12)]); p.add(new THREE.Line(geo, lm)); }
  p.scale.setScalar(esc); p.rotation.y = ry; colocar(p, x, y, z); g.add(p); return p;
}
export function colectivo(g, x, y, z, ry = 0, esc = 1) {
  const b = new THREE.Group(), azul = mat('#1f5fd6', { roughness: 0.4 }), amar = mat('#ffd23f', { roughness: 0.4 }), neg = mat('#151515'), vidrio = mat('#9fd8ff', { emissive: '#4aa0d8', emissiveIntensity: 0.5, roughness: 0.15 });
  caja(b, 2.6, 1.0, 7.5, azul, 0, 1.0, 0); caja(b, 2.62, 0.7, 7.52, amar, 0, 1.95, 0); caja(b, 2.64, 0.5, 7.2, vidrio, 0, 1.78, 0); caja(b, 2.3, 0.1, 7.3, azul, 0, 2.35, 0);
  caja(b, 2.2, 0.8, 0.05, vidrio, 0, 1.7, -3.78);
  for (const sx of [-1.35, 1.35]) for (const sz of [-2.3, 2.3]) { const r = cil(b, 0.55, 0.55, 0.45, neg, sx, 0.55, sz); r.rotation.z = Math.PI / 2; }
  b.scale.setScalar(esc); b.rotation.y = ry; colocar(b, x, y, z); g.add(b); return b;
}
// reflector de estadio: panel con lucecitas + brillo
export function reflector(g, x, y, z, color = '#fff6d8', esc = 1) {
  const r = new THREE.Group();
  caja(r, 1.8, 1.0, 0.12, mat('#222'), 0, 0, 0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const l = caja(r, 0.46, 0.36, 0.06, new THREE.MeshBasicMaterial({ color, fog: false }), -0.55 + i * 0.55, -0.22 + j * 0.45, -0.08); }
  r.scale.setScalar(esc); colocar(r, x, y, z); g.add(r);
  glow(g, color, 6 * esc, x, y, z - 0.3, 0.9); return r;
}

// piso de tablero (ajedrez, baldosas)
export function tablero(g, w, d, n, c1, c2, x, y, z, o = {}) {
  const t = tex(512, 512, (c, W) => { const q = W / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? c1 : c2; c.fillRect(i * q, j * q, q, q); } });
  const m = plano(g, w, d, new THREE.MeshStandardMaterial({ map: t, roughness: o.rugoso ?? 0.35, metalness: o.metal ?? 0.3 }), x, y, z, -Math.PI / 2); return m;
}
// cancha con franjas
export function pasto(g, w, d, x, y, z) {
  const t = tex(512, 512, (c, W, Hh) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#1f8a3c' : '#2aa34a'; c.fillRect(0, (i * Hh) / 12, W, Hh / 12 + 1); } c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, Hh - 20); c.beginPath(); c.arc(W / 2, Hh / 2, 70, 0, 7); c.stroke(); c.beginPath(); c.moveTo(10, Hh / 2); c.lineTo(W - 10, Hh / 2); c.stroke(); });
  return plano(g, w, d, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), x, y, z, -Math.PI / 2);
}
// arco de fútbol con red
export function arco(g, x, y, z, ancho = 7, alto = 2.6, prof = 2) {
  const m = mat('#ffffff', { roughness: 0.3 }), o = new THREE.Group();
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, alto, 12), m); p.position.set(sx * ancho / 2, alto / 2, 0); o.add(p); const q = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, prof, 10), m); q.rotation.x = Math.PI / 2; q.position.set(sx * ancho / 2, 0.06, prof / 2); o.add(q); }
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, ancho, 12), m); t.rotation.z = Math.PI / 2; t.position.y = alto; o.add(t);
  const red = tex(256, 128, (c, W, Hh) => { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; for (let i = 0; i <= 32; i++) { c.beginPath(); c.moveTo(i * 8, 0); c.lineTo(i * 8, Hh); c.stroke(); } for (let j = 0; j <= 16; j++) { c.beginPath(); c.moveTo(0, j * 8); c.lineTo(W, j * 8); c.stroke(); } });
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map: red, transparent: true, opacity: 0.8, side: THREE.DoubleSide, fog: false })); fondo.position.set(0, alto / 2, prof); o.add(fondo);
  colocar(o, x, y, z); g.add(o); return o;
}
// nubes (bolitas blancas aglomeradas)
export function nube(g, x, y, z, esc = 1, color = '#ffffff') {
  const n = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, fog: false });
  for (const [dx, dy, r] of [[0, 0, 1], [1.1, -0.1, 0.85], [-1.1, -0.15, 0.8], [0.5, 0.45, 0.8], [-0.4, 0.4, 0.7], [1.9, -0.3, 0.55], [-1.9, -0.35, 0.5]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); b.position.set(dx, dy, 0); b.scale.z = 0.5; n.add(b); }
  n.scale.setScalar(esc); colocar(n, x, y, z); g.add(n); return n;
}
// anillo de energía (onda de choque)
export function onda(g, color, x, y, z, r, grosor = 0.12, op = 0.9) {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, grosor, 12, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  colocar(o, x, y, z); g.add(o); return o;
}
// mesa redonda de truco / casino
export function mesa(g, x, y, z, r, felpa = '#0f6a37', madera = '#4a2a14') {
  const o = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 56), mat(felpa, { roughness: 0.95 })); top.position.y = 0.95; o.add(top);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 12, 56), mat(madera, { roughness: 0.4 })); aro.rotation.x = Math.PI / 2; aro.position.y = 1.02; o.add(aro);
  const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 0.9, 20), mat(madera)); pie.position.y = 0.45; o.add(pie);
  colocar(o, x, y, z); g.add(o); return o;
}
