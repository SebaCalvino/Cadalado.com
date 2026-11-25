// La escena 3D de El escape de Jeffrey: el despacho (donde estás encerrado) y la escuela de noche, con sus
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
];

function armarEscuela(escena) {
  const cuartos = {};
  const nuevo = (id, i, w, d, h, estilo, armar, cam) => {
    const g = new THREE.Group(); g.position.set(200 + i * 40, 0, 0); escena.add(g);
    cuarto(g, w, d, h, estilo);
    const luz = new THREE.PointLight(estilo.luz || '#bcd0ff', (estilo.fuerza || 9) * 1.8, 20, 1.5); luz.position.set(cam.luz?.[0] ?? 0, h - 0.3, cam.luz?.[1] ?? 0); g.add(luz);
    g.add(new THREE.AmbientLight('#8f9ab9', 0.7));
    const camara = new THREE.PerspectiveCamera(62, 16 / 9, 0.05, 60);
    camara.position.set(cam.pos[0], cam.pos[1], cam.pos[2]); g.add(camara);
    const mira = new THREE.Vector3(...cam.mira);
    const base = Math.atan2(mira.x - cam.pos[0], mira.z - cam.pos[2]);
    cuartos[id] = { g, camara, mira, base, lugares: cam.lugares, luz, h, extra: armar?.(g) || {} };
  };
  const madera = mat('#5a3d26'), gris = mat('#6b7075'), blanco = mat('#d9d6cc');

  nuevo('profes', 0, 8, 7, 3, { piso: baldosas('#5a5148', '#4d453d'), paredes: pared('#7d8c74') }, (g) => {
    caja(g, 4.4, 0.08, 1.4, madera, 0, 0.78, 0); for (const x of [-1.9, 1.9]) for (const z of [-0.6, 0.6]) caja(g, 0.08, 0.78, 0.08, madera, x, 0.39, z);
    for (let i = 0; i < 6; i++) caja(g, 0.45, 0.9, 0.45, mat('#26313a'), -1.6 + (i % 3) * 1.6, 0.45, i < 3 ? -1.1 : 1.1);
    caja(g, 0.5, 0.9, 0.4, mat('#222'), 3.6, 0.45, -3.2); // cafetera
    const c = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: cartel('SALA DE PROFESORES', { fondo: '#2e4a2e', color: '#e8f0d8', fuente: 'bold 52px Arial' }) }));
    c.position.set(0, 2.4, -3.48); g.add(c);
  }, { pos: [3.6, 2.6, 3.1], mira: [-0.5, 0.8, -0.5], lugares: { milei: [-1.2, 0, -2.4], vicky: [0, 0, -2.6], trump: [1.2, 0, -2.4], netanyahu: [2.4, 0, -2.6] } });

  nuevo('patio', 1, 12, 10, 4, { piso: baldosas('#4d5c66', '#45535c', 12), paredes: pared('#5f6b78', '#2c3238'), luz: '#9fb4ff', fuerza: 7 }, (g) => {
    caja(g, 0.15, 3, 0.15, gris, 0, 1.5, -4.6); caja(g, 1.2, 0.8, 0.06, blanco, 0, 3.0, -4.5); // aro
    for (const x of [-4, 4]) caja(g, 2.2, 0.45, 0.5, madera, x, 0.4, 2.5);
    const arbol = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 8), mat('#4a3424')); arbol.position.set(-4.5, 1.5, -3); g.add(arbol);
    const copa = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), mat('#2a3d2a')); copa.position.set(-4.5, 3.2, -3); g.add(copa);
  }, { pos: [5.4, 3.4, 4.4], mira: [-1, 0.8, -1], lugares: { milei: [-1.5, 0, -1], trump: [1.5, 0, -2] } });

  nuevo('biblio', 2, 8, 7, 3, { piso: baldosas('#6a4d33', '#5e4430'), paredes: pared('#8a7a5c') }, (g) => {
    const colores = ['#8e2b2b', '#2b4f8e', '#2e7a3b', '#b8862b', '#5a2b7a'];
    for (const z of [-3.2, -1.4, 0.4]) { caja(g, 5.2, 2.4, 0.4, madera, -0.2, 1.2, z); for (let i = 0; i < 24; i++) caja(g, 0.18, 0.34, 0.3, mat(colores[i % 5]), -2.6 + (i % 12) * 0.22 + 0.1, 0.5 + Math.floor(i / 12) * 0.8, z + 0.21); }
  }, { pos: [3.5, 2.6, 3.0], mira: [-1, 0.9, -1], lugares: { milei: [2.2, 0, -0.5] } });

  // el laboratorio de Netanyahu: la pizarra se va llenando a medida que prepara su discurso
  const pizarra = lienzo(1024, 512, () => {});
  nuevo('lab', 3, 9, 7, 3, { piso: baldosas('#3c4a4f', '#344146'), paredes: pared('#5c7d80', '#25383a') }, (g) => {
    for (const x of [-2.4, 0.2, 2.8]) { caja(g, 1.8, 0.9, 0.9, mat('#20292c'), x, 0.45, 0.6); caja(g, 0.1, 0.4, 0.1, gris, x + 0.6, 1.1, 0.6); }
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.1), new THREE.MeshBasicMaterial({ map: pizarra.t })); p.position.set(0, 1.75, -3.47); g.add(p);
    caja(g, 1.4, 2.4, 0.08, mat('#3a2a1a'), 4.4, 1.2, 1.6, Math.PI / 2); // puerta del lab
    return { pizarra };
  }, { pos: [-4.0, 2.6, 3.0], mira: [1, 0.9, -1.2], lugares: { netanyahu0: [0.4, 0, -1.8], netanyahu1: [1.6, 0, -2.6], netanyahu2: [3.9, 0, 1.0] } });

  nuevo('comedor', 4, 11, 8, 3.2, { piso: baldosas('#7a7466', '#6d6759'), paredes: pared('#b39a6b', '#4a3c26'), luz: '#ffe0b0' }, (g) => {
    for (const x of [-3, 0, 3]) for (const z of [-1.6, 1.6]) { caja(g, 2.2, 0.08, 1, mat('#8a8f94'), x, 0.76, z); caja(g, 2.2, 0.45, 0.3, mat('#3d5a8a'), x, 0.45, z - 0.75); }
    const c = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.8), new THREE.MeshBasicMaterial({ map: cartel('SOLO TARJETA O EFECTIVO', { fondo: '#1d1d1d', color: '#ffd36a', fuente: 'bold 46px Arial' }) }));
    c.position.set(0, 2.5, -3.98); g.add(c);
  }, { pos: [5, 2.8, 3.6], mira: [-1, 0.8, -1], lugares: { vicky: [-2.5, 0, -2.6], trump: [1.5, 0, -0.1] } });

  nuevo('cocina', 5, 6, 5, 3, { piso: baldosas('#ddd', '#bbb'), paredes: pared('#c9c9c0') }, null, { pos: [2.5, 2.5, 2], mira: [0, 0.8, 0], lugares: { vicky: [0, 0, -1] } });

  nuevo('banos', 6, 8, 6, 3, { piso: baldosas('#e0e4e8', '#b8c0c8', 10), paredes: pared('#9fb7c2', '#6a7f88'), luz: '#d8f0ff', fuerza: 6 }, (g) => {
    for (let i = 0; i < 4; i++) { caja(g, 0.06, 2, 1.3, mat('#5d7d8a'), -3.0 + i * 1.4, 1, -2.3); caja(g, 1.2, 2, 0.06, mat('#6d8f9c'), -2.3 + i * 1.4, 1, -1.65); }
    for (let i = 0; i < 3; i++) caja(g, 0.9, 0.6, 0.05, mat('#a9c3cf', { metalness: 0.8, roughness: 0.2 }), 3.95, 1.6, -1.6 + i * 1.1, Math.PI / 2);
  }, { pos: [-3.5, 2.6, 2.6], mira: [1, 0.9, -0.5], lugares: { vicky: [1.6, 0, 0.4], trump: [2.4, 0, -1.2] } });

  for (const [id, i, color, luz] of [['pasOeste', 7, '#7b6f5a', [0, -5]], ['pasEste', 8, '#6f7b5a', [0, -5]]]) {
    nuevo(id, i, 3.4, 16, 3, { piso: baldosas('#57524a', '#4b4740'), paredes: pared(color), luz: '#ffeebb', fuerza: 4 }, (g) => {
      for (let k = 0; k < 9; k++) caja(g, 0.5, 1.9, 0.5, mat(k % 2 ? '#3d5a7a' : '#355070'), id === 'pasOeste' ? -1.45 : 1.45, 0.95, -7 + k * 0.55);
      const c = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: cartel('DIRECCIÓN →', { fondo: '#8e1f1f', color: '#fff', fuente: 'bold 56px Arial' }) }));
      c.position.set(0, 2.5, 7.9); c.rotation.y = Math.PI; g.add(c);
    }, { pos: [0, 2.6, 7.6], mira: [0, 0.9, -4], luz, lugares: { lejos: [0.3, 0, -5.5], cerca: [-0.4, 0, 3.6], corre: [0, 0, -7] } });
  }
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
  // la lámpara del escritorio (la única luz del despacho)
  const lampara = new THREE.PointLight('#ffcf8a', 7, 9, 1.5); lampara.position.set(-0.9, 1.6, -0.9); g.add(lampara);
  const foco = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe2b0' })); foco.position.copy(lampara.position); g.add(foco);
  const ambiente = new THREE.AmbientLight('#4a4038', 0.25); g.add(ambiente);
  return { g, puertas, aspas, lampara, foco, ambiente };
}

