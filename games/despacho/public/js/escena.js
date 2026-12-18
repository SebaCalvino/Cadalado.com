import { lucesNavidad } from '/comun/ambiente-navidad.js';
// La escena 3D de El escape del colegio: el despacho (donde estás encerrado) y la escuela de noche, con sus
// cámaras de seguridad. Todo en un solo renderer: se dibuja el despacho o la cámara que estés mirando.
import * as THREE from '/comun/vendor/three.module.min.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID } from '/comun/npcs.js';

// ---------------------------------------------------------------- texturas dibujadas
function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); dibujar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { t, c, g };
}
function cartel(texto, { w = 512, h = 128, fondo = '#e9e2cf', color = '#1c1c1c', fuente = 'bold 64px Arial' } = {}) {
  return lienzo(w, h, (g) => {
    g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    // achica la letra hasta que el texto entre en el cartel
    let px = Number(fuente.match(/(\d+)px/)?.[1] || 48);
    do { g.font = fuente.replace(/\d+px/, px + 'px'); px -= 2; } while (g.measureText(texto).width > w * 0.92 && px > 10);
    g.fillText(texto, w / 2, h / 2);
  }).t;
}
const baldosas = (a, b, n = 8) => { const { t } = lienzo(256, 256, (g, w) => { const s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * s, y * s, s, s); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const pared = (color, zocalo = '#3a3226') => { const { t } = lienzo(256, 256, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = zocalo; g.fillRect(0, h * .78, w, h * .22); g.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, Math.random() * h * .78, 2 + Math.random() * 6, 2 + Math.random() * 6); }); t.wrapS = THREE.RepeatWrapping; return t; };

const mat = (color, op = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...op });
function caja(padre, w, h, d, material, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = false; m.receiveShadow = true; padre.add(m); return m;
}
function cuarto(padre, w, d, h, { piso, techo = '#2a2a2a', paredes }) {
  const g = new THREE.Group(); padre.add(g);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: piso, roughness: 0.9 }));
  p.rotation.x = -Math.PI / 2; g.add(p);
  if (piso.repeat) piso.repeat.set(w / 2, d / 2);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(techo)); t.rotation.x = Math.PI / 2; t.position.y = h; g.add(t);
  const mp = new THREE.MeshStandardMaterial({ map: paredes, roughness: 0.95, side: THREE.DoubleSide });
  for (const [x, z, ry, ancho] of [[0, -d / 2, 0, w], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d], [w / 2, 0, -Math.PI / 2, d]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, h), mp); m.position.set(x, h / 2, z); m.rotation.y = ry; g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- la escuela: cuartos con cámara
// Cada cuarto vive lejos del despacho (en su propio lugar del mundo) y tiene una cámara en un rincón alto.
export const CAMARAS = [
  { id: 'profes', num: '01', nombre: 'Sala de profesores' },
  { id: 'patio', num: '02', nombre: 'Patio' },
  { id: 'biblio', num: '03', nombre: 'Biblioteca' },
  { id: 'lab', num: '04', nombre: 'Laboratorio' },
  { id: 'comedor', num: '05', nombre: 'Comedor' },
  { id: 'cocina', num: '06', nombre: 'Cocina', soloAudio: true },
  { id: 'banos', num: '07', nombre: 'Baños' },
  { id: 'pasOeste', num: '08', nombre: 'Pasillo oeste' },
  { id: 'pasEste', num: '09', nombre: 'Pasillo este' },
  { id: 'ducto', num: '10', nombre: 'Ductos' },
];

