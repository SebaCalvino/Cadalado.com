// La escena 3D de El basket de Poppy: la cancha (arena del club o el inframundo), los aros, la pelota,
// los personajes del club y Poppy (4 metros, con sus animaciones). Un solo renderer, sin sombras de verdad
// (manchas en el piso) para que ande bien en cualquier compu.
import * as THREE from '/comun/vendor/three.module.min.js';
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID } from '/comun/npcs.js';
import { MeshoptDecoder } from '/comun/vendor/meshopt_decoder.js';
import { L, A, HX, ARO_Y, ARO_R, R_PEL, TABLERO_X, TABLERO_W, TABLERO_Y0, TABLERO_Y1, TRIPLE, TRIPLE_ESQ, ALTO_POPPY, MEDIDOR } from './motor.js?v=4';

export const COLOR_EQ = ['#e2483a', '#3f7ee8'];
export const COLOR_POPPY = '#2a6fd6';

function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); dibujar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, c, g };
}

// ---------------------------------------------------------------- el piso de la cancha
function pisoCancha(infierno) {
  const PX = 64; // pixeles por metro
  const W = Math.round((L + 2) * PX), H = Math.round((A + 2) * PX);
  const { t } = lienzo(W, H, (g) => {
    const m = (v) => v * PX, cx = W / 2, cz = H / 2;
    if (infierno) {
      // piedra quemada con grietas de lava
      g.fillStyle = '#1a0b08'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${40 + Math.random() * 30},${10 + Math.random() * 10},${8},${Math.random() * 0.5})`; g.fillRect(Math.random() * W, Math.random() * H, 3 + Math.random() * 14, 3 + Math.random() * 14); }
      g.lineCap = 'round';
      for (let k = 0; k < 34; k++) {
        let x = Math.random() * W, y = Math.random() * H;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 8; s++) { x += (Math.random() - 0.5) * 120; y += (Math.random() - 0.5) * 120; g.lineTo(x, y); }
        g.strokeStyle = 'rgba(255,90,20,.7)'; g.lineWidth = 1 + Math.random() * 2; g.shadowColor = '#ff4a00'; g.shadowBlur = 10; g.stroke();
      }
      g.shadowBlur = 0;
    } else {
      // parquet de madera: tablas a lo largo
      g.fillStyle = '#c98f52'; g.fillRect(0, 0, W, H);
      const tabla = 0.11 * PX;
      for (let y = 0; y < H; y += tabla) {
        let x = -Math.random() * 300;
        while (x < W) {
          const largo = 120 + Math.random() * 260, tono = 180 + Math.random() * 40;
          g.fillStyle = `rgb(${tono + 25},${tono - 35},${tono - 105})`; g.fillRect(x, y, largo, tabla - 1);
          g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + largo - 1, y, 1, tabla);
          x += largo;
        }
      }
    }
    const linea = infierno ? '#ff5a1f' : '#f8f4ea', pintura = infierno ? 'rgba(120,0,0,.55)' : 'rgba(178,40,40,.82)';
    g.lineWidth = 0.05 * PX; g.strokeStyle = linea;
    if (infierno) { g.shadowColor = '#ff3a00'; g.shadowBlur = 18; }
    // borde y medio
    g.strokeRect(m(1), m(1), m(L), m(A));
    g.beginPath(); g.moveTo(cx, m(1)); g.lineTo(cx, H - m(1)); g.stroke();
    g.beginPath(); g.arc(cx, cz, m(1.8), 0, Math.PI * 2); g.stroke();
    for (const s of [-1, 1]) {
      const ax = cx + s * m(HX), fondo = cx + s * m(L / 2);
      // la pintura (llave)
      g.fillStyle = pintura;
      const x0 = Math.min(fondo, fondo - s * m(5.8));
      g.fillRect(x0, cz - m(2.45), m(5.8), m(4.9)); g.strokeRect(x0, cz - m(2.45), m(5.8), m(4.9));
      // círculo de libres
      g.beginPath(); g.arc(fondo - s * m(5.8), cz, m(1.8), 0, Math.PI * 2); g.stroke();
      // el triple: rectas en las esquinas y el arco
      const angEsq = Math.asin(TRIPLE_ESQ / TRIPLE);
      const xEsq = ax - s * Math.cos(angEsq) * m(TRIPLE);
      g.beginPath(); g.moveTo(fondo, cz - m(TRIPLE_ESQ)); g.lineTo(xEsq, cz - m(TRIPLE_ESQ)); g.stroke();
      g.beginPath(); g.moveTo(fondo, cz + m(TRIPLE_ESQ)); g.lineTo(xEsq, cz + m(TRIPLE_ESQ)); g.stroke();
      // el arco del triple, del lado de la mitad de la cancha
      g.beginPath();
      if (s > 0) g.arc(ax, cz, m(TRIPLE), Math.PI - angEsq, Math.PI + angEsq, false);
      else g.arc(ax, cz, m(TRIPLE), -angEsq, angEsq, false);
      g.stroke();
      // semicírculo bajo el aro
      g.beginPath(); g.arc(ax, cz, m(1.25), s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.stroke();
    }
    g.shadowBlur = 0;
    // el logo del medio
    g.save(); g.translate(cx, cz);
    g.fillStyle = infierno ? 'rgba(255,60,10,.85)' : 'rgba(30,20,10,.55)';
    g.font = `900 ${m(0.7)}px "Barlow Condensed", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (infierno) { g.shadowColor = '#ff2a00'; g.shadowBlur = 30; }
    g.fillText(infierno ? 'INFRAMUNDO' : 'EL BASKET', 0, -m(0.42));
    g.fillText(infierno ? 'NO HAY SALIDA' : 'DE POPPY', 0, m(0.42));
    g.restore();
  });
  t.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: infierno ? 0.9 : 0.35, metalness: 0.05 });
  if (infierno) { mat.emissiveMap = t; mat.emissive = new THREE.Color('#ff6a2a'); mat.emissiveIntensity = 0.4; }
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(L + 2, A + 2), mat);
  piso.rotation.x = -Math.PI / 2;
  return piso;
}

