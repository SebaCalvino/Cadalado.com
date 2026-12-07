// Las portadas de cada juego: qué personajes salen, en qué pose, con qué luces y con qué título.
// Coordenadas "de pantalla" (ver herramientas.js): x a la derecha, y arriba, z negativo hacia la cámara.
import * as H from '/__portada/herramientas.js';
import { modeloArma } from '/royale/js/modelos.js';

// ---------------------------------------------------------------- dibujo 2D de fondo (helpers)
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
function rayos(c, cx, cy, n, largo, color, alfa, ancho = 0.05, giro = 0) {
  for (let i = 0; i < n; i++) { const a = giro + (i / n) * Math.PI * 2, b = a + ancho; c.fillStyle = color; c.globalAlpha = alfa * (i % 2 ? 0.6 : 1); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * largo, cy + Math.sin(a) * largo); c.lineTo(cx + Math.cos(b) * largo, cy + Math.sin(b) * largo); c.closePath(); c.fill(); }
  c.globalAlpha = 1;
}
function brillo(c, x, y, r, color, alfa = 1) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = alfa; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
function lineasVelocidad(c, cx, cy, n, desde, hasta, color, alfa, grosor = 2, semilla = 3) {
  const r = rnd(semilla); c.strokeStyle = color; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d0 = desde + r() * 200, d1 = d0 + (hasta - desde) * (0.4 + r() * 0.6); c.globalAlpha = alfa * (0.3 + r() * 0.7); c.lineWidth = grosor * (0.5 + r() * 1.6); c.beginPath(); c.moveTo(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0); c.lineTo(cx + Math.cos(a) * d1, cy + Math.sin(a) * d1); c.stroke(); }
  c.globalAlpha = 1;
}
function estrellas(c, W, Hh, n, hasta, semilla = 5) { const r = rnd(semilla); for (let i = 0; i < n; i++) { c.globalAlpha = 0.3 + r() * 0.7; c.fillStyle = '#fff'; c.beginPath(); c.arc(r() * W, r() * hasta, r() * 1.8 + 0.3, 0, 7); c.fill(); } c.globalAlpha = 1; }
function lineasEscaneo(c, W, Hh, alfa = 0.1) { c.fillStyle = '#000'; c.globalAlpha = alfa; for (let y = 0; y < Hh; y += 4) c.fillRect(0, y, W, 2); c.globalAlpha = 1; }
function tribuna(c, W, y0, y1, colores, semilla = 9) { const r = rnd(semilla); c.fillStyle = '#12091f'; c.fillRect(0, y0, W, y1 - y0); for (let y = y0 + 6; y < y1; y += 9) for (let x = 0; x < W; x += 9) { if (r() < 0.8) { c.fillStyle = colores[Math.floor(r() * colores.length)]; c.globalAlpha = 0.35 + r() * 0.5; c.fillRect(x + r() * 3, y, 5, 5); } } c.globalAlpha = 1; }

// ---------------------------------------------------------------- piezas del casino (las usan las portadas de cada juego del casino)
function decorCasino(c, W, Hh, tono, semilla = 4) {
  rayos(c, 800, 300, 30, 1500, tono, 0.13, 0.05, 0.12);
  brillo(c, 800, 320, 720, 'rgba(255,200,80,.55)');
  for (let k = 0; k < 2; k++) for (let i = 0; i <= 40; i++) { const x = i * 40, y = 24 + k * 32 + Math.sin(i / 40 * Math.PI) * 54; brillo(c, x, y, 15, 'rgba(255,220,120,.9)'); c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); }
  const r = rnd(semilla); for (let i = 0; i < 240; i++) { c.fillStyle = r() < 0.75 ? '#ffd56a' : '#ffffff'; c.globalAlpha = 0.2 + r() * 0.7; c.beginPath(); c.arc(r() * 1600, r() * 800, r() * 2.6 + 0.4, 0, 7); c.fill(); } c.globalAlpha = 1;
}
function alfombraCasino(L, e, color = '#5a0b1a') {
  const { plano, tex, THREE } = L;
  const t = tex(256, 256, (c, w) => { c.fillStyle = color; c.fillRect(0, 0, w, w); c.strokeStyle = '#8a6a22'; c.lineWidth = 3; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128 + 128, 128); c.lineTo(i * 128, 256); c.stroke(); c.beginPath(); c.moveTo(i * 128 + 128, 0); c.lineTo(i * 128, 128); c.lineTo(i * 128 + 128, 256); c.stroke(); } c.fillStyle = '#d4a21a'; for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(34, 34);
  plano(e, 60, 60, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), 0, 0, 10, -Math.PI / 2);
}
const COLORES_FICHA = ['#d6122e', '#1c1c1c', '#2459d6', '#14a85a', '#d6a512', '#7a2fbf'];
function fichasVolando(L, e, n, [x0, x1], [y0, y1], [z0, z1], semilla = 3, r = 0.17) {
  const az = rnd(semilla);
  for (let i = 0; i < n; i++) L.ficha(e, COLORES_FICHA[i % 6], x0 + az() * (x1 - x0), y0 + az() * (y1 - y0), z0 + az() * (z1 - z0), az() * 6, az() * 6, r);
}
function monedas(L, e, n, cx, cy, cz, abre = 2.4, alto = 3.4, semilla = 5) {
  const { THREE, mat } = L; const az = rnd(semilla);
  const m = mat('#ffcf3a', { metalness: 0.9, roughness: 0.2, emissive: '#5a3a00', emissiveIntensity: 0.7 });
  for (let i = 0; i < n; i++) { const a = az() * Math.PI * 2, d = az(); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), m); L.colocar(o, cx + Math.cos(a) * d * abre, cy + az() * alto, cz + Math.sin(a) * d * abre * 0.6); o.rotation.set(az() * 6, az() * 6, az() * 6); e.add(o); }
}
// mesa de blackjack: media luna verde con borde de cuero
function mesaBlackjack(L, e, x, z, ry = 0, esc = 1) {
  const { THREE, mat, tex } = L;
  const oro = mat('#d4a21a', { metalness: 0.85, roughness: 0.25 });
  const pano = tex(1024, 512, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, 0, 40, w / 2, 0, 600); g.addColorStop(0, '#1a8a4a'); g.addColorStop(1, '#0b5a2e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffe08a'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, 0, 420, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(w / 2, 0, 300, 0.2, Math.PI - 0.2); c.stroke();
    c.fillStyle = '#ffe08a'; c.font = 'bold 54px Georgia'; c.textAlign = 'center'; c.fillText('BLACKJACK PAGA 3 A 2', w / 2, 200);
    c.font = 'italic 36px Georgia'; c.fillText('La casa es Dobro', w / 2, 250);
    for (let i = 0; i < 7; i++) { const a = 0.25 + (i / 6) * (Math.PI - 0.5); c.beginPath(); c.arc(w / 2 + Math.cos(a) * 360, Math.sin(a) * 360, 40, 0, 7); c.stroke(); }
  });
  const m = new THREE.Group();
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.14, 64, 1, false, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#118040', roughness: 0.95 }));
  tapa.position.y = 1.0; m.add(tapa);
  const tela = new THREE.Mesh(new THREE.CircleGeometry(2.5, 64, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ map: pano, roughness: 0.95 }));
  tela.rotation.x = -Math.PI / 2; tela.position.y = 1.075; m.add(tela);
  const borde = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 12, 64, Math.PI), new THREE.MeshStandardMaterial({ color: '#4a210c', roughness: 0.45 }));
  borde.rotation.x = Math.PI / 2; borde.position.y = 1.08; m.add(borde);
  const pie = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1.0, 64, 1, false, Math.PI / 2, Math.PI), mat('#2a1206')); pie.position.y = 0.5; m.add(pie);
  const filete = new THREE.Mesh(new THREE.TorusGeometry(2.54, 0.035, 8, 64, Math.PI), oro); filete.rotation.x = Math.PI / 2; filete.position.y = 0.9; m.add(filete);
  m.scale.setScalar(esc); L.colocar(m, x, 0, z); m.rotation.y = ry; e.add(m); return m;
}
// tragamonedas con cartel de JACKPOT y tres sietes
function tragamonedas(L, e, x, z, ry, color, esc = 1, simbolo = '7') {
  const { THREE, mat, tex, caja, cil, esfera } = L;
  const oro = mat('#d4a21a', { metalness: 0.85, roughness: 0.25 });
  const pantalla = tex(384, 192, (c, w, h) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#fff0d0' : '#fffef8'; c.fillRect(10 + i * 124, 10, 116, h - 20); c.strokeStyle = '#b08a2a'; c.lineWidth = 5; c.strokeRect(10 + i * 124, 10, 116, h - 20); c.fillStyle = '#d4102a'; c.font = 'bold 140px Georgia'; c.textAlign = 'center'; c.fillText(simbolo, 68 + i * 124, 150); }
    c.strokeStyle = '#ff2244'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  });
  const cartel = tex(256, 96, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff3355'); g.addColorStop(1, '#8a0018'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff2a8' : '#ffb020'; c.beginPath(); c.arc(8 + i * 16, 6, 4, 0, 7); c.fill(); c.beginPath(); c.arc(8 + i * 16, h - 6, 4, 0, 7); c.fill(); }
    c.fillStyle = '#ffe14a'; c.strokeStyle = '#5a1a00'; c.lineWidth = 6; c.font = 'bold 50px Impact, sans-serif'; c.textAlign = 'center'; c.strokeText('JACKPOT', w / 2, 66); c.fillText('JACKPOT', w / 2, 66);
  });
  const m = new THREE.Group(); const cuerpo = mat(color, { metalness: 0.45, roughness: 0.3 });
  caja(m, 1.3, 1.25, 1.0, cuerpo, 0, 0.62, 0);
  caja(m, 1.36, 0.08, 1.06, oro, 0, 1.27, 0);
  caja(m, 1.2, 1.0, 0.8, cuerpo, 0, 1.8, 0.1);
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: pantalla })); vid.position.set(0, 1.85, -0.31); vid.rotation.y = Math.PI; m.add(vid);
  caja(m, 1.12, 0.62, 0.04, oro, 0, 1.85, -0.29);
  caja(m, 1.3, 0.5, 0.7, mat('#1a0508'), 0, 2.55, 0.15);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.47), new THREE.MeshBasicMaterial({ map: cartel })); top.position.set(0, 2.55, -0.21); top.rotation.y = Math.PI; m.add(top);
  caja(m, 0.9, 0.12, 0.3, oro, 0, 1.0, -0.6);
  const palanca = cil(m, 0.04, 0.04, 0.9, mat('#cfcfcf', { metalness: 0.9, roughness: 0.2 }), -0.8, 1.9, 0); palanca.rotation.z = -0.25;
  esfera(m, 0.12, mat('#e01030', { roughness: 0.3 }), -0.92, 2.35, 0);
  m.scale.setScalar(esc); L.colocar(m, x, 0, z); m.rotation.y = ry; e.add(m);
  L.glow(e, '#ffd24a', 2.6 * esc, x, 2.0 * esc, z - 0.6, 0.45);
  return m;
}

