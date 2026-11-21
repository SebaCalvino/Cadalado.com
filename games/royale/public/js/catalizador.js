// EL CATALIZADOR DE WOPS: el arma secreta de Battle Shmitz y su habitación bajo tierra.
// Acá está todo lo que se ve: la habitación, el arma, el rayo multicolor, las explosiones y los carteles.
// (Las reglas están en mundo.js y juego.js; el servidor decide quién se la lleva: es una sola por partida.)
import * as THREE from '/comun/vendor/three.module.min.js';
import { PISTAS_ACTIVAS } from '/comun/susurro.js';

export const PROFUNDIDAD = -420; // la habitación está bajo tierra, abajo de la entrada
export const RADIO_SALA = 88;
export const PEDESTAL = { x: 0, y: -26 }; // dentro de la habitación (respecto del centro)
export const PORTAL = { x: 0, y: 70 };
export const ENTRADA = { x: 0, y: 40 };
const ARCOIRIS = ['#ff3b5c', '#ff9a2a', '#ffe03a', '#c5f04a', '#3fd0ff', '#7a6bff', '#ff4fa3'];
const hsl = (h, s = 1, l = 0.6) => new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l);

function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// El arma: un cañón con anillos y un núcleo que cambia de color.
export function modeloCatalizador() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#23262e', metalness: 0.8, roughness: 0.3 });
  const nucleoMat = new THREE.MeshBasicMaterial({ color: '#c5f04a' });
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 12, 10), metal);
  cuerpo.rotation.x = Math.PI / 2; cuerpo.position.set(0, 1.6, -1);
  const nucleo = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), nucleoMat);
  nucleo.position.set(0, 1.6, 2.4);
  const punta = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 10, 1, true), nucleoMat);
  punta.rotation.x = -Math.PI / 2; punta.position.set(0, 1.6, -8.4);
  const mango = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 1.5), metal);
  mango.position.set(0, -0.8, 2.2); mango.rotation.x = -0.25;
  g.add(cuerpo, nucleo, punta, mango);
  const anillos = [];
  [-5, -2, 1].forEach((z, i) => {
    const a = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.28, 6, 20), new THREE.MeshBasicMaterial({ color: ARCOIRIS[i * 2] }));
    a.position.set(0, 1.6, z);
    g.add(a); anillos.push(a);
  });
  g.userData.animar = (t) => {
    nucleoMat.color.copy(hsl(t * 0.35, 1, 0.62));
    anillos.forEach((a, i) => { a.material.color.copy(hsl(t * 0.35 + i * 0.22)); a.rotation.z = t * (2 + i); a.scale.setScalar(1 + Math.sin(t * 6 + i) * 0.08); });
    nucleo.rotation.set(t * 2, t * 1.4, 0);
  };
  return g;
}