// ---------------------------------------------------------------- aro, tablero y red
function crearAro(s, infierno) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: infierno ? '#2a1a16' : '#1d2a3a', roughness: 0.4, metalness: 0.7 });
  // poste y brazo
  const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.4, 10), metal); poste.position.set(s * (L / 2 + 1.1), 1.7, 0); g.add(poste);
  const brazo = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.16), metal); brazo.position.set(s * (L / 2 + 0.05), 3.35, 0); g.add(brazo);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), new THREE.MeshStandardMaterial({ color: infierno ? '#3a0606' : '#20304a', roughness: 0.6 })); base.position.set(s * (L / 2 + 1.1), 0.25, 0); g.add(base);
  // tablero de vidrio con su recuadro
  const tablero = new THREE.Mesh(new THREE.BoxGeometry(0.04, TABLERO_Y1 - TABLERO_Y0, TABLERO_W), new THREE.MeshStandardMaterial({ color: infierno ? '#ff3a1a' : '#dfefff', transparent: true, opacity: infierno ? 0.35 : 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  tablero.position.set(s * TABLERO_X, (TABLERO_Y0 + TABLERO_Y1) / 2, 0); g.add(tablero);
  const borde = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.05, TABLERO_Y1 - TABLERO_Y0, TABLERO_W)), new THREE.LineBasicMaterial({ color: infierno ? '#ff7a2a' : '#ffffff' }));
  borde.position.copy(tablero.position); g.add(borde);
  const cuadro = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.59, 0.45)), new THREE.LineBasicMaterial({ color: infierno ? '#ffb03a' : '#ffffff' }));
  cuadro.rotation.y = Math.PI / 2; cuadro.position.set(s * (TABLERO_X - 0.03), ARO_Y + 0.2, 0); g.add(cuadro);
  // aro
  const aroMat = new THREE.MeshStandardMaterial({ color: '#ff5a14', roughness: 0.35, metalness: 0.6, emissive: infierno ? '#ff2a00' : '#000', emissiveIntensity: infierno ? 0.8 : 0 });
  const aro = new THREE.Mesh(new THREE.TorusGeometry(ARO_R, 0.018, 8, 32), aroMat); aro.rotation.x = Math.PI / 2; aro.position.set(s * HX, ARO_Y, 0); g.add(aro);
  const soporte = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 0.12), aroMat); soporte.position.set(s * (TABLERO_X - 0.08), ARO_Y, 0); g.add(soporte);
  // la red: líneas que se estiran cuando entra la pelota (en el infierno, cadenas)
  const N = 12, filas = 4, pos = [];
  const punto = (i, f, sw = 0) => { const a = (i / N) * Math.PI * 2, r = ARO_R * (1 - f * 0.12), y = -f * 0.13; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let f = 0; f < filas; f++) for (let i = 0; i < N; i++) { const a = punto(i, f), b = punto(i + 1, f + 1), c = punto(i - 1, f + 1); pos.push(...a, ...b, ...a, ...c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const red = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: infierno ? '#8a8078' : '#f4f4f4', transparent: true, opacity: 0.9 }));
  red.position.set(s * HX, ARO_Y, 0); g.add(red);
  red.userData.base = Float32Array.from(pos);
  // fuego en el aro (se prende con el que está en llamas, y siempre en el infierno)
  const fuego = llamas(infierno ? 60 : 40, 0.35, 0.6);
  fuego.position.set(s * HX, ARO_Y, 0); fuego.visible = infierno; g.add(fuego);
  return { g, aro, red, fuego, s, sacude: 0 };
}