function armarEscuela(escena) {
  const cuartos = {};
  const nuevo = (id, i, w, d, h, estilo, armar, cam) => {
    const g = new THREE.Group(); g.position.set(200 + i * 40, 0, 0); escena.add(g);
    cuarto(g, w, d, h, estilo);
    const luz = new THREE.PointLight(estilo.luz || '#bcd0ff', (estilo.fuerza || 9) * 1.5, 18, 1.6); luz.position.set(cam.luz?.[0] ?? 0, h - 0.3, cam.luz?.[1] ?? 0); g.add(luz);
    luz.userData.base = luz.intensity;
    g.add(new THREE.AmbientLight('#6f7a99', 0.32));
    // cartel de SALIDA con su luz roja de emergencia (lo único que nunca se apaga)
    const salida = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.25), new THREE.MeshBasicMaterial({ map: cartel('SALIDA', { fondo: '#1a0303', color: '#ff2a2a', fuente: 'bold 70px Arial' }) }));
    salida.position.set(w / 2 - 0.8, h - 0.35, -d / 2 + 0.02); g.add(salida);
    const roja = new THREE.PointLight('#ff2020', 2.2, 5, 1.8); roja.position.set(w / 2 - 0.8, h - 0.5, -d / 2 + 0.4); g.add(roja);
    const camara = new THREE.PerspectiveCamera(62, 16 / 9, 0.05, 60);
    camara.position.set(cam.pos[0], cam.pos[1], cam.pos[2]); g.add(camara);
    const mira = new THREE.Vector3(...cam.mira);
    const base = Math.atan2(mira.x - cam.pos[0], mira.z - cam.pos[2]);
    cuartos[id] = { g, camara, mira, base, lugares: cam.lugares, luz, h, extra: armar?.(g) || {}, titila: 0 };
  };
  const madera = mat('#5a3d26'), gris = mat('#6b7075'), blanco = mat('#d9d6cc');

  nuevo('profes', 0, 8, 7, 3, { piso: baldosas('#5a5148', '#4d453d'), paredes: pared('#7d8c74') }, (g) => {
    caja(g, 4.4, 0.08, 1.4, madera, 0, 0.78, 0); for (const x of [-1.9, 1.9]) for (const z of [-0.6, 0.6]) caja(g, 0.08, 0.78, 0.08, madera, x, 0.39, z);
    for (let i = 0; i < 6; i++) caja(g, 0.45, 0.9, 0.45, mat('#26313a'), -1.6 + (i % 3) * 1.6, 0.45, i < 3 ? -1.1 : 1.1);
    caja(g, 0.5, 0.9, 0.4, mat('#222'), 3.6, 0.45, -3.2); // cafetera
    const c = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: cartel('SALA DE PROFESORES', { fondo: '#2e4a2e', color: '#e8f0d8', fuente: 'bold 52px Arial' }) }));
    c.position.set(0, 2.4, -3.48); g.add(c);
  }, { pos: [3.6, 2.6, 3.1], mira: [-0.5, 0.8, -0.5], lugares: { teo: [-1.2, 0, -2.4], vicky: [0, 0, -2.6], franba: [1.2, 0, -2.4], maica: [2.4, 0, -2.6], sandra: [-2.6, 0, -1.2], dobro: [2.6, 0, 1.6] } });

  nuevo('patio', 1, 12, 10, 4, { piso: baldosas('#4d5c66', '#45535c', 12), paredes: pared('#5f6b78', '#2c3238'), luz: '#9fb4ff', fuerza: 7 }, (g) => {
    caja(g, 0.15, 3, 0.15, gris, 0, 1.5, -4.6); caja(g, 1.2, 0.8, 0.06, blanco, 0, 3.0, -4.5); // aro
    for (const x of [-4, 4]) caja(g, 2.2, 0.45, 0.5, madera, x, 0.4, 2.5);
    const arbol = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 8), mat('#4a3424')); arbol.position.set(-4.5, 1.5, -3); g.add(arbol);
    const copa = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), mat('#2a3d2a')); copa.position.set(-4.5, 3.2, -3); g.add(copa);
  }, { pos: [5.4, 3.4, 4.4], mira: [-1, 0.8, -1], lugares: { teo: [-1.5, 0, -1], franba: [1.5, 0, -2] } });

  nuevo('biblio', 2, 8, 7, 3, { piso: baldosas('#6a4d33', '#5e4430'), paredes: pared('#8a7a5c') }, (g) => {
    const colores = ['#8e2b2b', '#2b4f8e', '#2e7a3b', '#b8862b', '#5a2b7a'];
    for (const z of [-3.2, -1.4, 0.4]) { caja(g, 5.2, 2.4, 0.4, madera, -0.2, 1.2, z); for (let i = 0; i < 24; i++) caja(g, 0.18, 0.34, 0.3, mat(colores[i % 5]), -2.6 + (i % 12) * 0.22 + 0.1, 0.5 + Math.floor(i / 12) * 0.8, z + 0.21); }
  }, { pos: [3.5, 2.6, 3.0], mira: [-1, 0.9, -1], lugares: { teo: [2.2, 0, -0.5], sandra: [-2.4, 0, 1.8] } });

  // el laboratorio de Maica: la pizarra se va llenando a medida que arma el resumen
  const pizarra = lienzo(1024, 512, () => {});
  nuevo('lab', 3, 9, 7, 3, { piso: baldosas('#3c4a4f', '#344146'), paredes: pared('#5c7d80', '#25383a') }, (g) => {
    for (const x of [-2.4, 0.2, 2.8]) { caja(g, 1.8, 0.9, 0.9, mat('#20292c'), x, 0.45, 0.6); caja(g, 0.1, 0.4, 0.1, gris, x + 0.6, 1.1, 0.6); }
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.1), new THREE.MeshBasicMaterial({ map: pizarra.t })); p.position.set(0, 1.75, -3.47); g.add(p);
    caja(g, 1.4, 2.4, 0.08, mat('#3a2a1a'), 4.4, 1.2, 1.6, Math.PI / 2); // puerta del lab
    return { pizarra };
  }, { pos: [-4.0, 2.6, 3.0], mira: [1, 0.9, -1.2], lugares: { maica0: [0.4, 0, -1.8], maica1: [1.6, 0, -2.6], maica2: [3.9, 0, 1.0] } });

  nuevo('comedor', 4, 11, 8, 3.2, { piso: baldosas('#7a7466', '#6d6759'), paredes: pared('#b39a6b', '#4a3c26'), luz: '#ffe0b0' }, (g) => {
    for (const x of [-3, 0, 3]) for (const z of [-1.6, 1.6]) { caja(g, 2.2, 0.08, 1, mat('#8a8f94'), x, 0.76, z); caja(g, 2.2, 0.45, 0.3, mat('#3d5a8a'), x, 0.45, z - 0.75); }
    const c = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.8), new THREE.MeshBasicMaterial({ map: cartel('SOLO TARJETA O EFECTIVO', { fondo: '#1d1d1d', color: '#ffd36a', fuente: 'bold 46px Arial' }) }));
    c.position.set(0, 2.5, -3.98); g.add(c);
  }, { pos: [5, 2.8, 3.6], mira: [-1, 0.8, -1], lugares: { vicky: [-2.5, 0, -2.6], franba: [1.5, 0, -0.1], dobro: [3.6, 0, -2.6] } });

  nuevo('cocina', 5, 6, 5, 3, { piso: baldosas('#ddd', '#bbb'), paredes: pared('#c9c9c0') }, null, { pos: [2.5, 2.5, 2], mira: [0, 0.8, 0], lugares: { vicky: [0, 0, -1] } });

  nuevo('banos', 6, 8, 6, 3, { piso: baldosas('#e0e4e8', '#b8c0c8', 10), paredes: pared('#9fb7c2', '#6a7f88'), luz: '#d8f0ff', fuerza: 6 }, (g) => {
    for (let i = 0; i < 4; i++) { caja(g, 0.06, 2, 1.3, mat('#5d7d8a'), -3.0 + i * 1.4, 1, -2.3); caja(g, 1.2, 2, 0.06, mat('#6d8f9c'), -2.3 + i * 1.4, 1, -1.65); }
    for (let i = 0; i < 3; i++) caja(g, 0.9, 0.6, 0.05, mat('#a9c3cf', { metalness: 0.8, roughness: 0.2 }), 3.95, 1.6, -1.6 + i * 1.1, Math.PI / 2);
  }, { pos: [-3.5, 2.6, 2.6], mira: [1, 0.9, -0.5], lugares: { vicky: [1.6, 0, 0.4], franba: [2.4, 0, -1.2] } });

  for (const [id, i, color, luz] of [['pasOeste', 7, '#7b6f5a', [0, -5]], ['pasEste', 8, '#6f7b5a', [0, -5]]]) {
    nuevo(id, i, 3.4, 16, 3, { piso: baldosas('#57524a', '#4b4740'), paredes: pared(color), luz: '#ffeebb', fuerza: 4 }, (g) => {
      for (let k = 0; k < 9; k++) caja(g, 0.5, 1.9, 0.5, mat(k % 2 ? '#3d5a7a' : '#355070'), id === 'pasOeste' ? -1.45 : 1.45, 0.95, -7 + k * 0.55);
      const c = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: cartel('DIRECCIÓN →', { fondo: '#8e1f1f', color: '#fff', fuente: 'bold 56px Arial' }) }));
      c.position.set(0, 2.5, 7.9); c.rotation.y = Math.PI; g.add(c);
    }, { pos: [0, 2.6, 7.6], mira: [0, 0.9, -4], luz, lugares: { lejos: [0.3, 0, -5.5], cerca: [-0.4, 0, 3.6], corre: [0, 0, -7] } });
  }
  nuevo('ducto', 9, 2.4, 14, 1.4, { piso: baldosas('#3b3f43', '#33363a', 14), paredes: pared('#4a4f55', '#2c3034'), techo: '#2b2e31', luz: '#a8c4ff', fuerza: 1.6 }, (g) => {
    // costillas de chapa cada metro (dan profundidad)
    for (let k = 0; k < 13; k++) { caja(g, 2.4, 0.06, 0.06, mat('#5d646b', { metalness: 0.7, roughness: 0.4 }), 0, 1.36, -6.5 + k); caja(g, 0.06, 1.4, 0.06, mat('#5d646b', { metalness: 0.7, roughness: 0.4 }), -1.17, 0.7, -6.5 + k); caja(g, 0.06, 1.4, 0.06, mat('#5d646b', { metalness: 0.7, roughness: 0.4 }), 1.17, 0.7, -6.5 + k); }
    // rasguños en el piso
    const r = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 12), new THREE.MeshBasicMaterial({ transparent: true, map: lienzo(128, 512, (gg, w, hh) => { gg.strokeStyle = 'rgba(220,220,220,.18)'; gg.lineWidth = 2; for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * hh; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + (Math.random() - .5) * 10, y + 20 + Math.random() * 30); gg.stroke(); } }).t }));
    r.rotation.x = -Math.PI / 2; r.position.y = 0.01; g.add(r);
  }, { pos: [0, 1.15, 6.6], mira: [0, 0.4, -4], luz: [0, -4], lugares: { olcho0: [0, 0, -5.5], olcho1: [0.2, 0, -1.5], olcho2: [-0.1, 0, 2.6] } });
  return cuartos;
}