let perroFC = null; // el perro de la pantalla de carga de Ferchus (para atarle la correa)
export const ESCENAS = {
  // ================================================================ EL ESCAPE DE JEFFREY
  despacho: {
    fondo: 'radial-gradient(ellipse at 50% 42%, #0f3033 0%, #06100f 62%, #020606 100%)',
    grade: 'linear-gradient(180deg, rgba(255,30,30,.10), rgba(0,60,80,.18))',
    exposicion: 1.05,
    niebla: ['#050d0e', 9, 44],
    camara: { pos: [0, 1.25, -7.5], mira: [0, 2.0, 3], fov: 40 },
    decor(c, W, Hh) { brillo(c, 220, 60, 420, 'rgba(255,40,40,.55)'); brillo(c, 1400, 90, 360, 'rgba(255,40,40,.35)'); lineasEscaneo(c, W, Hh, 0.12); },
    luces(L, e) {
      L.luz(e, 'hemi', '#3a8a8c', 0.7, 0, 5, 0, { suelo: '#050808' });
      L.luz(e, 'punto', '#eafcff', 120, 1.7, 2.8, -5.5, { dist: 12, decay: 1.5 });
      L.luz(e, 'punto', '#ff1d1d', 190, 0, 3.4, 14, { dist: 20, decay: 1.3 });
      L.luz(e, 'punto', '#ff2a2a', 80, -3, 2.6, 9, { dist: 12, decay: 1.4 });
      L.luz(e, 'punto', '#ff2a2a', 80, 3, 2.6, 9, { dist: 12, decay: 1.4 });
      L.luz(e, 'punto', '#5fd2ff', 40, 0, 2.5, 3, { dist: 9, decay: 1.6 });
    },
    props(L, e) {
      const { mat, plano, caja, glow, haz, tex, THREE } = L;
      const baldosa = L.tex(256, 256, (c, w) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#0f1c1d' : '#0a1415'; c.fillRect(x * 32, y * 32, 32, 32); } }); baldosa.wrapS = baldosa.wrapT = THREE.RepeatWrapping; baldosa.repeat.set(3, 20);
      plano(e, 6.8, 60, new THREE.MeshStandardMaterial({ map: baldosa, roughness: 0.35, metalness: 0.4 }), 0, 0, 16, -Math.PI / 2);
      const pared = mat('#10201f', { side: THREE.DoubleSide, roughness: 0.9 });
      plano(e, 60, 7, pared, -3.4, 3.5, 16, 0, Math.PI / 2); plano(e, 60, 7, pared, 3.4, 3.5, 16, 0, Math.PI / 2);
      plano(e, 6.8, 60, mat('#070d0d', { side: THREE.DoubleSide }), 0, 7, 16, Math.PI / 2);
      // casilleros en las paredes
      for (let i = 0; i < 44; i++) for (const lado of [-1, 1]) { const col = i % 3 === 0 ? '#2a4a52' : '#1d3a40'; caja(e, 0.2, 2.4, 0.9, mat(col, { roughness: 0.5, metalness: 0.5 }), lado * 3.25, 1.3, -6 + i * 1.0); caja(e, 0.05, 0.5, 0.06, mat('#9ab'), lado * 3.12, 1.4, -6 + i * 1.0 + 0.3); }
      // tubos de luz (algunos prendidos, otros no)
      [-3, 4, 11, 18, 26, 33].forEach((z, i) => { const on = i !== 1 && i !== 3; caja(e, 0.5, 0.06, 2.2, new THREE.MeshBasicMaterial({ color: on ? '#dff8ff' : '#223', fog: false }), 0, 6.9, z); if (on) glow(e, '#8fe8ff', 4, 0, 6.6, z, 0.28); });
      // cartel de salida y la puerta del fondo
      caja(e, 0.9, 0.34, 0.1, new THREE.MeshBasicMaterial({ color: '#31ff7a', fog: false }), 0, 3.1, 36); glow(e, '#31ff7a', 4.5, 0, 3.1, 35.5, 0.7);
      glow(e, '#cfe9ff', 6, 0, 1.5, 40, 0.55);
      // charcos de luz roja en el piso
      glow(e, '#ff2020', 6, 0, 0.1, 12, 0.22); glow(e, '#ff2020', 3, -2, 0.1, 6, 0.12); glow(e, '#ff2020', 3, 2, 0.1, 6, 0.12);
      L.chispas(e, 220, '#bfefff', [-3, 3], [0.2, 3.2], [-6, 24], 0.06, 0.55, 3);
    },
    personajes: [
      { id: 'bigjeff', x: 1.7, y: 0, z: -1.3, esc: 1.5, anim: 'g-corre', t: 0.42, rot: -0.1 },
      { id: 'trump', x: 0, y: 0, z: 10.5, esc: 2.7, anim: 'g-quieto', t: 0.2 },
      { id: 'milei', x: -2.1, y: 0, z: 7.2, esc: 2.5, anim: 'g-quieto', t: 0.2, rot: 0.15 },
      { id: 'netanyahu', x: 2.1, y: 0, z: 7.2, esc: 2.5, anim: 'g-quieto', t: 0.2, rot: -0.15 },
      { id: 'vicky', x: -1.0, y: 0, z: 15, esc: 3.2, anim: 'g-quieto', t: 0.2 },
    ],
    titulo: { x: 70, abajo: 64, lineas: [
      { txt: 'El escape', tam: 100, grad: 'to bottom,#ffffff,#cfe9ea', ext: '#5a0d0d', prof: 9 },
      { txt: 'de Jeffrey', tam: 182, grad: 'to bottom,#fff4f4,#ff6b6b', ext: '#8a0f0f', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 44, estilo: 'color:#9fdede' },
      { clase: 'lema', html: 'Aguantá hasta que abra el portero', x: 76, y: 508, estilo: 'color:#ffd0d0' },
      { clase: 'sello', html: '<span style="color:#ff3030">●</span> REC &nbsp; CAM 04 · PASILLO OESTE', x: 1010, y: 44, estilo: 'color:#dfffff;font-size:22px' },
      { clase: 'sello', html: '03:47:12 AM &nbsp;·&nbsp; NOCHE 5', x: 1180, y: 80, estilo: 'color:#dfffff;font-size:20px;white-space:nowrap' },
      { clase: 'sello', html: '00:00 → 06:00', x: 1280, y: 838, estilo: 'color:#ffb0b0;font-size:30px;letter-spacing:.18em' },
    ],
  },

  // ================================================================ LA CARRERA DE ELIDIPRIMIO
  picada: {
    fondo: 'linear-gradient(180deg,#14072f 0%,#5b1e7a 24%,#ff4d5e 46%,#ffa24a 60%,#ffd27a 63%,#2a1a2e 63.2%,#140c18 100%)',
    grade: 'linear-gradient(180deg, rgba(255,140,40,.18), rgba(120,20,160,.12))',
    exposicion: 1.15,
    camara: { pos: [0, 0.75, -7.6], mira: [0, 1.15, 0], fov: 38 },
    decor(c, W, Hh) {
      estrellas(c, W, Hh, 90, 250, 7);
      brillo(c, 800, 560, 520, 'rgba(255,230,140,.9)');
      c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(800, 560, 170, 0, 7); c.fill();
      c.fillStyle = '#ff9a3c'; c.globalAlpha = 0.55; c.beginPath(); c.arc(800, 560, 170, 0.05, Math.PI - 0.05); c.fill(); c.globalAlpha = 1;
      tribuna(c, W, 470, 565, ['#ff6b6b', '#ffd23f', '#5ae0ff', '#ffffff', '#c5f04a', '#c77dff'], 11);
      for (const x of [140, 1460]) { c.fillStyle = '#1c1030'; c.fillRect(x - 6, 250, 12, 300); brillo(c, x, 250, 240, 'rgba(255,245,200,1)'); c.fillStyle = '#fff'; c.fillRect(x - 40, 232, 80, 36); }
      lineasVelocidad(c, 800, 600, 150, 260, 1100, '#fff2c0', 0.22, 2, 4);
      // banderas a cuadros
      for (let i = 0; i < 40; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.globalAlpha = 0.9; c.fillRect(i * 40, j * 20, 40, 20); } c.globalAlpha = 1;
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffd9a8', 1.0, 0, 5, 0, { suelo: '#3a1a3a' });
      L.luz(e, 'dir', '#ffcf8a', 3.2, -4, 6, 10);
      L.luz(e, 'dir', '#ff3d7a', 2.0, 6, 3, 8);
      L.luz(e, 'dir', '#7ad0ff', 1.4, -6, 2, -6);
    },
    props(L, e) {
      const { mat, plano, caja, THREE } = L;
      const asfalto = L.tex(256, 256, (c) => { c.fillStyle = '#2b2a30'; c.fillRect(0, 0, 256, 256); const r = rnd(5); for (let i = 0; i < 1400; i++) { c.fillStyle = r() < 0.5 ? '#38373e' : '#222126'; c.fillRect(r() * 256, r() * 256, 2, 2); } });
      asfalto.wrapS = asfalto.wrapT = THREE.RepeatWrapping; asfalto.repeat.set(4, 24);
      plano(e, 22, 90, new THREE.MeshStandardMaterial({ map: asfalto, roughness: 0.8 }), 0, 0, 30, -Math.PI / 2);
      for (let i = 0; i < 40; i++) { caja(e, 0.35, 0.02, 1.4, mat('#ffffff', { emissive: '#aaa', emissiveIntensity: 0.3 }), 0, 0.01, -6 + i * 2.8); }
      for (let i = 0; i < 50; i++) for (const lado of [-1, 1]) caja(e, 0.8, 0.28, 1.4, mat(i % 2 ? '#e51c2c' : '#fafafa'), lado * 5.6, 0.14, -7 + i * 1.4);
      // arco de largada al fondo
      caja(e, 0.4, 5, 0.4, mat('#222'), -7.5, 2.5, 22); caja(e, 0.4, 5, 0.4, mat('#222'), 7.5, 2.5, 22); caja(e, 15.4, 1.2, 0.4, mat('#c5f04a', { emissive: '#7aa11a', emissiveIntensity: 0.7 }), 0, 5, 22);
      L.glow(e, '#ffe9a0', 14, 0, 2.2, 40, 0.7);
      // polvo y chispas
      L.chispas(e, 160, '#ffcf8a', [-5, 5], [0.1, 2.2], [-6, 4], 0.14, 0.55, 5);
      L.chispas(e, 90, '#ffffff', [-6, 6], [0.2, 3.2], [-4, 8], 0.08, 0.7, 13);
      // kart principal y los rivales (los pilotos se ubican en `personajes`)
      L.kart(e, '#ff7a1a', 0, 0, -1.2, 0.22, 1.35);
      L.kart(e, '#2a6bff', 3.7, 0, 3.4, -0.3, 1.15);
      L.kart(e, '#25c26e', -3.7, 0, 4.2, 0.35, 1.15);
      L.kart(e, '#b84dff', 1.5, 0, 9.5, -0.12, 1.15);
      L.kart(e, '#ffd23f', -1.8, 0, 12.5, 0.1, 1.15);
      L.glow(e, '#ff8a2a', 3.2, 0.9, 0.5, 1.2, 0.8); L.glow(e, '#ff8a2a', 2.4, -0.4, 0.5, 1.4, 0.7);
    },
    personajes: [
      { id: 'elidiprimio', x: 0.1, y: 0.18, z: -1.1, esc: 1.35, anim: 'sentado', t: 0.5, rot: 0.22 },
      { id: 'trump', x: 3.7, y: 0.18, z: 3.5, esc: 1.15, anim: 'sentado', t: 0.5, rot: -0.3 },
      { id: 'milei', x: -3.7, y: 0.18, z: 4.3, esc: 1.15, anim: 'sentado', t: 0.5, rot: 0.35 },
      { id: 'mati', x: 1.5, y: 0.18, z: 9.6, esc: 1.15, anim: 'sentado', t: 0.5, rot: -0.12 },
      { id: 'netanyahu', x: -1.8, y: 0.18, z: 12.6, esc: 1.15, anim: 'sentado', t: 0.5, rot: 0.1 },
    ],
    titulo: { x: 70, abajo: 56, lineas: [
      { txt: 'La carrera de', tam: 86, grad: 'to bottom,#ffffff,#ffe9a8', ext: '#6a1d0a', prof: 8 },
      { txt: 'Elidiprimio', tam: 196, grad: 'to bottom,#fff6b8,#ffb300 55%,#ff5a1f', ext: '#4a0f00', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 58, estilo: 'color:#ffe6b0' },
      { clase: 'globo', html: '¡WOOOP!', x: 1010, y: 196, estilo: 'font-size:150px;color:#ffe03a;-webkit-text-stroke:7px #1a0a00;text-shadow:0 8px 0 #c2410c,0 14px 30px rgba(0,0,0,.6)', rot: -9 },
      { clase: 'lema', html: 'Dale MXD, dale dale MXD', x: 1010, y: 360, estilo: 'color:#fff;font-size:40px', rot: -9 },
    ],
  },

  // ================================================================ EL CASINO DE DOBRO
  // La noche que todos ganan: la ruleta gigante girando atrás, a la izquierda la mesa de blackjack con un
  // blackjack servido, a la derecha las tragamonedas largando el jackpot, y Dobro en el medio bailando entre
  // fichas, cartas y monedas de oro que vuelan por todos lados.
  casino: {
    fondo: 'radial-gradient(ellipse at 50% 34%, #8a1a2c 0%, #3a0815 46%, #0d0207 100%)',
    grade: 'linear-gradient(180deg, rgba(255,200,70,.24), rgba(120,0,40,.10) 60%, rgba(255,170,40,.16))',
    exposicion: 1.14,
    camara: { pos: [0, 1.25, -9.0], mira: [0, 2.0, 2], fov: 42 },
    decor(c, W, Hh) {
      rayos(c, 800, 250, 28, 1500, '#ffd37a', 0.12, 0.05, 0.1);
      brillo(c, 800, 260, 700, 'rgba(255,200,80,.6)');
      brillo(c, 1380, 420, 360, 'rgba(255,90,120,.35)');
      brillo(c, 200, 420, 360, 'rgba(80,255,160,.22)');
      // guirnaldas de lamparitas arriba
      for (let k = 0; k < 2; k++) for (let i = 0; i <= 40; i++) { const x = i * 40, y = 26 + k * 34 + Math.sin(i / 40 * Math.PI) * 60; brillo(c, x, y, 16, 'rgba(255,220,120,.9)'); c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
      const r = rnd(4); for (let i = 0; i < 220; i++) { c.fillStyle = r() < 0.75 ? '#ffd56a' : '#ffffff'; c.globalAlpha = 0.2 + r() * 0.7; c.beginPath(); c.arc(r() * 1600, r() * 760, r() * 2.6 + 0.4, 0, 7); c.fill(); } c.globalAlpha = 1;
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffd9a0', 1.0, 0, 5, 0, { suelo: '#2a0a12' });
      L.luz(e, 'dir', '#ffe6b0', 3.4, 0, 8, -6);
      L.luz(e, 'dir', '#ff2f5a', 2.4, 7, 3, 4);
      L.luz(e, 'dir', '#40ff9a', 1.3, -7, 3, 4);
      L.luz(e, 'punto', '#fff0c0', 70, 0, 3.2, -3, { dist: 11, decay: 1.5 });
      L.luz(e, 'punto', '#ff4d6d', 80, 4.8, 3, 3, { dist: 9, decay: 1.5 });
      L.luz(e, 'punto', '#ffe08a', 70, -4.4, 3, 1.5, { dist: 9, decay: 1.5 });
    },
    props(L, e) {
      const { mat, plano, caja, cil, esfera, glow, tex, THREE } = L;
      // alfombra roja con rombos dorados
      const alfombra = tex(256, 256, (c, w) => { c.fillStyle = '#5a0b1a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#c99a2e'; c.lineWidth = 5; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128 + 128, 128); c.lineTo(i * 128, 256); c.stroke(); c.beginPath(); c.moveTo(i * 128 + 128, 0); c.lineTo(i * 128, 128); c.lineTo(i * 128 + 128, 256); c.stroke(); } });
      alfombra.wrapS = alfombra.wrapT = THREE.RepeatWrapping; alfombra.repeat.set(14, 14);
      plano(e, 60, 60, new THREE.MeshStandardMaterial({ map: alfombra, roughness: 0.85 }), 0, 0, 10, -Math.PI / 2);

      // la ruleta gigante atrás, con un aro de lamparitas
      L.ruleta(e, 0, 6.2, 17, 6.6, -0.08, Math.PI);
      for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; glow(e, i % 2 ? '#fff2b0' : '#ffb020', 0.9, Math.cos(a) * 7.0, 6.2 + Math.sin(a) * 7.0, 16.8, 0.9); }
      glow(e, '#ffcf6a', 18, 0, 6, 16, 0.4);

      // ------------------------------------------------ mesa de blackjack (izquierda)
      const oro = mat('#d4a21a', { metalness: 0.85, roughness: 0.25 });
      const paño = tex(512, 256, (c, w, h) => {
        c.fillStyle = '#0f6a36'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffe08a'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, 0, 200, 0, Math.PI); c.stroke();
        c.fillStyle = '#ffe08a'; c.font = 'bold 30px Georgia'; c.textAlign = 'center'; c.fillText('BLACKJACK PAGA 3 A 2', w / 2, 110);
        c.font = 'italic 20px Georgia'; c.fillText('La casa es Dobro', w / 2, 140);
      });
      const mesa = new THREE.Group();
      const tapa = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.14, 48, 1, false, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#118040', roughness: 0.95 }));
      tapa.position.y = 1.0; mesa.add(tapa);
      const tela = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48, Math.PI, Math.PI), new THREE.MeshStandardMaterial({ map: paño, roughness: 0.95 }));
      tela.rotation.x = -Math.PI / 2; tela.position.y = 1.075; mesa.add(tela);
      const borde = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.12, 12, 48, Math.PI), new THREE.MeshStandardMaterial({ color: '#4a210c', roughness: 0.5 }));
      borde.rotation.x = Math.PI / 2; borde.position.y = 1.08; mesa.add(borde);
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.0, 48, 1, false, Math.PI / 2, Math.PI), mat('#2a1206'));
      pie.position.y = 0.5; mesa.add(pie);
      const filete = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.03, 8, 48, Math.PI), oro); filete.rotation.x = Math.PI / 2; filete.position.y = 0.9; mesa.add(filete);
      L.colocar(mesa, -4.3, 0, 2.6); mesa.rotation.y = 0.32; e.add(mesa);
      // el blackjack servido y fichas en la mesa
      L.carta(e, 'A', '♠', -4.75, 1.13, 1.75, -Math.PI / 2 + 0.05, 0, 0.25, 0.75);
      L.carta(e, 'K', '♥', -4.25, 1.135, 1.7, -Math.PI / 2 + 0.05, 0, -0.15, 0.75, true);
      L.carta(e, '10', '♦', -3.3, 1.13, 2.1, -Math.PI / 2 + 0.05, 0, 0.35, 0.65, true);
      L.carta(e, '9', '♣', -2.9, 1.135, 2.25, -Math.PI / 2 + 0.05, 0, -0.1, 0.65);
      [['#d6122e', -5.4, 2.0, 5], ['#1c1c1c', -5.0, 1.4, 3], ['#2459d6', -3.6, 1.4, 4], ['#d6a512', -3.0, 3.0, 3]].forEach(([c, x, z, n]) => L.pila(e, c, x, 1.1, z, n, 0.2));
      glow(e, '#80ffb0', 5, -4.3, 1.3, 2.4, 0.25);

      // ------------------------------------------------ tragamonedas (derecha), largando el jackpot
      const pantalla = tex(256, 128, (c, w, h) => {
        c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#fff0d0' : '#fffef8'; c.fillRect(8 + i * 82, 8, 76, h - 16); c.strokeStyle = '#b08a2a'; c.lineWidth = 4; c.strokeRect(8 + i * 82, 8, 76, h - 16); c.fillStyle = '#d4102a'; c.font = 'bold 92px Georgia'; c.textAlign = 'center'; c.fillText('7', 46 + i * 82, 100); }
      });
      const cartel = tex(256, 96, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff3355'); g.addColorStop(1, '#8a0018'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff2a8' : '#ffb020'; c.beginPath(); c.arc(8 + i * 16, 6, 4, 0, 7); c.fill(); c.beginPath(); c.arc(8 + i * 16, h - 6, 4, 0, 7); c.fill(); }
        c.fillStyle = '#ffe14a'; c.strokeStyle = '#5a1a00'; c.lineWidth = 6; c.font = 'bold 50px Impact, sans-serif'; c.textAlign = 'center'; c.strokeText('JACKPOT', w / 2, 66); c.fillText('JACKPOT', w / 2, 66);
      });
      const maquina = (x, z, ry, color) => {
        const m = new THREE.Group(); const cuerpo = mat(color, { metalness: 0.4, roughness: 0.35 });
        caja(m, 1.3, 1.25, 1.0, cuerpo, 0, 0.62, 0);
        caja(m, 1.36, 0.08, 1.06, oro, 0, 1.27, 0);
        caja(m, 1.2, 1.0, 0.8, cuerpo, 0, 1.8, 0.1);
        const vid = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: pantalla })); vid.position.set(0, 1.85, -0.31); vid.rotation.y = Math.PI; m.add(vid);
        caja(m, 1.12, 0.62, 0.04, oro, 0, 1.85, -0.29);
        caja(m, 1.3, 0.5, 0.7, mat('#1a0508'), 0, 2.55, 0.15);
        const top = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.47), new THREE.MeshBasicMaterial({ map: cartel })); top.position.set(0, 2.55, -0.21); top.rotation.y = Math.PI; m.add(top);
        caja(m, 0.9, 0.12, 0.3, oro, 0, 1.0, -0.6); // bandeja
        const palanca = cil(m, 0.04, 0.04, 0.9, mat('#cfcfcf', { metalness: 0.9, roughness: 0.2 }), -0.8, 1.9, 0); palanca.rotation.z = -0.25;
        esfera(m, 0.12, mat('#e01030', { roughness: 0.3 }), -0.92, 2.35, 0);
        L.colocar(m, x, 0, z); m.rotation.y = ry; e.add(m);
        glow(e, '#ffd24a', 2.6, x, 2.0, z - 0.6, 0.45);
      };
      maquina(3.2, 5.4, -0.45, '#a8102c'); maquina(4.7, 5.0, -0.6, '#5a1aa8'); maquina(6.2, 4.4, -0.75, '#0e5aa8');
      // las monedas saltando de las máquinas
      const moneda = mat('#ffcf3a', { metalness: 0.9, roughness: 0.2, emissive: '#5a3a00', emissiveIntensity: 0.6 });
      for (let i = 0; i < 46; i++) { const a = i * 2.39, d = (i % 9) / 9; const o = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), moneda); L.colocar(o, 4.2 + Math.cos(a) * (0.6 + d * 2.6), 1.2 + ((i * 0.53) % 3.4), 3.2 + Math.sin(a) * 1.3); o.rotation.set(a, a * 0.7, a * 1.3); e.add(o); }
      for (let i = 0; i < 18; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 20), moneda); L.colocar(o, 2.6 + (i % 6) * 0.55, 0.02 + Math.floor(i / 6) * 0.03, 2.6 + ((i * 0.7) % 1.6)); o.rotation.set(0, i, 0.08); e.add(o); }

      // fichas y cartas volando por todo el salón
      const colores = ['#d6122e', '#1c1c1c', '#2459d6', '#14a85a', '#d6a512', '#7a2fbf'];
      [[-6.0, -0.6], [6.2, -0.8], [-2.6, 0.4], [3.0, 0.6]].forEach(([x, z], i) => L.pila(e, colores[(i + 2) % 6], x, 0, z, 6 + (i % 4), 0.3));
      for (let i = 0; i < 16; i++) { const a = i * 2.1, x = Math.sign(Math.sin(a) || 1) * (2.4 + Math.abs(Math.sin(a)) * 3.4), y = 2.6 + ((i * 0.41) % 3.0), z = 0.5 + ((i * 1.3) % 5); L.ficha(e, colores[i % 6], x, y, z, 0.6 + i * 0.4, 0.5 + i * 0.7, 0.26); }
      const palos = [['A', '♥', true], ['Q', '♠', false], ['7', '♦', true], ['J', '♣', false], ['A', '♦', true], ['K', '♠', false]];
      palos.forEach(([t, p, r], i) => L.carta(e, t, p, [-6.6, -2.2, -5.6, 1.9, 5.9, 6.8][i], 3.3 + (i % 3) * 0.7, -2.4 + (i % 2) * 2.0, 0.2, 0.3 - i * 0.12, 0.6 - i * 0.25, 1.0, r));
      L.confeti(e, 160, ['#ffd24a', '#fff2b0', '#ff3355', '#ffffff', '#d4a21a'], [-7, 7], [0.5, 6], [-4, 8], 0.11, 23);
      L.chispas(e, 260, '#ffd56a', [-7, 7], [0.2, 6], [-5, 10], 0.1, 0.85, 17);
      for (const [x, c] of [[-4.3, '#9fffc8'], [4.6, '#ff8fa8'], [0, '#fff0c0']]) L.haz(e, c, 2.6, 13, x, 6.5, 3, x * 0.05, 0.15);
    },
    personajes: [
      { id: 'dobro', x: 0, y: 0, z: -1.6, esc: 1.7, anim: 'g-baila', t: 1.2 },
      // en la mesa de blackjack
      { id: 'ferchus', x: -4.0, y: 0, z: 4.2, esc: 1.4, anim: 'g-salto', t: 0.45, rot: 0.25 },
      { id: 'maica', x: -2.2, y: 0, z: 3.2, esc: 1.35, anim: 'g-festeja', t: 0.9, rot: 0.1 },
      { id: 'milei', x: -6.0, y: 0, z: 1.2, esc: 1.45, anim: 'g-festeja', t: 1.1, rot: 0.7 },
      // en las tragamonedas
      { id: 'suti', x: 2.4, y: 0, z: 2.6, esc: 1.35, anim: 'g-salto', t: 0.5, rot: -0.35 },
      { id: 'teo', x: 4.3, y: 0, z: 2.6, esc: 1.35, anim: 'g-festeja', t: 0.7, rot: -0.5 },
      { id: 'trump', x: 6.0, y: 0, z: 0.9, esc: 1.5, anim: 'g-pavoneo', t: 1.0, rot: -0.6 },
      // atrás, frente a la ruleta
      { id: 'vicky', x: -1.2, y: 0, z: 7.4, esc: 1.25, anim: 'g-festeja', t: 0.4, rot: 0.1 },
      { id: 'dorin', x: 1.1, y: 0, z: 7.6, esc: 1.25, anim: 'g-saluda', t: 0.8, rot: -0.1 },
    ],
    titulo: { x: 800, arriba: null, abajo: 40, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'El casino', tam: 84, grad: 'to bottom,#fff8d0,#ffd24a', ext: '#3a1400', prof: 9 },
      { txt: 'de Dobro', tam: 160, grad: 'to bottom,#fff6c0 0%,#ffd24a 42%,#c98a12 100%', ext: '#2a0e00', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 640, y: 112, estilo: 'color:#ffe2a0;width:320px;text-align:center' },
      { clase: 'lema', html: '¡Blackjack!', x: 150, y: 250, rot: -8, estilo: 'color:#9dffc4;font-size:58px;text-shadow:0 0 18px #0c6,0 4px 0 #063,0 8px 20px #000' },
      { clase: 'lema', html: '¡Jackpot!', x: 1210, y: 230, rot: 7, estilo: 'color:#ffe14a;font-size:66px;text-shadow:0 0 20px #f90,0 4px 0 #7a2a00,0 8px 20px #000' },
      { clase: 'lema', html: 'Ruleta · Blackjack · Tragamonedas', x: 400, y: 612, estilo: 'color:#ffe9b8;width:800px;text-align:center;font-size:28px;letter-spacing:.08em' },
    ],
  },

  // ================================================================ CASINO: LA RULETA (portada de la tarjeta)
  // La rueda gigante vista de arriba en primer plano, la bola blanca cayendo, pilas de fichas,
  // Dobro de crupier atrás y la gente festejando alrededor.
  'casino-ruleta': {
    fondo: 'radial-gradient(ellipse at 50% 38%, #8a1a2c 0%, #3a0815 46%, #0d0207 100%)',
    grade: 'linear-gradient(180deg, rgba(255,200,70,.22), rgba(120,0,40,.10) 60%, rgba(60,255,140,.10))',
    exposicion: 1.12,
    camara: { pos: [0, 4.4, -5.8], mira: [0, 1.8, 2.8], fov: 44 },
    decor(c, W, Hh) { decorCasino(c, W, Hh, '#ffd37a', 7); brillo(c, 800, 520, 520, 'rgba(60,255,150,.18)'); },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffd9a0', 1.0, 0, 5, 0, { suelo: '#2a0a12' });
      L.luz(e, 'dir', '#ffe6b0', 3.2, 0, 9, -5);
      L.luz(e, 'dir', '#ff2f5a', 2.0, 7, 3, 4);
      L.luz(e, 'dir', '#40ff9a', 1.2, -7, 3, 4);
      L.luz(e, 'punto', '#fff0c0', 90, 0, 4.2, 0.5, { dist: 10, decay: 1.4 });
    },
    props(L, e) {
      const { mat, cil, esfera, glow, THREE } = L;
      alfombraCasino(L, e);
      // la mesa: paño verde y el plato de la ruleta hundido en madera
      const mesa = new THREE.Group();
      const tapa = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.2, 64), mat('#0f6a36', { roughness: 0.95 })); tapa.position.y = 1.0; mesa.add(tapa);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.16, 14, 64), mat('#4a210c', { roughness: 0.4 })); aro.rotation.x = Math.PI / 2; aro.position.y = 1.1; mesa.add(aro);
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 1.0, 48), mat('#2a1206')); pie.position.y = 0.45; mesa.add(pie);
      L.colocar(mesa, 0, 0, 2.2); e.add(mesa);
      const cuenco = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.3, 0.4, 64), mat('#5a3214', { roughness: 0.35, metalness: 0.2 })); L.colocar(cuenco, 0, 1.22, 2.2); e.add(cuenco);
      const filo = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.07, 10, 64), mat('#d4a21a', { metalness: 0.9, roughness: 0.2 })); filo.rotation.x = Math.PI / 2; L.colocar(filo, 0, 1.42, 2.2); e.add(filo);
      L.ruleta(e, 0, 1.43, 2.2, 2.3, -Math.PI / 2, 0);
      // la torreta dorada del centro
      cil(e, 0.06, 0.16, 0.5, mat('#e8c052', { metalness: 0.9, roughness: 0.15 }), 0, 1.65, 2.2);
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.4; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10), mat('#e8c052', { metalness: 0.9, roughness: 0.15 })); b.rotation.z = Math.PI / 2; b.rotation.y = a; L.colocar(b, 0, 1.85, 2.2); e.add(b); esfera(e, 0.07, mat('#e8c052', { metalness: 0.9, roughness: 0.15 }), Math.cos(a) * 0.35, 1.85, 2.2 + Math.sin(a) * 0.35); }
      // la bola, con su estela
      esfera(e, 0.13, mat('#ffffff', { roughness: 0.15, emissive: '#ffffff', emissiveIntensity: 0.3 }), 1.55, 1.62, 1.2);
      glow(e, '#ffffff', 1.4, 1.55, 1.65, 1.2, 0.7);
      for (let i = 1; i < 9; i++) { const a = -0.55 - i * 0.16; glow(e, '#fff6d0', 0.7 - i * 0.05, Math.cos(a) * 1.85, 1.62, 2.2 + Math.sin(a) * 1.85, 0.45 - i * 0.045); }
      // fichas apiladas sobre el paño y volando
      [[-2.9, 1.0, 6], [-2.6, 2.9, 8], [2.9, 1.3, 7], [2.7, 3.1, 5], [-1.6, 4.4, 4], [1.8, 4.5, 9], [-2.2, 0.0, 5], [2.3, 0.1, 4]].forEach(([x, z, n], i) => L.pila(e, COLORES_FICHA[i % 6], x, 1.12, z, n, 0.24));
      fichasVolando(L, e, 14, [-5.5, 5.5], [4.4, 6.2], [1, 6], 9);
      L.confeti(e, 140, ['#ffd24a', '#fff2b0', '#ff3355', '#ffffff', '#3ddc84'], [-6, 6], [1.5, 6], [-2, 7], 0.1, 31);
      L.chispas(e, 220, '#ffd56a', [-6, 6], [0.5, 6], [-3, 9], 0.09, 0.85, 19);
      glow(e, '#ffcf6a', 9, 0, 1.6, 2.2, 0.25);
    },
    personajes: [
      { id: 'dobro', x: 0, y: 0, z: 5.6, esc: 2.4, anim: 'g-pavoneo', t: 1.0, rot: 0 },
      { id: 'milei', x: -4.6, y: 0, z: 2.0, esc: 1.5, anim: 'g-festeja', t: 1.1, rot: 0.7 },
      { id: 'maica', x: -3.6, y: 0, z: 5.2, esc: 1.4, anim: 'g-salto', t: 0.5, rot: 0.5 },
      { id: 'trump', x: 4.6, y: 0, z: 2.2, esc: 1.5, anim: 'g-festeja', t: 0.8, rot: -0.7 },
      { id: 'teo', x: 3.7, y: 0, z: 5.3, esc: 1.4, anim: 'g-salto', t: 0.35, rot: -0.5 },
    ],
  },

  // ================================================================ CASINO: EL BLACKJACK
  // La mesa en media luna desde el lugar del jugador: un blackjack servido (as y rey) en primer plano,
  // Dobro repartiendo atrás y dos jugadores festejando a los costados.
  'casino-bj': {
    fondo: 'radial-gradient(ellipse at 50% 36%, #1d5a8a 0%, #0c2440 48%, #03070f 100%)',
    grade: 'linear-gradient(180deg, rgba(255,210,90,.18), rgba(0,40,90,.12) 60%, rgba(255,170,40,.14))',
    exposicion: 1.12,
    camara: { pos: [0, 3.3, -4.8], mira: [0, 1.7, 2.8], fov: 46 },
    decor(c, W, Hh) { decorCasino(c, W, Hh, '#a8d8ff', 11); brillo(c, 800, 300, 520, 'rgba(120,200,255,.25)'); },
    luces(L, e) {
      L.luz(e, 'hemi', '#d8e8ff', 1.0, 0, 5, 0, { suelo: '#0a1020' });
      L.luz(e, 'dir', '#fff0c8', 3.4, 0, 9, -5);
      L.luz(e, 'dir', '#4aa8ff', 1.8, 7, 3, 4);
      L.luz(e, 'dir', '#ffcf4a', 1.4, -7, 3, 4);
      L.luz(e, 'punto', '#fff2d0', 45, 0, 3.8, 2.4, { dist: 10, decay: 1.4 });
    },
    props(L, e) {
      const { glow } = L;
      alfombraCasino(L, e, '#0e2a4a');
      mesaBlackjack(L, e, 0, 3.6, 0, 1.25);
      // la mano ganadora, grande y de frente
      L.carta(e, 'A', '♠', -0.42, 1.55, 1.1, Math.PI / 2 - 0.6, 0, 0.2, 1.1);
      L.carta(e, 'K', '♥', 0.38, 1.58, 1.15, Math.PI / 2 - 0.6, 0, -0.16, 1.1, true);
            // las cartas de la banca y de los otros lugares
      L.carta(e, '10', '♦', -0.35, 1.4, 3.9, Math.PI / 2, 0, 0.08, 0.8, true);
      L.carta(e, 'Q', '♣', 0.3, 1.402, 3.95, Math.PI / 2, 0, -0.1, 0.8);
      L.carta(e, '9', '♣', -2.4, 1.4, 2.2, Math.PI / 2, 0, 0.6, 0.75);
      L.carta(e, '8', '♥', -2.1, 1.402, 2.0, Math.PI / 2, 0, 0.3, 0.75, true);
      L.carta(e, '7', '♠', 2.3, 1.4, 2.1, Math.PI / 2, 0, -0.5, 0.75);
      L.carta(e, 'J', '♦', 2.0, 1.402, 1.9, Math.PI / 2, 0, -0.3, 0.75, true);
      [[-1.1, 1.6, 7], [1.2, 1.7, 5], [-3.0, 2.8, 6], [3.0, 2.9, 8], [-1.3, 4.5, 4], [1.4, 4.6, 6], [0, 4.9, 9]].forEach(([x, z, n], i) => L.pila(e, COLORES_FICHA[(i + 2) % 6], x, 1.36, z, Math.min(n, 5), 0.22));
      fichasVolando(L, e, 12, [-5.5, 5.5], [3.8, 5.8], [2, 7], 13);
      const palos = [['A', '♥', true], ['Q', '♠', false], ['7', '♦', true], ['J', '♣', false], ['A', '♦', true], ['K', '♠', false]];
      palos.forEach(([t, p, r], i) => L.carta(e, t, p, [-5.2, -3.0, -4.4, 3.2, 4.8, 5.4][i], 3.0 + (i % 3) * 0.7, 1.5 + (i % 2) * 2.0, 0.2, 0.3 - i * 0.12, 0.6 - i * 0.25, 0.9, r));
      L.confeti(e, 120, ['#ffd24a', '#fff2b0', '#6ab8ff', '#ffffff'], [-6, 6], [1.5, 6], [-1, 8], 0.1, 37);
      L.chispas(e, 200, '#ffe9a0', [-6, 6], [0.5, 6], [-2, 9], 0.09, 0.8, 23);
    },
    personajes: [
      { id: 'dobro', x: 0, y: 0, z: 5.6, esc: 2.3, anim: 'g-saluda', t: 0.8, rot: 0 },
      { id: 'ferchus', x: -3.7, y: 0, z: 1.9, esc: 1.55, anim: 'g-festeja', t: 1.1, rot: 0.6 },
      { id: 'vicky', x: 3.7, y: 0, z: 1.9, esc: 1.5, anim: 'g-festeja', t: 0.9, rot: -0.6 },
    ],
  },

  // ================================================================ CASINO: LAS TRAGAMONEDAS
  // Una fila de máquinas en arco; la del medio larga el jackpot y escupe monedas por todos lados.
  'casino-slots': {
    fondo: 'radial-gradient(ellipse at 50% 36%, #9a1a6a 0%, #3a0830 48%, #0d020a 100%)',
    grade: 'linear-gradient(180deg, rgba(255,210,70,.24), rgba(120,0,80,.12) 60%, rgba(255,170,40,.16))',
    exposicion: 1.15,
    camara: { pos: [0, 2.0, -4.6], mira: [0, 2.0, 2.6], fov: 50 },
    decor(c, W, Hh) { decorCasino(c, W, Hh, '#ffb3e0', 15); brillo(c, 800, 260, 560, 'rgba(255,220,80,.5)'); },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffd9e8', 1.0, 0, 5, 0, { suelo: '#2a0a20' });
      L.luz(e, 'dir', '#ffe6b0', 3.0, 0, 8, -6);
      L.luz(e, 'dir', '#ff40a0', 2.2, 7, 3, 4);
      L.luz(e, 'dir', '#40d0ff', 1.4, -7, 3, 4);
      L.luz(e, 'punto', '#fff0c0', 110, 0, 3.0, 0.2, { dist: 9, decay: 1.4 });
    },
    props(L, e) {
      const { glow } = L;
      alfombraCasino(L, e, '#4a0a3a');
      tragamonedas(L, e, 0, 2.2, 0, '#c8102e', 1.35);
      tragamonedas(L, e, -1.95, 2.55, 0.35, '#5a1aa8', 1.25, '★');
      tragamonedas(L, e, 1.95, 2.55, -0.35, '#0e5aa8', 1.25, '$');
      tragamonedas(L, e, -3.7, 3.4, 0.7, '#0e8a5a', 1.2, '♦');
      tragamonedas(L, e, 3.7, 3.4, -0.7, '#d68a12', 1.2, '♥');
      glow(e, '#ffe14a', 6, 0, 2.6, 1.6, 0.55);
      monedas(L, e, 70, 0, 2.6, 1.4, 3.8, 3.4, 5);
      monedas(L, e, 40, 0, 0.02, 0.6, 2.4, 0.05, 8);
      fichasVolando(L, e, 8, [-5, 5], [3.5, 5], [1, 5], 17);
      L.confeti(e, 160, ['#ffd24a', '#fff2b0', '#ff3399', '#ffffff', '#40d0ff'], [-6, 6], [0.5, 6], [-1, 7], 0.1, 41);
      L.chispas(e, 260, '#ffd56a', [-6, 6], [0.3, 6], [-2, 8], 0.1, 0.9, 29);
      for (const [x, c] of [[-2.6, '#ff8fd0'], [2.6, '#8fe0ff'], [0, '#fff0c0']]) L.haz(e, c, 2.2, 12, x, 6.5, 3, x * 0.05, 0.16);
    },
    personajes: [
      { id: 'suti', x: -1.1, y: 0, z: 0.2, esc: 1.3, anim: 'g-festeja', t: 1.1, rot: 0.3 },
      { id: 'dorin', x: 1.1, y: 0, z: 0.3, esc: 1.3, anim: 'g-baila', t: 0.9, rot: -0.3 },
    ],
  },

  // ================================================================ BATTLE SHMITZ
  // Una partida en su punto más caliente: la tormenta violeta se cierra, uno apunta a cámara con el rifle,
  // otra cruza corriendo con la escopeta, atrás una pared de madera recién construida, un cofre dorado
  // abierto, gente cayendo en paracaídas y el colectivo cruzando el cielo.
  royale: {
    fondo: 'linear-gradient(180deg,#1b5fc9 0%,#3f97f0 34%,#8fd0ff 60%,#ffe2a8 78%,#ffb46b 100%)',
    grade: 'linear-gradient(180deg, rgba(255,210,120,.16), rgba(140,40,220,.12))',
    exposicion: 1.15,
    camara: { pos: [0, 0.9, -8.4], mira: [0, 2.05, 0], fov: 44 },
    decor(c, W, Hh) {
      brillo(c, 1240, 170, 560, 'rgba(255,240,190,.95)');
      rayos(c, 1240, 170, 22, 1500, 'rgba(255,245,210,1)', 0.08, 0.06, 0.2);
      // la tormenta: una pared violeta con rayos del lado derecho
      const t = c.createLinearGradient(1600, 0, 1060, 0); t.addColorStop(0, 'rgba(110,20,190,.95)'); t.addColorStop(0.55, 'rgba(150,50,230,.55)'); t.addColorStop(1, 'rgba(150,50,230,0)');
      c.fillStyle = t; c.fillRect(1060, 0, 540, 900);
      c.strokeStyle = '#f2d6ff'; c.lineWidth = 3; c.shadowColor = '#d58bff'; c.shadowBlur = 18;
      for (const [x0, y0] of [[1470, 40], [1390, 120]]) { c.beginPath(); let x = x0, y = y0; c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (k % 2 ? 22 : -30); y += 52; c.lineTo(x, y); } c.stroke(); }
      c.shadowBlur = 0;
      // cerros lejanos y el pueblo de la isla
      c.fillStyle = '#7fb6d8'; c.beginPath(); c.moveTo(0, 600); c.quadraticCurveTo(260, 470, 520, 560); c.quadraticCurveTo(760, 500, 980, 580); c.quadraticCurveTo(1240, 500, 1600, 590); c.lineTo(1600, 900); c.lineTo(0, 900); c.fill();
      c.fillStyle = '#5f9a6f'; c.beginPath(); c.moveTo(0, 650); c.quadraticCurveTo(320, 570, 640, 630); c.quadraticCurveTo(980, 580, 1600, 650); c.lineTo(1600, 900); c.lineTo(0, 900); c.fill();
      const r = rnd(4); for (let i = 0; i < 16; i++) { const x = 560 + i * 34 + r() * 10, h = 22 + r() * 46; c.fillStyle = ['#c7b79c', '#b39a7a', '#d8cbb0'][i % 3]; c.fillRect(x, 640 - h, 26 + r() * 10, h); c.fillStyle = '#8c4b3a'; c.beginPath(); c.moveTo(x - 4, 640 - h); c.lineTo(x + 16, 626 - h); c.lineTo(x + 38, 640 - h); c.fill(); }
      // humo de una explosión a la izquierda
      brillo(c, 250, 560, 260, 'rgba(255,150,40,.85)'); brillo(c, 250, 560, 120, 'rgba(255,240,180,1)');
      for (let i = 0; i < 7; i++) brillo(c, 240 + i * 22, 470 - i * 55, 120 + i * 18, 'rgba(70,60,80,.55)', 0.6 - i * 0.06);
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffffff', 1.3, 0, 6, 0, { suelo: '#5e8f4e' });
      L.luz(e, 'dir', '#fff0c8', 3.2, 6, 8, -6);
      L.luz(e, 'dir', '#c98bff', 1.6, 8, 3, 2);
      L.luz(e, 'punto', '#ff9a3a', 30, -7, 2, 4, { dist: 14 });
    },
    props(L, e) {
      const T = L.THREE;
      // pasto
      const pasto = L.tex(512, 512, (c, w, h) => { c.fillStyle = '#3f9a3f'; c.fillRect(0, 0, w, h); const r = rnd(12); for (let i = 0; i < 9000; i++) { c.fillStyle = `hsl(${92 + r() * 30},${45 + r() * 20}%,${30 + r() * 22}%)`; c.fillRect(r() * w, r() * h, 2, 3 + r() * 6); } });
      pasto.wrapS = pasto.wrapT = T.RepeatWrapping; pasto.repeat.set(10, 10);
      L.plano(e, 80, 60, new T.MeshStandardMaterial({ map: pasto, roughness: 0.95 }), 0, 0, 18, -Math.PI / 2);
      // matas de pasto alto adelante
      const r = rnd(31);
      for (let i = 0; i < 260; i++) { const x = -9 + r() * 18, z = -4 + r() * 7, h = 0.25 + r() * 0.45; L.plano(e, 0.07, h, L.mat(`hsl(${95 + r() * 25},55%,${32 + r() * 18}%)`, { side: T.DoubleSide }), x, h / 2, z, 0, r() * 3, (r() - 0.5) * 0.5); }
      // pared de madera recién construida (tablones) detrás del héroe
      const madera = L.tex(256, 256, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = ['#a8743f', '#94632f', '#b9834a', '#8a5a2a'][k % 4]; c.fillRect(0, k * 32, w, 31); c.fillStyle = 'rgba(60,35,15,.5)'; c.fillRect(0, k * 32 + 30, w, 2); for (let n = 0; n < 3; n++) c.fillRect(30 + n * 90 + (k % 2) * 40, k * 32 + 14, 4, 4); } c.strokeStyle = '#5a3a18'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.beginPath(); c.moveTo(10, 10); c.lineTo(w - 10, h - 10); c.stroke(); });
      const pm = new T.MeshStandardMaterial({ map: madera, roughness: 0.8 });
      for (const [x, y, z, ry] of [[5.0, 1.25, 7.0, -0.45], [7.2, 1.25, 8.2, -0.45], [9.6, 1.25, 9.4, -0.3]]) L.caja(e, 2.5, 2.5, 0.2, pm, x, y, z, ry);
      L.caja(e, 2.7, 0.2, 2.7, pm, 8.0, 2.55, 8.8, -0.45);
      // cofre dorado abierto con su brillo
      L.glow(e, '#ffcf4a', 4.5, -3.4, 0.9, 7.2, 0.9); L.haz(e, '#ffd76a', 1.4, 7, -3.4, 3.4, 7.4, 0, 0.45);
      const oro = L.mat('#e8b33b', { emissive: '#ffb020', emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3 }), mad = L.mat('#7a4a26');
      L.caja(e, 1.3, 0.7, 0.9, mad, -3.4, 0.35, 7.2, 0.3); L.caja(e, 1.36, 0.1, 0.94, oro, -3.4, 0.72, 7.2, 0.3);
      const tapa = L.caja(e, 1.3, 0.32, 0.9, mad, -3.4, 1.1, 7.55, 0.3); tapa.rotation.x = -1.1;
      L.chispas(e, 60, '#ffe08a', [-4.4, -2.4], [0.6, 3.5], [6.6, 8], 0.12, 0.9, 13);
      // explosión a la izquierda, atrás
      L.glow(e, '#ff8a2a', 9, -8.5, 2.2, 14, 0.9); L.glow(e, '#fff2c0', 4, -8.5, 2.0, 13.6, 1);
      L.chispas(e, 90, '#ffb347', [-11, -6], [0.5, 6], [12, 15], 0.18, 0.9, 17);
      // cielo: nubes, colectivo y paracaídas
      L.nube(e, -14, 15, 60, 3.2); L.nube(e, 6, 19, 70, 3.8); L.nube(e, -2, 12.5, 64, 2.4);
      L.colectivo(e, -2.5, 24, 44, 1.15, 1.2);
      L.paracaidas(e, '#ff6b5b', -1.4, 4.6, 12, 1.0, 0.3);
      L.paracaidas(e, '#7aa2ff', 2.6, 7.2, 18, 1.0, -0.2);
      L.paracaidas(e, '#c5f04a', -5.6, 8.4, 22, 0.9, 0.2);
      L.chispas(e, 120, '#ffffff', [-9, 9], [0.5, 8], [-2, 16], 0.06, 0.6, 21);
    },
    personajes: [
      { id: 'brunorot', x: 2.3, y: 0, z: -2.6, esc: 1.55, anim: 'apunta', t: 0.6, rot: -0.55, arma: 'rifle', rareza: '#ffb020' },
      { id: 'maica', x: -0.9, y: 0, z: 1.2, esc: 1.15, anim: 'corre', t: 0.18, rot: -0.35, arma: 'escopeta', rareza: '#b45cff' },
      { id: 'ferchus', x: 8.0, y: 2.65, z: 8.8, esc: 1.05, anim: 'dispara', t: 0.3, rot: 0.9, arma: 'subfusil', rareza: '#3fa9ff' },
      { id: 'dobro', x: -4.4, y: 0, z: 7.6, esc: 1.0, anim: 'festeja', t: 0.5, rot: -0.3 },
      { id: 'teo', x: -1.4, y: 4.6, z: 12, esc: 1.0, anim: 'g-salto', t: 0.4, rot: 0.3 },
      { id: 'vicky', x: 2.6, y: 7.2, z: 18, esc: 1.0, anim: 'g-salto', t: 0.45, rot: -0.2 },
      { id: 'paloma', x: -5.6, y: 8.4, z: 22, esc: 0.9, anim: 'g-salto', t: 0.35, rot: 0.2 },
    ],
    despues(L, e, personas) {
      for (const { q, p } of personas) {
        if (!q.arma) continue;
        const mano = new L.THREE.Group(); mano.position.set(0.27, 1.02, -0.36); p.grupo.add(mano);
        const m = modeloArma(q.arma, q.rareza); m.scale.setScalar(0.055); m.position.set(0, 0, -0.05); mano.add(m);
        if (q.anim === 'dispara') L.glow(mano, '#ffd27a', 0.9, 0, 0.05, -0.8, 1);
      }
    },
    titulo: { x: 70, abajo: 58, lineas: [
      { txt: 'Battle', tam: 100, grad: 'to bottom,#ffffff,#ffe58a', ext: '#3a0f6a', prof: 9 },
      { txt: 'Shmitz', tam: 205, grad: 'to bottom,#fff7b0,#ffc400 55%,#ff8a00', ext: '#2a0a52', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 44, estilo: 'color:#ffffff' },
      { clase: 'lema', html: 'Saltá del colectivo.<br>Que gane el último en pie.', x: 76, y: 82, estilo: 'color:#ffffff' },
      { clase: 'sello', html: 'la tormenta se cierra', x: 1180, y: 838, estilo: 'color:#f2d6ff;font-size:20px' },
    ],
  },
  // ================================================================ STANCA DASH (antes CadaDash)
  // Neón y ritmo: el cubo con la cara de Bruno sale volando sobre los pinches, deja una estela de
  // cuadraditos y atrás pulsan las barras de la música. Abajo, otras caras del club esperando su turno.
  cadadash: {
    fondo: 'linear-gradient(180deg,#0a0626 0%,#1a0c52 38%,#3a1272 62%,#0d5560 100%)',
    grade: 'linear-gradient(180deg, rgba(57,228,212,.10), rgba(255,60,170,.14))',
    decor(c, W, Hh) {
      const piso = 690;
      estrellas(c, W, Hh, 160, 420, 9);
      // sol de neón con franjas
      const sx = 1130, sy = 330, sr = 250;
      c.save(); c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.clip();
      const gs = c.createLinearGradient(0, sy - sr, 0, sy + sr); gs.addColorStop(0, '#ffe66b'); gs.addColorStop(0.5, '#ff6ab0'); gs.addColorStop(1, '#7a2cff'); c.fillStyle = gs; c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      c.fillStyle = '#1a0c52'; for (let k = 0; k < 9; k++) { const y = sy + 20 + k * 26; c.fillRect(sx - sr, y, sr * 2, 4 + k * 2.2); }
      c.restore(); brillo(c, sx, sy, 420, 'rgba(255,90,180,.35)');
      // barras de la música (ecualizador) detrás de la ciudad
      const r = rnd(17);
      for (let i = 0; i < 64; i++) { const x = i * 25 + 2, h = 40 + Math.pow(r(), 1.6) * 260; const g = c.createLinearGradient(0, piso - h, 0, piso); g.addColorStop(0, 'rgba(57,228,212,.85)'); g.addColorStop(1, 'rgba(57,228,212,.05)'); c.fillStyle = g; c.globalAlpha = 0.35; c.fillRect(x, piso - 40 - h, 16, h); }
      c.globalAlpha = 1;
      // edificios en silueta
      for (const [capa, color, alto] of [[0, '#1d1450', 180], [1, '#130d3a', 120]]) {
        const q = rnd(30 + capa); let x = 0;
        while (x < W) { const w = 60 + q() * 90, h = alto * (0.4 + q()); c.fillStyle = color; c.fillRect(x, piso - h, w, h); c.fillStyle = capa ? 'rgba(57,228,212,.35)' : 'rgba(255,106,176,.3)'; for (let y = piso - h + 14; y < piso - 10; y += 22) for (let wx = x + 10; wx < x + w - 14; wx += 20) if (q() < 0.45) c.fillRect(wx, y, 8, 5); x += w + 4; }
      }
      // piso: línea de neón y grilla en perspectiva
      c.fillStyle = '#0b0a24'; c.fillRect(0, piso, W, Hh - piso);
      c.strokeStyle = 'rgba(57,228,212,.45)'; c.lineWidth = 2;
      for (let i = -24; i <= 24; i++) { c.beginPath(); c.moveTo(W / 2 + i * 40, piso); c.lineTo(W / 2 + i * 190, Hh); c.stroke(); }
      for (let k = 1; k < 8; k++) { const y = piso + Math.pow(k / 7, 1.8) * (Hh - piso); c.globalAlpha = 0.25 + k * 0.08; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.globalAlpha = 1;
      c.shadowColor = '#39e4d4'; c.shadowBlur = 24; c.fillStyle = '#39e4d4'; c.fillRect(0, piso - 3, W, 6); c.shadowBlur = 0;
      // pinches, bloques y un resorte
      const pinche = (x, tam = 70) => { c.save(); c.shadowColor = '#ff3fa4'; c.shadowBlur = 22; c.fillStyle = '#1a0830'; c.strokeStyle = '#ff6ab0'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, piso - 3); c.lineTo(x + tam / 2, piso - 3 - tam); c.lineTo(x + tam, piso - 3); c.closePath(); c.fill(); c.stroke(); c.restore(); };
      const bloque = (x, y, w, h) => { c.save(); c.shadowColor = '#39e4d4'; c.shadowBlur = 20; c.fillStyle = '#10264a'; c.strokeStyle = '#39e4d4'; c.lineWidth = 5; c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); c.globalAlpha = 0.35; c.strokeStyle = '#8ffcf0'; c.lineWidth = 2; for (let k = 18; k < w; k += 36) { c.strokeRect(x + k - 10, y + 12, 20, 20); } c.restore(); };
      pinche(620); pinche(692); pinche(764);
      bloque(1180, piso - 90, 110, 90); bloque(1290, piso - 180, 110, 180); bloque(1400, piso - 270, 230, 270);
      pinche(1000, 60); pinche(1062, 60);
      c.save(); c.shadowColor = '#ffe66b'; c.shadowBlur = 26; c.fillStyle = '#ffe66b'; c.beginPath(); c.ellipse(530, piso - 3, 44, 22, 0, Math.PI, 0); c.fill(); c.restore();
      // aros para saltar en el aire
      // orbes amarillos (los del juego: aro claro y núcleo brillante)
      for (const [x, y] of [[870, 250], [1290, 380]]) { c.save(); brillo(c, x, y, 110, 'rgba(255,226,61,.45)'); c.shadowColor = '#ffe23d'; c.shadowBlur = 30; c.strokeStyle = '#fff6c4'; c.lineWidth = 7; c.beginPath(); c.arc(x, y, 46, 0, 7); c.stroke(); const g = c.createRadialGradient(x - 9, y - 9, 3, x, y, 30); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#fff0a0'); g.addColorStop(0.75, '#ffe23d'); g.addColorStop(1, '#d99a00'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 30, 0, 7); c.fill(); c.restore(); }
      // estela: el salto del cubo, desde el resorte
      c.save(); for (let k = 0; k < 22; k++) { const t = k / 21, x = 530 + t * 440, y = piso - 20 - t * 330 - Math.sin(t * Math.PI) * 150; c.globalAlpha = 0.15 + t * 0.6; c.fillStyle = k % 2 ? '#39e4d4' : '#8ffcf0'; c.shadowColor = '#39e4d4'; c.shadowBlur = 14; const s = 10 + t * 18; c.fillRect(x - s / 2, y - s / 2, s, s); } c.restore();
      lineasVelocidad(c, 1000, 330, 70, 260, 900, '#8ffcf0', 0.25, 2, 4);
    },
    personajes: [],
    html: [
      '<div style="left:905px;top:190px;width:250px;height:250px;transform:rotate(18deg);z-index:4;border:8px solid #fff;box-shadow:0 0 0 6px #39e4d4,0 0 60px 12px rgba(57,228,212,.75),0 30px 60px rgba(0,0,0,.6);background:#39e4d4 url(/img/personajes/brunorot.webp) center 18%/128% no-repeat"></div>',
      ...[['maica', '#ff6ab0'], ['dobro', '#ffe66b'], ['ferchus', '#7aa2ff'], ['vicky', '#c5f04a']].map(([id, col], k) => `<div style="left:${1010 + k * 132}px;top:752px;width:104px;height:104px;z-index:4;border:5px solid #fff;box-shadow:0 0 0 4px ${col},0 0 30px ${col};background:${col} url(/img/personajes/${id}.webp) center 18%/128% no-repeat"></div>`),
    ],
    titulo: { x: 70, abajo: 70, lineas: [
      { txt: 'Stanca', tam: 150, grad: 'to bottom,#ffffff 0%,#ffe23d 55%,#ff8a1f 100%', ext: '#5a1a00', prof: 10 },
      { txt: 'Dash', tam: 210, grad: 'to bottom,#8ffcf0,#39e4d4 50%,#ff6ab0', ext: '#3a0f5a', prof: 14, margen: -8 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 44, estilo: 'color:#bffcf4' },
      { clase: 'lema', html: 'Saltá al ritmo.<br>Un toque, un salto.', x: 76, y: 82, estilo: 'color:#ffffff' },
      { clase: 'sello', html: '5 niveles · las caras del club', x: 1010, y: 718, estilo: 'color:#bffcf4;font-size:18px' },
    ],
  },

  // ================================================================ FALL PIBES
  carrera: {
    fondo: 'linear-gradient(180deg,#54c8ff 0%,#9aa6ff 40%,#ff9ad5 78%,#ffd1ea 100%)',
    grade: 'linear-gradient(180deg, rgba(255,255,255,.12), rgba(255,90,180,.10))',
    exposicion: 1.2,
    camara: { pos: [0, 1.5, -8.6], mira: [0, 1.4, 0], fov: 40 },
    decor(c, W, Hh) {
      // arcoíris gigante
      const cols = ['#ff3b6b', '#ff9a2f', '#ffe63b', '#4ce05a', '#2fb8ff', '#8a5cff'];
      cols.forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 38; c.globalAlpha = 0.85; c.beginPath(); c.arc(800, 760, 760 - i * 38, Math.PI * 1.04, Math.PI * 1.96); c.stroke(); });
      c.globalAlpha = 1; brillo(c, 800, 420, 520, 'rgba(255,255,255,.5)');
      lineasVelocidad(c, 800, 520, 90, 300, 1000, '#ffffff', 0.25, 2, 9);
      const r = rnd(12); for (let i = 0; i < 120; i++) { c.fillStyle = cols[i % 6]; c.globalAlpha = 0.8; c.save(); c.translate(r() * 1600, r() * 900); c.rotate(r() * 6); c.fillRect(-5, -3, 10, 6); c.restore(); } c.globalAlpha = 1;
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffffff', 1.35, 0, 6, 0, { suelo: '#ffb3e0' });
      L.luz(e, 'dir', '#fff3d0', 2.8, -4, 8, -6);
      L.luz(e, 'dir', '#ff7ad9', 1.6, 6, 3, -4);
    },
    props(L, e) {
      const { mat, plano, caja, cil, THREE } = L;
      // pista de bloques de colores, con barras giratorias y pilares inflables
      const cols = ['#ff3b6b', '#ffcf2f', '#2fd0ff', '#8a5cff', '#4ce05a'];
      for (let i = 0; i < 14; i++) caja(e, 9.5, 0.5, 2.0, mat(cols[i % 5], { roughness: 0.45 }), 0, -0.25, -4 + i * 2.0);
      for (const lado of [-1, 1]) for (let i = 0; i < 12; i++) caja(e, 0.5, 0.9 + (i % 3) * 0.2, 0.9, mat(i % 2 ? '#ffffff' : '#ff3b6b'), lado * 5.1, 0.45, -3 + i * 2.2);
      const barra = L.cil(e, 0.22, 0.22, 11, mat('#ff2f6e', { roughness: 0.4 }), 0, 2.2, 7); barra.rotation.z = Math.PI / 2 + 0.12;
      for (let i = 0; i < 6; i++) { const franja = L.cil(e, 0.24, 0.24, 0.6, mat('#ffffff'), -4.4 + i * 1.75, 2.2 - 0.12 * (i - 2.5) * 0.18, 7); franja.rotation.z = Math.PI / 2 + 0.12; }
      cil(e, 0.5, 0.5, 2.2, mat('#ffcf2f'), -4.8, 1.1, 7); cil(e, 0.5, 0.5, 2.2, mat('#2fd0ff'), 4.8, 1.1, 7);
      for (const [x, z] of [[-3.6, 12], [3.6, 14], [0, 18]]) { cil(e, 0.9, 0.9, 3.4, mat('#8a5cff', { roughness: 0.3 }), x, 1.7, z); L.esfera(e, 0.95, mat('#8a5cff', { roughness: 0.3 }), x, 3.5, z); }
      L.nube(e, -7, 4.4, 20, 3); L.nube(e, 7.4, 5.6, 24, 3.4); L.nube(e, 0, 7.4, 28, 4);
      L.confeti(e, 140, ['#ff3b6b', '#ffcf2f', '#2fd0ff', '#8a5cff', '#4ce05a', '#ffffff'], [-6, 6], [0.4, 6], [-6, 8], 0.2, 5);
      L.chispas(e, 70, '#ffffff', [-6, 6], [0.5, 5], [-5, 8], 0.14, 0.9, 31);
    },
    personajes: [
      { id: 'mati', x: 0, y: 0.7, z: -1.0, esc: 1.5, anim: 'g-salto', t: 0.45, rot: 0 },
      { id: 'olcho', x: -2.7, y: 0, z: 0.8, esc: 1.3, anim: 'g-corre', t: 0.3, rot: 0.3 },
      { id: 'vicky', x: 2.8, y: 0.2, z: 0.6, esc: 1.3, anim: 'g-corre', t: 0.5, rot: -0.3 },
      { id: 'ferchus', x: -5.0, y: 1.0, z: 3.4, esc: 1.2, anim: 'g-voltereta', t: 0.5, rot: 0.3 },
      { id: 'dobro', x: 5.0, y: 0.1, z: 3.4, esc: 1.2, anim: 'g-corre', t: 0.2, rot: -0.3 },
    ],
    titulo: { x: 800, abajo: 44, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'Fall Pibes', tam: 220, grad: 'to right,#ff3b6b,#ff9a2f 22%,#ffe63b 40%,#4ce05a 58%,#2fb8ff 76%,#8a5cff', ext: '#2a0a5a', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 640, y: 40, estilo: 'color:#ffffff;width:320px;text-align:center' },
      { clase: 'sello', html: 'Barras · martillos · molinos · piñas', x: 400, y: 640, estilo: 'color:#ffffff;width:800px;text-align:center;font-size:22px' },
    ],
  },

  // ================================================================ LA CANCHITA
  futbol: {
    fondo: 'linear-gradient(180deg,#050a22 0%,#0e1c4a 36%,#1c3a7a 52%,#1f8a3c 52.2%,#0d4a1e 100%)',
    grade: 'linear-gradient(180deg, rgba(255,240,200,.12), rgba(0,80,40,.12))',
    exposicion: 1.15,
    camara: { pos: [0, 1.0, -8.2], mira: [0, 1.4, 0], fov: 40 },
    decor(c, W, Hh) {
      estrellas(c, W, Hh, 70, 220, 3);
      tribuna(c, W, 250, 470, ['#ff4d4d', '#ffffff', '#ffd23f', '#5ae0ff', '#4d7bff'], 17);
      for (const x of [110, 1490, 520, 1080]) { brillo(c, x, 190, 330, 'rgba(255,248,210,1)'); c.fillStyle = '#fff'; c.fillRect(x - 55, 175, 110, 34); }
      rayos(c, 110, 190, 10, 1300, '#fff7d0', 0.05, 0.05, 0.6); rayos(c, 1490, 190, 10, 1300, '#fff7d0', 0.05, 0.05, 2.5);
      lineasVelocidad(c, 800, 600, 90, 300, 1000, '#ffffff', 0.12, 2, 4);
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#cfe0ff', 1.0, 0, 6, 0, { suelo: '#1a5a2a' });
      L.luz(e, 'dir', '#fff3d0', 3.4, -5, 8, -4);
      L.luz(e, 'dir', '#7ab0ff', 1.8, 6, 3, 6);
      L.luz(e, 'punto', '#ff8a1a', 50, 0.6, 2.4, -2.4, { dist: 7, decay: 1.5 });
    },
    props(L, e) {
      L.pasto(e, 40, 70, 0, 0, 24);
      L.arco(e, 0, 0, 20, 9, 3.2, 2.5);
      L.pelota(e, -1.15, 1.8, -1.9, 0.36);
      // estela de fuego de la pelota
      L.glow(e, '#ff7a1a', 2.6, -1.15, 1.8, -1.7, 0.9); L.glow(e, '#ffc04a', 1.8, -1.5, 2.0, -1.5, 0.8); L.glow(e, '#ff3a1a', 3.6, -1.7, 2.1, -0.8, 0.55); L.glow(e, '#ff5a1a', 2.6, -2.8, 2.5, 0.2, 0.4);
      L.chispas(e, 90, '#ffb84a', [-4, 1], [0.8, 3.8], [-3, 1], 0.12, 0.9, 41);
      L.chispas(e, 100, '#ffffff', [-8, 8], [0.3, 5], [-4, 14], 0.08, 0.6, 23);
    },
    personajes: [
      { id: 'dorin', x: 1.3, y: 0, z: -1.2, esc: 1.55, anim: 'g-patada', t: 0.55, rot: -0.45 },
      { id: 'dobro', x: -0.8, y: 1.3, z: 18.2, esc: 1.5, anim: 'g-salto', t: 0.4 },
      { id: 'milei', x: -4.2, y: 0, z: 3.0, esc: 1.3, anim: 'g-festeja', t: 1.0, rot: 0.3 },
      { id: 'maica', x: 4.6, y: 0, z: 3.4, esc: 1.25, anim: 'g-corre', t: 0.4, rot: -0.4 },
      { id: 'ferchus', x: -6.8, y: 0, z: 6.5, esc: 1.25, anim: 'g-corre', t: 0.2, rot: 0.5 },
    ],
    titulo: { x: 70, abajo: 56, lineas: [
      { txt: 'La', tam: 92, grad: 'to bottom,#ffffff,#d8f0d8', ext: '#06301a', prof: 8 },
      { txt: 'Canchita', tam: 200, grad: 'to bottom,#f4ffb0,#c5f04a 55%,#4ad04a', ext: '#052a12', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 44, estilo: 'color:#d8f0ff' },
      { clase: 'lema', html: 'Fútbol 5 a fútbol 8. El arquero vuela.', x: 1000, y: 800, estilo: 'color:#ffffff;font-size:30px;width:560px;text-align:right' },
    ],
  },

  // ================================================================ EL BASKET DEL CLUB
  basket: {
    fondo: 'linear-gradient(180deg,#07040f 0%,#1a0b2a 40%,#3a1a10 56%,#6a3a14 100%)',
    grade: 'linear-gradient(180deg, rgba(255,190,90,.10), rgba(60,0,40,.16))',
    exposicion: 1.15,
    camara: { pos: [0, 1.2, -8.4], mira: [0, 1.6, 0], fov: 40 },
    decor(c, W, Hh) {
      tribuna(c, W, 180, 470, ['#ff6a1a', '#ffffff', '#ffd23f', '#d6122e', '#2459d6'], 31);
      for (const x of [180, 620, 980, 1420]) { brillo(c, x, 120, 300, 'rgba(255,236,200,1)'); c.fillStyle = '#fff'; c.fillRect(x - 50, 106, 100, 28); }
      rayos(c, 1060, 300, 26, 1400, '#ffd08a', 0.08, 0.05, 0.2);
      brillo(c, 1060, 300, 420, 'rgba(255,150,40,.45)');
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffe2c0', 1.0, 0, 6, 0, { suelo: '#6a3a14' });
      L.luz(e, 'dir', '#fff3d0', 3.4, -5, 8, -4);
      L.luz(e, 'dir', '#ff9a4a', 1.6, 6, 3, 6);
      L.luz(e, 'punto', '#ff8a1a', 60, 2.2, 3.6, 3.6, { dist: 8, decay: 1.5 });
    },
    props(L, e) {
      const { THREE, tex, mat, caja, cil, esfera } = L;
      const parquet = tex(512, 512, (c, w) => {
        for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#c98a4a' : '#d89a58'; c.fillRect(i * 32, 0, 32, w); c.fillStyle = 'rgba(80,40,10,.25)'; c.fillRect(i * 32, 0, 2, w); for (let y = (i * 97) % 128; y < w; y += 128) c.fillRect(i * 32, y, 32, 2); }
      });
      parquet.wrapS = parquet.wrapT = THREE.RepeatWrapping; parquet.repeat.set(10, 10);
      L.plano(e, 60, 60, new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.35, metalness: 0.05 }), 0, 0, 10, -Math.PI / 2);
      // la llave pintada y las líneas
      const llave = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 5.8), new THREE.MeshStandardMaterial({ color: '#c42a1a', roughness: 0.4 }));
      llave.rotation.x = -Math.PI / 2; L.colocar(llave, 2.2, 0.01, 7.6); e.add(llave);
      const linea = new THREE.Mesh(new THREE.RingGeometry(1.78, 1.86, 48), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      linea.rotation.x = -Math.PI / 2; L.colocar(linea, 2.2, 0.02, 4.7); e.add(linea);
      // aro: poste, tablero, rectángulo, aro y red
      const blanco = mat('#f4f4f4', { roughness: 0.3 }), naranja = mat('#ff5a10', { metalness: 0.6, roughness: 0.3 });
      cil(e, 0.14, 0.14, 4.2, mat('#2a2a30', { metalness: 0.7 }), 2.2, 2.1, 11.4);
      caja(e, 0.2, 0.2, 1.6, mat('#2a2a30', { metalness: 0.7 }), 2.2, 4.0, 10.6);
      caja(e, 2.2, 1.35, 0.08, new THREE.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: 0.55, roughness: 0.1 }), 2.2, 4.1, 9.8);
      caja(e, 2.3, 0.07, 0.1, blanco, 2.2, 4.78, 9.78); caja(e, 2.3, 0.07, 0.1, blanco, 2.2, 3.42, 9.78);
      caja(e, 0.07, 1.4, 0.1, blanco, 1.05, 4.1, 9.78); caja(e, 0.07, 1.4, 0.1, blanco, 3.35, 4.1, 9.78);
      caja(e, 0.7, 0.05, 0.1, naranja, 2.2, 3.66, 9.74); caja(e, 0.7, 0.05, 0.1, naranja, 2.2, 4.12, 9.74);
      caja(e, 0.05, 0.5, 0.1, naranja, 1.85, 3.89, 9.74); caja(e, 0.05, 0.5, 0.1, naranja, 2.55, 3.89, 9.74);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 10, 40), naranja); aro.rotation.x = Math.PI / 2; L.colocar(aro, 2.2, 3.45, 9.35); e.add(aro);
      const red = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.5, 16, 3, true), new THREE.MeshStandardMaterial({ color: '#ffffff', wireframe: true }));
      L.colocar(red, 2.2, 3.2, 9.35); e.add(red);
      // la pelota entrando, con fuego
      const piel = tex(256, 128, (c, w, h) => { c.fillStyle = '#e8651a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1206'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); for (const x of [w / 4, w * 3 / 4]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.beginPath(); c.ellipse(w / 2, h / 2, w / 6, h / 2, 0, 0, 7); c.stroke(); });
      const bola = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 20), new THREE.MeshStandardMaterial({ map: piel, roughness: 0.6 }));
      L.colocar(bola, 2.75, 3.95, 8.7); bola.rotation.set(0.4, 0.8, 0.2); e.add(bola);
      L.glow(e, '#ff7a1a', 1.6, 2.75, 3.95, 8.9, 0.6); L.glow(e, '#ffc04a', 1.0, 3.0, 4.1, 8.9, 0.5);
      L.chispas(e, 90, '#ffb84a', [0, 4], [2.4, 5.4], [7, 10], 0.1, 0.9, 43);
      L.confeti(e, 120, ['#ff5a10', '#ffd23f', '#ffffff', '#d6122e'], [-8, 8], [1, 7], [0, 14], 0.1, 19);
      void esfera;
    },
    personajes: [
      { id: 'elidiprimio', x: 1.9, y: 1.7, z: 8.4, esc: 1.35, anim: 'g-salto', t: 0.45, rot: 2.8 },
      { id: 'teo', x: -0.9, y: 0.5, z: 1.4, esc: 1.35, anim: 'g-salto', t: 0.4, rot: 0.4 },
      { id: 'vicky', x: 4.6, y: 0, z: 2.6, esc: 1.3, anim: 'g-festeja', t: 1.0, rot: -0.4 },
      { id: 'franba', x: -3.8, y: 0, z: 5.6, esc: 1.25, anim: 'g-corre', t: 0.6, rot: 0.7 },
      { id: 'dobro', x: 0.2, y: 1.0, z: 6.4, esc: 1.25, anim: 'g-salto', t: 0.35, rot: 0.2 },
      { id: 'maica', x: 5.8, y: 0, z: 7.5, esc: 1.2, anim: 'g-corre', t: 0.2, rot: -0.9 },
      { id: 'ferchus', x: -6.2, y: 0, z: 8.5, esc: 1.2, anim: 'g-festeja', t: 0.6, rot: 0.5 },
    ],
    titulo: { x: 70, abajo: 56, lineas: [
      { txt: 'El basket', tam: 120, grad: 'to bottom,#ffffff,#ffe8d0', ext: '#2a0c04', prof: 10 },
      { txt: 'del club', tam: 150, grad: 'to bottom,#ffd23f,#ff8a1a 55%,#d6421a', ext: '#2a0804', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 44, estilo: 'color:#ffe8d0' },
      { clase: 'lema', html: 'Cinco contra cinco. Volcadas y triples.', x: 1000, y: 800, estilo: 'color:#ffffff;font-size:28px;width:560px;text-align:right' },
    ],
  },

  // ================================================================ CADA LADO KOMBAT (antes Piña Final)
  pelea: {
    fondo: 'radial-gradient(ellipse at 50% 46%, #ffb21a 0%, #e8431b 28%, #5a0f1a 62%, #12040a 100%)',
    grade: 'linear-gradient(180deg, rgba(255,60,20,.14), rgba(40,0,80,.20))',
    exposicion: 1.12,
    camara: { pos: [0, 1.0, -7.4], mira: [0, 1.4, 0], fov: 36 },
    decor(c, W, Hh) {
      rayos(c, 800, 400, 36, 1500, '#fff0b0', 0.16, 0.05, 0.1);
      lineasVelocidad(c, 800, 400, 160, 180, 1000, '#ffffff', 0.28, 2.4, 14);
      brillo(c, 800, 410, 380, 'rgba(255,255,230,.95)');
      // puntos de semitono (cómic)
      c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 900; y += 22) for (let x = (y / 22) % 2 ? 11 : 0; x < 1600; x += 22) { const d = Math.hypot(x - 800, y - 400) / 900; c.beginPath(); c.arc(x, y, 2 + d * 6, 0, 7); c.fill(); }
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffd9b0', 0.9, 0, 6, 0, { suelo: '#3a0a10' });
      L.luz(e, 'dir', '#ffffff', 3.0, 0, 6, -6);
      L.luz(e, 'dir', '#ff4a2a', 2.6, -6, 2, 6);
      L.luz(e, 'dir', '#ffb020', 2.6, 6, 2, 6);
      L.luz(e, 'punto', '#fff0b0', 120, 0, 1.8, -1.4, { dist: 8, decay: 1.5 });
    },
    props(L, e) {
      const { mat, plano, THREE } = L;
      plano(e, 40, 40, new THREE.MeshStandardMaterial({ color: '#2a1410', roughness: 0.6 }), 0, 0, 10, -Math.PI / 2);
      L.onda(e, '#fff4b0', 0, 1.7, -0.6, 1.6, 0.1, 0.95); L.onda(e, '#ffb020', 0, 1.7, -0.5, 2.3, 0.08, 0.7); L.onda(e, '#ff4a2a', 0, 1.7, -0.4, 3.1, 0.06, 0.5);
      L.glow(e, '#fff4c0', 2.2, 0, 1.7, 1.0, 0.5); L.glow(e, '#ffb020', 6, 0, 1.7, 1.4, 0.4);
      L.chispas(e, 260, '#ffd56a', [-5, 5], [0.2, 4.5], [-4, 3], 0.12, 0.95, 51);
      for (const x of [-1, 1]) L.haz(e, '#ffd56a', 1.4, 7, x * 1.2, 1.9, -0.4, x * 1.2, 0.5);
    },
    personajes: [
      { id: 'franba', x: -1.25, y: 0, z: -0.4, esc: 1.6, anim: 'g-pina', t: 0.5, rot: 0.85 },
      { id: 'brunorot', x: 1.25, y: 0, z: -0.4, esc: 1.6, anim: 'g-patada', t: 0.5, rot: -0.85 },
      { id: 'olcho', x: -4.8, y: 0, z: 4.4, esc: 1.3, anim: 'g-musculos', t: 1.0, rot: 0.4 },
      { id: 'ferchus', x: 4.9, y: 0, z: 4.6, esc: 1.3, anim: 'g-festeja', t: 0.9, rot: -0.4 },
      { id: 'dorin', x: -7.4, y: 0, z: 8, esc: 1.3, anim: 'g-pina', t: 0.4, rot: 0.3 },
      { id: 'suti', x: 7.6, y: 0, z: 8, esc: 1.3, anim: 'g-saluda', t: 0.9, rot: -0.3 },
    ],
    titulo: { x: 800, abajo: 40, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'Cada Lado', tam: 120, grad: 'to bottom,#fffbd0 0%,#ffd21a 50%,#ff8a1a 100%', ext: '#2a0000', prof: 10 },
      { txt: 'Kombat', tam: 200, grad: 'to bottom,#fffbd0 0%,#ffd21a 40%,#ff5a1a 100%', ext: '#2a0000', prof: 15 },
    ] },
    textos: [
      { clase: 'globo', html: '¡PIÑA!', x: 80, y: 90, estilo: 'font-size:130px;color:#fff;-webkit-text-stroke:7px #1a0000;text-shadow:0 8px 0 #c01010;letter-spacing:.04em', rot: -10 },
      { clase: 'globo', html: 'FIGHT!', x: 1180, y: 80, estilo: 'font-size:130px;color:#ffe03a;-webkit-text-stroke:7px #1a0000;text-shadow:0 8px 0 #b01000', rot: 8 },
      { clase: 'peque', html: 'cadalado presenta', x: 640, y: 34, estilo: 'color:#fff0c0;width:320px;text-align:center' },
    ],
  },

  // ================================================================ HAXBALL
  haxball: {
    fondo: 'linear-gradient(180deg,#0a1230 0%,#142a66 34%,#1f8a3c 34.2%,#14702f 100%)',
    grade: 'linear-gradient(90deg, rgba(255,40,40,.14), rgba(40,90,255,.14))',
    exposicion: 1.15,
    camara: { pos: [0, 1.8, -8.8], mira: [0, 1.1, 0], fov: 38 },
    decor(c, W, Hh) {
      estrellas(c, W, Hh, 60, 160, 8);
      tribuna(c, W, 150, 300, ['#ff4d4d', '#ffffff', '#4d7bff'], 5);
      for (const x of [140, 1460]) { brillo(c, x, 130, 300, 'rgba(255,248,210,.95)'); }
      // cancha en perspectiva
      for (let i = 0; i < 10; i++) { const y0 = 300 + i * 66, y1 = 300 + (i + 1) * 66; c.fillStyle = i % 2 ? '#1f8a3c' : '#2aa34a'; c.beginPath(); c.moveTo(800 - 700 - i * 60, y0 + 100); c.lineTo(800 + 700 + i * 60, y0 + 100); c.lineTo(800 + 700 + (i + 1) * 60, y1 + 100); c.lineTo(800 - 700 - (i + 1) * 60, y1 + 100); c.fill(); }
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 6; c.beginPath(); c.ellipse(800, 640, 300, 90, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(800, 330); c.lineTo(800, 900); c.stroke();
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffffff', 1.1, 0, 6, 0, { suelo: '#1a5a2a' });
      L.luz(e, 'dir', '#ff3b3b', 3.0, 7, 3, -3);
      L.luz(e, 'dir', '#3b6bff', 3.0, -7, 3, -3);
      L.luz(e, 'dir', '#fff3d0', 2.0, 0, 8, -6);
    },
    props(L, e) {
      const { plano, THREE } = L;
      plano(e, 40, 50, new THREE.MeshStandardMaterial({ color: '#16803a', roughness: 0.9 }), 0, -0.01, 14, -Math.PI / 2);
      // aros de equipo bajo los pies
      for (const [x, z, c] of [[-4.0, 0.2, '#ff3b3b'], [-2.6, -0.8, '#ff3b3b'], [-5.4, 1.4, '#ff3b3b'], [4.0, 0.2, '#3b6bff'], [2.6, -0.8, '#3b6bff'], [5.4, 1.4, '#3b6bff']]) { L.onda(e, c, x, 0.05, z, 0.8, 0.07, 0.95).rotation.x = Math.PI / 2; L.glow(e, c, 3, x, 0.2, z, 0.5); }
      L.pelota(e, 0, 1.3, -0.4, 0.55); L.glow(e, '#ffffff', 5, 0, 1.3, -0.6, 0.7);
      L.onda(e, '#ffffff', 0, 0.06, -0.4, 1.4, 0.06, 0.8).rotation.x = Math.PI / 2;
      L.chispas(e, 120, '#ffffff', [-7, 7], [0.2, 4], [-4, 10], 0.09, 0.7, 61);
    },
    personajes: [
      { id: 'maica', x: -4.0, y: 0, z: 0.2, esc: 1.35, anim: 'g-pavoneo', t: 1.0, rot: 0.5 },
      { id: 'suti', x: -2.6, y: 0, z: -0.8, esc: 1.35, anim: 'g-festeja', t: 1.0, rot: 0.5 },
      { id: 'alfred', x: -5.4, y: 0, z: 1.4, esc: 1.3, anim: 'g-musculos', t: 1.2, rot: 0.5 },
      { id: 'dorin', x: 4.0, y: 0, z: 0.2, esc: 1.35, anim: 'g-pavoneo', t: 1.0, rot: -0.5 },
      { id: 'teo', x: 2.6, y: 0, z: -0.8, esc: 1.35, anim: 'g-festeja', t: 1.0, rot: -0.5 },
      { id: 'vicky', x: 5.4, y: 0, z: 1.4, esc: 1.3, anim: 'g-musculos', t: 1.2, rot: -0.5 },
    ],
    titulo: { x: 800, abajo: 44, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'Haxball', tam: 215, grad: 'to right,#ff5a5a 0%,#ff3b3b 46%,#ffffff 49%,#ffffff 51%,#3b6bff 54%,#5a8aff 100%', ext: '#0a0a2a', prof: 14 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 640, y: 40, estilo: 'color:#ffffff;width:320px;text-align:center' },
      { clase: 'globo', html: 'ROJO', x: 120, y: 80, estilo: 'font-size:110px;color:#ff4a4a;-webkit-text-stroke:6px #200000;text-shadow:0 7px 0 #7a0000', rot: -6 },
      { clase: 'globo', html: 'AZUL', x: 1240, y: 80, estilo: 'font-size:110px;color:#4a7bff;-webkit-text-stroke:6px #000020;text-shadow:0 7px 0 #00207a', rot: 6 },
    ],
  },

  // ================================================================ MAKE IT MEME
  memes: {
    fondo: 'radial-gradient(ellipse at 50% 44%, #ff9a2f 0%, #ff3b8a 34%, #7a22c8 66%, #230a52 100%)',
    grade: 'linear-gradient(180deg, rgba(255,255,255,.08), rgba(0,0,60,.14))',
    exposicion: 1.2,
    camara: { pos: [0, 1.2, -8.2], mira: [0, 1.4, 0], fov: 38 },
    decor(c, W, Hh) {
      rayos(c, 800, 430, 30, 1500, '#ffffff', 0.12, 0.07, 0.2);
      c.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < 900; y += 26) for (let x = (y / 26) % 2 ? 13 : 0; x < 1600; x += 26) { c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); }
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffffff', 1.3, 0, 6, 0, { suelo: '#d89aff' });
      L.luz(e, 'dir', '#fff3d0', 3.0, -3, 7, -6);
      L.luz(e, 'dir', '#ff5ad9', 2.2, 6, 2, -4);
      L.luz(e, 'dir', '#5ad0ff', 1.8, -6, 2, -4);
    },
    props(L, e) {
      L.confeti(e, 120, ['#ffe03a', '#ffffff', '#2fd0ff', '#ff3b8a', '#4ce05a'], [-6.5, 6.5], [0.2, 6], [-6, 6], 0.2, 3);
      L.chispas(e, 80, '#ffffff', [-7, 7], [0.2, 5], [-5, 8], 0.12, 0.9, 71);
      // el celular de TikTok flotando
      const { mat, caja } = L; const cel = caja(e, 0.8, 1.5, 0.08, mat('#111', { roughness: 0.3 }), 3.7, 3.7, -1.6); cel.rotation.z = 0.35; cel.rotation.y = 0.3;
      L.caja(e, 0.7, 1.35, 0.01, new L.THREE.MeshBasicMaterial({ color: '#ff2f6e' }), 3.7, 3.7, -1.66).rotation.set(0, 0.3, 0.35);
      L.glow(e, '#ff2f6e', 3, 3.7, 3.7, -1.5, 0.6);
    },
    personajes: [
      { id: 'ferchus', x: 0, y: 0, z: -0.8, esc: 1.55, anim: 'g-tiktok', t: 1.4, rot: 0 },
      { id: 'alfred', x: -2.9, y: 0, z: 0.8, esc: 1.35, anim: 'g-baila', t: 0.9, rot: 0.3 },
      { id: 'suti', x: 2.9, y: 0, z: 0.8, esc: 1.35, anim: 'g-festeja', t: 1.0, rot: -0.3 },
      { id: 'maica', x: -5.4, y: 0, z: 2.8, esc: 1.3, anim: 'g-saluda', t: 0.9, rot: 0.3 },
      { id: 'batata', x: 5.4, y: 0, z: 2.8, esc: 1.3, anim: 'g-musculos', t: 1.2, rot: -0.3 },
    ],
    titulo: { x: 800, abajo: 38, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'Make it Meme', tam: 190, grad: 'to bottom,#ffffff,#ffffff', ext: '#000000', prof: 12, estilo: 'font-family:Anton,Impact,sans-serif;font-style:normal;letter-spacing:.02em;' },
    ] },
    html: [
      `<div style="position:absolute;left:70px;top:70px;width:360px;padding:14px 18px;background:#ffd23f;color:#111;font:italic 900 40px/1.05 'Barlow Condensed';text-transform:uppercase;transform:rotate(-6deg);box-shadow:0 8px 0 rgba(0,0,0,.35);z-index:6">Cuando el Volcho dice:<br><span style="color:#c01010">"ya voy"</span></div>`,
      `<div style="position:absolute;left:1180px;top:90px;width:340px;padding:14px 18px;background:#ffffff;color:#111;font:italic 900 40px/1.05 'Barlow Condensed';text-transform:uppercase;transform:rotate(5deg);box-shadow:0 8px 0 rgba(0,0,0,.35);z-index:6">Nadie:<br><span style="color:#7a22c8">absolutamente nadie</span></div>`,
      `<div style="position:absolute;left:1100px;top:560px;width:380px;padding:14px 18px;background:#2fd0ff;color:#111;font:italic 900 38px/1.05 'Barlow Condensed';text-transform:uppercase;transform:rotate(-4deg);box-shadow:0 8px 0 rgba(0,0,0,.35);z-index:6">Yo a las 3 AM:<br>"un meme más"</div>`,
    ],
    textos: [{ clase: 'peque', html: 'cadalado presenta', x: 640, y: 28, estilo: 'color:#ffffff;width:320px;text-align:center' }],
  },

  // ================================================================ TRUCO
  truco: {
    fondo: 'radial-gradient(ellipse at 50% 34%, #8a4a1c 0%, #3a1c0c 48%, #120804 100%)',
    grade: 'linear-gradient(180deg, rgba(255,190,90,.2), rgba(20,40,120,.12))',
    exposicion: 1.12,
    camara: { pos: [0, 1.5, -6.2], mira: [0, 1.5, 3], fov: 40 },
    decor(c, W, Hh) {
      brillo(c, 800, 120, 640, 'rgba(255,210,120,.75)');
      // botellas en el estante del fondo
      const r = rnd(13); for (let i = 0; i < 22; i++) { const x = 80 + i * 70, h = 80 + r() * 60; c.fillStyle = ['#3a8a4a', '#8a4a1a', '#1a3a8a', '#8a1a1a', '#c9a64a'][i % 5]; c.globalAlpha = 0.55; c.fillRect(x, 330 - h, 30, h); c.fillRect(x + 9, 300 - h, 12, 34); } c.globalAlpha = 1;
      c.fillStyle = '#2a1408'; c.fillRect(0, 330, 1600, 24);
      // cartel de neón
      c.font = 'italic 900 70px Barlow Condensed'; c.fillStyle = '#ff4a8a'; c.shadowColor = '#ff2a7a'; c.shadowBlur = 40; c.fillText('BAR EL TRUCO', 1080, 150); c.shadowBlur = 0;
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#ffd9a0', 0.8, 0, 6, 0, { suelo: '#2a1408' });
      L.luz(e, 'dir', '#ffe0a8', 3.0, 0, 8, -3);
      L.luz(e, 'dir', '#ff9a3a', 2.0, -6, 3, 5);
      L.luz(e, 'dir', '#7aa8ff', 1.6, 6, 3, 5);
      L.luz(e, 'punto', '#fff0c0', 90, 0, 3.6, 3, { dist: 9, decay: 1.4 });
    },
    props(L, e) {
      const { plano, THREE } = L;
      plano(e, 40, 40, new THREE.MeshStandardMaterial({ color: '#3a2412', roughness: 0.5 }), 0, 0, 10, -Math.PI / 2);
      L.mesa(e, 0, 0, 2.6, 3.3);
      const cartas = [['1', '♠', false], ['7', '♠', false], ['3', '♣', false], ['7', '♦', true], ['1', '♣', false]];
      cartas.forEach(([t, p, r], i) => L.carta(e, t, p, -2.0 + i * 1.0, 1.06 + i * 0.01, 0.9 + Math.abs(i - 2) * 0.1, -Math.PI / 2 + 0.05, 0, (i - 2) * 0.28, 1.15, r, '#f6edd6'));
      L.carta(e, '1', '♠', 4.6, 3.0, -1.2, 0.2, 0.4, 0.3, 1.3, false, '#f6edd6'); L.carta(e, '7', '♦', -4.7, 3.2, -1.4, 0.2, -0.4, -0.35, 1.3, true, '#f6edd6');
      L.pila(e, '#d6122e', 2.0, 1.02, 2.9, 5, 0.3); L.pila(e, '#1c1c1c', -2.1, 1.02, 3.1, 4, 0.3);
      L.chispas(e, 130, '#ffd9a0', [-6, 6], [0.5, 5], [-4, 12], 0.09, 0.55, 81);
      L.haz(e, '#ffe0a0', 5, 9, 0, 6, 3.4, 0, 0.2);
    },
    personajes: [
      { id: 'batata', x: 0, y: 0, z: 4.6, esc: 1.7, anim: 'g-pina', t: 0.4, rot: 0 },
      { id: 'teo', x: -3.4, y: 0, z: 4.2, esc: 1.55, anim: 'g-habla', t: 1.0, rot: 0.45 },
      { id: 'suti', x: 3.4, y: 0, z: 4.2, esc: 1.55, anim: 'g-musculos', t: 1.2, rot: -0.45 },
      { id: 'alfred', x: -6.0, y: 0, z: 7, esc: 1.45, anim: 'g-saluda', t: 0.9, rot: 0.3 },
      { id: 'dorin', x: 6.0, y: 0, z: 7, esc: 1.45, anim: 'g-festeja', t: 1.0, rot: -0.3 },
    ],
    titulo: { x: 800, abajo: 36, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'Truco', tam: 230, grad: 'to bottom,#ffffff 0%,#bfe4ff 45%,#6fb6ff 100%', ext: '#0a2a6a', prof: 15 },
    ] },
    textos: [
      { clase: 'globo', html: '¡QUIERO RETRUCO!', x: 250, y: 150, estilo: 'font-size:104px;color:#ffe03a;-webkit-text-stroke:7px #1a0a00;text-shadow:0 8px 0 #c2410c', rot: -4 },
      { clase: 'peque', html: 'cadalado presenta', x: 70, y: 40, estilo: 'color:#ffe0b0' },
      { clase: 'lema', html: 'Mesa de bar. Señas, envido y bots.', x: 70, y: 842, estilo: 'color:#ffe9c8;font-size:28px' },
    ],
  },

  // ================================================================ CHESSORT
  ajedrez: {
    fondo: 'radial-gradient(ellipse at 50% 38%, #26407a 0%, #101b3e 52%, #04060f 100%)',
    grade: 'linear-gradient(90deg, rgba(255,255,255,.10), rgba(0,0,0,.26))',
    exposicion: 1.12,
    camara: { pos: [0, 2.6, -9.4], mira: [0, 1.2, 2], fov: 38 },
    decor(c, W, Hh) {
      rayos(c, 800, -60, 18, 1500, '#9ec4ff', 0.09, 0.06, 0.4);
      brillo(c, 800, 300, 620, 'rgba(120,170,255,.5)'); estrellas(c, W, Hh, 100, 520, 12);
    },
    luces(L, e) {
      L.luz(e, 'hemi', '#bcd0ff', 0.9, 0, 6, 0, { suelo: '#10182e' });
      L.luz(e, 'dir', '#ffffff', 3.4, -4, 9, -5);
      L.luz(e, 'dir', '#ffe9b0', 2.4, 7, 3, -3);
      L.luz(e, 'dir', '#7aa8ff', 2.0, -7, 3, 4);
    },
    props(L, e) {
      L.tablero(e, 26, 40, 14, '#e8dfc8', '#2a2a36', 0, 0, 16);
      // piezas gigantes de fondo y a los costados
      L.pieza(e, 'rey', '#1a1a22', -2.2, 0, 11, 3.6); L.pieza(e, 'reina', '#f2ead6', 2.4, 0, 11.5, 3.6);
      L.pieza(e, 'caballo', '#1a1a22', -6.4, 0, 8, 3.0); L.pieza(e, 'torre', '#f2ead6', 6.6, 0, 8.4, 3.0);
      L.pieza(e, 'alfil', '#1a1a22', -9.4, 0, 14, 4); L.pieza(e, 'alfil', '#f2ead6', 9.6, 0, 14, 4);
      for (let i = 0; i < 8; i++) L.pieza(e, 'peon', i % 2 ? '#f2ead6' : '#1a1a22', -5.6 + i * 1.6, 0, 3.2 + (i % 2) * 0.3, 1.15);
      // reloj de ajedrez en primer plano
      const { mat, caja, cil } = L; caja(e, 3.2, 0.5, 1.4, mat('#222', { roughness: 0.4 }), 0, 0.25, -3.6); for (const sx of [-0.8, 0.8]) { const cara = cil(e, 0.55, 0.55, 0.12, mat('#f4efe0'), sx, 0.62, -3.6); cara.rotation.x = Math.PI / 2 - 0.5; }
      L.glow(e, '#ffe9b0', 8, 0, 4, 6, 0.4);
      L.chispas(e, 130, '#cfe0ff', [-7, 7], [0.5, 6], [-4, 14], 0.09, 0.7, 91);
    },
    personajes: [
      { id: 'charliekirk', x: -3.0, y: 0, z: -0.6, esc: 1.8, anim: 'g-habla', t: 1.3, rot: 0.55 },
      { id: 'bigjeff', x: 3.0, y: 0, z: -0.6, esc: 1.8, anim: 'g-pavoneo', t: 1.0, rot: -0.55 },
    ],
    titulo: { x: 800, abajo: 40, alinear: 'center', estilo: 'transform:translateX(-50%);', lineas: [
      { txt: 'Chessort', tam: 215, grad: 'to bottom,#ffffff 0%,#dfe6f6 50%,#9aa8c8 100%', ext: '#05081a', prof: 15 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 640, y: 40, estilo: 'color:#bcd0ff;width:320px;text-align:center' },
      { clase: 'lema', html: 'Con reloj. Con revancha. Con gente mirando.', x: 800, y: 590, estilo: 'color:#dfe8ff;transform:translateX(-50%);white-space:nowrap;font-size:30px;padding:6px 22px;background:rgba(5,8,26,.72);border-radius:6px' },
      { clase: 'sello', html: '00:03 &nbsp;·&nbsp; JAQUE', x: 1160, y: 60, estilo: 'color:#ffe9b0;font-size:30px;letter-spacing:.2em' },
    ],
  },

  // (prueba de poses; no es una portada)
  prueba: {
    fondo: '#223', exposicion: 1.2, camara: { pos: [0, 1.2, -10], mira: [0, 1.2, 0], fov: 34 },
    luces(L, e) { L.luz(e, 'hemi', '#fff', 1.6, 0, 6, 0, { suelo: '#445' }); L.luz(e, 'dir', '#fff', 3, 0, 6, -6); },
    personajes: ['g-festeja', 'g-saluda', 'g-musculos', 'g-baila', 'g-pavoneo', 'g-habla'].flatMap((a, i) => [{ id: 'dobro', x: -6.2 + i * 2.5, y: 0, z: 0, esc: 1.1, anim: a, t: 0.5 }, { id: 'dobro', x: -6.2 + i * 2.5, y: 0, z: 4, esc: 1.1, anim: a, t: 1.2 }]),
    textos: [],
  },

  // ================================================================ FERCHUS CITY 6: pantallas de carga
  // Escenas propias de la ciudad del club (no copian ningún arte de otro juego).
  // Vicky en la costanera al atardecer, sacándose una selfie con el celular.
  'carga-vicky': {
    fondo: 'linear-gradient(180deg,#2a0f5a 0%,#7a2a8a 30%,#ff5e8a 55%,#ffb25a 70%,#ffd38a 74%)',
    exposicion: 1.15,
    camara: { pos: [0, 1.05, -4.6], mira: [0, 1.15, 0], fov: 34 },
    decor(c, W, Hh) {
      const mar = 560;
      // sol bajo y su brillo
      brillo(c, 420, mar - 20, 520, 'rgba(255,190,90,.75)'); c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(420, mar - 30, 70, 0, 7); c.fill();
      // la ciudad del otro lado de la bahía, con el casino del club
      const r = rnd(41); let x = 700;
      while (x < W) { const w = 40 + r() * 70, h = 60 + Math.pow(r(), 1.5) * 230; c.fillStyle = '#3a1450'; c.fillRect(x, mar - h, w, h); c.fillStyle = 'rgba(255,220,140,.75)'; for (let y = mar - h + 10; y < mar - 8; y += 14) for (let wx = x + 6; wx < x + w - 6; wx += 12) if (r() < 0.35) c.fillRect(wx, y, 5, 4); x += w + 3; }
      c.save(); c.translate(-210, 0); c.fillStyle = '#4a1660'; c.fillRect(960, mar - 120, 260, 120);
      c.save(); c.shadowColor = '#ff3fd0'; c.shadowBlur = 28; c.strokeStyle = '#ff7ae0'; c.lineWidth = 5; c.strokeRect(970, mar - 112, 240, 60);
      c.fillStyle = '#ffd84a'; c.font = '900 italic 34px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText('CASINO', 1090, mar - 70);
      c.beginPath(); c.moveTo(1060, mar - 122); c.lineTo(1070, mar - 146); c.lineTo(1080, mar - 128); c.lineTo(1090, mar - 152); c.lineTo(1100, mar - 128); c.lineTo(1110, mar - 146); c.lineTo(1120, mar - 122); c.closePath(); c.fill(); c.restore(); c.restore();
      // el mar con reflejos
      const gm = c.createLinearGradient(0, mar, 0, Hh); gm.addColorStop(0, '#ff8a7a'); gm.addColorStop(0.35, '#7a3a9a'); gm.addColorStop(1, '#1a1040'); c.fillStyle = gm; c.fillRect(0, mar, W, Hh - mar);
      const q = rnd(12); for (let i = 0; i < 260; i++) { const y = mar + 4 + Math.pow(q(), 1.6) * 260, cx = 420 + (q() - 0.5) * (80 + (y - mar) * 1.4); c.fillStyle = q() < 0.6 ? 'rgba(255,230,160,.7)' : 'rgba(255,120,200,.5)'; c.fillRect(cx, y, 10 + q() * 40, 2); }
      for (let i = 0; i < 120; i++) { const y = mar + 4 + q() * 120, cx = 720 + q() * 880; c.fillStyle = 'rgba(255,200,140,.35)'; c.fillRect(cx, y, 6 + q() * 22, 2); }
      // palmeras en silueta
      const palmera = (px, base, alto, inclina) => { c.save(); c.strokeStyle = '#1a0a2a'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, base); c.quadraticCurveTo(px + inclina * 0.6, base - alto * 0.6, px + inclina, base - alto); c.stroke(); c.fillStyle = '#1a0a2a';
        for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (k - 3.5) * 0.42, tx = px + inclina, ty = base - alto; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * 120, ty + Math.sin(a) * 60 - 30, tx + Math.cos(a) * 190, ty + Math.sin(a) * 40 + 70); c.quadraticCurveTo(tx + Math.cos(a) * 100, ty + Math.sin(a) * 40, tx, ty + 8); c.fill(); } c.restore(); };
      palmera(70, 760, 560, 60); palmera(1540, 780, 600, -70); palmera(1430, 760, 420, -30);
    },
    luces(L, e) { L.luz(e, 'hemi', '#ffe0f0', 1.4, 0, 6, 0, { suelo: '#4a2a5a' }); L.luz(e, 'dir', '#ffb070', 3.2, -4, 3, 4); L.luz(e, 'dir', '#9a7aff', 1.2, 4, 4, -4); },
    props(L, e) {
      const { THREE: T } = L;
      const tablas = L.tex(256, 256, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = ['#8a5a3a', '#7a4e32', '#94603e', '#6e4630'][k % 4]; c.fillRect(0, k * 32, w, 31); c.fillStyle = 'rgba(40,20,10,.6)'; c.fillRect(0, k * 32 + 30, w, 2); } });
      tablas.wrapS = tablas.wrapT = T.RepeatWrapping; tablas.repeat.set(6, 6);
      L.plano(e, 30, 14, new T.MeshStandardMaterial({ map: tablas, roughness: 0.6, color: '#ffe0d0' }), 0, 0, 3, -Math.PI / 2);
      L.glow(e, '#ffb070', 6, -3, 0.2, 3, 0.35);
      // baranda de la costanera atrás
      const hierro = L.mat('#2a1a3a', { metalness: 0.6, roughness: 0.4 });
      for (let x = -8; x <= 8; x += 1.6) L.cil(e, 0.04, 0.04, 1.0, hierro, x, 0.5, 2.2, 10);
      L.caja(e, 18, 0.07, 0.07, hierro, 0, 1.0, 2.2); L.caja(e, 18, 0.05, 0.05, hierro, 0, 0.55, 2.2);
    },
    personajes: [{ id: 'vicky', x: 1.2, y: 0, z: 0, esc: 1.0, anim: 'g-tiktok', t: 0.15, rot: 0.5 }],
    despues(L, e, personas) {
      // el celular de la selfie, en la mano levantada
      const p = personas[0]?.p; if (!p) return;
      e.updateMatrixWorld(true);
      const mi = p.manos?.izquierda, md = p.manos?.derecha, v1 = new L.THREE.Vector3(), v2 = new L.THREE.Vector3();
      mi?.getWorldPosition(v1); md?.getWorldPosition(v2);
      const mano = v1.y > v2.y ? mi : md; if (!mano) return;
      const cel = new L.THREE.Group(); mano.add(cel);
      const s = 1 / mano.getWorldScale(new L.THREE.Vector3()).x;
      cel.scale.setScalar(s * 1.6);
      L.caja(cel, 0.08, 0.15, 0.014, L.mat('#16161a', { metalness: 0.4, roughness: 0.3 }), 0, -0.06, -0.03);
      L.caja(cel, 0.07, 0.13, 0.004, L.mat('#ff7ac8', { emissive: '#ff7ac8', emissiveIntensity: 0.8 }), 0, -0.06, -0.039);
    },
    textos: [],
  },
  // Ferchus pasea a su perro (un dogo blanco) por la vereda de la pizzería, visto desde abajo.
  'carga-ferchus': {
    fondo: 'linear-gradient(180deg,#3a8ad8 0%,#7ab8f0 38%,#ffd2a0 70%,#ffb27a 100%)',
    exposicion: 1.12,
    camara: { pos: [0.1, 0.62, -4.0], mira: [0.1, 1.15, 0], fov: 40 },
    decor(c, W, Hh) {
      // cables y postes de luz
      c.strokeStyle = '#2a2230'; c.lineWidth = 3;
      for (const [y0, y1] of [[120, 210], [150, 250], [180, 230]]) { c.beginPath(); c.moveTo(0, y0); c.quadraticCurveTo(W / 2, y1 + 60, W, y1); c.stroke(); }
      c.fillStyle = '#2a2230'; c.fillRect(260, 60, 18, 840); c.fillRect(200, 110, 140, 10);
      // edificios con la pizzería de Batata
      c.fillStyle = '#c86a4a'; c.fillRect(520, 250, 620, 650); c.fillStyle = '#a8523a'; c.fillRect(520, 250, 620, 18);
      c.fillStyle = '#e8d8b8'; c.fillRect(1140, 180, 460, 720); c.fillStyle = '#7a9ab8';
      for (let y = 230; y < 640; y += 90) for (let x = 1170; x < 1580; x += 100) c.fillRect(x, y, 60, 56);
      for (let y = 290; y < 440; y += 90) for (let x = 560; x < 1100; x += 110) { c.fillStyle = '#5a3a5a'; c.fillRect(x, y, 70, 60); c.fillStyle = 'rgba(255,220,150,.6)'; c.fillRect(x + 6, y + 6, 58, 48); }
      c.save(); c.shadowColor = '#ff3a6a'; c.shadowBlur = 30; c.fillStyle = '#2a0a1a'; c.fillRect(600, 470, 460, 90);
      c.strokeStyle = '#ff5a8a'; c.lineWidth = 5; c.strokeRect(606, 476, 448, 78);
      c.fillStyle = '#fff2a0'; c.font = '900 italic 62px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText('PIZZERÍA BATATA', 830, 536); c.restore();
      // palmera
      c.save(); c.strokeStyle = '#5a3a2a'; c.lineWidth = 22; c.beginPath(); c.moveTo(430, 900); c.quadraticCurveTo(410, 500, 470, 230); c.stroke(); c.fillStyle = '#2f7a3a';
      for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.4; c.beginPath(); c.moveTo(470, 230); c.quadraticCurveTo(470 + Math.cos(a) * 140, 230 + Math.sin(a) * 70 - 30, 470 + Math.cos(a) * 220, 230 + Math.sin(a) * 40 + 80); c.quadraticCurveTo(470 + Math.cos(a) * 110, 230 + Math.sin(a) * 40, 470, 238); c.fill(); } c.restore();
      brillo(c, 1300, 120, 380, 'rgba(255,240,200,.55)');
    },
    luces(L, e) { L.luz(e, 'hemi', '#ffffff', 1.5, 0, 6, 0, { suelo: '#6a5a50' }); L.luz(e, 'dir', '#ffe0b0', 3.4, -3, 5, -5); L.luz(e, 'dir', '#8ab8ff', 1.0, 4, 3, 3); },
    props(L, e) {
      const { THREE: T } = L;
      const baldosas = L.tex(256, 256, (c, w, h) => { c.fillStyle = '#b8b0a8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a827a'; c.lineWidth = 4; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, k * 64); c.lineTo(w, k * 64); c.stroke(); } });
      baldosas.wrapS = baldosas.wrapT = T.RepeatWrapping; baldosas.repeat.set(10, 6);
      L.plano(e, 30, 14, new T.MeshStandardMaterial({ map: baldosas, roughness: 0.9 }), 0, 0, 3, -Math.PI / 2);
      // el perro: un dogo blanco con una mancha negra en el ojo, ladrando hacia la izquierda
      const perro = new T.Group(); L.colocar(perro, -0.55, 0, -0.75); perro.rotation.y = -0.35; perro.scale.setScalar(0.78); e.add(perro); perroFC = perro;
      const blanco = L.mat('#f7f3ee', { roughness: 0.7 }), rosa = L.mat('#f2a2aa'), negro = L.mat('#151515'), boca = L.mat('#7a1a2a');
      L.esfera(perro, 0.2, blanco, 0.04, 0.46, 0, 1.45, 0.92, 0.85);
      L.esfera(perro, 0.19, blanco, -0.2, 0.5, 0, 1, 1.05, 0.95);
      const cuello = L.cil(perro, 0.1, 0.13, 0.2, blanco, -0.32, 0.62, 0, 14); cuello.rotation.z = -0.7;
      const cabeza = new T.Group(); L.colocar(cabeza, -0.42, 0.78, 0); cabeza.rotation.z = 0.25; perro.add(cabeza);
      L.esfera(cabeza, 0.135, blanco, 0, 0, 0, 1.05, 0.95, 0.95);
      L.esfera(cabeza, 0.085, blanco, -0.12, -0.035, 0, 1.35, 0.75, 0.85);
      L.esfera(cabeza, 0.032, negro, -0.235, -0.005, 0);
      L.esfera(cabeza, 0.06, boca, -0.13, -0.1, 0, 1.3, 0.5, 0.75);
      L.esfera(cabeza, 0.045, negro, -0.03, 0.035, -0.08, 1.2, 1, 0.3);
      for (const z of [-0.075, 0.075]) L.esfera(cabeza, 0.019, negro, -0.06, 0.045, z);
      for (const z of [-0.08, 0.08]) { const oreja = new T.Mesh(new T.ConeGeometry(0.045, 0.1, 6), rosa); L.colocar(oreja, 0.04, 0.13, z); oreja.rotation.z = 0.3; cabeza.add(oreja); }
      for (const [x, z] of [[-0.2, -0.09], [-0.2, 0.09], [0.2, -0.09], [0.2, 0.09]]) { L.cil(perro, 0.05, 0.045, 0.32, blanco, x, 0.17, z, 12); L.esfera(perro, 0.055, blanco, x - 0.02, 0.03, z, 1.3, 0.7, 1); }
      const cola = L.cil(perro, 0.02, 0.035, 0.24, blanco, 0.3, 0.6, 0, 10); cola.rotation.z = 0.8;
      const collar = new T.Mesh(new T.TorusGeometry(0.105, 0.022, 8, 20), L.mat('#d81e2a')); L.colocar(collar, -0.33, 0.64, 0); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.75; perro.add(collar);
    },
    personajes: [{ id: 'ferchus', x: 0.85, y: 0, z: 0.1, esc: 1.0, anim: 'camina', t: 0.42, rot: 0.75 }],
    despues(L, e, personas) {
      // la correa: del collar a la mano de Ferchus
      const { THREE: T } = L; e.updateMatrixWorld(true);
      const mano = personas[0]?.p?.manos?.izquierda || personas[0]?.p?.manos?.derecha;
      const a = new T.Vector3(); perroFC.children.find((o) => o.geometry?.type === 'TorusGeometry')?.getWorldPosition(a);
      const b = new T.Vector3(); if (mano) mano.getWorldPosition(b); else b.set(-0.6, 0.9, 0.1);
      const medio = a.clone().lerp(b, 0.5); medio.y -= 0.18;
      const curva = new T.QuadraticBezierCurve3(a, medio, b);
      e.add(new T.Mesh(new T.TubeGeometry(curva, 24, 0.012, 6), L.mat('#d81e2a')));
    },
    textos: [],
  },
  // Portada de Ferchus City 6: el arte del puerto con el título nuevo.
  'ferchus-city': {
    fondo: 'url(/img/gta/carga-atardecer.webp) center/cover no-repeat',
    decor(c, W, Hh) { const g = c.createLinearGradient(0, 0, W * 0.6, 0); g.addColorStop(0, 'rgba(10,6,24,.82)'); g.addColorStop(1, 'rgba(10,6,24,0)'); c.fillStyle = g; c.fillRect(0, 0, W, Hh); },
    personajes: [],
    titulo: { x: 70, abajo: 70, lineas: [
      { txt: 'Ferchus', tam: 140, grad: 'to bottom,#ffffff,#ffe3f4', ext: '#3a0a4a', prof: 10 },
      { txt: 'City 6', tam: 230, grad: 'to bottom,#f2ffc0,#c8f449 55%,#6fb81a', ext: '#1a2a06', prof: 14, margen: -10 },
    ] },
    textos: [
      { clase: 'peque', html: 'cadalado presenta', x: 74, y: 44, estilo: 'color:#f2ffc0' },
      { clase: 'lema', html: 'Ferchus y Vicky<br>toman la ciudad.', x: 76, y: 82, estilo: 'color:#ffffff' },
      { clase: 'sello', html: 'ciudad abierta · hasta 8 jugadores', x: 1010, y: 850, estilo: 'color:#f2ffc0' },
    ],
  },
};