// ---------------------------------------------------------------- todo junto
export async function crearEscena(lienzoEl) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzoEl, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const escena = new THREE.Scene(); escena.background = new THREE.Color('#050505');
  const despacho = armarDespacho(escena);
  const cuartos = armarEscuela(escena);
  const ojo = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 80); ojo.position.set(0, 1.45, 1.75);

  // los personajes: tres presidentes (Trump, Milei y Netanyahu) y Vicky
  const LOOKS = { trump: { ...POR_ID.trump.look }, milei: { ...POR_ID.milei.look }, vicky: { ...POR_ID.vicky.look }, netanyahu: { ...POR_ID.netanyahu.look } };
  const pjs = {};
  await Promise.all(Object.entries(LOOKS).map(async ([id, look]) => {
    const p = crearPersona(THREE, { ...look, travesuras: {} }, { sombras: false });
    await p.listo.catch(() => {});
    p.animar('quieto', 0); escena.add(p.grupo); p.grupo.visible = false;
    pjs[id] = p;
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

  let yaw = 0, camId = null, tiempo = 0, temblor = 0, sustoActivo = null;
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
    luzDespacho(v) { despacho.lampara.intensity = v ? 7 : 0; despacho.foco.visible = !!v; despacho.ambiente.intensity = v ? 0.25 : 0.02; },
    cuadro(dt, { puertas, luces }) {
      tiempo += dt;
      despacho.aspas.rotation.z -= dt * 18;
      for (const lado of ['izq', 'der']) {
        const d = despacho.puertas[lado];
        d.cerrada += ((puertas[lado] ? 1 : 0) - d.cerrada) * Math.min(1, dt * 14);
        d.persiana.position.y = 1.15 + 2.3 * (1 - d.cerrada);
        d.luz.intensity = luces[lado] ? 6 + Math.random() * 1.5 : 0;
        d.bPuerta.material.emissive.set(puertas[lado] ? '#ff2020' : '#000'); d.bLuz.material.emissive.set(luces[lado] ? '#ffffff' : '#000');
      }
      let cam = ojo;
      if (camId && cuartos[camId]) {
        const c = cuartos[camId];
        // las cámaras paneo lento de un lado al otro
        const pan = Math.sin(tiempo * 0.35) * 0.28;
        const dir = new THREE.Vector3(Math.sin(c.base + pan), 0, Math.cos(c.base + pan));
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
        const delante = new THREE.Vector3(0, 0, -1).applyEuler(ojo.rotation);
        p.grupo.position.copy(ojo.position).addScaledVector(delante, 1.6 - k * 0.95); p.grupo.position.y = 1.45 - 1.65;
        p.grupo.rotation.y = Math.atan2(ojo.position.x - p.grupo.position.x, ojo.position.z - p.grupo.position.z) + Math.PI; // de frente a vos
        p.animar('g-festeja', dt * 2.2);
        temblor = 0.06;
        cam = ojo;
      }
      if (temblor > 0) { cam.position.x += (Math.random() - 0.5) * temblor; cam.position.y += (Math.random() - 0.5) * temblor; temblor *= 0.9; if (temblor < 0.002) temblor = 0; }
      renderer.render(escena, cam);
      if (cam === ojo) ojo.position.set(0, 1.45, 1.75);
    },
    medir,
  };
}