// ------------------------------------------------------------------ carteles (HTML sobre el juego)
const CSS = `
.cw-capa{position:fixed;inset:0;z-index:1500;pointer-events:none;display:grid;place-items:center;font-family:'Barlow Condensed',Arial,sans-serif;overflow:hidden}
.cw-flash{position:absolute;inset:0;background:#fff;opacity:0;animation:cw-flash 1.1s ease-out forwards}
@keyframes cw-flash{0%{opacity:0}8%{opacity:1}100%{opacity:0}}
.cw-negro{position:absolute;inset:0;background:radial-gradient(circle,rgba(10,6,24,.2),rgba(6,3,16,.92));opacity:0;animation:cw-negro 4.6s ease forwards}
@keyframes cw-negro{0%{opacity:0}12%{opacity:1}82%{opacity:1}100%{opacity:0}}
.cw-rayos{position:absolute;width:220vmax;height:220vmax;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.0) 0 8deg,rgba(255,255,255,.09) 8deg 12deg);animation:cw-gira 9s linear infinite,cw-negro 4.6s ease forwards;opacity:0}
@keyframes cw-gira{to{transform:rotate(360deg)}}
.cw-titulo{position:relative;text-align:center;padding:0 16px}
.cw-titulo small{display:block;font:800 clamp(13px,1.6vw,20px)/1 'JetBrains Mono',monospace;letter-spacing:.42em;text-transform:uppercase;color:#fff;opacity:0;animation:cw-sube .7s .35s cubic-bezier(.2,1.3,.4,1) forwards}
.cw-titulo h1{margin:14px 0 10px;font:900 clamp(46px,9.5vw,150px)/.86 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:-.01em;background:linear-gradient(90deg,#ff3b5c,#ff9a2a,#ffe03a,#c5f04a,#3fd0ff,#7a6bff,#ff4fa3,#ff3b5c);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 26px rgba(255,255,255,.55));opacity:0;animation:cw-golpe .9s .6s cubic-bezier(.15,1.6,.35,1) forwards,cw-color 2.2s linear infinite}
.cw-titulo p{margin:0;font:700 clamp(16px,2.2vw,28px)/1.2 Barlow,sans-serif;color:#f4f1ea;opacity:0;animation:cw-sube .7s 1.5s ease forwards}
.cw-titulo p b{color:#c5f04a}
@keyframes cw-sube{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@keyframes cw-golpe{0%{opacity:0;transform:scale(3.4) rotate(-6deg)}60%{opacity:1;transform:scale(.92) rotate(1deg)}100%{opacity:1;transform:none}}
@keyframes cw-color{to{background-position:300% 0}}
.cw-fuera{animation:cw-fuera .6s ease forwards}
@keyframes cw-fuera{to{opacity:0;transform:scale(1.15)}}
.cw-sala small{letter-spacing:.5em}
.cw-sala h1{font-size:clamp(34px,6vw,84px)}
.cw-tiembla{animation:cw-tiembla .5s linear}
@keyframes cw-tiembla{10%{transform:translate(-7px,4px)}30%{transform:translate(8px,-5px)}50%{transform:translate(-6px,-4px)}70%{transform:translate(5px,6px)}90%{transform:translate(-3px,2px)}}
.cw-vuelo{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:12px;background:rgba(14,10,30,.82);border:1px solid #ffffff3a;color:#fff;font:800 14px/1 'Barlow Condensed',sans-serif;letter-spacing:.08em;text-transform:uppercase;pointer-events:none}
.cw-vuelo i{width:10px;height:10px;border-radius:50%;background:conic-gradient(#ff3b5c,#ffe03a,#c5f04a,#3fd0ff,#7a6bff,#ff3b5c);animation:cw-gira 1.2s linear infinite}
.cw-vuelo kbd{font:700 11px 'JetBrains Mono',monospace;padding:2px 6px;border-radius:5px;background:#ffffff22}
@media (prefers-reduced-motion:reduce){.cw-rayos{animation:cw-negro 4.6s ease forwards}.cw-titulo h1{animation:cw-golpe .9s .6s forwards}}
`;
function estilos() {
  if (document.getElementById('cw-css')) return;
  const st = document.createElement('style');
  st.id = 'cw-css';
  st.textContent = CSS;
  document.head.append(st);
}
function cartel(clase, html, ms) {
  estilos();
  const el = document.createElement('div');
  el.className = 'cw-capa';
  el.innerHTML = `<div class="cw-negro"></div><div class="cw-rayos"></div><div class="cw-titulo ${clase}">${html}</div>`;
  document.body.append(el);
  setTimeout(() => el.querySelector('.cw-titulo').classList.add('cw-fuera'), ms - 600);
  setTimeout(() => el.remove(), ms);
  return el;
}
// Al caer en la habitación.
export const cartelSala = () => cartel('cw-sala', '<small>Encontraste</small><h1>La habitación secreta</h1><p>Casi nadie llega hasta acá. Acercate al pedestal.</p>', 3600);
// Al agarrar el arma: destello, temblor y el nombre enorme.
export function cartelCatalizador() {
  const el = cartel('', '<small>Arma secreta</small><h1>El Catalizador<br>de Wops</h1><p>Rayo multicolor que explota todo. <b>Saltá dos veces</b> y volás.</p>', 4600);
  const flash = document.createElement('div');
  flash.className = 'cw-flash';
  el.prepend(flash);
  tembla();
  setTimeout(tembla, 650);
}
export function tembla() {
  const j = document.querySelector('[data-isla]') || document.body;
  j.classList.remove('cw-tiembla');
  void j.offsetWidth;
  j.classList.add('cw-tiembla');
}
// Cartelito de vuelo (mientras volás).
export function cartelVuelo(ver) {
  estilos();
  let el = document.querySelector('.cw-vuelo');
  if (!ver) return el?.remove();
  if (!el) {
    el = document.createElement('div');
    el.className = 'cw-vuelo';
    el.innerHTML = '<i></i>Volando <kbd>Espacio</kbd> subir <kbd>Ctrl</kbd> bajar <kbd>Espacio ×2</kbd> aterrizar';
    document.body.append(el);
  }
}