// Portada 16:9 para el formulario de un concurso de 3D: Ferchus y Vicky, los personajes 3D del club, en la costanera.
ESCENAS.concurso3d = {
  ...ESCENAS['carga-vicky'],
  personajes: [
    { id: 'ferchus', x: 0.1, y: 0, z: 0.2, esc: 1.0, anim: 'g-pavoneo', t: 0.5, rot: 0.35 },
    { id: 'vicky', x: 1.45, y: 0, z: 0, esc: 1.0, anim: 'g-saluda', t: 0.3, rot: -0.3 },
  ],
  despues: undefined,
  titulo: { x: 70, abajo: 90, lineas: [
    { txt: 'Ferchus', tam: 140, grad: 'to bottom,#ffffff,#ffe3f4', ext: '#3a0a4a', prof: 10 },
    { txt: 'City 6', tam: 230, grad: 'to bottom,#f2ffc0,#c8f449 55%,#6fb81a', ext: '#1a2a06', prof: 14, margen: -10 },
  ] },
  textos: [
    { clase: 'peque', html: 'cadalado presenta', x: 74, y: 56, estilo: 'color:#f2ffc0' },
    { clase: 'lema', html: 'Una ciudad abierta en 3D,<br>directo en el navegador.', x: 76, y: 94, estilo: 'color:#ffffff' },
    { clase: 'sello', html: 'multijugador · hasta 8 jugadores', x: 1010, y: 842, estilo: 'color:#f2ffc0' },
  ],
};