// partículas de fuego (puntos que suben y se apagan)
let texChispa = null;
function chispa() {
  texChispa ??= lienzo(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(255,170,40,.9)'); gr.addColorStop(1, 'rgba(255,40,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }).t;
  return texChispa;
}
function llamas(n, radio, alto, tam = 0.32) {
  const pos = new Float32Array(n * 3), vida = new Float32Array(n);
  for (let i = 0; i < n; i++) { vida[i] = Math.random(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: chispa(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb050' }));
  p.frustumCulled = false;
  p.userData = { vida, radio, alto, n };
  return p;
}
function animarLlamas(p, dt) {
  const { vida, radio, alto, n } = p.userData, pos = p.geometry.attributes.position.array;
  for (let i = 0; i < n; i++) {
    vida[i] += dt * (0.9 + (i % 5) * 0.15);
    if (vida[i] > 1) vida[i] -= 1;
    const a = i * 2.39996 + vida[i] * 2, r = radio * (1 - vida[i] * 0.7);
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = vida[i] * alto; pos[i * 3 + 2] = Math.sin(a) * r;
  }
  p.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- el lugar: arena del club o inframundo
function arena(escena, infierno) {
  const cosas = { lava: null, llamas: [], ojos: null, publico: null, pantalla: null, brasas: null };
  if (!infierno) {
    escena.background = new THREE.Color('#0b0d14');
    escena.fog = new THREE.Fog('#0b0d14', 40, 90);
    escena.add(new THREE.HemisphereLight('#dfe8ff', '#3a2a1a', 1.1));
    const sol = new THREE.DirectionalLight('#fff4e0', 1.6); sol.position.set(4, 20, 8); escena.add(sol);
    // piso de afuera y tribunas
    const afuera = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.MeshStandardMaterial({ color: '#1a1d27', roughness: 0.9 }));
    afuera.rotation.x = -Math.PI / 2; afuera.position.y = -0.01; escena.add(afuera);
    const grada = new THREE.MeshStandardMaterial({ color: '#262b3a', roughness: 0.85 });
    const caras = [];
    for (let fila = 0; fila < 9; fila++) {
      for (const lado of [-1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(L + 10, 0.5, 1), grada); b.position.set(0, 0.25 + fila * 0.5, lado * (A / 2 + 3 + fila)); escena.add(b);
        for (let i = 0; i < 46; i++) caras.push([-(L + 8) / 2 + i * ((L + 8) / 45) + (Math.random() - 0.5) * 0.3, 0.9 + fila * 0.5, lado * (A / 2 + 3 + fila), lado]);
      }
      for (const lado of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, A + 8), grada); b.position.set(lado * (L / 2 + 4.5 + fila), 0.25 + fila * 0.5, 0); escena.add(b);
        for (let i = 0; i < 22; i++) caras.push([lado * (L / 2 + 4.5 + fila), 0.9 + fila * 0.5, -(A + 6) / 2 + i * ((A + 6) / 21), 0]);
      }
    }
    // público: cajitas de colores (una sola malla, se mueven al ritmo de los dobles)
    const geo = new THREE.BoxGeometry(0.36, 0.62, 0.3);
    const pub = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), caras.length);
    const colores = ['#e2483a', '#3f7ee8', '#f4f1ea', '#c5f04a', '#ffd34a', '#7a5cff', '#2a2a2a', '#ff7a45'];
    const mtx = new THREE.Matrix4(), col = new THREE.Color();
    caras.forEach((c, i) => { mtx.makeTranslation(c[0], c[1], c[2]); pub.setMatrixAt(i, mtx); pub.setColorAt(i, col.set(colores[(Math.random() * colores.length) | 0]).multiplyScalar(0.55)); });
    escena.add(pub);
    cosas.publico = { malla: pub, caras, salto: 0 };
    // el tablero electrónico colgado arriba del medio
    const pantalla = lienzo(512, 256, () => {});
    const cubo = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.7, 3.4), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 || i === 3 ? new THREE.MeshStandardMaterial({ color: '#111' }) : new THREE.MeshBasicMaterial({ map: pantalla.t }))));
    cubo.position.set(0, 11, 0); escena.add(cubo);
    cosas.pantalla = { ...pantalla, cubo };
    // luces del techo
    for (const x of [-9, 0, 9]) { const l = new THREE.PointLight('#fff2dc', 40, 30, 1.6); l.position.set(x, 13, 0); escena.add(l); }
    return cosas;
  }
  // ---------------- inframundo
  escena.background = new THREE.Color('#120302');
  escena.fog = new THREE.FogExp2('#2a0503', 0.028);
  // pocas luces: cada luz se calcula en cada pixel de cada cosa, y en notebooks el inframundo se arrastraba
  // (antes eran 2 direccionales + 3 puntuales; el rojo de la lava ahora lo da el cielo/suelo de la hemisférica)
  escena.add(new THREE.HemisphereLight('#ffb59a', '#7a1606', 1.9));
  const sol = new THREE.DirectionalLight('#ffe2d0', 1.5); sol.position.set(2, 14, 14); escena.add(sol);
  const brillo = new THREE.PointLight('#ff3a10', 90, 40, 1.4); brillo.position.set(0, 7, -2); escena.add(brillo);
  // mar de lava alrededor (la textura corre despacio)
  const lv = lienzo(256, 256, (g, w, h) => {
    g.fillStyle = '#7a0f00'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const gr = g.createRadialGradient(Math.random() * w, Math.random() * h, 0, Math.random() * w, Math.random() * h, 20 + Math.random() * 50); gr.addColorStop(0, 'rgba(255,220,80,.9)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(30,0,0,.5)'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 5 + Math.random() * 12, Math.random() * 3, 0, 7); g.fill(); }
  });
  lv.t.wrapS = lv.t.wrapT = THREE.RepeatWrapping; lv.t.repeat.set(8, 6);
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.MeshBasicMaterial({ map: lv.t, color: '#ffffff' }));
  lava.rotation.x = -Math.PI / 2; lava.position.y = -0.6; escena.add(lava);
  cosas.lava = lv.t;
  // la cancha flota sobre una losa de piedra
  const losa = new THREE.Mesh(new THREE.BoxGeometry(L + 4, 1.2, A + 4), new THREE.MeshStandardMaterial({ color: '#1c0d0a', roughness: 1 }));
  losa.position.y = -0.62; escena.add(losa);
  // columnas de piedra con fuego arriba
  const piedra = new THREE.MeshStandardMaterial({ color: '#2a1410', roughness: 1, flatShading: true });
  // (del lado de la cámara no hay nada: no tapan la jugada)
  for (const [x, z] of [[-18.5, -10], [-18.5, 6], [18.5, -10], [18.5, 6], [0, -13.5], [-9, -13.5], [9, -13.5]]) {
    const alto = 5 + Math.random() * 4;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, alto, 6), piedra); c.position.set(x, alto / 2 - 0.6, z); escena.add(c);
    const f = llamas(50, 0.6, 2.4, 0.6); f.position.set(x, alto - 0.6, z); escena.add(f); cosas.llamas.push(f);
  }
  // la tribuna de las sombras: siluetas con ojos que brillan (te miran)
  const sombras = [], ojos = [];
  for (let i = 0; i < 110; i++) {
    const lado = -1, a = Math.random();
    const x = -L / 2 - 2 + a * (L + 4), z = lado * (A / 2 + 2.5 + Math.random() * 9), y = 0.4 + (Math.abs(z) - A / 2 - 2.5) * 0.55;
    sombras.push([x, y, z]); ojos.push([x - 0.08, y + 0.55, z - lado * 0.21], [x + 0.08, y + 0.55, z - lado * 0.21]);
  }
  const silueta = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 1.3, 5), new THREE.MeshBasicMaterial({ color: '#050101' }), sombras.length);
  const mtx = new THREE.Matrix4();
  sombras.forEach((s, i) => { mtx.makeTranslation(s[0], s[1], s[2]); silueta.setMatrixAt(i, mtx); });
  escena.add(silueta);
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(ojos.flat(), 3));
  const ojosP = new THREE.Points(og, new THREE.PointsMaterial({ size: 0.16, color: '#ff2a10', map: chispa(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  escena.add(ojosP); cosas.ojos = ojosP;
  // brasas en el aire
  const n = 200, bp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { bp[i * 3] = (Math.random() - 0.5) * 60; bp[i * 3 + 1] = Math.random() * 18; bp[i * 3 + 2] = (Math.random() - 0.5) * 44; }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  const brasas = new THREE.Points(bg, new THREE.PointsMaterial({ size: 0.12, color: '#ff8a3a', map: chispa(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  escena.add(brasas); cosas.brasas = brasas;
  // cadenas colgando del cielo
  const cadena = new THREE.MeshStandardMaterial({ color: '#3a302a', metalness: 0.8, roughness: 0.5 });
  for (let i = 0; i < 10; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 14, 5), cadena);
    c.position.set((Math.random() - 0.5) * 34, 14, (Math.random() - 0.5) * 26); c.rotation.z = (Math.random() - 0.5) * 0.2; escena.add(c);
  }
  return cosas;
}

// ---------------------------------------------------------------- la pelota
function crearPelota() {
  const { t } = lienzo(256, 128, (g, w, h) => {
    g.fillStyle = '#d8661f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = '#1b0d05'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    for (const x of [w / 4, (3 * w) / 4]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.14, h / 2, 0, 0, 7); g.stroke();
    g.beginPath(); g.ellipse(0, h / 2, w * 0.14, h / 2, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(w, h / 2, w * 0.14, h / 2, 0, 0, 7); g.stroke();
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(R_PEL, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: 0.65 }));
  return m;
}

// ---------------------------------------------------------------- Poppy (solo en el inframundo)
let promesaPoppy = null;
function cargarPoppy() {
  promesaPoppy ??= new Promise((ok, mal) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/comun/modelos/poppy.glb?v=2', ok, undefined, mal));
  return promesaPoppy;
}
async function crearPoppy(escena, alto = ALTO_POPPY) {
  const g = await cargarPoppy();
  // hay una sola Poppy: se usa la escena del archivo tal cual (sin clonar el esqueleto)
  const raiz = new THREE.Group(), m = g.scene;
  m.scale.setScalar(1); m.position.set(0, 0, 0);
  raiz.add(m);
  m.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(m);
  const k = alto / Math.max(0.5, caja.max.y - caja.min.y);
  m.scale.setScalar(k); m.position.y = -caja.min.y * k;
  m.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    // el archivo trae material "físico" con barniz (clearcoat): es el más caro de dibujar. Con el estándar se ve casi igual.
    if (o.material?.isMeshPhysicalMaterial) {
      const v = o.material, n = new THREE.MeshStandardMaterial();
      for (const k of ['map', 'normalMap', 'normalScale', 'roughnessMap', 'metalnessMap', 'aoMap', 'aoMapIntensity', 'emissiveMap', 'emissive', 'emissiveIntensity', 'color', 'roughness', 'metalness', 'transparent', 'opacity', 'alphaTest', 'side']) if (v[k] !== undefined) n[k] = v[k]?.clone && !v[k].isTexture ? v[k].clone() : v[k];
      n.name = v.name; o.material = n; v.dispose();
    }
    if (o.material) o.material.envMapIntensity = 0.6;
  });
  // (el avance de la caminata ya viene fijado en el archivo: lo mueve el juego)
  const clips = {};
  for (const a of g.animations) clips[a.name] = a;
  const mixer = new THREE.AnimationMixer(m);
  const acciones = Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, mixer.clipAction(c)]));
  acciones.susto.setLoop(THREE.LoopOnce); acciones.susto.clampWhenFinished = true;
  let actual = null;
  const poner = (n, fundido = 0.2, escala = 1) => {
    const a = acciones[n]; if (!a) return;
    a.timeScale = escala;
    if (a === actual) return;
    a.reset().play();
    if (actual) actual.crossFadeTo(a, fundido, false);
    actual = a;
  };
  poner('quieto', 0);
  // la cabeza (para la cámara del susto y los ojos)
  let cabeza = null, mano = null;
  m.traverse((o) => { if (!o.isBone) return; if (!cabeza && /^head_\d/i.test(o.name)) cabeza = o; if (!mano && /^hand_r_\d/i.test(o.name)) mano = o; });
  // sombra y luz roja que lo sigue (los ojos)
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.02; raiz.add(sombra);
  const luz = new THREE.PointLight(alto >= 6 ? '#bfe3ff' : '#ff2010', alto >= 6 ? 22 : 14, alto >= 6 ? 14 : 9, 1.6); luz.position.set(0, alto * 0.85, 0.6); raiz.add(luz);
  const aura = null; // sin aura de chispas en Imposible: se veía raro (la luz fría y los 6 m ya lo distinguen)
  escena.add(raiz);
  return { raiz, m, mixer, poner, acciones, cabeza, mano, luz, aura, alto, actualDe: () => actual };
}

// ---------------------------------------------------------------- todo junto
export function crearEscena(canvas, { modo = 'clasico', calidad = 1 } = {}) {
  const infierno = modo === 'inframundo';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad > 0.7, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, calidad > 0.7 ? 1.5 : 1));
  // si la placa de video se reinicia (Windows lo hace si un cuadro tarda demasiado) three.js se recupera solo
  // cuando vuelve el contexto: no lo damos por perdido y avisamos
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); canvas.dispatchEvent(new CustomEvent('bk-gpu', { bubbles: true, detail: 'perdida' })); });
  canvas.addEventListener('webglcontextrestored', () => canvas.dispatchEvent(new CustomEvent('bk-gpu', { bubbles: true, detail: 'vuelve' })));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  window.__bkRenderer = renderer; // para mirar desde la consola (programas de la placa, cuadros)
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = infierno ? 1.05 : 1.15;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 160);
  camara.position.set(0, 9, 20);
  const cosas = arena(escena, infierno);
  const piso = pisoCancha(infierno); escena.add(piso);
  const aros = [crearAro(1, infierno), crearAro(-1, infierno)]; aros.forEach((a) => escena.add(a.g));
  const pelota = crearPelota(); escena.add(pelota);
  const sombraPel = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.4, depthWrite: false }));
  sombraPel.rotation.x = -Math.PI / 2; escena.add(sombraPel);
  const fuegoPel = llamas(40, 0.12, 0.7, 0.28); fuegoPel.visible = false; escena.add(fuegoPel);
  // el aro de tu jugador en el piso y la flecha
  const marcaMat = new THREE.MeshBasicMaterial({ color: '#c5f04a', transparent: true, opacity: 0.9, depthWrite: false });
  const marca = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.6, 32), marcaMat); marca.rotation.x = -Math.PI / 2; marca.position.y = 0.03; escena.add(marca);
  const flecha = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 4), marcaMat); flecha.rotation.x = Math.PI; escena.add(flecha);

  const jug = new Map(); // id → { j, p (persona) o poppy, pivote, listo }
  let poppy = null, modoCam = 'tv', reloj = 0, temblor = 0, susto = null;
  const camObj = new THREE.Vector3(0, 1, 0), camPos = new THREE.Vector3(0, 9, 20);
  const medir = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
  };
  medir(); addEventListener('resize', medir);

  async function armar(jugadores) {
    const promesas = [];
    for (const j of jugadores) {
      const pivote = new THREE.Group(); escena.add(pivote);
      const aro = new THREE.Mesh(new THREE.RingGeometry(j.poppy ? 1.05 : 0.36, j.poppy ? 1.2 : 0.44, 28), new THREE.MeshBasicMaterial({ color: j.poppy ? '#ff2010' : COLOR_EQ[j.eq], transparent: true, opacity: 0.75, depthWrite: false }));
      aro.rotation.x = -Math.PI / 2; aro.position.y = 0.025; pivote.add(aro);
      const Lj = { j, pivote, aro, listo: false, clave: '', t: 0 };
      if (j.poppy) {
        promesas.push(crearPoppy(escena, j.alto || ALTO_POPPY).then((pp) => { poppy = pp; Lj.poppy = pp; Lj.listo = true; }).catch((e) => console.error(e)));
      } else {
        const look = { ...(POR_ID[j.npc]?.look || {}), travesuras: {}, alBailar: null, alGesto: null };
        const p = crearPersona(THREE, look, { sombras: false });
        pivote.add(p.grupo); Lj.p = p;
        const sombra = new THREE.Mesh(new THREE.CircleGeometry(0.35, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
        sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.02; pivote.add(sombra);
        promesas.push(p.listo?.then(() => { Lj.listo = true; }));
      }
      jug.set(j.id, Lj);
    }
    await Promise.all(promesas.filter(Boolean));
    await renderer.compileAsync?.(escena, camara).catch(() => {});
  }

  // animación de cada personaje según lo que hace. La velocidad del paso sigue a la de la persona (no patina),
  // para atrás camina de espaldas, el tiro sube los brazos a medida que se carga el medidor y en el aire los brazos van arriba.
  const clip = (Lj, n, op) => Lj.p.clip?.(n, op);
  function claveDe(j, celebra) {
    const v = Math.hypot(j.vx || 0, j.vz || 0);
    const ang = j.ang ?? 0, adelante = (j.vx || 0) * Math.cos(ang) + (j.vz || 0) * Math.sin(ang);
    if (j.accion === 'volcada') return 'volcada';
    if (j.cargando) return 'carga';
    if (j.accion === 'tiro') return 'suelta';
    if (j.y > 0.2) return 'salta';
    if (j.accion === 'robo') return 'roba';
    if (j.accion === 'giro' || j.accion === 'cruce') return 'pique';
    if (j.accion === 'pasoAtras') return 'atras';
    if (j.mareado > 0) return 'mareado';
    if (celebra && v < 2) return 'festeja';
    if (v > 0.5 && adelante < -0.55 * v) return v > 3 ? 'atrasRapido' : 'atras';
    return v > 5.6 ? 'pique' : v > 4.1 ? 'corre' : v > 2.3 ? 'trota' : v > 0.45 ? 'camina' : 'quieto';
  }
  function animarPersona(Lj, j, dt, celebra) {
    if (!Lj.listo || !Lj.p.clip) { Lj.p.animar?.('quieto', dt); return; }
    const clave = claveDe(j, celebra);
    if (clave !== Lj.clave) {
      const dur = (MEDIDOR[j.tipoTiro] || 0.6) * 0.82;
      if (clave === 'quieto') clip(Lj, ['Short_Breathe_and_Look_Around', 'Idle'], { vez: false, fundido: 0.3 });
      else if (clave === 'camina') clip(Lj, ['Walking'], { vez: false, dur: 1.05, fundido: 0.25 });
      else if (clave === 'trota') clip(Lj, ['Running'], { vez: false, dur: 0.82, fundido: 0.2 });
      else if (clave === 'corre') clip(Lj, ['Running'], { vez: false, dur: 0.64, fundido: 0.18 });
      else if (clave === 'pique') clip(Lj, ['RunFast', 'run_fast_2', 'Running'], { vez: false, dur: 0.5, fundido: 0.15 });
      else if (clave === 'atras' || clave === 'atrasRapido') clip(Lj, ['Walk_Backward', 'Walk_Backward_inplace', 'Walking'], { vez: false, dur: clave === 'atras' ? 1 : 0.7, fundido: 0.2 });
      // el tiro: de agacharse a los brazos arriba mientras se llena el medidor, y al soltar termina el salto
      else if (clave === 'carga') clip(Lj, ['Hop_with_Arms_Raised', 'Cheer_with_Both_Hands'], { desde: 0.08, hasta: 0.42, dur, fundido: 0.08 });
      else if (clave === 'suelta') clip(Lj, ['Hop_with_Arms_Raised', 'Cheer_with_Both_Hands'], { desde: 0.42, hasta: 0.8, dur: 0.42, fundido: 0.05 });
      else if (clave === 'salta') clip(Lj, ['Hop_with_Arms_Raised', 'Jump_Over_Obstacle'], { desde: 0.25, hasta: 0.62, dur: 0.55, fundido: 0.06 });
      else if (clave === 'volcada') clip(Lj, ['Hop_with_Arms_Raised', 'Jump_Over_Obstacle'], { desde: 0.2, hasta: 0.6, dur: 0.6, fundido: 0.05 });
      else if (clave === 'roba') clip(Lj, ['Punch_Combo', 'Left_Hook_from_Guard', 'Running'], { desde: 0.05, hasta: 0.3, dur: 0.26, fundido: 0.05 });
      else if (clave === 'mareado') clip(Lj, ['Unsteady_Walk', 'Headache_Relief', 'Walking'], { vez: false, fundido: 0.12 });
      else if (clave === 'festeja') clip(Lj, [Lj.p.look?.clips?.festeja, 'Hop_with_Arms_Raised', 'Cheer_with_Both_Hands'].flat().filter(Boolean), { vez: false, fundido: 0.25 });
      Lj.clave = clave;
    }
    Lj.p.animar('clip', dt);
  }
  function animarPoppy(Lj, j, dt) {
    const pp = Lj.poppy; if (!pp) return;
    if (susto) return; // durante el susto lo maneja el susto
    const v = Math.hypot(j.vx || 0, j.vz || 0);
    if (pp.aura) animarLlamas(pp.aura, dt);
    // te baila: da vueltas y rebota (con la caminata a toda velocidad)
    if (j.accion === 'baile') { pp.poner('camina', 0.1, 2.6); pp.baile = (pp.baile || 0) + dt; pp.raiz.rotation.y += pp.baile * 0.25; pp.raiz.position.y = Math.abs(Math.sin(pp.baile * 9)) * 0.35; pp.mixer.update(dt); return; }
    pp.baile = 0;
    if (j.accion === 'jueguitos') { pp.poner('quieto', 0.2, 1.6); pp.mixer.update(dt); return; }
    if (j.accion === 'volcada' || j.y > 0.3) pp.poner('corre3', 0.12, 1.4);
    else if (v > 6) pp.poner('corre4', 0.2, Math.min(1.8, v / 6));
    else if (v > 3) pp.poner('corre2', 0.2, Math.min(1.6, v / 4));
    else if (v > 0.5) pp.poner('camina', 0.25, Math.max(0.7, v / 1.6));
    else pp.poner('quieto', 0.35, 1);
    pp.mixer.update(dt);
  }

  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  let mio = null, ultimoMarcador = '', publicoSalto = 0, alPicar = null;
  function actualizar(v, dt, { mios = [], celebra = null } = {}) {
    reloj += dt;
    if (!v) { render(dt); return; }
    // jugadores
    const miId = Object.entries(v.mando || {}).find(([h]) => mios.includes(h))?.[1];
    mio = miId;
    for (const j of v.jug) {
      const Lj = jug.get(j.id); if (!Lj) continue;
      Lj.pivote.position.set(j.x, 0, j.z);
      const ang = j.ang ?? 0;
      if (j.poppy) {
        if (Lj.poppy) { Lj.poppy.raiz.position.set(j.x, j.y, j.z); Lj.poppy.raiz.rotation.y = Math.PI / 2 - ang; }
        animarPoppy(Lj, j, dt);
      } else {
        Lj.p.grupo.rotation.y = -ang - Math.PI / 2;
        Lj.p.grupo.position.y = j.y;
        animarPersona(Lj, j, dt, celebra === j.eq || (celebra === 'gana' && v.ganador === j.eq));
      }
      Lj.aro.material.opacity = j.id === miId ? 0 : 0.6;
    }
    // tu jugador
    const yo = v.jug.find((j) => j.id === miId);
    marca.visible = flecha.visible = !!yo;
    if (yo) { marca.position.set(yo.x, 0.03, yo.z); flecha.position.set(yo.x, (yo.poppy ? ALTO_POPPY : 2.2) + 0.45 + Math.sin(reloj * 5) * 0.06 + yo.y, yo.z); flecha.rotation.y += dt * 2; }
    // pelota: si la tiene alguien, picando al costado (o arriba, si está por tirar)
    const p = v.pel, dueno = v.jug.find((j) => j.id === p.duenio);
    if (dueno && (p.estado === 'control' || p.estado === 'volcada')) {
      const Lj = jug.get(dueno.id);
      // la mano de verdad (el hueso), si el modelo ya cargó
      const hueso = dueno.poppy ? Lj?.poppy?.mano : Lj?.listo ? Lj.p?.manos?.derecha : null;
      if (hueso) hueso.getWorldPosition(_w); else _w.set(dueno.x + Math.cos(dueno.ang) * 0.35, (dueno.poppy ? ALTO_POPPY * 0.4 : 0.9) + dueno.y, dueno.z + Math.sin(dueno.ang) * 0.35);
      if (dueno.accion === 'jueguitos') {
        // jueguitos: la pelota sube y baja arriba de la mano, cada vez más alto
        Lj.jg = (Lj.jg || 0) + dt;
        pelota.position.set(_w.x, _w.y + 0.2 + Math.abs(Math.sin(Lj.jg * 6)) * (0.8 + Math.min(1.6, Lj.jg)), _w.z);
      } else if (dueno.cargando || p.estado === 'volcada' || dueno.y > 0.2) {
        // en las manos: mientras se carga el tiro sube de la mano a arriba de la cabeza (la forma de tiro)
        const cab = dueno.poppy ? Lj?.poppy?.cabeza : Lj?.listo ? Lj.p?.cabeza : null;
        if (cab) cab.getWorldPosition(_v); else _v.set(dueno.x, (dueno.poppy ? ALTO_POPPY : 1.75) + dueno.y, dueno.z);
        _v.y += dueno.poppy ? 0.45 : 0.32; _v.x += Math.cos(dueno.ang) * 0.18; _v.z += Math.sin(dueno.ang) * 0.18;
        const k = dueno.cargando ? Math.min(1, (dueno.carga || 0) * 1.6) : 1;
        pelota.position.copy(_w).lerp(_v, k);
      } else {
        // picando: de la mano al piso y vuelta, al ritmo de los pasos (más rápido corriendo)
        const v = Math.hypot(dueno.vx, dueno.vz);
        Lj.pique = (Lj.pique || 0) + dt * (v > 3 ? 2.6 : v > 0.5 ? 2 : 1.6);
        const f = Lj.pique % 1;
        const baja = f < 0.45 ? f / 0.45 : 1 - (f - 0.45) / 0.55; // baja rápido, sube un poco más lento
        const altoMano = Math.max(0.35, _w.y - 0.12);
        // la pelota va un poco adelante de la mano, en la dirección en la que corre
        const ax = Math.cos(dueno.ang), az = Math.sin(dueno.ang);
        pelota.position.set(_w.x + ax * 0.1 * baja + dueno.vx * 0.04, R_PEL + (altoMano - R_PEL) * (1 - baja), _w.z + az * 0.1 * baja + dueno.vz * 0.04);
        if (baja > 0.97 && !Lj.sonoPique) { Lj.sonoPique = true; alPicar?.(dueno.poppy ? 1 : 0.55); }
        if (baja < 0.5) Lj.sonoPique = false;
      }
    } else pelota.position.set(p.x, p.y, p.z);
    pelota.rotation.x += dt * 8; pelota.rotation.z += dt * 3;
    sombraPel.position.set(pelota.position.x, 0.02, pelota.position.z);
    fuegoPel.visible = !!v.fuego;
    if (fuegoPel.visible) { fuegoPel.position.copy(pelota.position); animarLlamas(fuegoPel, dt); }
    // aros: el que tiene a alguien prendido fuego también se prende
    for (const a of aros) {
      if (a.sacude > 0) {
        a.sacude = Math.max(0, a.sacude - dt * 1.6);
        const pos = a.red.geometry.attributes.position.array, base = a.red.userData.base;
        for (let i = 0; i < pos.length; i += 3) { const f = -base[i + 1] / 0.52; pos[i] = base[i] * (1 - a.sacude * f * 0.35); pos[i + 2] = base[i + 2] * (1 - a.sacude * f * 0.35); pos[i + 1] = base[i + 1] * (1 + a.sacude * 0.5); }
        a.red.geometry.attributes.position.needsUpdate = true;
      }
      a.fuego.visible = infierno || (!!v.fuego && v.jug.find((j) => j.id === v.fuego)?.eq === (a.s > 0 ? 0 : 1));
      if (a.fuego.visible) animarLlamas(a.fuego, dt);
    }
    // el tablero colgado: el marcador
    if (cosas.pantalla) {
      const clave = `${v.marcador[0]}-${v.marcador[1]}-${Math.ceil(v.tiempo)}`;
      if (clave !== ultimoMarcador) {
        ultimoMarcador = clave;
        const g = cosas.pantalla.g; g.fillStyle = '#05070c'; g.fillRect(0, 0, 512, 256);
        g.font = '900 120px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = COLOR_EQ[0]; g.fillText(String(v.marcador[0]), 128, 110); g.fillStyle = COLOR_EQ[1]; g.fillText(String(v.marcador[1]), 384, 110);
        g.fillStyle = '#ffd34a'; g.font = '700 54px "JetBrains Mono", monospace';
        const s = Math.max(0, Math.ceil(v.tiempo)); g.fillText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 256, 210);
        cosas.pantalla.t.needsUpdate = true;
      }
    }
    // público: salta cuando hay doble
    if (cosas.publico) {
      publicoSalto = Math.max(0, publicoSalto - dt * 0.5);
      if (publicoSalto > 0 || reloj % 0.5 < dt) {
        const { malla, caras } = cosas.publico, mtx = new THREE.Matrix4();
        for (let i = 0; i < caras.length; i += 1) {
          const c = caras[i], y = c[1] + (publicoSalto > 0 ? Math.abs(Math.sin(reloj * 9 + i)) * 0.35 * publicoSalto : Math.sin(reloj * 1.3 + i) * 0.03);
          mtx.makeTranslation(c[0], y, c[2]); malla.setMatrixAt(i, mtx);
        }
        malla.instanceMatrix.needsUpdate = true;
      }
    }
    camaraSigue(v, yo, dt);
    render(dt);
  }
  // Resolución que se ajusta sola: si la compu no llega a ~45 cuadros por segundo, se dibuja con menos pixeles
  // (se nota poco y anda mucho más fluido); si sobra, vuelve a subir.
  const maxRatio = Math.min(devicePixelRatio || 1, calidad > 0.7 ? 1.5 : 1);
  let ratio = maxRatio, promedio = 1 / 60, tiempoLento = 0, tiempoRapido = 0;
  function ajustarResolucion(dt) {
    if (!(dt > 0) || dt > 0.5) return; // pestaña de vuelta o pausa: no cuenta
    promedio += (dt - promedio) * 0.08;
    if (promedio > 1 / 45) { tiempoLento += dt; tiempoRapido = 0; } else if (promedio < 1 / 58) { tiempoRapido += dt; tiempoLento = 0; } else { tiempoLento = tiempoRapido = 0; }
    if (tiempoLento > 1.5 && ratio > 0.55) { ratio = Math.max(0.55, ratio - 0.15); renderer.setPixelRatio(ratio); tiempoLento = 0; }
    else if (tiempoRapido > 5 && ratio < maxRatio) { ratio = Math.min(maxRatio, ratio + 0.1); renderer.setPixelRatio(ratio); tiempoRapido = 0; }
  }
  function render(dt) {
    ajustarResolucion(dt);
    if (cosas.lava) { cosas.lava.offset.x += dt * 0.01; cosas.lava.offset.y += dt * 0.006; }
    for (const f of cosas.llamas) animarLlamas(f, dt);
    if (cosas.brasas) { const a = cosas.brasas.geometry.attributes.position.array; for (let i = 1; i < a.length; i += 3) { a[i] += dt * (0.6 + (i % 7) * 0.1); if (a[i] > 18) a[i] = 0; } cosas.brasas.geometry.attributes.position.needsUpdate = true; }
    if (cosas.ojos) cosas.ojos.material.opacity = 0.6 + Math.sin(reloj * 3) * 0.25 + (Math.random() < 0.02 ? -0.5 : 0);
    if (susto) sustoPaso(dt);
    if (temblor > 0) { camara.position.x += (Math.random() - 0.5) * temblor; camara.position.y += (Math.random() - 0.5) * temblor; temblor = Math.max(0, temblor - dt * 0.8); }
    renderer.render(escena, camara);
  }
  function camaraSigue(v, yo, dt) {
    if (susto) return;
    const p = pelota.position;
    if (modoCam === 'tv') {
      // la de la tele: de costado, siguiendo la pelota (más baja en el inframundo, da más miedo)
      const x = Math.max(-L / 2 + 5, Math.min(L / 2 - 5, p.x * 0.9));
      const gigante = v.jug.some((j) => j.poppy && j.alto > 5); // en Imposible Poppy mide 6 m: la cámara se aleja
      camPos.set(x, (infierno ? 6.8 : 7.4) + (gigante ? 1.6 : 0), (infierno ? 14.5 : 15.5) + (gigante ? 3 : 0));
      camObj.set(x * 1.03, gigante ? 2 : 1.2, p.z * 0.25 - 0.4);
    } else {
      // atrás de tu jugador, mirando al aro que atacás
      const j = yo || v.jug.find((o) => o.id === v.pel.duenio) || v.jug[0];
      const ataca = j.eq === 0 ? HX : -HX;
      const dx = ataca - j.x, dz = -j.z, d = Math.hypot(dx, dz) || 1;
      const atras = j.poppy ? 9 : 6.5;
      camPos.set(j.x - (dx / d) * atras, j.poppy ? 7 : 4.2, j.z - (dz / d) * atras);
      camObj.set(j.x + (dx / d) * 4, 1.5, j.z + (dz / d) * 4);
    }
    const k = Math.min(1, dt * 3.2);
    camara.position.lerp(camPos, k);
    _w.copy(camara.userData.mira || camObj).lerp(camObj, k); camara.userData.mira = _w.clone();
    camara.lookAt(_w);
  }

  // ---------------- el susto: la cámara se planta frente a la cara de Poppy y Poppy se te tira encima
  function asustar() {
    if (!poppy || susto) return false;
    susto = { t: 0, pos: camara.position.clone(), quat: camara.quaternion.clone() };
    poppy.poner('susto', 0.02, 1.15);
    temblor = 0.25;
    return true;
  }
  function sustoPaso(dt) {
    susto.t += dt;
    poppy.mixer.update(dt);
    const cab = poppy.cabeza;
    if (cab) cab.getWorldPosition(_v); else _v.copy(poppy.raiz.position).setY(ALTO_POPPY * 0.85);
    // de frente, a un metro y medio de la cara
    const ang = poppy.raiz.rotation.y;
    const fx = Math.sin(ang), fz = Math.cos(ang);
    camara.position.set(_v.x + fx * 1.5, _v.y - 0.05, _v.z + fz * 1.5);
    camara.lookAt(_v.x, _v.y - 0.1, _v.z);
    camara.position.x += (Math.random() - 0.5) * 0.06; camara.position.y += (Math.random() - 0.5) * 0.06;
    if (susto.t > 1.6) { susto = null; poppy.poner('quieto', 0.1, 1); }
  }

  return {
    renderer, escena, camara, armar, actualizar, asustar, medir,
    get modo() { return modoCam; },
    get enSusto() { return !!susto; },
    cambiarCamara() { modoCam = modoCam === 'tv' ? 'atras' : 'tv'; return modoCam; },
    ponerCamara(c) { modoCam = c === 'atras' ? 'atras' : 'tv'; },
    alPicar(f) { alPicar = f; },
    canasta(eq, swish) { const a = aros[eq === 0 ? 0 : 1]; a.sacude = swish ? 1 : 0.7; publicoSalto = 1; },
    temblar(k = 0.15) { temblor = Math.max(temblor, k); },
    // posición en pantalla de un punto (para el medidor de tiro)
    enPantalla(x, y, z) { _v.set(x, y, z).project(camara); return { x: (_v.x * 0.5 + 0.5) * canvas.clientWidth, y: (-_v.y * 0.5 + 0.5) * canvas.clientHeight, atras: _v.z > 1 }; },
    destruir() {
      removeEventListener('resize', medir);
      for (const Lj of jug.values()) Lj.p?.dispose?.();
      renderer.dispose();
    },
  };
}