// Sonidos hechos a mano (sin archivos): al encontrarla, al agarrarla y al disparar.
export function sonido(cual) {
  try {
    if (localStorage.getItem('cadalado.audio') === 'silencio') return;
    const ctx = (sonido.ctx ??= new (window.AudioContext || window.webkitAudioContext)());
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const tono = (f0, f1, d, v = 0.14, forma = 'sawtooth', at = 0) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = forma;
      o.frequency.setValueAtTime(f0, t + at);
      o.frequency.exponentialRampToValueAtTime(f1, t + at + d);
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(v, t + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
      o.connect(g).connect(ctx.destination);
      o.start(t + at); o.stop(t + at + d + 0.05);
    };
    if (cual === 'sala') [196, 247, 294, 392].forEach((f, i) => tono(f, f * 1.01, 1.6, 0.07, 'sine', i * 0.18));
    else if (cual === 'agarrar') { tono(80, 1400, 1.3, 0.16, 'sawtooth'); [523, 659, 784, 1047, 1319].forEach((f, i) => tono(f, f, 0.5, 0.11, 'triangle', 1.1 + i * 0.09)); }
    else if (cual === 'rayo') { tono(1700, 160, 0.34, 0.13, 'sawtooth'); tono(900, 90, 0.4, 0.09, 'square'); }
    else if (cual === 'explota') tono(190, 38, 0.5, 0.2, 'triangle');
    else if (cual === 'volar') tono(240, 980, 0.5, 0.1, 'sine');
  } catch {}
}

// ------------------------------------------------------------------ la habitación y los efectos en 3D
export class Catalizador {
  constructor(vista) {
    this.vista = vista;
    this.scene = vista.scene;
    this.efectos = []; // { m, t, total, hacer(k, dt) }
    this.sala = null;
    this.brillo = null;
  }