// Portada 16:9 de todo el club: un muro con el arte de los 14 juegos, los personajes al frente y el título.
const _juegos = ['gta/portada', 'cadadash-poster', 'despacho-poster', 'royale-poster', 'picada-poster', 'casino-poster', 'carrera-poster', 'futbol-poster', 'basket-poster', 'pelea-poster', 'haxball-poster', 'memes-poster', 'truco-poster', 'ajedrez-poster', 'gta/carga-vicky', 'gta/carga-ferchus'];
const _ext = { 'basket-poster': 'jpg', 'picada-poster': 'jpg', 'futbol-poster': 'jpg', 'pelea-poster': 'jpg' };
const _tiles = _juegos.map((n, i) => `url(/img/${n}.${_ext[n] || 'webp'}) ${(i % 4) * 400}px ${Math.floor(i / 4) * 225}px/400px 225px no-repeat`);
ESCENAS.club = {
  fondo: [
    'radial-gradient(ellipse 60% 55% at 50% 62%, rgba(10,4,30,.05), rgba(10,4,30,.55) 100%)',
    'linear-gradient(180deg, rgba(24,6,60,.66) 0%, rgba(40,10,90,.18) 34%, rgba(8,3,20,.42) 100%)',
    'repeating-linear-gradient(90deg, transparent 0 396px, #07030f 396px 400px)',
    'repeating-linear-gradient(0deg, transparent 0 221px, #07030f 221px 225px)',
    ..._tiles,
  ].join(', ') + ' #07030f',
  exposicion: 1.2,
  camara: { pos: [0, 1.0, -6.4], mira: [0, 1.5, 0], fov: 38 },
  decor(c, W, Hh) {
    brillo(c, 800, 560, 620, 'rgba(190,110,255,.5)');
    brillo(c, 800, 470, 300, 'rgba(200,244,73,.28)');
    // rayos de luz que salen de atrás de los personajes
    c.save(); c.translate(800, 520); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, w = 0.05 + (k % 3) * 0.02; const g = c.createLinearGradient(0, 0, Math.cos(a) * 900, Math.sin(a) * 900); g.addColorStop(0, 'rgba(255,200,255,.16)'); g.addColorStop(1, 'rgba(255,200,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 900, a - w, a + w); c.closePath(); c.fill(); }
    c.restore();
  },
  luces(L, e) { L.luz(e, 'hemi', '#ffe8ff', 1.5, 0, 6, 0, { suelo: '#3a2060' }); L.luz(e, 'dir', '#ffffff', 2.6, 0, 4, -6); L.luz(e, 'dir', '#ff5ad8', 2.4, -6, 3, 3); L.luz(e, 'dir', '#4fe8ff', 2.2, 6, 3, 3); },
  personajes: [
    { id: 'dobro', x: -3.4, y: 0, z: 1.0, esc: 1.0, anim: 'g-musculos', t: 0.5, rot: 0.35 },
    { id: 'elidiprimio', x: -2.0, y: 0, z: 0.5, esc: 1.0, anim: 'g-saluda', t: 0.4, rot: 0.2 },
    { id: 'batata', x: 2.0, y: 0, z: 0.5, esc: 1.0, anim: 'g-baila', t: 0.5, rot: -0.2 },
    { id: 'franba', x: 3.4, y: 0, z: 1.0, esc: 1.0, anim: 'g-pavoneo', t: 0.5, rot: -0.35 },
    { id: 'ferchus', x: -0.85, y: 0, z: -0.8, esc: 1.08, anim: 'g-pavoneo', t: 0.5, rot: 0.3 },
    { id: 'vicky', x: 0.9, y: 0, z: -0.8, esc: 1.08, anim: 'g-festeja', t: 0.45, rot: -0.3 },
  ],
  titulo: { x: 0, arriba: 26, alinear: 'center', estilo: 'left:0;width:1600px;', lineas: [
    { txt: 'Cadalado', tam: 200, grad: 'to bottom,#f2ffc0,#c8f449 55%,#6fb81a', ext: '#1a0a40', prof: 14 },
  ] },
  textos: [
    { clase: 'lema', html: 'Todos los juegos del club, en un solo lugar.', x: 0, y: 222, estilo: 'width:1600px;text-align:center;color:#ffffff;font-size:40px' },
    { clase: 'sello', html: 'ciudad abierta · casino · fútbol · carreras · cartas · y más', x: 0, y: 842, estilo: 'width:1600px;text-align:center;color:#f2ffc0' },
  ],
};

// Portada 16:9 estilo "película de superhéroes": un gigante arriba al centro, el anillo de fuego detrás y todos los
// personajes del juego (famosos y del club) apilados en capas hacia el frente.
ESCENAS['club-epica'] = {
  fondo: 'radial-gradient(ellipse 70% 60% at 50% 38%, #ff9a3a 0%, #e2481f 22%, #8a1a3a 48%, #2a0a45 72%, #07030f 100%)',
  exposicion: 1.25,
  camara: { pos: [0, 1.7, -6.2], mira: [0, 1.75, 0], fov: 40 },
  decor(c, W, Hh) {
    const r = rnd(7);
    // nebulosas
    brillo(c, 260, 220, 520, 'rgba(120,60,255,.55)'); brillo(c, 1380, 300, 560, 'rgba(255,70,120,.5)'); brillo(c, 800, 120, 420, 'rgba(255,200,120,.55)'); brillo(c, 200, 760, 460, 'rgba(255,90,40,.4)'); brillo(c, 1450, 780, 460, 'rgba(90,60,255,.4)');
    // estrellas
    for (let i = 0; i < 380; i++) { const x = r() * W, y = r() * Hh, t = r(); c.fillStyle = `rgba(255,${230 + r() * 25 | 0},${200 + r() * 55 | 0},${0.25 + t * 0.7})`; c.beginPath(); c.arc(x, y, 0.5 + t * t * 2.2, 0, 7); c.fill(); }
    // el anillo de fuego detrás de todos
    c.save(); c.translate(800, 420); c.globalCompositeOperation = 'lighter';
    for (const [rad, ancho, col, blur] of [[470, 46, 'rgba(255,120,30,.55)', 70], [470, 16, 'rgba(255,220,140,.95)', 30], [380, 8, 'rgba(255,170,90,.7)', 24], [545, 5, 'rgba(255,200,150,.55)', 20]]) {
      c.shadowColor = col; c.shadowBlur = blur; c.strokeStyle = col; c.lineWidth = ancho; c.beginPath(); c.arc(0, 0, rad, Math.PI * 0.02, Math.PI * 0.98, true); c.stroke(); }
    // rayos
    c.shadowBlur = 0;
    for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2, w = 0.025 + (k % 4) * 0.012; const g = c.createLinearGradient(0, 0, Math.cos(a) * 1100, Math.sin(a) * 1100); g.addColorStop(0, 'rgba(255,210,150,.22)'); g.addColorStop(1, 'rgba(255,210,150,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 1100, a - w, a + w); c.closePath(); c.fill(); }
    c.restore();
    // brasas
    for (let i = 0; i < 160; i++) { const x = r() * W, y = r() * Hh, t = r(); c.fillStyle = `rgba(255,${120 + t * 110 | 0},60,${0.4 + t * 0.5})`; c.beginPath(); c.arc(x, y, 0.8 + t * 2.4, 0, 7); c.fill(); }
  },
  luces(L, e) { L.luz(e, 'hemi', '#ffd8c0', 1.3, 0, 6, 0, { suelo: '#5a2030' }); L.luz(e, 'dir', '#ffffff', 2.4, 0, 5, -6); L.luz(e, 'dir', '#ff7a30', 3.4, 0, 3, 7); L.luz(e, 'dir', '#5a8aff', 2.2, -7, 3, 2); L.luz(e, 'dir', '#ff4a8a', 2.0, 7, 3, 2); },
  personajes: [
    // el gigante de arriba
    { id: 'ferchus', x: 0, y: 0.75, z: 3.6, esc: 2.5, anim: 'g-musculos', t: 0.5, rot: 0 },
    // fila de atrás
    { id: 'esteban', x: -4.0, y: 1.3, z: 2.4, esc: 1.3, anim: 'g-musculos', t: 0.5, rot: 0.35 },
    { id: 'guardian', x: 4.5, y: 0.55, z: 2.6, esc: 1.3, anim: 'g-festeja', t: 0.5, rot: -0.3 },
    { id: 'charliekirk', x: -3.0, y: 1.2, z: 1.9, esc: 1.3, anim: 'g-pavoneo', t: 0.5, rot: 0.3 },
    { id: 'pedro', x: 3.2, y: 1.2, z: 1.9, esc: 1.3, anim: 'g-baila', t: 0.5, rot: -0.3 },
    // fila del medio: los tres del centro
    { id: 'milei', x: -1.75, y: 0.75, z: 0.9, esc: 1.3, anim: 'g-musculos', t: 0.5, rot: 0.2 },
    { id: 'netanyahu', x: 1.75, y: 0.75, z: 0.9, esc: 1.3, anim: 'g-pavoneo', t: 0.5, rot: -0.2 },
    { id: 'trump', x: 0, y: 0.0, z: 0.2, esc: 1.4, anim: 'g-habla', t: 0.5, rot: 0 },
    // al frente: los del club
    { id: 'dobro', x: -3.2, y: 0.0, z: -0.4, esc: 1.25, anim: 'g-pavoneo', t: 0.5, rot: 0.35 },
    { id: 'elidiprimio', x: 3.2, y: 0.0, z: -0.4, esc: 1.25, anim: 'g-saluda', t: 0.4, rot: -0.35 },
    { id: 'teo', x: -1.5, y: -0.1, z: -0.9, esc: 1.3, anim: 'g-pavoneo', t: 0.5, rot: 0.25 },
    { id: 'vicky', x: 1.5, y: -0.1, z: -0.9, esc: 1.3, anim: 'g-festeja', t: 0.45, rot: -0.25 },
    { id: 'batata', x: -4.3, y: -0.1, z: -0.8, esc: 1.3, anim: 'g-baila', t: 0.5, rot: 0.4 },
    { id: 'franba', x: 4.3, y: -0.1, z: -0.8, esc: 1.3, anim: 'g-musculos', t: 0.5, rot: -0.4 },
  ],
  titulo: { x: 0, abajo: 34, alinear: 'center', estilo: 'left:0;width:1600px;', lineas: [
    { txt: 'Cadalado', tam: 170, grad: 'to bottom,#fff6d0,#ffc94a 55%,#d9791a', ext: '#2a0a10', prof: 12 },
  ] },
  textos: [
    { clase: 'sello', html: 'todos los juegos del club · en un solo lugar', x: 0, y: 24, estilo: 'width:1600px;text-align:center;color:#ffe3b0' },
  ],
};


// Portada 16:9 calcada del póster de "Infinity War": el gigante arriba al centro dentro del anillo de fuego, el de los brazos
// abiertos abajo, la fila de tres, los costados, los chiquitos a lo lejos y el del frente sobre el montículo. Los juegos del
// club quedan de fondo (el mismo muro que en 'club'). Cada personaje se ubica por dónde apoya los pies (cx, pie) y cuánto mide
// (alto, en píxeles de la portada); la lista va de atrás hacia adelante y la cámara es casi ortográfica para que el tamaño mande.
const _D = 24, _FOV = 11, _PXU = 900 / (2 * _D * Math.tan(_FOV * Math.PI / 360)), _H1 = 1.75;
const _fig = (lista) => lista.map(([id, cx, pie, alto, anim, rot = 0, t = 0.5, extra = {}], i) => {
  const z = (lista.length - i) * 0.25, s = (_D + z) / _D;
  return { id, x: (cx - 800) / _PXU * s, y: 1.75 - (pie - 450) / _PXU * s, z, esc: alto / (_H1 * _PXU) * s, anim, t, rot, ...extra };
});
// [id, cx, pie, alto, gesto, giro]
const _INF = [
  ['alfred', 340, 389, 300, 'g-habla', 0.2, 0.5],
  ['paloma', 1245, 360, 290, 'g-habla', -0.2, 0.8],
  ['brunorot', 470, 371, 270, 'g-habla', 0.2, 1.1],
  ['bigjeff', 800, 681, 700, 'g-musculos', 0, 0.5],
  ['angie', 200, 561, 420, 'g-habla', 0.3, 0.65],
  ['faur', 1340, 550, 430, 'g-quieto', -0.3, 0.95],
  ['olcho', 150, 752, 400, 'g-habla', 0.3, 0.5],
  ['guardian', 1440, 739, 440, 'g-habla', -0.3, 0.8],
  ['ferchus', 800, 767, 470, 'g-habla', 0, 1.1],
  ['batata', 440, 740, 430, 'g-habla', 0.3, 0.65],
  ['teo', 1170, 740, 430, 'g-quieto', -0.3, 0.95],
  ['elidiprimio', 625, 787, 470, 'g-habla', 0.15, 0.5],
  ['franba', 1010, 782, 470, 'g-quieto', -0.15, 0.8],
  ['vicky', 800, 800, 430, 'g-habla', 0, 1.1],
  ['milei', 270, 822, 400, 'g-habla', 0.3, 0.65],
  ['trump', 1310, 851, 410, 'g-quieto', -0.3, 0.95],
  ['netanyahu', 540, 833, 390, 'g-habla', 0.2, 0.5],
  ['charliekirk', 1060, 833, 390, 'g-habla', -0.2, 0.8],
  ['esteban', 700, 873, 380, 'g-habla', 0.1, 1.1],
  ['mati', 910, 873, 380, 'g-habla', -0.1, 0.65],
  ['angeles', 400, 892, 400, 'g-quieto', 0.3, 0.95],
  ['sandra', 1230, 892, 400, 'g-habla', -0.3, 0.5],
  ['maica', 200, 867, 330, 'g-habla', 0.4, 0.8],
  ['marti', 1400, 887, 330, 'g-habla', -0.4, 1.1],
  ['dobro', 340, 996, 490, 'g-habla', 0.4, 0.65],
  ['pedro', 800, 968, 450, 'g-quieto', 0, 0.95],
  ['trosman', 530, 907, 330, 'g-habla', 0.2, 0.5],
  ['julo', 1080, 907, 330, 'g-habla', -0.2, 0.8],
  ['volcho', 110, 896, 340, 'g-habla', 0.3, 1.1],
  ['dorin', 1490, 854, 370, 'g-habla', -0.3, 0.65],
];
ESCENAS['club-infinity'] = {
  fondo: [
    'radial-gradient(ellipse 60% 55% at 50% 38%, rgba(255,140,40,.7), rgba(210,50,30,.4) 55%, rgba(30,6,30,.35) 100%)',
    'linear-gradient(180deg, rgba(20,10,70,.6) 0%, rgba(120,20,30,.2) 45%, rgba(40,6,10,.6) 100%)',
    'repeating-linear-gradient(90deg, transparent 0 396px, #07030f 396px 400px)',
    'repeating-linear-gradient(0deg, transparent 0 221px, #07030f 221px 225px)',
    ..._tiles,
  ].join(', ') + ' #07030f',
  exposicion: 1.25,
  camara: { pos: [0, 1.75, -_D], mira: [0, 1.75, 0], fov: _FOV },
  decor(c, W, Hh) {
    const r = rnd(11);
    brillo(c, 800, 300, 560, 'rgba(255,120,40,.5)'); brillo(c, 180, 330, 420, 'rgba(150,60,255,.45)'); brillo(c, 1420, 330, 420, 'rgba(255,70,120,.45)'); brillo(c, 800, 780, 700, 'rgba(255,90,30,.35)');
    // aros naranjas (hechicero) y brillo rojo (bruja)
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [ax, ay, ar] of [[1420, 260, 105], [1380, 400, 80]]) for (let k = 0; k < 3; k++) { c.strokeStyle = `rgba(255,${150 + k * 30},50,${0.9 - k * 0.2})`; c.shadowColor = '#ff8a20'; c.shadowBlur = 24; c.lineWidth = 6 - k * 1.5; c.beginPath(); c.ellipse(ax, ay, ar - k * 22, (ar - k * 22) * .8, -0.3, 0, 7); c.stroke(); }
    brillo(c, 120, 300, 180, 'rgba(255,40,60,.7)');
    c.restore();
    // rayos
    c.save(); c.translate(800, 250); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, w = 0.022 + (k % 4) * 0.012; const g = c.createLinearGradient(0, 0, Math.cos(a) * 1200, Math.sin(a) * 1200); g.addColorStop(0, 'rgba(255,210,150,.26)'); g.addColorStop(1, 'rgba(255,210,150,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 1200, a - w, a + w); c.closePath(); c.fill(); }
    // el anillo de fuego (como el del póster) detrás del gigante
    for (const [rad, ancho, col, blur] of [[330, 40, 'rgba(255,110,30,.6)', 60], [330, 12, 'rgba(255,225,150,1)', 26], [262, 7, 'rgba(255,170,90,.8)', 20], [392, 5, 'rgba(255,200,150,.6)', 18]]) {
      c.shadowColor = col; c.shadowBlur = blur; c.strokeStyle = col; c.lineWidth = ancho; c.beginPath(); c.arc(0, 40, rad, Math.PI * 0.03, Math.PI * 0.97, true); c.stroke(); }
    c.restore();
    // montículo oscuro del frente
    c.fillStyle = '#0a0410'; c.beginPath(); c.moveTo(0, 900); c.lineTo(0, 760); c.quadraticCurveTo(300, 740, 560, 690); c.quadraticCurveTo(800, 600, 1040, 690); c.quadraticCurveTo(1300, 740, 1600, 760); c.lineTo(1600, 900); c.closePath(); c.fill();
    // brasas
    for (let i = 0; i < 200; i++) { const x = r() * W, y = r() * Hh, t = r(); c.fillStyle = `rgba(255,${120 + t * 110 | 0},60,${0.35 + t * 0.5})`; c.beginPath(); c.arc(x, y, 0.8 + t * 2.4, 0, 7); c.fill(); }
  },
  luces(L, e) { L.luz(e, 'hemi', '#ffd8c0', 1.4, 0, 6, 0, { suelo: '#5a2030' }); L.luz(e, 'dir', '#ffffff', 2.4, 0, 5, -8); L.luz(e, 'dir', '#ff7a30', 3.2, 0, 3, 8); L.luz(e, 'dir', '#5a8aff', 2.2, -8, 3, 2); L.luz(e, 'dir', '#ff4a8a', 2.0, 8, 3, 2); },
  personajes: _fig(_INF),
  titulo: { x: 0, abajo: 22, alinear: 'center', estilo: 'left:0;width:1600px;', lineas: [
    { txt: 'Cadalado', tam: 150, grad: 'to bottom,#fff6d0,#ffc94a 55%,#d9791a', ext: '#2a0a10', prof: 11 },
  ] },
  textos: [],
};

// (solo para acomodar: la misma portada con el nombre de cada personaje sobre la cabeza)
ESCENAS['club-infinity-dbg'] = { ...ESCENAS['club-infinity'], html: _INF.map(([id, cx, pie, alto]) => `<div style="position:absolute;left:${cx - 60}px;top:${pie - alto * 0.93}px;width:120px;text-align:center;font:700 16px monospace;color:#0f0;background:#000a;z-index:9">${id}</div>`) };

// ---------------------------------------------------------------- para el concurso de Meshy (Z-Axis Awards)
// Versión de la portada solo con personajes propios: sin los de otras franquicias (Peter Griffin, Steve y el Warden).
// Dobro pasa al frente, al lugar del montículo.
ESCENAS['club-infinity-concurso'] = { ...ESCENAS['club-infinity'], personajes: _fig(_INF
  .filter(([id]) => !['esteban', 'guardian', 'dobro'].includes(id))
  .map((f) => (f[0] === 'pedro' ? ['dobro', ...f.slice(1)] : f))) };

// Estudio para mostrar los modelos: fondo oscuro, luz de recorte verde y magenta, nombres abajo.
const _estudio = {
  fondo: 'radial-gradient(ellipse 70% 60% at 50% 45%, #2a1550 0%, #140a2c 45%, #07030f 100%)',
  exposicion: 1.2,
  camara: ESCENAS['club-infinity'].camara,
  decor(c, W, Hh) {
    brillo(c, 800, 520, 700, 'rgba(200,244,73,.16)'); brillo(c, 250, 300, 420, 'rgba(255,90,216,.22)'); brillo(c, 1350, 300, 420, 'rgba(79,232,255,.22)');
    c.strokeStyle = 'rgba(200,244,73,.10)'; c.lineWidth = 1;
    for (let x = 0; x <= W; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); }
    for (let y = 0; y <= Hh; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  },
  luces(L, e) { L.luz(e, 'hemi', '#fff4ec', 1.5, 0, 6, 0, { suelo: '#2a1840' }); L.luz(e, 'dir', '#ffffff', 2.6, 2, 5, -8); L.luz(e, 'dir', '#c8f449', 2.6, -8, 3, 4); L.luz(e, 'dir', '#ff5ad8', 2.2, 8, 3, 4); },
};
const _NOMBRES = { bigjeff: 'Big Jeff', ferchus: 'Ferchus', vicky: 'Vicky', dobro: 'Dobro', elidiprimio: 'Elidiprimio', maica: 'Maica', teo: 'Teo', olcho: 'El Olcho', franba: 'Franba', dorin: 'Dorin', suti: 'Suti', angeles: 'Ángeles', sandra: 'Sandra', marti: 'Marti', alfred: 'Alfred', brunorot: 'Bruno', volcho: 'El Volcho', angie: 'Angie' };
const _fila = (ids, titulo) => ({
  ..._estudio,
  personajes: _fig(ids.map((id, i) => [id, 100 + i * 175, 820, 560, id === 'franba' ? 'g-quieto' : 'g-habla', 0, [0.5, 0.8, 1.1, 0.65, 0.95][i % 5]])),
  titulo: { x: 0, arriba: 28, alinear: 'center', estilo: 'left:0;width:1600px;', lineas: [{ txt: titulo, tam: 92, grad: 'to bottom,#f2ffc0,#c8f449 55%,#6fb81a', ext: '#1a0a40', prof: 8 }] },
  textos: [
    ...ids.map((id, i) => ({ clase: 'sello', html: _NOMBRES[id], x: 100 + i * 175 - 90, y: 840, estilo: 'width:180px;text-align:center;color:#f2ffc0;letter-spacing:.12em' })),
    { clase: 'peque', html: 'modelos 3D hechos con Meshy · animados en el navegador', x: 0, y: 140, estilo: 'width:1600px;text-align:center;color:#ffffff;font-size:17px' },
  ],
});
ESCENAS['elenco-1'] = _fila(['bigjeff', 'ferchus', 'vicky', 'dobro', 'elidiprimio', 'maica', 'teo', 'olcho', 'franba'], 'El elenco del club');
ESCENAS['elenco-2'] = _fila(['dorin', 'suti', 'angeles', 'sandra', 'marti', 'alfred', 'brunorot', 'volcho', 'angie'], 'Más del elenco');

// Primeros planos: tres caras grandes, una al lado de la otra.
ESCENAS['primeros-planos'] = {
  ..._estudio,
  personajes: _fig([['bigjeff', 280, 1290, 1250, 'g-habla', 0.15, 0.5], ['ferchus', 800, 1290, 1250, 'g-habla', 0, 0.8], ['vicky', 1320, 1290, 1250, 'g-habla', -0.15, 1.1]]),
  textos: ['Big Jeff', 'Ferchus', 'Vicky'].map((n, i) => ({ clase: 'sello', html: n, x: 280 + i * 520 - 150, y: 846, estilo: 'width:300px;text-align:center;color:#f2ffc0;font-size:22px' })),
};