// ---------------------------------------------------------------- el despacho
function armarDespacho(escena) {
  const g = new THREE.Group(); escena.add(g);
  const W = 8, D = 6, H = 3;
  // piso y techo
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: baldosas('#3d2f24', '#36291f', 10), roughness: 0.9 }));
  piso.rotation.x = -Math.PI / 2; g.add(piso);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat('#1c1a18')); techo.rotation.x = Math.PI / 2; techo.position.y = H; g.add(techo);
  const mp = new THREE.MeshStandardMaterial({ map: pared('#5b4a3a', '#2a2018'), roughness: 0.95, side: THREE.DoubleSide });
  // pared del fondo y la de atrás
  for (const [z, ry] of [[-D / 2, 0], [D / 2, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mp); m.position.set(0, H / 2, z); m.rotation.y = ry; g.add(m); }
  // paredes de los costados con la abertura de la puerta (z de -0.3 a 1.3, alto 2.3)
  const puertas = {};
  for (const lado of [-1, 1]) {
    const x = lado * W / 2, ry = -lado * Math.PI / 2;
    const tramo = (z0, z1, y0 = 0, y1 = H) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), mp); m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.y = ry; g.add(m); };
    tramo(-D / 2, -0.3); tramo(1.3, D / 2); tramo(-0.3, 1.3, 2.3, H);
    // el pasillito oscuro detrás de la puerta (donde aparecen)
    const afuera = new THREE.Group(); afuera.position.set(x + lado * 1.4, 0, 0.5); g.add(afuera);
    const pp = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.6), mat('#2a2622')); pp.rotation.x = -Math.PI / 2; afuera.add(pp);
    for (const zz of [-0.8, 0.8]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.6), mat('#3a332c', { side: THREE.DoubleSide })); m.position.set(0, 1.3, zz); afuera.add(m); }
    const fondo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), mat('#2e2924')); fondo.position.set(lado * 1.4, 1.3, 0); fondo.rotation.y = -lado * Math.PI / 2; afuera.add(fondo);
    // marco de la puerta
    const marco = mat('#2b2b2b', { metalness: 0.6, roughness: 0.4 });
    caja(g, 0.12, 2.35, 0.1, marco, x - lado * 0.02, 1.17, -0.33); caja(g, 0.12, 2.35, 0.1, marco, x - lado * 0.02, 1.17, 1.33); caja(g, 0.12, 0.1, 1.7, marco, x - lado * 0.02, 2.33, 0.5);
    // la persiana de metal (baja y sube)
    const persiana = new THREE.Group();
    const { t } = lienzo(128, 256, (gg, w, h) => { for (let y = 0; y < h; y += 16) { gg.fillStyle = y % 32 ? '#6b6f73' : '#7c8085'; gg.fillRect(0, y, w, 16); gg.fillStyle = 'rgba(0,0,0,.35)'; gg.fillRect(0, y + 14, w, 2); } gg.fillStyle = '#d6b23a'; for (let i = 0; i < 6; i++) gg.fillRect(i * 24 - 6, h - 26, 12, 26); });
    const hoja = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 1.6), new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.5 }));
    persiana.add(hoja); persiana.position.set(x - lado * 0.06, 1.15 + 2.3, 0.5); g.add(persiana);
    // la luz del pasillito (se prende con el botón)
    const luz = new THREE.PointLight('#fff2cc', 0, 4.2, 1.4); luz.position.set(x + lado * 0.9, 2.2, 0.5); g.add(luz);
    // botonera en la pared, al lado de la puerta
    const panel = new THREE.Group(); panel.position.set(x - lado * 0.01, 1.35, -0.75); panel.rotation.y = ry; g.add(panel);
    caja(panel, 0.32, 0.6, 0.04, mat('#2a2a2a'), 0, 0, 0);
    const bPuerta = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), mat('#7a1010', { emissive: '#000' })); bPuerta.rotation.x = Math.PI / 2; bPuerta.position.set(0, 0.13, 0.04); panel.add(bPuerta);
    const bLuz = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), mat('#cfcfcf', { emissive: '#000' })); bLuz.rotation.x = Math.PI / 2; bLuz.position.set(0, -0.13, 0.04); panel.add(bLuz);
    puertas[lado < 0 ? 'izq' : 'der'] = { persiana, luz, afuera, bPuerta, bLuz, x, lado, cerrada: 0 };
  }
  // el escritorio de la dirección
  const madera = mat('#4a2f1c');
  caja(g, 3.2, 0.08, 1.3, madera, 0, 0.8, -1.2); caja(g, 3.2, 0.78, 0.06, madera, 0, 0.39, -1.82);
  for (const x of [-1.5, 1.5]) caja(g, 0.08, 0.78, 1.2, madera, x, 0.39, -1.2);
  caja(g, 0.7, 0.45, 0.06, mat('#111'), -0.6, 1.08, -1.5); // monitor viejo
  caja(g, 0.5, 0.04, 0.35, mat('#ddd8c8'), 0.4, 0.85, -1.0, 0.2); caja(g, 0.48, 0.04, 0.33, mat('#efe9d8'), 0.42, 0.88, -1.02, 0.35); // papeles
  const placa = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.04), new THREE.MeshBasicMaterial({ map: cartel('DIRECCIÓN', { fondo: '#c9a64a', color: '#2a1d08', fuente: 'bold 52px Georgia' }) }));
  placa.position.set(0.9, 0.92, -0.62); placa.rotation.x = -0.35; g.add(placa);
  // ventilador que gira
  const ventilador = new THREE.Group(); ventilador.position.set(1.15, 0.84, -1.35); g.add(ventilador);
  caja(ventilador, 0.06, 0.35, 0.06, mat('#222'), 0, 0.17, 0);
  const aspas = new THREE.Group(); aspas.position.set(0, 0.4, 0.05); ventilador.add(aspas);
  for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.01), mat('#555')); a.position.y = 0.1; const p = new THREE.Group(); p.rotation.z = i * 2.094; p.add(a); aspas.add(p); }
  // cuadros y carteles del despacho
  const reglamento = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshBasicMaterial({ map: lienzo(256, 330, (gg, w, h) => { gg.fillStyle = '#efe6cc'; gg.fillRect(0, 0, w, h); gg.fillStyle = '#2a1d08'; gg.font = 'bold 22px Georgia'; gg.textAlign = 'center'; gg.fillText('REGLAMENTO', w / 2, 34); gg.font = '15px Georgia'; ['1. No se corre.', '2. No se grita.', '3. No se come en clase.', '4. No se entra al', '    despacho de la dirección.', '5. No se sale del', '    despacho de la dirección.', '6. Silencio.'].forEach((l, i) => gg.fillText(l, w / 2, 70 + i * 30)); }).t }));
  reglamento.position.set(-1.6, 1.85, -2.98); g.add(reglamento);
  const fuera = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), new THREE.MeshBasicMaterial({ map: cartel('PROHIBIDO PASAR', { fondo: '#8e1f1f', color: '#fff', fuente: 'bold 50px Arial' }) }));
  fuera.position.set(1.4, 2.25, -2.98); g.add(fuera);
  // reloj de pared (la hora real del juego la dice el HUD)
  const reloj = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24), new THREE.MeshBasicMaterial({ map: lienzo(128, 128, (gg) => { gg.fillStyle = '#f2ecd8'; gg.beginPath(); gg.arc(64, 64, 62, 0, 7); gg.fill(); gg.strokeStyle = '#222'; gg.lineWidth = 6; gg.stroke(); gg.lineWidth = 4; gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(64, 22); gg.moveTo(64, 64); gg.lineTo(92, 70); gg.stroke(); }).t }));
  reloj.position.set(1.4, 1.6, -2.98); g.add(reloj);
  // la lámpara del escritorio: un cono de luz cálida sobre los papeles (con sombras) y el resto en penumbra
  const pie = new THREE.Group(); pie.position.set(-1.05, 0.84, -1.3); g.add(pie);
  caja(pie, 0.22, 0.03, 0.18, mat('#1d1d1d', { metalness: 0.6, roughness: 0.4 }), 0, 0, 0);
  const brazo = caja(pie, 0.03, 0.62, 0.03, mat('#1d1d1d', { metalness: 0.6, roughness: 0.4 }), 0.05, 0.3, 0.05); brazo.rotation.z = -0.25;
  const pantalla = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 16, 1, true), mat('#2f4a2c', { side: THREE.DoubleSide, metalness: 0.3 }));
  pantalla.position.set(0.18, 0.62, 0.12); pantalla.rotation.z = -0.9; pie.add(pantalla);
  const lampara = new THREE.SpotLight('#ffc77a', 34, 9, 0.85, 0.55, 1.6);
  lampara.position.set(-0.85, 1.42, -1.18); lampara.target.position.set(0.1, 0.8, -0.95); g.add(lampara, lampara.target);
  lampara.castShadow = true; lampara.shadow.mapSize.set(512, 512); lampara.shadow.bias = -0.0015; lampara.shadow.camera.near = 0.1; lampara.shadow.camera.far = 9;
  const foco = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe2b0' })); foco.position.copy(lampara.position); g.add(foco);
  const relleno = new THREE.PointLight('#ff9e5a', 1.4, 7, 1.8); relleno.position.set(-0.6, 1.3, -0.6); g.add(relleno);
  const ambiente = new THREE.AmbientLight('#2a2a3a', 0.12); g.add(ambiente);
  // el foco pelado que cuelga del techo (se hamaca y titila)
  const colgante = new THREE.Group(); colgante.position.set(0.3, H, 0.2); g.add(colgante);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 4), mat('#111')); cable.position.y = -0.35; colgante.add(cable);
  const bombita = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd9a0' })); bombita.position.y = -0.74; colgante.add(bombita);
  const luzColgante = new THREE.PointLight('#ffcf9a', 1.6, 6, 1.7); luzColgante.position.y = -0.8; colgante.add(luzColgante);
  luzColgante.castShadow = false;

  // la ventana (atrás, a la derecha): la noche, la luna tapada y la lluvia que corre por el vidrio
  const ventana = new THREE.Group(); ventana.position.set(2.95, 1.75, -2.97); g.add(ventana);
  const cielo = lienzo(256, 256, (gg, w, hh) => {
    const gr = gg.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#0b1222'); gr.addColorStop(1, '#03050a'); gg.fillStyle = gr; gg.fillRect(0, 0, w, hh);
    gg.fillStyle = '#c9d6ee'; gg.globalAlpha = 0.55; gg.beginPath(); gg.arc(180, 60, 22, 0, 7); gg.fill(); gg.globalAlpha = 1;
    gg.fillStyle = 'rgba(20,24,36,.9)'; for (let i = 0; i < 5; i++) { gg.beginPath(); gg.ellipse(60 + i * 50, 70 + (i % 2) * 18, 70, 18, 0, 0, 7); gg.fill(); }
    gg.fillStyle = '#020203'; gg.beginPath(); gg.moveTo(0, hh); for (let x = 0; x <= w; x += 16) gg.lineTo(x, hh - 40 - Math.abs(Math.sin(x * 0.07)) * 50 - (x > 40 && x < 90 ? 70 : 0)); gg.lineTo(w, hh); gg.fill();
    gg.strokeStyle = '#020203'; gg.lineWidth = 5; gg.beginPath(); gg.moveTo(64, hh - 110); gg.lineTo(40, hh - 170); gg.moveTo(64, hh - 110); gg.lineTo(100, hh - 160); gg.moveTo(52, hh - 140); gg.lineTo(30, hh - 150); gg.stroke();
  });
  const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.3), new THREE.MeshBasicMaterial({ map: cielo.t, color: '#9aa4b8' })); ventana.add(vidrio);
  const gotas = lienzo(128, 256, (gg, w, hh) => { for (let i = 0; i < 160; i++) { const x = Math.random() * w, y = Math.random() * hh, l = 6 + Math.random() * 22; const gr = gg.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(200,215,255,0)'); gr.addColorStop(1, 'rgba(200,215,255,.35)'); gg.strokeStyle = gr; gg.lineWidth = 1 + Math.random(); gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x + 1, y + l); gg.stroke(); } });
  gotas.t.wrapS = gotas.t.wrapT = THREE.RepeatWrapping;
  const lluvia = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.3), new THREE.MeshBasicMaterial({ map: gotas.t, transparent: true, depthWrite: false })); lluvia.position.z = 0.005; ventana.add(lluvia);
  const marcoV = mat('#1b130d'); for (const [w2, h2, x2, y2] of [[1.32, 0.07, 0, 0.68], [1.32, 0.07, 0, -0.68], [0.07, 1.4, -0.63, 0], [0.07, 1.4, 0.63, 0], [0.04, 1.3, 0, 0], [1.2, 0.04, 0, 0.05]]) caja(ventana, w2, h2, 0.06, marcoV, x2, y2, 0.02);
  // la luz de la luna (azul y débil) que entra por la ventana; con los relámpagos se pone blanca
  const luna = new THREE.DirectionalLight('#7f9cff', 0.22); luna.position.set(3.5, 2.6, -4.5); luna.target.position.set(-1, 0, 2); g.add(luna, luna.target);

  // el retrato del director (Franba): los ojos se prenden cuando anda cerca (o cuando se le canta)
  const retrato = new THREE.Group(); retrato.position.set(-0.05, 2.1, -2.975); g.add(retrato);
  const cuadroDirector = lienzo(256, 320, (gg, w, hh) => {
    gg.fillStyle = '#1a120c'; gg.fillRect(0, 0, w, hh);
    const gr = gg.createRadialGradient(w / 2, hh * .4, 10, w / 2, hh * .45, hh * .7); gr.addColorStop(0, '#5a4636'); gr.addColorStop(1, '#120c08'); gg.fillStyle = gr; gg.fillRect(14, 14, w - 28, hh - 28);
    gg.fillStyle = '#0d0907'; gg.beginPath(); gg.ellipse(w / 2, hh * .42, 58, 74, 0, 0, 7); gg.fill(); // cabeza
    gg.beginPath(); gg.moveTo(30, hh - 14); gg.quadraticCurveTo(w / 2, hh * .58, w - 30, hh - 14); gg.fill(); // hombros
    gg.fillStyle = '#2b1f17'; gg.fillRect(w / 2 - 46, hh * .36, 92, 10); // anteojos
    gg.strokeStyle = '#b8902e'; gg.lineWidth = 12; gg.strokeRect(6, 6, w - 12, hh - 12);
    gg.fillStyle = '#b8902e'; gg.font = 'bold 18px Georgia'; gg.textAlign = 'center'; gg.fillText('EL DIRECTOR', w / 2, hh - 22);
  });
  retrato.add(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshStandardMaterial({ map: cuadroDirector.t, roughness: 0.6 })));
  const ojosMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: 0 });
  for (const x of [-0.055, 0.055]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), ojosMat); o.position.set(x, 0.07, 0.004); retrato.add(o); }

  // la rejilla del ducto (abajo, en la pared del fondo a la izquierda): por ahí viene la rata
  const rejilla = new THREE.Group(); rejilla.position.set(-2.85, 0.38, -2.96); g.add(rejilla);
  const hueco = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.52), new THREE.MeshBasicMaterial({ color: '#000' })); rejilla.add(hueco);
  const caraRata = lienzo(256, 160, (gg, w, hh) => {
    gg.fillStyle = '#000'; gg.fillRect(0, 0, w, hh);
    const gr = gg.createRadialGradient(w / 2, hh * .6, 6, w / 2, hh * .6, 110); gr.addColorStop(0, '#5c5148'); gr.addColorStop(1, '#000'); gg.fillStyle = gr;
    gg.beginPath(); gg.ellipse(w / 2, hh * .62, 90, 60, 0, 0, 7); gg.fill();
    gg.fillStyle = '#3a312b'; for (const x of [w / 2 - 70, w / 2 + 70]) { gg.beginPath(); gg.ellipse(x, hh * .25, 26, 30, 0, 0, 7); gg.fill(); } // orejas
    gg.fillStyle = '#ffeeaa'; for (const x of [w / 2 - 30, w / 2 + 30]) { gg.beginPath(); gg.arc(x, hh * .52, 9, 0, 7); gg.fill(); }
    gg.fillStyle = '#d8c8b0'; gg.fillRect(w / 2 - 10, hh * .8, 8, 18); gg.fillRect(w / 2 + 2, hh * .8, 8, 18); // dientes
    gg.strokeStyle = '#8a7b6c'; gg.lineWidth = 2; for (const s2 of [-1, 1]) for (let i = 0; i < 3; i++) { gg.beginPath(); gg.moveTo(w / 2 + s2 * 20, hh * .72); gg.lineTo(w / 2 + s2 * 95, hh * .62 + i * 12); gg.stroke(); }
  });
  const rata = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshStandardMaterial({ map: caraRata.t, roughness: 1 })); rata.position.z = 0.004; rata.visible = false; rejilla.add(rata);
  const ojosRata = new THREE.MeshBasicMaterial({ color: '#ffe7a0', transparent: true, opacity: 0 });
  for (const x of [-0.09, 0.09]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.02, 10), ojosRata); o.position.set(x, 0.04, 0.008); rejilla.add(o); }
  const chapa = mat('#6b7177', { metalness: 0.75, roughness: 0.35 });
  for (let i = 0; i < 7; i++) caja(rejilla, 0.86, 0.025, 0.03, chapa, 0, -0.22 + i * 0.073, 0.02);
  for (const x of [-0.43, 0.43]) caja(rejilla, 0.04, 0.56, 0.04, chapa, x, 0, 0.02);
  const luzRejilla = new THREE.SpotLight('#e8f0ff', 0, 3, 0.7, 0.4, 1.5); luzRejilla.position.set(-2.85, 1.1, -2.2); luzRejilla.target.position.set(-2.85, 0.35, -3); g.add(luzRejilla, luzRejilla.target);

  // escritos en las paredes (tiza roja, medio borrados) y manos marcadas al lado de las puertas
  const escrito = (texto, x, y, z, ry, w2 = 1.6, rot = -0.06) => {
    const t = lienzo(512, 160, (gg, w, hh) => { gg.clearRect(0, 0, w, hh); gg.translate(w / 2, hh / 2); gg.rotate(rot); gg.font = 'bold 64px "Comic Sans MS", cursive'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillStyle = 'rgba(150,20,20,.55)'; gg.fillText(texto, 0, 0); gg.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) gg.fillRect((Math.random() - .5) * w, (Math.random() - .5) * hh, 3 + Math.random() * 7, 2 + Math.random() * 5); }).t;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, w2 * 0.31), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
  };
  escrito('NO ESTÁS SOLO', -3.98, 1.9, -1.7, Math.PI / 2);
  escrito('¿QUIÉN TE DEJÓ ENTRAR?', 3.98, 1.95, -1.9, -Math.PI / 2, 1.9, 0.05);
  escrito('6 AM', -1.6, 0.62, -2.97, 0, 0.9, 0.1);
  const mano = lienzo(256, 256, (gg) => { gg.fillStyle = 'rgba(60,20,16,.55)'; for (const [x, y, r] of [[128, 150, 50]]) { gg.beginPath(); gg.ellipse(x, y, r, r * 1.1, 0, 0, 7); gg.fill(); } for (let i = 0; i < 5; i++) { gg.save(); gg.translate(128, 150); gg.rotate(-0.9 + i * 0.42); gg.fillRect(-9, -125, 18, 70); gg.restore(); } }).t;
  for (const [x, z, ry, y] of [[-3.97, 1.65, Math.PI / 2, 1.4], [3.97, -0.62, -Math.PI / 2, 1.1], [3.97, 1.7, -Math.PI / 2, 1.7]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: mano, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); }

  // archivero y estante con trofeos viejos (más cosas = más sombras)
  caja(g, 0.6, 1.3, 0.55, mat('#3d4246', { metalness: 0.5, roughness: 0.5 }), 3.55, 0.65, -2.6);
  for (let i = 0; i < 3; i++) caja(g, 0.5, 0.02, 0.02, mat('#9aa'), 3.55, 0.35 + i * 0.4, -2.31);
  caja(g, 1.6, 0.05, 0.3, madera, -3.1, 1.95, -2.82);
  for (let i = 0; i < 4; i++) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 10), mat('#a88a3a', { metalness: 0.8, roughness: 0.3 })); tr.position.set(-3.7 + i * 0.38, 2.09, -2.82); tr.castShadow = true; g.add(tr); }

  // polvo flotando en el aire (se ve en el cono de la lámpara)
  const NP = 260, pos = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { pos[i * 3] = (Math.random() - 0.5) * 7; pos[i * 3 + 1] = Math.random() * 2.8; pos[i * 3 + 2] = (Math.random() - 0.5) * 5; }
  const geoPolvo = new THREE.BufferGeometry(); geoPolvo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const polvo = new THREE.Points(geoPolvo, new THREE.PointsMaterial({ color: '#d9c7a8', size: 0.012, transparent: true, opacity: 0.55, depthWrite: false })); g.add(polvo);

  // las cosas del escritorio y las paredes proyectan y reciben sombra
  g.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; if (o.geometry?.type === 'BoxGeometry') o.castShadow = true; } });
  return { g, puertas, aspas, lampara, foco, relleno, ambiente, colgante, bombita, luzColgante, vidrio, gotas, luna, ojosMat, rata, ojosRata, luzRejilla, polvo };
}

