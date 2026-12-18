// El robo del saco: el mundo. Usa la escena de La Carrera de Elidiprimio (karts, pilotos, cámara y
// calidad automática) y le arma el recorrido de los tres actos:
//   I.   el pueblo nevado: casas, casitas de jengibre, faroles, el árbol gigante de la plaza y la laguna;
//   II.  el valle de los gigantes: cristales de hielo, cascadas congeladas, arcos de hielo y el río con
//        el puente;
//   III. el glaciar de la aurora: pilares de hielo, cielo de noche con aurora y el palacio de hielo.
// El cielo, la niebla y la luz cambian de a poco según el acto en el que va la cámara.
import * as THREE from '/comun/vendor/three.module.min.js';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { pinosNavidad, lucesNavidad } from '/comun/ambiente-navidad.js';
import { Escena } from '/picada/js/escena.js';
import { BANQUINA } from '/picada/js/pista.js';

const rng = (semilla) => () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);
export const COLORES_REGALO = [['#d8343f', '#f4d27a'], ['#2f7d54', '#f4f1ea'], ['#2f5fb0', '#f4d27a'], ['#f2c94c', '#c0392b'], ['#9b51e0', '#f4f1ea']];

export function lienzo(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function cartel(texto, { fondo = '#7a1f2b', color = '#fff6df', borde = '#f4d27a', ancho = 512, alto = 128, tam = 62 } = {}) {
  return lienzo(ancho, alto, (g, W, H) => {
    g.fillStyle = fondo; g.fillRect(0, 0, W, H);
    g.strokeStyle = borde; g.lineWidth = 10; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = color; g.font = `800 ${tam}px "Barlow Condensed", Arial Narrow, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const lineas = String(texto).split('\n');
    lineas.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lineas.length - 1) / 2) * tam * 0.95 + 3));
  });
}

// un brillo redondo (para faroles, ojos, estrellas)
let _brillo = null;
export const texBrillo = () => (_brillo ??= lienzo(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }));
export function brillo(color, tam) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(tam);
  return s;
}

// El saco de Papá Noel: rojo, atado arriba con soga dorada, con regalos asomando.
export function crearSaco(escala = 1) {
  const g = new THREE.Group();
  const tela = new THREE.MeshLambertMaterial({ color: '#b3202c' });
  const perfil = [[0, 0], [0.42, 0.04], [0.6, 0.3], [0.62, 0.62], [0.5, 0.9], [0.24, 1.08], [0.12, 1.16], [0.16, 1.3], [0, 1.32]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 14), tela));
  const soga = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14), new THREE.MeshLambertMaterial({ color: '#f2c94c', emissive: '#4a3500' }));
  soga.rotation.x = Math.PI / 2;
  soga.position.y = 1.12;
  g.add(soga);
  const parche = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshLambertMaterial({ color: '#f4f1ea' }));
  parche.position.set(0, 0.55, 0.61);
  g.add(parche);
  for (const [x, z, c] of [[-0.12, 0.05, 1], [0.14, -0.05, 2]]) {
    const r = crearRegalo(c, 0.28);
    r.position.set(x, 1.22, z);
    r.rotation.set(0.3, x * 3, 0.2);
    g.add(r);
  }
  g.scale.setScalar(escala);
  return g;
}

const geoCaja = new THREE.BoxGeometry(1, 1, 1);
const geoCinta = mergeGeometries([new THREE.BoxGeometry(1.04, 1.04, 0.2), new THREE.BoxGeometry(0.2, 1.04, 1.04)]);
const geoMono = mergeGeometries([new THREE.TorusGeometry(0.16, 0.06, 6, 10).rotateY(0.6).translate(-0.12, 0.6, 0), new THREE.TorusGeometry(0.16, 0.06, 6, 10).rotateY(-0.6).translate(0.12, 0.6, 0)]);
const matsRegalo = new Map();
function matRegalo(c) {
  if (!matsRegalo.has(c)) {
    const [papel, cinta] = c === 'trampa' ? ['#2a1636', '#0c0c0c'] : COLORES_REGALO[c % COLORES_REGALO.length];
    matsRegalo.set(c, [new THREE.MeshLambertMaterial({ color: papel, emissive: papel, emissiveIntensity: 0.18 }), new THREE.MeshLambertMaterial({ color: cinta, emissive: c === 'trampa' ? '#7a2bd1' : cinta, emissiveIntensity: c === 'trampa' ? 0.6 : 0.25 })]);
  }
  return matsRegalo.get(c);
}
// Un regalo (caja con cinta y moño). tam: lado de la caja en metros. color 'trampa': la de Elidiprimio.
export function crearRegalo(color = 0, tam = 0.85) {
  const [papel, cinta] = matRegalo(color);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geoCaja, papel), new THREE.Mesh(geoCinta, cinta), new THREE.Mesh(geoMono, cinta));
  g.scale.setScalar(tam);
  return g;
}

// La bolsa de carbón que tira Elidiprimio: arpillera oscura con piedras de carbón asomando.
function crearBolsaCarbon() {
  const g = new THREE.Group();
  const arpillera = new THREE.MeshLambertMaterial({ color: '#3b2f27' });
  const carbon = new THREE.MeshLambertMaterial({ color: '#141414', emissive: '#ff5a1a', emissiveIntensity: 0.12, flatShading: true });
  const perfil = [[0, 0], [0.55, 0.05], [0.7, 0.4], [0.6, 0.8], [0.3, 0.98], [0, 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 10), arpillera));
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + i * 0.02, 0), carbon);
    p.position.set(Math.cos(i * 1.3) * 0.25, 0.95 + (i % 2) * 0.12, Math.sin(i * 1.3) * 0.25);
    g.add(p);
  }
  return g;
}

// Materiales de hielo
const hieloMat = (color = '#9fe3ff', emis = '#2a8fc4', intens = 0.45, opacidad = 0.92) => new THREE.MeshLambertMaterial({ color, emissive: emis, emissiveIntensity: intens, flatShading: true, transparent: opacidad < 1, opacity: opacidad });

// Los colores de cielo, niebla y luz de cada acto
const AMBIENTES = [
  { arriba: '#6f9fd6', horizonte: '#f2c7b0', niebla: '#d6dfee', luz: '#ffe2b8', hemi: '#eef5ff', suelo: '#8ea3bd', sol: 1.25, cerca: 90, lejos: 380 },
  { arriba: '#2c4f8f', horizonte: '#8fc6e8', niebla: '#a9c9e6', luz: '#cfe8ff', hemi: '#d8ecff', suelo: '#5d7da3', sol: 1.0, cerca: 70, lejos: 330 },
  { arriba: '#060d24', horizonte: '#2b4b7d', niebla: '#22385e', luz: '#9fc0ff', hemi: '#9bb8ff', suelo: '#2d3f66', sol: 0.75, cerca: 60, lejos: 320 },
];

export class EscenaSaco extends Escena {
  construirMundo(rec, { nieve = 'alta', niebla = 1 } = {}) {
    const { ruta, atajos, actos } = rec;
    const caminos = [ruta, ...atajos.map((a) => a.c)];
    this.pista = ruta; // moverKart usa la pista para el peralte (acá todo es plano)
    this.rec = rec;
    this.factorNiebla = niebla;
    const mundo = (this.mundo = new THREE.Group());
    this.scene.add(mundo);
    const azar = rng(11);
    const acto = (s) => (s >= actos[2] ? 2 : s >= actos[1] ? 1 : 0);
    this.animables = [];

    this.camara.far = 900;
    this.camara.updateProjectionMatrix();
    this.scene.fog = new THREE.Fog('#d6dfee', 90, 380);
    this.sol.position.set(-160, 120, 60);
    this.cielo = crearCielo();
    this.scene.add(this.cielo.grupo);
    this.ambienteActual = AMBIENTES.map(() => 0);
    this.ponerAmbiente(0, 1);

    // ------------------------------------------------------------ suelo de nieve
    const nieveTex = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#eef3f8'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${azar() < 0.5 ? '190,205,225' : '255,255,255'},${0.2 + azar() * 0.4})`; g.fillRect(azar() * W, azar() * H, 2 + azar() * 4, 2 + azar() * 3); }
    });
    nieveTex.wrapS = nieveTex.wrapT = THREE.RepeatWrapping;
    nieveTex.repeat.set(160, 200);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(1800, 2200), new THREE.MeshLambertMaterial({ map: nieveTex }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.set(200, -0.03, 700);
    mundo.add(suelo);

    // ¿este punto cae adentro de algún camino (con su banquina)?
    const adentro = (px, pz, margen = 0, sin = null) => caminos.some((c) => {
      if (c === sin) return false;
      const q = c.proyectar(px, pz);
      const p = c.punto(q.s);
      const fuera = q.s <= 0.01 || q.s >= c.L - 0.01; // pasado de las puntas no cuenta
      return !fuera && Math.abs(q.d) < p.w + BANQUINA + margen;
    });
    this.adentro = adentro;
    const izq = (c, i, d) => [c.x[i] + c.tz[i] * d, c.z[i] - c.tx[i] * d];

    // una cinta a lo largo de un camino abierto, de d1 a d2 (izquierda positiva)
    const cinta = (c, d1, d2, alto = 0, vMetros = 10, filtro = null, alto2 = null) => {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i < c.cant; i++) {
        const a = izq(c, i, d1(i)), b = izq(c, i, d2(i));
        pos.push(a[0], alto, a[1], b[0], alto2 ?? alto, b[1]);
        const v = (i * c.paso) / vMetros;
        uv.push(0, v, 1, v);
        if (i > 0 && (!filtro || filtro(i))) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };

    // ------------------------------------------------------------ calles: nieve pisada en el pueblo, hielo azul en el valle y el glaciar
    const calleTex = (base, huella, borde) => {
      const t = lienzo(256, 256, (g, W, H) => {
        g.fillStyle = base; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 2200; i++) { const c = 140 + azar() * 70; g.fillStyle = `rgba(${c},${c + 6},${c + 16},.35)`; g.fillRect(azar() * W, azar() * H, 2, 2); }
        g.fillStyle = huella;
        for (const x0 of [W * 0.3, W * 0.36, W * 0.64, W * 0.7]) g.fillRect(x0, 0, 8, H);
        g.fillStyle = borde; g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H);
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    const matsCalle = [
      new THREE.MeshLambertMaterial({ map: calleTex('#9aa6b6', 'rgba(110,120,136,.55)', '#f4f7fb') }),
      new THREE.MeshLambertMaterial({ map: calleTex('#8fb3cf', 'rgba(70,110,150,.5)', '#e8fbff'), emissive: '#2b5f8a', emissiveIntensity: 0.18 }),
      new THREE.MeshLambertMaterial({ map: calleTex('#6f8fc0', 'rgba(40,70,120,.55)', '#c9f3ff'), emissive: '#3a5fb0', emissiveIntensity: 0.3 }),
    ];
    for (let a = 0; a < 3; a++) mundo.add(new THREE.Mesh(cinta(ruta, (i) => ruta.w[i], (i) => -ruta.w[i], 0.02, 14, (i) => acto(i * ruta.paso) === a || acto((i - 1) * ruta.paso) === a), matsCalle[a]));

    // ------------------------------------------------------------ atajo 1: la laguna congelada
    const hielo = lienzo(256, 256, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#bfe4f4'); gr.addColorStop(1, '#8fc6e4');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) { g.beginPath(); const x0 = azar() * W, y0 = azar() * H; g.moveTo(x0, y0); g.lineTo(x0 + (azar() - 0.5) * 90, y0 + (azar() - 0.5) * 90); g.stroke(); }
    });
    hielo.wrapS = hielo.wrapT = THREE.RepeatWrapping;
    const a1 = atajos[0].c;
    const medio = a1.punto(a1.L / 2);
    const laguna = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshLambertMaterial({ map: hielo, emissive: '#5c8fb0', emissiveIntensity: 0.25 }));
    laguna.rotation.x = -Math.PI / 2;
    laguna.scale.set(70, 132, 1);
    laguna.position.set(medio.x + 14, 0.005, medio.z);
    hielo.repeat.set(6, 10);
    mundo.add(laguna);
    const sendero = lienzo(128, 256, (g, W, H) => {
      g.fillStyle = '#d9eef8'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#7fb6d6'; for (let v = 0; v < H; v += 32) g.fillRect(W / 2 - 3, v, 6, 16);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H);
    });
    sendero.wrapS = sendero.wrapT = THREE.RepeatWrapping;
    mundo.add(new THREE.Mesh(cinta(a1, (i) => a1.w[i], (i) => -a1.w[i], 0.03, 8, (i) => i > 12 && i < a1.cant - 12), new THREE.MeshLambertMaterial({ map: sendero, emissive: '#3d6f8f', emissiveIntensity: 0.2 })));

    // ------------------------------------------------------------ atajo 2: el puente de hielo sobre el río congelado
    const a2 = atajos[1].c;
    const rio = lienzo(128, 256, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#5aa4cf'); gr.addColorStop(0.5, '#1f5f93'); gr.addColorStop(1, '#5aa4cf');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(220,245,255,.45)'; g.lineWidth = 2;
      for (let i = 0; i < 18; i++) { g.beginPath(); const y0 = azar() * H; g.moveTo(azar() * W, y0); g.lineTo(azar() * W, y0 + 30); g.stroke(); }
    });
    rio.wrapS = rio.wrapT = THREE.RepeatWrapping;
    mundo.add(new THREE.Mesh(cinta(a2, () => 15, () => -15, 0.006, 20), new THREE.MeshLambertMaterial({ map: rio, emissive: '#16507f', emissiveIntensity: 0.35 })));
    const tablas = lienzo(128, 128, (g, W, H) => {
      g.fillStyle = '#c9ecff'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(80,140,190,.35)'; for (let v = 0; v < H; v += 16) g.fillRect(0, v, W, 3);
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
    });
    tablas.wrapS = tablas.wrapT = THREE.RepeatWrapping;
    mundo.add(new THREE.Mesh(cinta(a2, (i) => a2.w[i] + 0.4, (i) => -a2.w[i] - 0.4, 0.04, 4, (i) => i > 6 && i < a2.cant - 6), new THREE.MeshLambertMaterial({ map: tablas, emissive: '#5a9fd0', emissiveIntensity: 0.3 })));

    // ------------------------------------------------------------ banquinas de nieve (los "muros")
    const matBanco = new THREE.MeshLambertMaterial({ color: '#f7fbff', emissive: '#7d93ad', emissiveIntensity: 0.18, side: THREE.DoubleSide });
    const matBaranda = hieloMat('#bff0ff', '#3aa0d8', 0.55, 0.85);
    for (const c of caminos) {
      const esPuente = c === a2;
      for (const lado of [-1, 1]) {
        const d = (i) => lado * (c.w[i] + BANQUINA - 0.2);
        const libre = (i) => {
          const [px, pz] = izq(c, i, d(i));
          return !caminos.some((o) => { if (o === c) return false; const q = o.proyectar(px, pz); return q.s > 0.5 && q.s < o.L - 0.5 && Math.abs(q.d) < o.punto(q.s).w + BANQUINA - 0.5; });
        };
        const tramo = (i) => libre(i) && libre(i - 1);
        if (esPuente) {
          // baranda de hielo transparente
          mundo.add(new THREE.Mesh(cinta(c, d, d, 0, 10, tramo, 1.3), matBaranda));
          continue;
        }
        mundo.add(new THREE.Mesh(cinta(c, d, (i) => d(i) + lado * 1.4, 0, 10, tramo, 1.0), matBanco));
        mundo.add(new THREE.Mesh(cinta(c, (i) => d(i) + lado * 1.4, (i) => d(i) + lado * 3.2, 1.0, 10, tramo, 0), matBanco));
      }
    }
    // postes de la baranda del puente con farolitos celestes
    for (let s = 10; s < a2.L - 10; s += 14) {
      for (const lado of [-1, 1]) {
        const p = a2.punto(s, lado * (a2.punto(s).w + BANQUINA - 0.2));
        const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.9, 6), matBaranda);
        poste.position.set(p.x, 0.95, p.z);
        const luz = brillo('#9fe8ff', 1.6);
        luz.position.set(p.x, 2.1, p.z);
        mundo.add(poste, luz);
      }
    }

    // ------------------------------------------------------------ largada: los boxes (el taller de Papá Noel)
    const p0 = ruta.punto(26);
    const boxes = new THREE.Group();
    const madera = new THREE.MeshLambertMaterial({ color: '#7a4a2c' });
    const pared = new THREE.MeshLambertMaterial({ color: '#c9473f' });
    const techo = new THREE.MeshLambertMaterial({ color: '#f7fbff', emissive: '#8aa0ba', emissiveIntensity: 0.2 });
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(22, 7, 12), pared);
    cuerpo.position.set(0, 3.5, 0);
    const tejado = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 9, 4, 4, 1).rotateY(Math.PI / 4).scale(1.75, 1, 1), techo);
    tejado.position.set(0, 9, 0);
    const puerta = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2), new THREE.MeshBasicMaterial({ color: '#ffd89a' }));
    puerta.position.set(0, 2.6, 6.02);
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.6), new THREE.MeshBasicMaterial({ map: cartel('BOXES · TALLER DE PAPÁ NOEL', { tam: 54, ancho: 1024 }) }));
    letrero.position.set(0, 6.4, 6.05);
    boxes.add(cuerpo, tejado, puerta, letrero);
    for (let i = 0; i < 9; i++) {
      const r = crearRegalo(i, 0.7 + azar() * 0.5);
      r.position.set(-8 + (i % 3) * 1.1 + azar() * 0.3, 0.4 + Math.floor(i / 3) * 0.75, 7.6 + azar() * 0.6);
      r.rotation.y = azar();
      boxes.add(r);
    }
    lucesNavidad(THREE, boxes, [-11, 7.2, 6.3], [11, 7.2, 6.3], { cantidad: 30, caida: 0.5, talla: 0.14 });
    const ladoBoxes = ruta.punto(26, ruta.punto(26).w + BANQUINA + 8);
    boxes.position.set(ladoBoxes.x, 0, ladoBoxes.z);
    boxes.rotation.y = p0.rumbo - Math.PI / 2;
    mundo.add(boxes);
    this.lugarBoxes = { x: ladoBoxes.x, z: ladoBoxes.z, rumbo: p0.rumbo };

    // arcos sobre la calle
    const arco = (s, texto, colorFondo, mat = null) => {
      const p = ruta.punto(s);
      const g = new THREE.Group();
      const oscuro = mat || new THREE.MeshLambertMaterial({ color: '#2b1d16' });
      for (const lado of [-1, 1]) {
        const pilar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7, 0.9), oscuro);
        pilar.position.set(lado * (p.w + BANQUINA + 0.4), 3.5, 0);
        g.add(pilar);
      }
      const tex = cartel(texto, { fondo: colorFondo, ancho: 1024, alto: 150, tam: 78 });
      const viga = new THREE.Mesh(new THREE.BoxGeometry((p.w + BANQUINA + 1) * 2, 2.1, 0.5), [oscuro, oscuro, oscuro, oscuro, new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]);
      viga.position.y = 7.3;
      g.add(viga);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rumbo;
      mundo.add(g);
      lucesNavidad(THREE, mundo, [p.x + p.tz * -(p.w + 4), 8.6, p.z - p.tx * -(p.w + 4)], [p.x + p.tz * (p.w + 4), 8.6, p.z - p.tx * (p.w + 4)], { cantidad: 26, caida: 0.6, talla: 0.13 });
    };
    arco(48, 'EL ROBO DEL SACO', '#1f5a3c');
    arco(actos[1] + 8, 'II · EL VALLE DE LOS GIGANTES', '#1d4f7a', hieloMat('#cdf3ff', '#3aa0d8', 0.5, 1));
    arco(actos[2] + 8, 'III · EL GLACIAR DE LA AURORA', '#2a1d5c', hieloMat('#d9ccff', '#6b4fd8', 0.6, 1));

    // carteles de las bifurcaciones
    const flecha = (s, d, texto, fondo, giro) => {
      const p = ruta.punto(s, d);
      const g = new THREE.Group();
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 6), madera);
      palo.position.y = 1.7;
      const tabla = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.6), new THREE.MeshBasicMaterial({ map: cartel(texto, { fondo, tam: 44 }), side: THREE.DoubleSide }));
      tabla.position.y = 3.3;
      tabla.rotation.y = giro;
      g.add(palo, tabla);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rumbo + Math.PI;
      mundo.add(g);
    };
    // de qué lado queda cada atajo respecto de la ruta (izquierda +)
    for (const [j, a] of atajos.entries()) {
      const pa = a.c.punto(40), q = ruta.proyectar(pa.x, pa.z);
      const ladoAtajo = Math.sign(q.d) || 1;
      const s = a.sA - 30, w = ruta.punto(s).w + 2.2;
      const nombre = j === 0 ? 'ATAJO · LAGUNA' : 'ATAJO · PUENTE';
      const larga = j === 0 ? 'RUTA LARGA · REGALOS' : 'BOSQUE · REGALOS';
      flecha(s, ladoAtajo * w, ladoAtajo > 0 ? `← ${nombre}` : `${nombre} →`, '#1d5577', ladoAtajo * 0.25);
      flecha(s, -ladoAtajo * w, ladoAtajo > 0 ? `${larga} →` : `← ${larga}`, '#7a1f2b', -ladoAtajo * 0.25);
    }

    // ------------------------------------------------------------ acto I: el pueblo
    const paredes = ['#c9473f', '#2f6b4f', '#d9a441', '#6b4a8c', '#3b6ea8', '#e8dcc4'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
    const jengibre = new THREE.MeshLambertMaterial({ color: '#a8642f' });
    const glaseado = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#d0d8e8', emissiveIntensity: 0.3 });
    const vidrio = new THREE.MeshBasicMaterial({ color: '#ffd36e' });
    const triangulo = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
    const geoTecho = new THREE.ExtrudeGeometry(triangulo, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    const casa = (x, z, rumbo, k) => {
      const g = new THREE.Group();
      const deJengibre = k % 4 === 3;
      const an = 7 + azar() * 4, fo = 6 + azar() * 3, al = 4 + azar() * 2.5;
      const c = new THREE.Mesh(geoCaja, deJengibre ? jengibre : paredes[k % paredes.length]);
      c.scale.set(an, al, fo);
      c.position.y = al / 2;
      const t = new THREE.Mesh(geoTecho, deJengibre ? glaseado : techo);
      t.scale.set(an * 1.14, 2.4 + an * 0.18, fo * 1.12);
      t.position.y = al;
      for (const vx of [-an / 4, an / 4]) {
        const v = new THREE.Mesh(geoCaja, vidrio);
        v.scale.set(1.1, 1.2, 0.1);
        v.position.set(vx, al * 0.55, fo / 2 + 0.03);
        g.add(v);
      }
      if (deJengibre) {
        // ribetes de glaseado y caramelos en la fachada
        const ribete = new THREE.Mesh(geoCaja, glaseado);
        ribete.scale.set(an + 0.2, 0.25, fo + 0.2);
        ribete.position.y = al;
        g.add(ribete);
        for (let i = 0; i < 4; i++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), paredes[i % 2 === 0 ? 0 : 1]);
          b.position.set(-an / 2 + 0.6 + i * (an - 1.2) / 3, al * 0.2, fo / 2 + 0.1);
          g.add(b);
        }
      }
      const ch = new THREE.Mesh(geoCaja, paredes[(k + 2) % paredes.length]);
      ch.scale.set(0.9, 2.6, 0.9);
      ch.position.set(an * 0.25, al + 1.6, -fo * 0.15);
      g.add(c, t, ch);
      g.position.set(x, 0, z);
      g.rotation.y = rumbo;
      mundo.add(g);
    };
    const pinos = [];
    let k = 0;
    for (let s = 30; s < actos[1] - 10; s += 19) {
      const p = ruta.punto(s);
      for (const lado of [-1, 1]) {
        const dist = p.w + BANQUINA + 7 + azar() * 6;
        const q = ruta.punto(s, lado * dist);
        if (adentro(q.x, q.z, 7)) continue;
        const enLaguna = Math.hypot((q.x - laguna.position.x) / 74, (q.z - laguna.position.z) / 136) < 1;
        if (!enLaguna && azar() < 0.62) casa(q.x, q.z, p.rumbo + (lado > 0 ? Math.PI / 2 : -Math.PI / 2), k++);
        else {
          const r = ruta.punto(s + 9, lado * (p.w + BANQUINA + 3.5 + azar() * 3));
          if (!adentro(r.x, r.z, 1)) pinos.push([r.x, 0, r.z, 1.4 + azar() * 0.6]);
        }
      }
    }
    for (let s = 20; s < a1.L - 10; s += 26) for (const lado of [-1, 1]) {
      const r = a1.punto(s, lado * (a1.punto(s).w + BANQUINA + 4 + azar() * 3));
      if (!adentro(r.x, r.z, 1)) pinos.push([r.x, 0, r.z, 1.3 + azar() * 0.5]);
    }
    for (let i = 0; i < 130; i++) {
      const x = -200 + azar() * 560, z = -120 + azar() * 640;
      if (!adentro(x, z, 14)) pinos.push([x, 0, z, 2 + azar() * 2.2]);
    }
    pinosNavidad(THREE, mundo, pinos);
    // faroles del pueblo (con brillo cálido)
    const matFarol = new THREE.MeshLambertMaterial({ color: '#1d1d1f' });
    const geoPoste = new THREE.CylinderGeometry(0.1, 0.14, 4.2, 6);
    for (let s = 70; s < actos[1] - 20; s += 34) {
      const lado = Math.round(s / 34) % 2 ? 1 : -1;
      const p = ruta.punto(s, lado * (ruta.punto(s).w + BANQUINA + 1.6));
      if (adentro(p.x, p.z, -0.5)) continue;
      const poste = new THREE.Mesh(geoPoste, matFarol);
      poste.position.set(p.x, 2.1, p.z);
      const luz = brillo('#ffd27a', 2.6);
      luz.position.set(p.x, 4.4, p.z);
      mundo.add(poste, luz);
    }
    // guirnaldas cruzando la calle del pueblo
    for (let s = 90; s < actos[1] - 20; s += 60) {
      const p = ruta.punto(s);
      const a = ruta.punto(s, p.w + 3.2), b = ruta.punto(s, -(p.w + 3.2));
      lucesNavidad(THREE, mundo, [a.x, 6.5, a.z], [b.x, 6.5, b.z], { cantidad: 20, caida: 0.9, talla: 0.12 });
    }
    // el árbol gigante de la plaza (adentro de la vuelta larga del pueblo)
    {
      const at = atajos[0];
      const pm = ruta.punto((at.sA + at.sB) / 2);
      const centro = new THREE.Vector3((pm.x + medio.x) / 2 + 30, 0, (pm.z + medio.z) / 2);
      if (!adentro(centro.x, centro.z, 12)) {
        const arbol = new THREE.Group();
        const verde = new THREE.MeshLambertMaterial({ color: '#1f6b45', flatShading: true });
        for (let i = 0; i < 5; i++) {
          const c = new THREE.Mesh(new THREE.ConeGeometry(9 - i * 1.6, 7, 9), verde);
          c.position.y = 4 + i * 4.6;
          arbol.add(c);
        }
        const tronco = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 4, 8), madera);
        tronco.position.y = 2;
        arbol.add(tronco);
        const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), new THREE.MeshBasicMaterial({ color: '#ffe07a' }));
        estrella.position.y = 27.5;
        const halo = brillo('#ffe9a0', 14);
        halo.position.y = 27.5;
        arbol.add(estrella, halo);
        for (let i = 0; i < 46; i++) {
          const y = 3 + azar() * 22, r = (9 - (y - 3) / 3) * 0.95, a = azar() * Math.PI * 2;
          const bola = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ff4d5e', '#ffd36e', '#6ec8ff', '#ffffff'][i % 4] }));
          bola.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
          arbol.add(bola);
        }
        for (let i = 0; i < 12; i++) {
          const r = crearRegalo(i, 1.2 + azar() * 0.8);
          const a = (i / 12) * Math.PI * 2;
          r.position.set(Math.cos(a) * 8, 0.6, Math.sin(a) * 8);
          r.rotation.y = a;
          arbol.add(r);
        }
        arbol.position.copy(centro);
        mundo.add(arbol);
        this.animables.push((t) => { estrella.rotation.y = t * 0.8; halo.material.opacity = 0.75 + Math.sin(t * 3) * 0.25; });
      }
    }
    // bastones de caramelo gigantes en las bifurcaciones
    const rayas = lienzo(64, 256, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#d8203a'; for (let y = -W; y < H + W; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + W * 0.8); g.lineTo(W, y + W * 0.8 + 18); g.lineTo(0, y + 18); g.fill(); } });
    const matBaston = new THREE.MeshLambertMaterial({ map: rayas, emissive: '#401010', emissiveIntensity: 0.2 });
    const baston = (x, z, rot, alto = 7) => {
      const g = new THREE.Group();
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, alto, 10), matBaston);
      palo.position.y = alto / 2;
      const curva = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.4, 8, 14, Math.PI), matBaston);
      curva.position.set(1.1, alto, 0);
      g.add(palo, curva);
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      mundo.add(g);
    };
    for (const a of atajos) for (const lado of [-1, 1]) {
      const p = ruta.punto(a.sA - 50, lado * (ruta.punto(a.sA - 50).w + BANQUINA + 2.5));
      baston(p.x, p.z, p.rumbo + (lado > 0 ? 0 : Math.PI));
    }
    // muñecos de nieve
    const blanco = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8aa0ba', emissiveIntensity: 0.15 });
    const naranja = new THREE.MeshLambertMaterial({ color: '#f07f22' });
    const negro = new THREE.MeshLambertMaterial({ color: '#1a1a1a' });
    const muneco = (x, z, rot, escala = 1) => {
      const m = new THREE.Group();
      [[0.9, 0.9], [0.62, 2.2], [0.42, 3.1]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), blanco); b.position.y = y; m.add(b); });
      const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6).rotateX(Math.PI / 2), naranja);
      nariz.position.set(0, 3.1, 0.45);
      const galera = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 10), negro);
      galera.position.y = 3.65;
      const ala = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12), negro);
      ala.position.y = 3.42;
      m.add(nariz, galera, ala);
      m.position.set(x, 0, z);
      m.rotation.y = rot;
      m.scale.setScalar(escala);
      mundo.add(m);
    };
    for (const f of [0.3, 0.55, 0.8]) {
      const p = a1.punto(a1.L * f, (f === 0.55 ? -1 : 1) * (a1.punto(a1.L * f).w + BANQUINA + 3));
      muneco(p.x, p.z, p.rumbo);
    }
    for (let s = 120; s < actos[1]; s += 150) {
      const p = ruta.punto(s, -(ruta.punto(s).w + BANQUINA + 2.4));
      if (!adentro(p.x, p.z, 0)) muneco(p.x, p.z, p.rumbo + Math.PI / 2, 0.8);
    }

    // ------------------------------------------------------------ acto II: el valle (cristales, cascadas, arcos de hielo)
    const cristales = [], pinosHelados = [];
    const enActo = (s) => acto(s);
    for (const c of [ruta, a2]) {
      for (let s = 10; s < c.L - 10; s += c === a2 ? 16 : 11) {
        const sRuta = c === ruta ? s : atajos[1].sA + (s / a2.L) * (atajos[1].sB - atajos[1].sA);
        if (enActo(sRuta) === 0) continue;
        for (const lado of [-1, 1]) {
          if (azar() < 0.35) continue;
          const p = c.punto(s, lado * (c.punto(s).w + BANQUINA + 3 + azar() * 14));
          if (adentro(p.x, p.z, 2)) continue;
          if (azar() < 0.55) cristales.push([p.x, p.z, 1.2 + azar() * 3.2, azar() * Math.PI, enActo(sRuta)]);
          else pinosHelados.push([p.x, p.z, 1.4 + azar() * 1.6]);
        }
      }
    }
    for (let i = 0; i < 260; i++) {
      const x = -150 + azar() * 760, z = 520 + azar() * 1000;
      if (adentro(x, z, 16)) continue;
      if (azar() < 0.5) cristales.push([x, z, 2 + azar() * 6, azar() * Math.PI, z > 1080 ? 2 : 1]);
      else pinosHelados.push([x, z, 2 + azar() * 2.5]);
    }
    // los cristales: una sola malla instanciada (prismas de hielo de a tres)
    {
      const geo = mergeGeometries([
        new THREE.OctahedronGeometry(0.6, 0).scale(1, 3.2, 1).translate(0, 1.8, 0),
        new THREE.OctahedronGeometry(0.45, 0).scale(1, 2.4, 1).rotateZ(0.5).translate(0.6, 1.1, 0.2),
        new THREE.OctahedronGeometry(0.4, 0).scale(1, 2, 1).rotateZ(-0.6).rotateY(1.2).translate(-0.5, 0.9, -0.3),
      ]);
      const malla = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#3aa8e8', emissiveIntensity: 0.55, flatShading: true, transparent: true, opacity: 0.9 }), cristales.length);
      const o = new THREE.Object3D(), col = new THREE.Color();
      cristales.forEach(([x, z, e, r, a], i) => {
        o.position.set(x, 0, z); o.rotation.set(0, r, 0); o.scale.setScalar(e); o.updateMatrix();
        malla.setMatrixAt(i, o.matrix);
        malla.setColorAt(i, col.set(a === 2 ? ['#d8c8ff', '#b8f0ff', '#c8ffe8'][i % 3] : ['#bff0ff', '#e0f8ff', '#a8dcff'][i % 3]));
      });
      mundo.add(malla);
    }
    // pinos helados (blancos y celestes)
    {
      const geo = mergeGeometries([0, 1, 2].map((k) => new THREE.ConeGeometry(1.3 - k * 0.32, 1.6, 7).translate(0, 1.4 + k * 0.95, 0)));
      const malla = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#e9f6ff', emissive: '#7fb6e0', emissiveIntensity: 0.25, flatShading: true }), pinosHelados.length);
      const o = new THREE.Object3D();
      pinosHelados.forEach(([x, z, e], i) => { o.position.set(x, 0, z); o.scale.setScalar(e); o.updateMatrix(); malla.setMatrixAt(i, o.matrix); });
      mundo.add(malla);
    }
    // arcos de hielo sobre la calle (en el valle y el glaciar)
    const matArco = hieloMat('#c9f2ff', '#4ab0e8', 0.6, 0.88);
    for (let s = actos[1] + 60; s < rec.sMeta - 80; s += 115) {
      const p = ruta.punto(s);
      const r = p.w + BANQUINA + 1.5;
      const arcoHielo = new THREE.Mesh(new THREE.TorusGeometry(r, 0.9, 6, 20, Math.PI), matArco);
      arcoHielo.position.set(p.x, 0, p.z);
      arcoHielo.rotation.y = p.rumbo; // cruza la calle de lado a lado
      arcoHielo.scale.set(1, 0.85, 1);
      mundo.add(arcoHielo);
      for (const lado of [-1, 1]) {
        const pico = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 5), matArco);
        const q = ruta.punto(s, lado * r * 0.55);
        pico.position.set(q.x, r * 0.85 * 0.84 - 1.2, q.z);
        pico.rotation.x = Math.PI;
        mundo.add(pico);
      }
    }
    // cascadas congeladas a los costados del valle
    const matCascada = new THREE.MeshLambertMaterial({ map: lienzo(64, 256, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e8fbff'); gr.addColorStop(1, '#5fb4e8'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; for (let x = 4; x < W; x += 9) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Math.sin(x) * 4, H); g.stroke(); } }), emissive: '#3a8fd0', emissiveIntensity: 0.35, side: THREE.DoubleSide });
    const matRoca = new THREE.MeshLambertMaterial({ color: '#5d6f88', flatShading: true });
    for (let s = actos[1] + 40; s < actos[2] + 100; s += 160) {
      const lado = Math.round(s / 160) % 2 ? 1 : -1;
      const p = ruta.punto(s, lado * (ruta.punto(s).w + BANQUINA + 26));
      if (adentro(p.x, p.z, 10)) continue;
      const g = new THREE.Group();
      const risco = new THREE.Mesh(new THREE.DodecahedronGeometry(16, 0), matRoca);
      risco.scale.set(1.2, 1.4, 0.7);
      risco.position.y = 8;
      const caida = new THREE.Mesh(new THREE.PlaneGeometry(9, 26), matCascada);
      caida.position.set(0, 12, 11.5);
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 1.5, 10), hieloMat('#dff7ff', '#4ab0e8', 0.45, 1));
      pie.position.set(0, 0.7, 14);
      g.add(risco, caida, pie);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rumbo + (lado > 0 ? -Math.PI / 2 : Math.PI / 2);
      mundo.add(g);
    }

    // ------------------------------------------------------------ acto III: el glaciar (pilares, faroles de hielo, el palacio)
    {
      const pilares = [];
      for (let s = actos[2] + 20; s < rec.sMeta - 20; s += 22) for (const lado of [-1, 1]) {
        const p = ruta.punto(s, lado * (ruta.punto(s).w + BANQUINA + 4 + azar() * 10));
        if (!adentro(p.x, p.z, 2)) pilares.push([p.x, p.z, 3 + azar() * 9]);
      }
      const geo = new THREE.CylinderGeometry(0.9, 1.3, 1, 6).translate(0, 0.5, 0);
      const malla = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#cfe0ff', emissive: '#5a6fe0', emissiveIntensity: 0.5, flatShading: true, transparent: true, opacity: 0.88 }), pilares.length);
      const o = new THREE.Object3D();
      pilares.forEach(([x, z, h], i) => { o.position.set(x, 0, z); o.scale.set(1 + h * 0.08, h, 1 + h * 0.08); o.rotation.y = i; o.updateMatrix(); malla.setMatrixAt(i, o.matrix); });
      mundo.add(malla);
      // faroles de hielo: brillos violetas y verdes a los costados
      for (let s = actos[2] + 30; s < rec.sMeta; s += 30) for (const lado of [-1, 1]) {
        const p = ruta.punto(s, lado * (ruta.punto(s).w + BANQUINA + 1.4));
        const luz = brillo(lado > 0 ? '#8affc8' : '#c8a0ff', 2.4);
        luz.position.set(p.x, 1.6, p.z);
        const base = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), hieloMat('#e8f4ff', lado > 0 ? '#3ad890' : '#8a5ae8', 0.8, 1));
        base.position.set(p.x, 0.9, p.z);
        mundo.add(luz, base);
      }
    }
    // el palacio de hielo: la meta. Si Elidiprimio entra, se escapó con el saco.
    {
      const pm = ruta.punto(rec.sMeta);
      const palacio = new THREE.Group();
      const muro = hieloMat('#dfeaff', '#5a7fe8', 0.45, 1);
      const torreMat = hieloMat('#eef4ff', '#7a8ff0', 0.5, 1);
      const cupula = new THREE.MeshLambertMaterial({ color: '#b9a8ff', emissive: '#6b4fd8', emissiveIntensity: 0.6, flatShading: true });
      const frente = new THREE.Mesh(new THREE.BoxGeometry(46, 18, 12), muro);
      frente.position.set(0, 9, -8);
      palacio.add(frente);
      for (const [x, z, h, r] of [[-26, -6, 34, 4.5], [26, -6, 34, 4.5], [-13, -16, 44, 4], [13, -16, 44, 4], [0, -24, 58, 5.5]]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 8), torreMat);
        t.position.set(x, h / 2, z);
        const c = new THREE.Mesh(new THREE.ConeGeometry(r * 1.25, r * 3, 8), cupula);
        c.position.set(x, h + r * 1.5, z);
        const luz = brillo('#c8b4ff', r * 3);
        luz.position.set(x, h + r * 3.2, z);
        palacio.add(t, c, luz);
        for (let v = 0; v < 3; v++) {
          const ventana = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2), new THREE.MeshBasicMaterial({ color: '#ffe9a8' }));
          ventana.position.set(x, h * (0.4 + v * 0.18), z + r * 0.92);
          palacio.add(ventana);
        }
      }
      // la puerta: dos hojas que se cierran si se escapa
      const marcoP = new THREE.Mesh(new THREE.TorusGeometry(8, 1.2, 8, 24, Math.PI), hieloMat('#ffffff', '#9ab4ff', 0.7, 1));
      marcoP.position.set(0, 0, -1.6);
      const hueco = new THREE.Mesh(new THREE.CircleGeometry(7.6, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0b1030' }));
      hueco.position.set(0, 0.01, -1.9);
      const hojas = [-1, 1].map((lado) => {
        const piv = new THREE.Group();
        piv.position.set(lado * 7.4, 0, -1.7);
        const hoja = new THREE.Mesh(new THREE.BoxGeometry(7.4, 11, 0.5), hieloMat('#bcd6ff', '#5070e0', 0.55, 0.95));
        hoja.position.set(-lado * 3.7, 5.5, 0);
        piv.add(hoja);
        piv.rotation.y = lado * 1.45; // abiertas
        palacio.add(piv);
        return piv;
      });
      const letreroP = new THREE.Mesh(new THREE.PlaneGeometry(22, 3), new THREE.MeshBasicMaterial({ map: cartel('PALACIO DE HIELO', { fondo: '#241a5a', borde: '#c8b4ff', ancho: 1024, tam: 80 }) }));
      letreroP.position.set(0, 14.5, -1.8);
      palacio.add(marcoP, hueco, letreroP);
      palacio.position.set(pm.x, 0, pm.z);
      palacio.rotation.y = pm.rumbo;
      mundo.add(palacio);
      this.palacio = { grupo: palacio, hojas, cerrar: 0 };
      this.lugarMeta = { x: pm.x, z: pm.z, rumbo: pm.rumbo };
    }

    // montañas lejanas (más altas y nevadas hacia el glaciar)
    const roca = new THREE.MeshLambertMaterial({ color: '#6f7f92', flatShading: true });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = 620 + azar() * 120;
      const alto = 110 + azar() * 120;
      const m = new THREE.Mesh(new THREE.ConeGeometry(90 + azar() * 80, alto, 7), roca);
      m.position.set(200 + Math.cos(a) * r * 0.85, alto / 2 - 10, 700 + Math.sin(a) * r * 1.15);
      const n = new THREE.Mesh(new THREE.ConeGeometry(44, 46, 7), techo);
      n.position.set(m.position.x, m.position.y + alto / 2 - 20, m.position.z);
      mundo.add(m, n);
    }

    // ------------------------------------------------------------ nieve que cae alrededor de la cámara
    const copos = nieve === 'baja' ? 350 : nieve === 'tormenta' ? 1800 : 1000;
    const pos = new Float32Array(copos * 3);
    for (let i = 0; i < copos; i++) { pos[i * 3] = (azar() - 0.5) * 90; pos[i * 3 + 1] = azar() * 40; pos[i * 3 + 2] = (azar() - 0.5) * 90; }
    const geoCopos = new THREE.BufferGeometry();
    geoCopos.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.copos = new THREE.Points(geoCopos, new THREE.PointsMaterial({ map: texBrillo(), size: 0.35, transparent: true, depthWrite: false, opacity: 0.9 }));
    this.copos.frustumCulled = false;
    this.velNieve = nieve === 'tormenta' ? 2.2 : 1;
    this.scene.add(this.copos);

    // ------------------------------------------------------------ cosas que aparecen durante la partida
    this.regalos = new Map();
    this.cosasSueltas = new Map(); // bolsas, rocas, bolas de nieve
    this.crearEstrellas();
    this.crearMontones();
  }

  // ---------------------------------------------------------------- cielo y ambiente por acto
  // mezcla los ambientes según el acto (con transición suave) y la niebla de la dificultad
  ponerAmbiente(a, f = 1) {
    const A = AMBIENTES[Math.floor(a)], B = AMBIENTES[Math.min(2, Math.floor(a) + 1)];
    const u = a - Math.floor(a);
    const mix = (k) => new THREE.Color(A[k]).lerp(new THREE.Color(B[k]), u);
    const n = this.factorNiebla || 1;
    this.scene.fog.color.copy(mix('niebla'));
    this.scene.fog.near = (A.cerca + (B.cerca - A.cerca) * u) * n;
    this.scene.fog.far = (A.lejos + (B.lejos - A.lejos) * u) * n;
    this.scene.background = mix('niebla');
    this.hemi.color.copy(mix('hemi'));
    this.hemi.groundColor.copy(mix('suelo'));
    this.hemi.intensity = 1.35 - a * 0.12;
    this.sol.color.copy(mix('luz'));
    this.sol.intensity = A.sol + (B.sol - A.sol) * u;
    this.cielo?.colores(mix('arriba'), mix('horizonte'), a);
  }

  // ---------------------------------------------------------------- estrellas de polvo mágico y montones de nieve
  crearEstrellas() {
    const forma = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.28 : 0.65, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      i ? forma.lineTo(Math.cos(a) * r, Math.sin(a) * r) : forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.18, bevelEnabled: false }).translate(0, 0, -0.09);
    this._geoEstrella = geo;
    this.estrellasMalla = null;
  }
  ponerEstrellas(lista) {
    if (this.estrellasMalla) { this.scene.remove(this.estrellasMalla); this.estrellasMalla.dispose?.(); }
    const m = new THREE.InstancedMesh(this._geoEstrella, new THREE.MeshBasicMaterial({ color: '#ffd84a' }), lista.length);
    m.frustumCulled = false;
    this.scene.add(m);
    this.estrellasMalla = m;
    this.estrellasLista = lista;
  }
  animarEstrellas(t, cerca) {
    const m = this.estrellasMalla;
    if (!m) return;
    const o = this._o ??= new THREE.Object3D();
    this.estrellasLista.forEach((e, i) => {
      const p = this.rec.punto(e.s, e.d);
      const lejos = cerca && (Math.abs(p.x - cerca.x) > 160 || Math.abs(p.z - cerca.z) > 160);
      o.position.set(p.x, 1.4 + Math.sin(t * 3 + i) * 0.2, p.z);
      o.rotation.set(0, t * 2.4 + i, 0);
      o.scale.setScalar(e.tomada || lejos ? 0.0001 : 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }
  crearMontones() {
    this._geoMonton = new THREE.SphereGeometry(1.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    this._matMonton = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#4ab0ff', emissiveIntensity: 0.55 });
    this.montones = new Map();
  }
  ponerMontones(lista) {
    for (const m of this.montones.values()) this.scene.remove(m);
    this.montones.clear();
    for (const mo of lista) {
      const p = this.rec.punto(mo.s, mo.d);
      const g = new THREE.Group();
      const base = new THREE.Mesh(this._geoMonton, this._matMonton);
      base.scale.set(1.2, 0.8, 1.2);
      const bola = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#bfe8ff', emissiveIntensity: 0.6 }));
      bola.position.y = 1.15;
      const luz = brillo('#8fd8ff', 3.4);
      luz.position.y = 1.2;
      g.add(base, bola, luz);
      g.position.set(p.x, 0, p.z);
      this.scene.add(g);
      this.montones.set(mo.id, { g, bola, luz });
    }
  }
  tomarMonton(id) { const m = this.montones.get(id); if (m) m.g.visible = false; }

  // ---------------------------------------------------------------- regalos (y trampas) sueltos
  ponerRegalo(g) {
    if (this.regalos.has(g.id)) return;
    const m = crearRegalo(g.trampa ? 'trampa' : g.color);
    const halo = new THREE.Mesh((this._halo ??= new THREE.RingGeometry(0.9, 1.25, 24)), g.trampa ? (this._haloT ??= new THREE.MeshBasicMaterial({ color: '#b04aff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })) : (this._haloMat ??= new THREE.MeshBasicMaterial({ color: '#ffe07a', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })));
    halo.rotation.x = -Math.PI / 2;
    const g3 = new THREE.Group();
    g3.add(m, halo);
    if (g.trampa) {
      // la trampa: una calavera de chispas violetas arriba (se reconoce de lejos)
      const ojo = brillo('#c070ff', 1.8);
      ojo.position.y = 1.5;
      g3.add(ojo);
    }
    this.scene.add(g3);
    this.regalos.set(g.id, { g: g3, caja: m, halo, giro: Math.random() * 6 });
  }
  moverRegalo(g, pos, t) {
    const r = this.regalos.get(g.id);
    if (!r) return;
    r.g.position.set(pos.x, 0, pos.z);
    r.caja.position.y = 0.45 + pos.y + (g.suelo ? Math.sin(t * 3 + g.id) * 0.12 : 0);
    r.caja.rotation.set(g.suelo ? (g.trampa ? Math.sin(t * 20) * 0.08 : 0) : t * 7, r.giro + t * 1.5, g.suelo ? 0 : t * 5);
    r.halo.visible = g.suelo;
    r.halo.position.y = 0.06;
  }
  quitarRegalo(id) {
    const r = this.regalos.get(id);
    if (!r) return;
    this.scene.remove(r.g);
    this.regalos.delete(id);
  }

  // ---------------------------------------------------------------- bolsas de carbón, rocas de hielo y bolas de nieve
  ponerCosa(id, tipo) {
    if (this.cosasSueltas.has(id)) return this.cosasSueltas.get(id);
    let m;
    if (tipo === 'carbon') m = crearBolsaCarbon();
    else if (tipo === 'roca') {
      m = new THREE.Group();
      const piedra = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 0), hieloMat('#bfeaff', '#2a8fd0', 0.5, 0.95));
      piedra.position.y = 1.2;
      m.add(piedra);
      const sombra = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20), new THREE.MeshBasicMaterial({ color: '#0b2a44', transparent: true, opacity: 0.35, depthWrite: false }));
      sombra.rotation.x = -Math.PI / 2;
      m.sombra = sombra;
      this.scene.add(sombra);
    } else {
      m = new THREE.Mesh((this._geoBola ??= new THREE.SphereGeometry(0.42, 12, 9)), (this._matBola ??= new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#cfeeff', emissiveIntensity: 0.6 })));
    }
    this.scene.add(m);
    this.cosasSueltas.set(id, m);
    return m;
  }
  moverCosa(id, x, y, z, rot = 0) {
    const m = this.cosasSueltas.get(id);
    if (!m) return;
    m.position.set(x, y, z);
    m.rotation.y = rot;
  }
  quitarCosa(id) {
    const m = this.cosasSueltas.get(id);
    if (!m) return;
    this.scene.remove(m);
    if (m.sombra) this.scene.remove(m.sombra);
    this.cosasSueltas.delete(id);
  }
  limpiarSueltas() {
    for (const id of [...this.regalos.keys()]) this.quitarRegalo(id);
    for (const id of [...this.cosasSueltas.keys()]) this.quitarCosa(id);
  }

  render(dt) {
    if (this.copos) {
      const p = this.copos.geometry.attributes.position, a = p.array;
      const v = this.velNieve || 1;
      for (let i = 0; i < a.length; i += 3) {
        a[i + 1] -= dt * (2.2 + (i % 7) * 0.25) * v;
        a[i] += (Math.sin(this.reloj + i) * 0.4 + (v > 1 ? 4 : 0)) * dt;
        if (a[i + 1] < 0) a[i + 1] += 40;
        if (a[i] > 45) a[i] -= 90;
      }
      p.needsUpdate = true;
      this.copos.position.set(Math.round(this.camara.position.x / 10) * 10, this.camara.position.y - 18, Math.round(this.camara.position.z / 10) * 10);
    }
    for (const f of this.animables) f(this.reloj);
    this.cielo?.animar(this.reloj, this.camara.position);
    super.render(dt);
  }
}

// El cielo: una cúpula con degradé, estrellas que aparecen de noche y la aurora (cintas que ondulan).
function crearCielo() {
  const grupo = new THREE.Group();
  const uni = { arriba: { value: new THREE.Color('#6f9fd6') }, horizonte: { value: new THREE.Color('#f2c7b0') } };
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 arriba; uniform vec3 horizonte; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6, 0.0, 1.0); gl_FragColor = vec4(mix(horizonte, arriba, pow(h, 0.7)), 1.0); }',
  }));
  cupula.renderOrder = -10;
  grupo.add(cupula);
  // estrellas del cielo
  const n = 900, pos = new Float32Array(n * 3), r = rng(5);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, y = 0.15 + r() * 0.85, rr = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * rr * 760, y * 760, Math.sin(a) * rr * 760], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const estrellas = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  grupo.add(estrellas);
  // la aurora: cintas con un shader que ondula, verde abajo y violeta arriba
  const auroraUni = { t: { value: 0 }, fuerza: { value: 0 } };
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: auroraUni,
    vertexShader: 'uniform float t; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.012 + t * 0.6) * 40.0 + sin(p.x * 0.031 - t * 0.9) * 14.0; p.y += sin(p.x * 0.02 + t) * 8.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
    fragmentShader: 'uniform float t; uniform float fuerza; varying vec2 vUv; void main(){ float franja = 0.55 + 0.45 * sin(vUv.x * 40.0 + t * 2.0) * sin(vUv.x * 13.0 - t); vec3 c = mix(vec3(0.15,1.0,0.55), vec3(0.65,0.35,1.0), vUv.y); float a = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y)) * franja * fuerza; gl_FragColor = vec4(c * a, a); }',
  });
  const auroras = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1200, 140, 80, 1), auroraMat);
    m.position.set(0, 230 + i * 50, -380 - i * 60);
    m.rotation.y = (i - 1) * 0.5;
    m.renderOrder = -5;
    grupo.add(m);
    auroras.push(m);
  }
  let noche = 0;
  return {
    grupo,
    colores(arriba, horizonte, a) {
      uni.arriba.value.copy(arriba);
      uni.horizonte.value.copy(horizonte);
      noche = Math.max(0, Math.min(1, a - 1.2));
      estrellas.material.opacity = noche;
      auroraUni.fuerza.value = Math.max(0, Math.min(1, (a - 1.4) * 1.4));
    },
    animar(t, cam) {
      grupo.position.set(cam.x, 0, cam.z);
      auroraUni.t.value = t;
      for (const m of auroras) m.visible = auroraUni.fuerza.value > 0.01;
    },
  };
}