  // Marca casi invisible sobre el agua, en la entrada (solo se nota si estás muy cerca).
  ponerEntrada(x, y) {
    if (this.brillo) { this.scene.remove(this.brillo); this.brillo = null; }
    const g = new THREE.Group();
    const anillo = new THREE.Mesh(new THREE.RingGeometry(7, 8.4, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    anillo.rotation.x = -Math.PI / 2;
    g.add(anillo);
    const chispas = [];
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: ARCOIRIS[i % 7], transparent: true }));
      g.add(c); chispas.push(c);
    }
    // columna de luz que sube del agua (se ve de más lejos)
    const columna = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 70, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#c5f04a', transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    columna.position.y = 35;
    g.add(columna);
    g.position.set(x, 1.4, y);
    g.visible = false;
    g.userData = { anillo, chispas, columna };
    this.scene.add(g);
    this.brillo = g;
  }

  // la habitación de otra partida (otra punta) se tira abajo
  quitarSala() {
    if (!this.sala) return;
    this.scene.remove(this.sala.g);
    this.sala.g.traverse((o) => { o.geometry?.dispose?.(); });
    this.sala = null;
  }

  construirSala(cx, cy) {
    if (this.sala && (Math.abs(this.sala.g.position.x - cx) > 0.5 || Math.abs(this.sala.g.position.z - cy) > 0.5)) this.quitarSala();
    if (this.sala) return;
    const s = new THREE.Group();
    s.position.set(cx, PROFUNDIDAD, cy);
    const R = RADIO_SALA + 8;
    // piso con runas que giran
    const runas = lienzo(512, 512, (g, W) => {
      g.fillStyle = '#0b0718'; g.fillRect(0, 0, W, W);
      g.translate(W / 2, W / 2);
      for (let k = 0; k < 5; k++) {
        g.strokeStyle = ARCOIRIS[k + 1]; g.globalAlpha = 0.85; g.lineWidth = k === 0 ? 7 : 3;
        g.beginPath(); g.arc(0, 0, 238 - k * 44, 0, 7); g.stroke();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 28; i++) {
        g.save(); g.rotate((i / 28) * Math.PI * 2);
        g.fillStyle = ARCOIRIS[i % 7]; g.font = '700 26px monospace'; g.textAlign = 'center';
        g.fillText('WOP'[i % 3], 0, -205);
        g.fillRect(-2, -150, 4, 30);
        g.restore();
      }
      g.fillStyle = '#c5f04a'; g.font = '900 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('W', 0, 4);
    });
    const piso = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ map: runas, emissive: '#ffffff', emissiveMap: runas, emissiveIntensity: 0.75, roughness: 0.5, metalness: 0.3 }));
    piso.rotation.x = -Math.PI / 2;
    s.add(piso);
    // paredes y cúpula
    const piedra = lienzo(256, 128, (g, W, H) => {
      g.fillStyle = '#120c24'; g.fillRect(0, 0, W, H);
      for (let y0 = 0; y0 < H; y0 += 32) for (let x0 = (y0 / 32) % 2 ? -32 : 0; x0 < W; x0 += 64) { g.strokeStyle = '#2a1f4d'; g.lineWidth = 3; g.strokeRect(x0 + 2, y0 + 2, 60, 28); }
    });
    piedra.wrapS = piedra.wrapT = THREE.RepeatWrapping; piedra.repeat.set(10, 2);
    const pared = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 78, 48, 1, true), new THREE.MeshStandardMaterial({ map: piedra, side: THREE.BackSide, roughness: 0.9 }));
    pared.position.y = 39;
    const cupula = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: lienzo(256, 256, (g, W) => {
      g.fillStyle = '#05030f'; g.fillRect(0, 0, W, W);
      for (let i = 0; i < 260; i++) { g.fillStyle = ARCOIRIS[i % 7]; g.globalAlpha = 0.4 + Math.random() * 0.6; g.fillRect(Math.random() * W, Math.random() * W, 1.6, 1.6); }
    }) }));
    cupula.position.y = 78;
    s.add(pared, cupula);
    // garabato con aerosol en la pared, de costado (alguien estuvo acá antes)
    const garabato = new THREE.Mesh(new THREE.PlaneGeometry(34, 17), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: lienzo(512, 256, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      g.translate(W / 2, H / 2); g.rotate(-0.08);
      g.fillStyle = 'rgba(200,30,30,.9)'; g.shadowColor = 'rgba(200,30,30,.6)'; g.shadowBlur = 8;
      g.font = '900 120px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('A.', -120, -10);
      g.font = '700 46px "Barlow Condensed", Arial Narrow, sans-serif';
      g.fillText('ESTUVO ACÁ', 70, -30);
      g.font = 'italic 600 30px Georgia, serif'; g.fillStyle = 'rgba(230,220,200,.75)'; g.shadowBlur = 0;
      g.fillText('y no te esperó', 70, 22);
      g.strokeStyle = 'rgba(200,30,30,.8)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-200, 70); g.lineTo(210, 58); g.stroke();
      for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(200,30,30,.7)'; g.fillRect(-190 + Math.random() * 400, 76 + Math.random() * 30, 3, 6 + Math.random() * 18); }
    }) }));
    const ag = -0.75; // a la izquierda del pedestal, mirando al centro
    garabato.position.set(Math.sin(ag) * (R - 0.8), 26, -Math.cos(ag) * (R - 0.8));
    garabato.lookAt(0, 26, 0);
    if (PISTAS_ACTIVAS) s.add(garabato);
    // banda de luz que recorre la pared
    const banda = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.6, R - 0.6, 3, 48, 1, true), new THREE.MeshBasicMaterial({ color: '#c5f04a', side: THREE.BackSide }));
    banda.position.y = 20;
    s.add(banda);
    // columnas con una tira de color
    const columnas = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 78, 8), new THREE.MeshStandardMaterial({ color: '#1b1436', roughness: 0.6 }));
      col.position.set(Math.cos(a) * (R - 12), 39, Math.sin(a) * (R - 12));
      const tira = new THREE.Mesh(new THREE.BoxGeometry(1.4, 70, 1.4), new THREE.MeshBasicMaterial({ color: ARCOIRIS[i % 7] }));
      tira.position.set(Math.cos(a) * (R - 16.6), 38, Math.sin(a) * (R - 16.6));
      s.add(col, tira); columnas.push(tira);
    }
    // pedestal y el arma flotando
    const pedestal = new THREE.Group();
    pedestal.position.set(PEDESTAL.x, 0, PEDESTAL.y);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 6, 8), new THREE.MeshStandardMaterial({ color: '#1f1740', metalness: 0.6, roughness: 0.35 }));
    base.position.y = 3;
    const tope = new THREE.Mesh(new THREE.CylinderGeometry(6, 8, 5, 8), new THREE.MeshStandardMaterial({ color: '#2b2058', metalness: 0.7, roughness: 0.3 }));
    tope.position.y = 8.5;
    const arma = modeloCatalizador();
    arma.scale.setScalar(1.25);
    arma.position.y = 26;
    const rayoLuz = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 7, 78, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    rayoLuz.position.y = 44;
    const aros = [0, 1, 2].map((i) => {
      const a = new THREE.Mesh(new THREE.TorusGeometry(9 + i * 3.5, 0.4, 6, 40), new THREE.MeshBasicMaterial({ color: ARCOIRIS[i * 2] }));
      a.position.y = 26; pedestal.add(a); return a;
    });
    pedestal.add(base, tope, arma, rayoLuz);
    s.add(pedestal);
    // portal de salida
    const portal = new THREE.Group();
    portal.position.set(PORTAL.x, 14, PORTAL.y);
    const marco = new THREE.Mesh(new THREE.TorusGeometry(12, 1.3, 8, 40), new THREE.MeshBasicMaterial({ color: '#3fd0ff' }));
    const remolino = new THREE.Mesh(new THREE.CircleGeometry(11.4, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, side: THREE.DoubleSide, map: lienzo(128, 128, (g, W) => {
      const gr = g.createConicGradient ? g.createConicGradient(0, 64, 64) : null;
      if (gr) { ARCOIRIS.forEach((c, i) => gr.addColorStop(i / 7, c)); gr.addColorStop(1, ARCOIRIS[0]); g.fillStyle = gr; } else g.fillStyle = '#3fd0ff';
      g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
      const rad = g.createRadialGradient(64, 64, 4, 64, 64, 64); rad.addColorStop(0, '#fff'); rad.addColorStop(0.6, 'rgba(255,255,255,0)');
      g.fillStyle = rad; g.fillRect(0, 0, W, W);
    }) }));
    portal.add(marco, remolino);
    s.add(portal);
    // partículas dando vueltas
    const N = 240, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), datos = [];
    for (let i = 0; i < N; i++) {
      datos.push({ r: 14 + Math.random() * (R - 26), a: Math.random() * 6.28, y: 3 + Math.random() * 62, v: 0.15 + Math.random() * 0.5 });
      const c = new THREE.Color(ARCOIRIS[i % 7]); col.set([c.r, c.g, c.b], i * 3);
    }
    const geoP = new THREE.BufferGeometry();
    geoP.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geoP.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const polvo = new THREE.Points(geoP, new THREE.PointsMaterial({ size: 1.7, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.add(polvo);
    // luces
    const luzC = new THREE.PointLight('#ffffff', 2600, 260, 1.6);
    luzC.position.set(PEDESTAL.x, 34, PEDESTAL.y);
    const luzA = new THREE.PointLight('#7a6bff', 1800, 240, 1.6);
    luzA.position.set(0, 60, 40);
    s.add(luzC, luzA, new THREE.AmbientLight('#6a58c8', 1.1));
    this.scene.add(s);
    this.sala = { g: s, runas, banda, columnas, arma, aros, rayoLuz, portal, remolino, polvo, datos, luzC, pedestal, tomada: false };
  }

  // tomada: el arma ya no está en el pedestal
  marcarTomada() {
    if (!this.sala || this.sala.tomada) return;
    this.sala.tomada = true;
    this.sala.arma.visible = false;
    this.sala.rayoLuz.visible = false;
    this.sala.aros.forEach((a) => (a.visible = false));
  }

  // Animación al agarrarla: el arma sube girando, anillos que se abren y un estallido de colores.
  estallidoSala() {
    if (!this.sala) return;
    const c = this.sala.g.position;
    for (let i = 0; i < 5; i++) setTimeout(() => this.onda(c.x + PEDESTAL.x, PROFUNDIDAD + 18, c.z + PEDESTAL.y, ARCOIRIS[i], 70 + i * 16, 0.9), i * 130);
    this.chispas(c.x + PEDESTAL.x, PROFUNDIDAD + 26, c.z + PEDESTAL.y, 70, 120);
  }

  // anillo que se abre
  onda(x, y, z, color = '#fff', radio = 46, dur = 0.55) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.25, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    this.scene.add(m);
    this.efectos.push({ m, t: 0, total: dur, hacer: (k) => { m.scale.setScalar(1 + k * radio); m.material.opacity = 0.95 * (1 - k); } });
  }
  chispas(x, y, z, n = 26, fuerza = 80) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geoChispa ??= new THREE.OctahedronGeometry(1.5, 0), new THREE.MeshBasicMaterial({ color: ARCOIRIS[i % 7], transparent: true }));
      m.position.set(x, y, z);
      const v = new THREE.Vector3((Math.random() - 0.5) * fuerza * 1.6, Math.random() * fuerza, (Math.random() - 0.5) * fuerza * 1.6);
      this.scene.add(m);
      this.efectos.push({ m, t: 0, total: 0.9, hacer: (k, dt) => { m.position.addScaledVector(v, dt); v.y -= 150 * dt; m.rotation.x += dt * 9; m.material.opacity = 1 - k; } });
    }
  }
  // El rayo: un haz grueso de colores desde el arma hasta donde pega.
  rayo(x0, y0, z0, x1, y1, z1) {
    const a = new THREE.Vector3(x0, z0, y0), b = new THREE.Vector3(x1, z1, y1);
    const largo = Math.max(1, a.distanceTo(b));
    const g = new THREE.Group();
    const capas = [[2.6, 0.55], [1.5, 0.9], [0.6, 1]].map(([r, op], i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: i === 2 ? '#ffffff' : ARCOIRIS[(Math.floor(performance.now() / 60) + i * 3) % 7], transparent: true, opacity: op, blending: i === 2 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
      m.rotation.x = Math.PI / 2; m.scale.z = 1;
      const eje = new THREE.Group(); eje.add(m); m.scale.y = largo; g.add(eje);
      return m;
    });
    g.position.copy(a).lerp(b, 0.5);
    g.lookAt(b);
    this.scene.add(g);
    this.efectos.push({ m: g, t: 0, total: 0.28, hacer: (k) => { capas.forEach((c, i) => { c.material.opacity = [0.55, 0.9, 1][i] * (1 - k); c.scale.x = c.scale.z = 1 + k * 1.6; if (i < 2) c.material.color.copy(hsl(performance.now() / 300 + i * 0.3)); }); } });
  }
  // La explosión del rayo: bola de luz, anillos de colores y chispas.
  explosion(x, y, z = 6) {
    const bola = new THREE.Mesh(this.geoBola ??= new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    bola.position.set(x, z, y);
    this.scene.add(bola);
    this.efectos.push({ m: bola, t: 0, total: 0.45, hacer: (k) => { bola.scale.setScalar(4 + k * 40); bola.material.opacity = 0.95 * (1 - k); bola.material.color.copy(hsl(k * 0.9, 1, 0.7)); } });
    [0, 1, 2].forEach((i) => setTimeout(() => this.onda(x, Math.max(1.2, z - 3), y, ARCOIRIS[(i * 2 + 1) % 7], 40 + i * 12, 0.5), i * 70));
    this.chispas(x, z, y, 22, 90);
  }

  // cada cuadro. cerca: distancia de mi personaje a la entrada (para mostrar el brillo solo de muy cerca)
  actualizar(dt, ms, { cerca = Infinity, enSala = false } = {}) {
    const t = ms / 1000;
    for (let i = this.efectos.length - 1; i >= 0; i--) {
      const e = this.efectos[i];
      e.t += dt;
      const k = Math.min(1, e.t / e.total);
      e.hacer(k, dt);
      if (k >= 1) { this.scene.remove(e.m); this.efectos.splice(i, 1); }
    }
    if (this.brillo) {
      this.brillo.visible = cerca < 110 && !enSala; // disimulado: solo se nota de cerca
      if (this.brillo.visible) {
        const { anillo, chispas, columna } = this.brillo.userData;
        const fuerza = Math.max(0, 1 - cerca / 110);
        columna.material.opacity = 0.03 + fuerza * 0.12;
        columna.material.color.copy(hsl(t * 0.25 + 0.2));
        columna.scale.set(1 + Math.sin(t * 2) * 0.08, 1, 1 + Math.sin(t * 2) * 0.08);
        anillo.material.opacity = 0.05 + fuerza * 0.32;
        anillo.material.color.copy(hsl(t * 0.3));
        anillo.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
        chispas.forEach((c, i) => { const a = t * 1.6 + i * 0.63; c.position.set(Math.cos(a) * 9, 2 + ((t * 9 + i * 3) % 14), Math.sin(a) * 9); c.material.opacity = fuerza * 0.55; c.rotation.y = t * 4; });
      }
    }
    const s = this.sala;
    if (!s || !enSala) { if (s) s.g.visible = enSala; return; }
    s.g.visible = true;
    s.runas.rotation = t * 0.12; s.runas.center.set(0.5, 0.5);
    s.banda.material.color.copy(hsl(t * 0.2));
    s.banda.position.y = 20 + Math.sin(t * 0.8) * 12;
    s.columnas.forEach((c, i) => c.material.color.copy(hsl(t * 0.25 + i / 8)));
    if (!s.tomada) {
      s.arma.userData.animar(t);
      s.arma.rotation.y = t * 1.4;
      s.arma.position.y = 26 + Math.sin(t * 2.2) * 2.2;
      s.aros.forEach((a, i) => { a.rotation.set(t * (0.9 + i * 0.4), t * (0.6 + i * 0.3), 0); a.material.color.copy(hsl(t * 0.3 + i * 0.3)); });
      s.rayoLuz.material.color.copy(hsl(t * 0.3, 1, 0.7));
      s.rayoLuz.material.opacity = 0.13 + Math.sin(t * 4) * 0.05;
      s.luzC.color.copy(hsl(t * 0.3, 1, 0.6));
    }
    s.remolino.rotation.z = -t * 2.4;
    s.portal.rotation.y = Math.sin(t * 0.7) * 0.25;
    const p = s.polvo.geometry.attributes.position;
    s.datos.forEach((d, i) => { const a = d.a + t * d.v; p.setXYZ(i, Math.cos(a) * d.r, d.y + Math.sin(t * 1.3 + i) * 2.5, Math.sin(a) * d.r); });
    p.needsUpdate = true;
  }
}