// ---------------------------------------------------------------- todo junto
export async function crearEscena(lienzoEl) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzoEl, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene(); escena.background = new THREE.Color('#030303');
  escena.fog = new THREE.FogExp2('#030304', 0.075); // la oscuridad se come lo que está lejos
  const despacho = armarDespacho(escena);
  lucesNavidad(THREE, escena, [-1.7, 2.3, -1.9], [1.7, 2.3, -1.9], { cantidad: 18, caida: .2, talla: .043 });
  const cuartos = armarEscuela(escena);
  const ojo = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 80); ojo.position.set(0, 1.45, 1.75);

  // los personajes: Franba, Teo, Maica, Sandra, Vicky, Dobro y el Olcho
  const LOOKS = { franba: { ...POR_ID.franba.look }, teo: { ...POR_ID.teo.look }, vicky: { ...POR_ID.vicky.look }, maica: { ...POR_ID.maica.look }, sandra: { ...POR_ID.sandra.look }, dobro: { ...POR_ID.dobro.look }, olcho: { ...POR_ID.olcho.look } };
  // los ojos que brillan en la oscuridad (dos puntitos que siguen la cabeza de cada uno)
  const COLOR_OJOS = { franba: '#ff2a1a', teo: '#9fe8ff', vicky: '#ffd34a', maica: '#b6ff6a', sandra: '#ff7ad9', dobro: '#ffcf3a', olcho: '#fff0a0' };
  const brillo = lienzo(64, 64, (gg) => { const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); }).t;
  const ojos = {};
  const pjs = {};
  await Promise.all(Object.entries(LOOKS).map(async ([id, look]) => {
    const p = crearPersona(THREE, { ...look, travesuras: {} }, { sombras: false });
    await p.listo.catch(() => {});
    p.animar('quieto', 0); escena.add(p.grupo); p.grupo.visible = false;
    p.grupo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    pjs[id] = p;
    ojos[id] = [0, 1].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo, color: COLOR_OJOS[id], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.setScalar(0.07); escena.add(sp); return sp; });
  }));
  // uno aparte para el susto (así no se mueve el que está en el mapa)
  const susto = {};

  let w = 1, h = 1;
  const medir = () => { w = lienzoEl.clientWidth || 1280; h = lienzoEl.clientHeight || 720; renderer.setSize(w, h, false); ojo.aspect = w / h; ojo.updateProjectionMatrix(); for (const c of Object.values(cuartos)) { c.camara.aspect = w / h; c.camara.updateProjectionMatrix(); } };
  medir(); addEventListener('resize', medir);

  // dónde está cada uno: 'oculto', un cuarto, 'puertaIzq', 'puertaDer'
  function ubicar(id, lugar, { anim = 'quieto' } = {}) {
    const p = pjs[id]; if (!p) return;
    const g = p.grupo;
    if (!lugar || lugar === 'oculto') { g.visible = false; return; }
    g.visible = true;
    if (lugar === 'puertaIzq' || lugar === 'puertaDer') {
      const d = despacho.puertas[lugar === 'puertaIzq' ? 'izq' : 'der'];
      g.position.set(d.x + d.lado * 0.95, 0, 0.5); g.rotation.y = -d.lado * Math.PI / 2 + Math.PI; // mirando hacia adentro
    } else {
      const [cuartoId, spot] = lugar.split(':');
      const c = cuartos[cuartoId]; if (!c) { g.visible = false; return; }
      const pos = c.lugares[spot || id] || c.lugares[id] || c.lugares.lejos || [0, 0, 0];
      g.position.set(c.g.position.x + pos[0], 0, c.g.position.z + pos[2]);
      // mira a la cámara (da más miedo)
      const cam = c.camara.position;
      g.rotation.y = Math.atan2(c.g.position.x + cam.x - g.position.x, cam.z - pos[2]) + Math.PI;
      if (cuartoId === 'ducto') { g.position.y = -0.05; g.rotation.y += Math.PI; } // la rata viene arrastrándose hacia la cámara
    }
    p.animar(anim, 0.4);
  }

  function pizarra(etapa) {
    const pz = cuartos.lab.extra.pizarra; const g = pz.g, W = pz.c.width, H = pz.c.height;
    g.fillStyle = '#1e3a2a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6b4a2a'; g.lineWidth = 18; g.strokeRect(0, 0, W, H);
    g.fillStyle = '#e8f0e0'; g.font = 'bold 46px "Comic Sans MS", cursive';
    const lineas = [['Discurso de hoy:'], ['Discurso de hoy:', 'PUNTO 1:', 'TENEMOS RAZÓN'], ['Discurso de hoy:', 'PUNTO 1:', 'TENEMOS RAZÓN', 'PUNTO 2: IDEM'], ['YA VUELVO.', '— B.']][Math.min(etapa, 3)];
    lineas.forEach((l, i) => g.fillText(l, 50, 80 + i * 70));
    if (etapa >= 2 && etapa < 3) { g.strokeStyle = '#e8f0e0'; g.lineWidth = 6; g.beginPath(); for (let x = 0; x < 380; x += 6) { const y = 470 - Math.exp(x / 85) * 4; x ? g.lineTo(560 + x, y) : g.moveTo(560 + x, y); } g.stroke(); }
    pz.t.needsUpdate = true;
  }
  pizarra(0);
  // compilar de antemano los shaders del despacho y de un cuarto (así el primer cambio de cámara no traba)
  try {
    for (const [id, c] of Object.entries(cuartos)) c.g.visible = id === 'profes';
    despacho.g.visible = false; renderer.compile(escena, cuartos.profes.camara);
    for (const c of Object.values(cuartos)) c.g.visible = false;
    despacho.g.visible = true; renderer.compile(escena, ojo);
  } catch {}

  let yaw = 0, camId = null, tiempo = 0, temblor = 0, sustoActivo = null;
  let relampago = 0, parpadeo = 0, ojosDirector = 0, luzDespachoOn = true;
  const _base = new THREE.Vector3(), _dir = new THREE.Vector3(), _delante = new THREE.Vector3(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0);
  // los ojos siguen la cabeza de cada personaje visible (adelante y un poco arriba del hueso de la cabeza)
  function moverOjos(cam) {
    for (const [id, par] of Object.entries(ojos)) {
      const p = pjs[id], vis = p.grupo.visible;
      par.forEach((o) => (o.visible = vis));
      if (!vis) continue;
      p.cabeza.getWorldPosition(_v);
      _f.set(0, 0, -1).applyQuaternion(p.grupo.quaternion); _r.set(1, 0, 0).applyQuaternion(p.grupo.quaternion);
      const enDucto = p.grupo.position.y < 0;
      par.forEach((o, k) => {
        o.position.copy(_v).addScaledVector(ARRIBA, enDucto ? 0.05 : 0.09).addScaledVector(_f, 0.12).addScaledVector(_r, k ? 0.035 : -0.035);
        // brillan más cuanto más oscuro está donde miran (y titilan un poco)
        o.material.opacity = (cam === ojo && !luzDespachoOn ? 1 : 0.75) * (0.85 + Math.random() * 0.15);
      });
    }
  }
  return {
    renderer, despacho, cuartos, pjs,
    ubicar, pizarra,
    mirar(v) { yaw = v; },
    verCamara(id) { camId = id; },
    temblar(s) { temblor = Math.max(temblor, s); },
    // el susto: el personaje salta encima de la cámara
    asustar(id) {
      const p = pjs[id]; if (!p) return;
      sustoActivo = { id, t: 0 };
      p.grupo.visible = true;
      camId = null;
    },
    // al empezar otra noche (o volver al menú): se termina el susto y se calma la cámara
    calmar() {
      if (sustoActivo) { const p = pjs[sustoActivo.id]; if (p) p.grupo.visible = false; }
      sustoActivo = null; temblor = 0; relampago = 0; parpadeo = 0; camId = null;
      ojo.position.set(0, 1.45, 1.75);
    },
    luzDespacho(v) { luzDespachoOn = !!v; despacho.lampara.intensity = v ? 34 : 0; despacho.relleno.intensity = v ? 1.4 : 0; despacho.luzColgante.intensity = v ? 1.6 : 0; despacho.bombita.material.color.set(v ? '#ffd9a0' : '#1a1410'); despacho.foco.visible = !!v; despacho.ambiente.intensity = v ? 0.12 : 0.015; },
    // un relámpago: la ventana se pone blanca y la luna ilumina todo un instante
    relampago() { relampago = 1; },
    // la lámpara tartamudea (0 a 1: cuánto)
    parpadear(k = 1) { parpadeo = Math.max(parpadeo, k); },
    ojosRetrato(k) { ojosDirector = k; },
    // la rejilla del ducto: la linterna y si la rata está ahí
    rejilla(luzOn, rataAhi) {
      despacho.luzRejilla.intensity = luzOn ? 9 : 0;
      despacho.rata.visible = !!rataAhi && luzOn;
      despacho.ojosRata.opacity = rataAhi ? (luzOn ? 0 : 0.9) : 0;
    },
    cuadro(dt, { puertas, luces }) {
      tiempo += dt;
      despacho.aspas.rotation.z -= dt * 18;
      // el foco colgado se hamaca; la lluvia corre por el vidrio; el polvo flota
      despacho.colgante.rotation.z = Math.sin(tiempo * 0.9) * 0.06; despacho.colgante.rotation.x = Math.sin(tiempo * 0.63) * 0.04;
      despacho.gotas.t.offset.y -= dt * 0.35;
      despacho.polvo.rotation.y += dt * 0.01; despacho.polvo.position.y = Math.sin(tiempo * 0.2) * 0.05;
      // relámpagos: dos fogonazos y se apaga
      if (relampago > 0) {
        relampago = Math.max(0, relampago - dt * 1.6);
        const f = relampago > 0.75 || (relampago > 0.45 && relampago < 0.6) ? 1 : 0;
        despacho.luna.intensity = 0.22 + f * 4.5; despacho.vidrio.material.color.set(f ? '#ffffff' : '#9aa4b8');
      } else { despacho.luna.intensity = 0.22; }
      // la lámpara tartamudea a veces (y siempre un poquito)
      parpadeo = Math.max(0, parpadeo - dt * 0.9);
      if (luzDespachoOn) {
        const corte = parpadeo > 0 && Math.random() < parpadeo * 0.6;
        despacho.lampara.intensity = corte ? 2 : 34 * (0.94 + Math.random() * 0.06);
        despacho.luzColgante.intensity = corte ? 0.1 : 1.6 * (0.8 + Math.random() * 0.2);
        despacho.bombita.material.color.set(corte ? '#3a2a1a' : '#ffd9a0');
      }
      despacho.ojosMat.opacity = ojosDirector * (0.7 + Math.random() * 0.3);
      // las luces de los cuartos titilan de vez en cuando (tubos viejos)
      for (const c of Object.values(cuartos)) {
        if (c.titila > 0) { c.titila -= dt; c.luz.intensity = Math.random() < 0.5 ? c.luz.userData.base * 0.15 : c.luz.userData.base; }
        else { c.luz.intensity = c.luz.userData.base; if (Math.random() < dt * 0.08) c.titila = 0.3 + Math.random() * 0.9; }
      }
      for (const lado of ['izq', 'der']) {
        const d = despacho.puertas[lado];
        d.cerrada += ((puertas[lado] ? 1 : 0) - d.cerrada) * Math.min(1, dt * 14);
        d.persiana.position.y = 1.15 + 2.3 * (1 - d.cerrada);
        d.luz.intensity = luces[lado] ? 6 + Math.random() * 1.5 : 0;
        d.bPuerta.material.emissive.set(puertas[lado] ? '#ff2020' : '#000'); d.bLuz.material.emissive.set(luces[lado] ? '#ffffff' : '#000');
      }
      let cam = ojo;
      // solo se dibuja lo que se ve: el despacho o el cuarto de la cámara (cada cuarto trae sus luces, y
      // tenerlas todas prendidas a la vez hacía que cada pixel calculara más de 20 luces: de ahí el lag)
      const activo = !sustoActivo && camId && cuartos[camId] ? camId : null;
      despacho.g.visible = !activo;
      for (const [id, c] of Object.entries(cuartos)) c.g.visible = id === activo;
      if (activo) {
        const c = cuartos[camId];
        // las cámaras paneo lento de un lado al otro
        const pan = Math.sin(tiempo * 0.35) * 0.28;
        const dir = _dir.set(Math.sin(c.base + pan), 0, Math.cos(c.base + pan));
        const p = c.camara.position;
        c.camara.lookAt(c.g.position.x + p.x + dir.x * 4, c.mira.y, c.g.position.z + p.z + dir.z * 4);
        cam = c.camara;
      } else {
        ojo.rotation.set(0, yaw, 0, 'YXZ'); // yaw positivo = mirar a la izquierda
        ojo.position.set(0, 1.45, 1.75);
      }
      if (sustoActivo) {
        const p = pjs[sustoActivo.id]; sustoActivo.t += dt;
        const k = Math.min(1, sustoActivo.t / 0.25);
        const delante = _delante.set(0, 0, -1).applyEuler(ojo.rotation);
        p.grupo.position.copy(ojo.position).addScaledVector(delante, 1.6 - k * 0.95); p.grupo.position.y = 1.45 - 1.65;
        p.grupo.rotation.y = Math.atan2(ojo.position.x - p.grupo.position.x, ojo.position.z - p.grupo.position.z) + Math.PI; // de frente a vos
        p.animar('g-festeja', dt * 2.2);
        temblor = 0.06;
        cam = ojo;
      }
      // el temblor se aplica solo para este cuadro y después la cámara vuelve a su lugar (antes se iba corriendo)
      _base.copy(cam.position);
      if (temblor > 0) { cam.position.x += (Math.random() - 0.5) * temblor; cam.position.y += (Math.random() - 0.5) * temblor; temblor *= Math.pow(0.9, dt * 60); if (temblor < 0.002) temblor = 0; }
      moverOjos(cam);
      renderer.render(escena, cam);
      cam.position.copy(_base);
    },
    medir,
  };
}
