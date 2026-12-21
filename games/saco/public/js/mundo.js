// El robo del saco: el mundo. Usa la escena de La Carrera de Elidiprimio (karts, pilotos, cámara y
// calidad automática) y le arma una ciudad navideña de noche, cerrada y angosta, en tres actos:
//   I.   Main Street: la calle principal, el taller de Papá Noel y el mercado con el árbol gigante;
//   II.  Frozen Square: la zona de los gigantes de hielo y la pista de patinaje;
//   III. Castle Hill: la subida al castillo de Navidad, con la aurora en el cielo.
// Las casas, las luces y los muñecos están en ciudad.js. El cielo, la niebla y la luz cambian de a
// poco según el acto en el que va la cámara.
import * as THREE from '/comun/vendor/three.module.min.js';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { lucesNavidad } from '/comun/ambiente-navidad.js';
import { Escena } from '/picada/js/escena.js';
import { BANQUINA } from '/picada/js/pista.js';
import { NOMBRES_ATAJO } from './ruta.js';
import { crearGigantes, puntoGigante, sGranGigante } from './peligros.js';
import { armarCiudad, castilloNavidad } from './ciudad.js';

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
    lineas.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lineas.length - 1) / 2) * tam * 0.95 + 3, W - 46));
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
  { arriba: '#261266', horizonte: '#ed85be', niebla: '#8763b1', luz: '#ffd9a0', hemi: '#d2e7ff', suelo: '#3a3040', sol: 0.9, cerca: 60, lejos: 230 },
  { arriba: '#0a1630', horizonte: '#3a5a8a', niebla: '#24375a', luz: '#bcd8ff', hemi: '#bceaff', suelo: '#2a3550', sol: 0.8, cerca: 50, lejos: 210 },
  { arriba: '#060b22', horizonte: '#4a2f6a', niebla: '#2a2548', luz: '#ffc8e8', hemi: '#dec8ff', suelo: '#2d2a50', sol: 0.85, cerca: 55, lejos: 260 },
];

export class EscenaSaco extends Escena {
  construirMundo(rec, { nieve = 'alta', niebla = 1, es = false } = {}) {
    const { ruta, atajos, actos } = rec;
    const caminos = [ruta, ...atajos.map((a) => a.c)];
    this.pista = ruta; // moverKart usa la pista para el peralte (acá todo es plano)
    this.rec = rec;
    this.factorNiebla = niebla;
    const mundo = (this.mundo = new THREE.Group());
    this.scene.add(mundo);
    const azar = rng(11);
    this.animables = [];

    this.camara.far = 295;
    this.camara.near = .2;
    this.camara.updateProjectionMatrix();
    this.scene.fog = new THREE.Fog('#8763b1', 60, 230);
    this.sol.position.set(-120, 160, 80);
    this.cielo = crearCielo();
    this.scene.add(this.cielo.grupo);
    this.ponerAmbiente(0, 1);

    // ------------------------------------------------------------ suelo de nieve (de noche, azulado)
    const nieveTex = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#dfe7f4'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${azar() < 0.5 ? '170,185,215' : '255,255,255'},${0.2 + azar() * 0.4})`; g.fillRect(azar() * W, azar() * H, 2 + azar() * 4, 2 + azar() * 3); }
    });
    nieveTex.wrapS = nieveTex.wrapT = THREE.RepeatWrapping;
    nieveTex.repeat.set(90, 160);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(900, 1600), new THREE.MeshLambertMaterial({ map: nieveTex }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.set(160, -0.03, 520);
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

    // ------------------------------------------------------------ calles de adoquines con nieve en los bordes
    const adoquines = (base, nieveBorde) => {
      const t = lienzo(256, 256, (g, W, H) => {
        g.fillStyle = '#3e3a44'; g.fillRect(0, 0, W, H);
        // adoquines redondeados en filas desfasadas
        for (let y = 0, f = 0; y < H; y += 16, f++) for (let x = (f % 2) * 8 - 8; x < W; x += 16) {
          const c = base + Math.floor(azar() * 26);
          g.fillStyle = `rgb(${c},${c - 4},${c + 10})`;
          g.beginPath(); g.roundRect(x + 1.5, y + 1.5, 13, 13, 4); g.fill();
          g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 3, y + 3, 9, 3);
        }
        // nieve pisada en manchas y huellas del trineo
        for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(235,240,255,${0.12 + azar() * 0.25})`; g.beginPath(); g.ellipse(azar() * W, azar() * H, 4 + azar() * 14, 3 + azar() * 8, azar() * 3, 0, 7); g.fill(); }
        if (nieveBorde) {
          for (const [x0, dir] of [[0, 1], [W, -1]]) {
            const gr = g.createLinearGradient(x0, 0, x0 + dir * 60, 0);
            gr.addColorStop(0, 'rgba(240,245,255,.95)'); gr.addColorStop(1, 'rgba(240,245,255,0)');
            g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + dir * 60), 0, 60, H);
          }
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      return t;
    };
    // Glaseado azul continuo, bordes de caramelo y huellas de patines.
    const pista = lienzo(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0,0,w,0);
      for (const [u,c] of [[0,'#d7f7ff'],[.13,'#aabfeb'],[.5,'#8399ce'],[.87,'#aabfeb'],[1,'#d7f7ff']]) gr.addColorStop(u,c);
      g.fillStyle = gr; g.fillRect(0,0,w,h);
      const r = rng(95);
      for(let i=0;i<160;i++){
        g.fillStyle='rgba(242,249,255,.17)';
        g.fillRect(r()*w,r()*h,1+r()*4,5+r()*64);
      }
      for(const x of [12,w-36]){
        g.fillStyle='#fff8ee';g.fillRect(x,0,24,h);
        for(let y=-64;y<h;y+=64){
          g.fillStyle='#e44864'; g.beginPath();
          g.moveTo(x,y);g.lineTo(x+24,y+14);g.lineTo(x+24,y+46);g.lineTo(x,y+32);g.fill();
        }
      }
      for(const x of [218,367,657,806]){
        g.fillStyle='#556faf55';g.fillRect(x,0,10,h);
        g.fillStyle='#ffffff66';g.fillRect(x+10,0,4,h);
      }
    });
    pista.wrapT = THREE.RepeatWrapping;
    const matCalle = new THREE.MeshLambertMaterial({ map: pista, emissive: '#34315e', emissiveIntensity: .32 });
    const matVereda = new THREE.MeshLambertMaterial({ map: adoquines(120, true), emissive: '#2a2a3a', emissiveIntensity: 0.35 });
    const matAdoquin = new THREE.MeshLambertMaterial({ map: (() => { const t = adoquines(110, false).clone(); t.needsUpdate = true; t.repeat.set(8, 8); return t; })(), emissive: '#1f1a28', emissiveIntensity: 0.4 });
    for (const [ic, c] of caminos.entries()) {
      const h = ic ? 0.006 : 0;
      mundo.add(new THREE.Mesh(cinta(c, (i) => c.w[i], (i) => -c.w[i], 0.02 + h, 5), matCalle));
      for (const lado of [-1, 1]) mundo.add(new THREE.Mesh(cinta(c, (i) => lado * c.w[i], (i) => lado * (c.w[i] + BANQUINA + 0.7), 0.012 + h, 5), matVereda));
    }

    // ------------------------------------------------------------ montoncitos de nieve contra las casas (los "muros")
    const matBanco = new THREE.MeshLambertMaterial({ color: '#f2f6ff', emissive: '#5c6f98', emissiveIntensity: 0.3, side: THREE.DoubleSide });
    for (const c of caminos) {
      for (const lado of [-1, 1]) {
        const d = (i) => lado * (c.w[i] + BANQUINA - 0.2);
        const libre = (i) => {
          const [px, pz] = izq(c, i, d(i));
          return !caminos.some((o) => { if (o === c) return false; const q = o.proyectar(px, pz); return q.s > 0.5 && q.s < o.L - 0.5 && Math.abs(q.d) < o.punto(q.s).w + BANQUINA - 0.5; });
        };
        const tramo = (i) => libre(i) && libre(i - 1);
        mundo.add(new THREE.Mesh(cinta(c, d, (i) => d(i) + lado * 0.5, 0.012, 10, tramo, 0.5), matBanco));
        mundo.add(new THREE.Mesh(cinta(c, (i) => d(i) + lado * 0.5, (i) => d(i) + lado * 1.1, 0.5, 10, tramo, 0.4), matBanco));
      }
    }

    // ------------------------------------------------------------ lugares que la ciudad tiene que dejar libres
    const huecos = [];
    for (const g of crearGigantes(rec)) { const p = puntoGigante(rec, g); huecos.push([p.x, p.z, 8]); }
    {
      const sG = sGranGigante(rec), w = ruta.punto(sG).w;
      for (const lado of [-1, 1]) for (const ds of [-8, 0, 8]) { const p = ruta.punto(sG + ds, lado * (w + 9)); huecos.push([p.x, p.z, 8]); }
    }
    const pBox = ruta.punto(26, ruta.punto(26).w + BANQUINA + 8);
    huecos.push([pBox.x, pBox.z, 13]);
    const pm = ruta.punto(rec.sMeta);
    const adelante = (d) => [pm.x + pm.tx * d, pm.z + pm.tz * d];
    { const [x, z] = adelante(14); huecos.push([x, z, 46]); }
    // la entrada (detrás de la largada): un edificio cierra la calle
    const p0 = ruta.punto(0);
    huecos.push([p0.x - p0.tx * 8, p0.z - p0.tz * 8, 9]);
    // muñecos de nieve gigantes: se asoman entre las casas en las esquinas
    const munecos = [];
    const asomar = (c, s, lado, e) => {
      const p = c.punto(s, lado * (c.punto(s).w + BANQUINA + 7.5));
      if (adentro(p.x, p.z, 4)) return;
      huecos.push([p.x, p.z, 6.5 * e]);
      const q = c.punto(s + 6, 0); // mira a la calle, un poco hacia los que vienen
      munecos.push([p.x, p.z, e, Math.atan2(q.x - p.x, q.z - p.z)]);
    };
    asomar(ruta, 150, -1, 1.35);
    asomar(ruta, atajos[0].sA - 40, 1, 1.0);
    asomar(ruta, actos[1] - 70, -1, 1.45);
    asomar(atajos[0].c, atajos[0].c.L * 0.5, -1, 0.95);
    asomar(ruta, actos[1] + 85, -1, 1.2);
    asomar(atajos[1].c, atajos[1].c.L * 0.45, 1, 1.0);
    asomar(ruta, actos[2] - 70, 1, 1.15);
    asomar(ruta, actos[2] + 95, 1, 1.5);
    asomar(ruta, rec.sMeta - 150, -1, 1.2);
    // las plazas adentro de las vueltas: el mercado con el árbol gigante y la pista de patinaje
    const plazasDeco = [[205, 222, 20, 'arbol'], [333, 556, 13, 'pista']];
    const plazas = plazasDeco.map(([x, z, r]) => [x, z, r]);
    for (const [x, z, r] of plazasDeco) {
      // muñecos alrededor de la plaza (mirando a la calle)
      munecos.push([x + r * 0.95, z - r * 0.4, 0.75, Math.atan2(-0.95, 0.4)], [x - r * 0.9, z + r * 0.5, 0.7, Math.atan2(0.9, -0.5)]);
    }
    // bastones de caramelo a los dos lados de los arcos
    const bastones = [];
    const sArcos = [48, actos[1] + 8, actos[2] + 8];
    for (const s of sArcos) for (const lado of [-1, 1]) for (const ds of [-2.5, 2.5]) {
      const p = ruta.punto(s + ds, lado * (ruta.punto(s).w + BANQUINA + 0.2));
      bastones.push([p.x, p.z, p.rumbo + (lado > 0 ? 0 : Math.PI), 0.85]);
    }

    const ciudad = armarCiudad({ mundo, rec, azar, adentro, BANQUINA, huecos, plazas, plazasDeco, matAdoquin, munecos, bastones });
    this.animables.push(...ciudad.animables);

    // ------------------------------------------------------------ largada: el taller de Papá Noel
    const madera = new THREE.MeshLambertMaterial({ color: '#7a4a2c' });
    {
      const pB = ruta.punto(26);
      const boxes = new THREE.Group();
      const pared = new THREE.MeshLambertMaterial({ color: '#b8323a', emissive: '#3a0a10', emissiveIntensity: 0.35 });
      const techo = new THREE.MeshLambertMaterial({ color: '#f7fbff', emissive: '#6a7aa8', emissiveIntensity: 0.35 });
      const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(22, 7, 12), pared);
      cuerpo.position.set(0, 3.5, 0);
      const tejado = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 9, 4, 4, 1).rotateY(Math.PI / 4).scale(1.75, 1, 1), techo);
      tejado.position.set(0, 9, 0);
      const puerta = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2), new THREE.MeshBasicMaterial({ map: lienzo(1024,384, (g,w,h) => {
        // Vidrieras del taller detrás de la escena del robo.
        const luz = g.createLinearGradient(0,0,0,h);
        luz.addColorStop(0, '#f28e45');
        luz.addColorStop(1, '#fff0b2');
        g.fillStyle = luz;
        g.fillRect(0,0,w,h);
        for (let i = 0; i < 8; i++) {
          const x = i * 128;
          g.fillStyle = '#644055';
          g.fillRect(x,0,10,h);
          g.fillRect(x,h-44,128,44);
          g.fillRect(x,108,128,9);
          for (let j = 0; j < 3; j++) {
            const alto = [52,84,39][(i+j)%3];
            g.fillStyle = ['#b1253f','#156056','#42519d'][(i+j)%3];
            g.fillRect(x+14+j*37,h-alto-44,36,alto);
            g.fillStyle = '#ffd47d';
            g.fillRect(x+28+j*37,h-alto-44,8,alto);
          }
          g.fillStyle = '#fff9d1';
          g.beginPath();
          for (let a = 0; a < 10; a++) {
            const r = a%2 ? 13 : 33;
            g.lineTo(x+69+r*Math.sin(a*Math.PI/5),162-r*Math.cos(a*Math.PI/5));
          }
          g.fill();
        }
        g.strokeStyle = '#286047';
        g.lineWidth = 20;
        for (let i=0;i<4;i++) {
          g.beginPath();g.arc(128+i*256,-74,154,.56,Math.PI-.56);g.stroke();
        }
      }) }));
      puerta.position.set(0, 2.6, 6.02);
      const letrero = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.6), new THREE.MeshBasicMaterial({ map: cartel(es ? "TALLER DE PAPÁ NOEL" : "SANTA'S WORKSHOP", { tam: 70, ancho: 1024 }) }));
      letrero.position.set(0, 6.4, 6.05);
      const resplandor = brillo('#ffb060', 7);
      resplandor.position.set(0, 2.6, 7);
      boxes.add(cuerpo, tejado, puerta, letrero, resplandor);
      for (let i = 0; i < 12; i++) {
        const r = crearRegalo(i, 0.7 + azar() * 0.5);
        r.position.set((i < 6 ? -8 : 6) + (i % 3) * 1.1 + azar() * 0.3, 0.4 + Math.floor((i % 6) / 3) * 0.75, 7.6 + azar() * 0.6);
        r.rotation.y = azar();
        boxes.add(r);
      }
      lucesNavidad(THREE, boxes, [-11, 7.2, 6.3], [11, 7.2, 6.3], { cantidad: 30, caida: 0.5, talla: 0.14 });
      boxes.position.set(pBox.x, 0, pBox.z);
      boxes.rotation.y = pB.rumbo + Math.PI / 2;
      mundo.add(boxes);
      this.lugarBoxes = { x: pBox.x, z: pBox.z, rumbo: pB.rumbo };
    }
    // el fondo de la largada: un edificio con un reloj cierra la calle por detrás
    {
      const g = new THREE.Group();
      const pared = new THREE.MeshLambertMaterial({ color: '#8a5a4a', emissive: '#2a1410', emissiveIntensity: 0.4 });
      const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 8), pared);
      cuerpo.position.y = 7;
      const torre = new THREE.Mesh(new THREE.BoxGeometry(6, 24, 6), pared);
      torre.position.set(0, 12, -1);
      const punta = new THREE.Mesh(new THREE.ConeGeometry(4.6, 8, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: '#2f5a8e', emissive: '#0f1f3a', emissiveIntensity: 0.4 }));
      punta.position.set(0, 28, -1);
      const reloj = new THREE.Mesh(new THREE.CircleGeometry(2, 24), new THREE.MeshBasicMaterial({ color: '#ffe6a8', toneMapped: false }));
      reloj.position.set(0, 18, 2.05);
      const halo = brillo('#ffd27a', 7);
      halo.position.set(0, 18, 2.6);
      g.add(cuerpo, torre, punta, reloj, halo);
      for (let f = 0; f < 3; f++) for (let c = -2; c <= 2; c++) {
        if (c === 0) continue;
        const v = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2), new THREE.MeshBasicMaterial({ color: (f + c) % 3 ? '#ffcf7a' : '#3a2a40' }));
        v.position.set(c * 4.4, 3 + f * 3.8, 4.02);
        g.add(v);
      }
      lucesNavidad(THREE, g, [-12, 14.2, 4.2], [12, 14.2, 4.2], { cantidad: 34, caida: 0.6, talla: 0.15 });
      g.position.set(p0.x - p0.tx * 10, 0, p0.z - p0.tz * 10);
      g.rotation.y = Math.atan2(p0.tx, p0.tz);
      mundo.add(g);
    }

    // ------------------------------------------------------------ arcos sobre la calle
    const arco = (s, texto, colorFondo) => {
      const p = ruta.punto(s);
      const g = new THREE.Group();
      const oscuro = new THREE.MeshLambertMaterial({ color: '#2b1d16', emissive: '#120a06', emissiveIntensity: 0.4 });
      const pino = new THREE.MeshLambertMaterial({ color: '#1f5a35', emissive: '#0b2a18', emissiveIntensity: 0.5 });
      const ancho = p.w + BANQUINA + 0.4;
      for (const lado of [-1, 1]) {
        const pilar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7, 0.9), oscuro);
        pilar.position.set(lado * ancho, 3.5, 0);
        g.add(pilar);
      }
      const tex = cartel(texto, { fondo: colorFondo, ancho: 1024, alto: 150, tam: 78 });
      const viga = new THREE.Mesh(new THREE.BoxGeometry((ancho + 0.6) * 2, 2.1, 0.5), [oscuro, oscuro, oscuro, oscuro, new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]);
      viga.position.y = 7.3;
      // guirnalda de pino arriba con una corona en el medio
      const ramas = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, (ancho + 0.6) * 2, 8).rotateZ(Math.PI / 2), pino);
      ramas.position.y = 8.55;
      const corona = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.38, 8, 18), pino);
      corona.position.y = 9.9;
      const mono = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.2), new THREE.MeshLambertMaterial({ color: '#c41e2e', emissive: '#4a0810', emissiveIntensity: 0.5 }));
      mono.position.set(0, 8.9, 0.4);
      g.add(viga, ramas, corona, mono);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rumbo;
      mundo.add(g);
      lucesNavidad(THREE, mundo, [p.x + p.tz * -(ancho + 0.5), 8.6, p.z - p.tx * -(ancho + 0.5)], [p.x + p.tz * (ancho + 0.5), 8.6, p.z - p.tx * (ancho + 0.5)], { cantidad: 26, caida: 0.6, talla: 0.13 });
    };
    arco(sArcos[0], es ? 'EL ROBO DEL SACO' : 'THE SACK HEIST', '#1f5a3c');
    arco(sArcos[1], es ? 'II · PLAZA HELADA' : 'II · FROZEN SQUARE', '#1d4f7a');
    arco(sArcos[2], es ? 'III · COLINA DEL CASTILLO' : 'III · CASTLE HILL', '#5a1d3c');

    // carteles de las bifurcaciones: el atajo para un lado, los regalos para el otro
    const flecha = (s, d, texto, fondo, giro) => {
      const p = ruta.punto(s, d);
      const g = new THREE.Group();
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 6), madera);
      palo.position.y = 1.3;
      const tabla = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.6), new THREE.MeshBasicMaterial({ map: cartel(texto, { fondo, tam: 46 }) }));
      tabla.position.y = 3.3;
      tabla.rotation.y = giro;
      const luz = brillo('#ffd27a', 2.4);
      luz.position.y = 4.4;
      g.add(palo, tabla, luz);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rumbo;
      mundo.add(g);
    };
    for (const [j, a] of atajos.entries()) {
      const pa = a.c.punto(40), q = ruta.proyectar(pa.x, pa.z);
      const ladoAtajo = Math.sign(q.d) || 1;
      const s = a.sA - 28, w = ruta.punto(s).w + BANQUINA - 0.6;
      const nombre = `${NOMBRES_ATAJO[j].toUpperCase()} · ${es ? 'ATAJO' : 'SHORTCUT'}`;
      flecha(s, ladoAtajo * w, ladoAtajo > 0 ? `← ${nombre}` : `${nombre} →`, '#1d5577', ladoAtajo * 0.25);
      const regalos = es ? 'MÁS REGALOS' : 'MORE GIFTS';
      flecha(s, -ladoAtajo * w, ladoAtajo > 0 ? regalos + ' →' : '← ' + regalos, '#7a1f2b', -ladoAtajo * 0.25);
    }

    // ------------------------------------------------------------ el castillo de Navidad: la meta.
    // Si Elidiprimio entra por el portón con el saco, se escapó.
    {
      const castillo = castilloNavidad(azar);
      castillo.grupo.position.set(pm.x, 0, pm.z);
      castillo.grupo.rotation.y = pm.rumbo;
      mundo.add(castillo.grupo);
      this.animables.push(castillo.animar);
      const letrero = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.4), new THREE.MeshBasicMaterial({ map: cartel(es ? "CASTILLO DE NAVIDAD" : "SANTA'S CASTLE", { fondo: '#7a1f2b', borde: '#ffd36e', ancho: 1024, tam: 82 }) }));
      letrero.position.set(0, 13.4, -1.4);
      castillo.grupo.add(letrero);
      this.palacio = { grupo: castillo.grupo, hojas: castillo.hojas, cerrar: 0 };
      this.lugarMeta = { x: pm.x, z: pm.z, rumbo: pm.rumbo };
    }

    // ------------------------------------------------------------ pinos nevados en los terrenos de atrás (se ven entre los techos)
    {
      const lugares = [];
      for (let i = 0; i < 900 && lugares.length < 420; i++) {
        const x = -140 + azar() * 600, z = -110 + azar() * 1260;
        if (adentro(x, z, 26)) continue;
        if (plazas.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + 6)) continue;
        if (huecos.some(([hx, hz, hr]) => hr > 20 && Math.hypot(hx - x, hz - z) < hr)) continue;
        lugares.push([x, z, 1.6 + azar() * 1.8]);
      }
      const geo = mergeGeometries([0, 1, 2].map((k) => new THREE.ConeGeometry(1.3 - k * 0.32, 1.6, 7).translate(0, 1.4 + k * 0.95, 0)));
      const malla = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#2a5a48', emissive: '#0c2018', emissiveIntensity: 0.4, flatShading: true }), lugares.length);
      const tapa = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 0.9, 7).translate(0, 3.65, 0), new THREE.MeshLambertMaterial({ color: '#f2f6ff', emissive: '#4a5a80', emissiveIntensity: 0.35, flatShading: true }), lugares.length);
      const o = new THREE.Object3D();
      lugares.forEach(([x, z, e], i) => { o.position.set(x, 0, z); o.scale.setScalar(e); o.rotation.y = i; o.updateMatrix(); malla.setMatrixAt(i, o.matrix); tapa.setMatrixAt(i, o.matrix); });
      mundo.add(malla, tapa);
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
    this.barrios = mundo.children.filter(o => o.userData.limite);
    this.lejanos = mundo.children.filter(o => o.isGroup && !o.userData.limite && o.position.lengthSq() > 1);
    // Luz de relleno sobre el piloto y las astas, sin sombras dinámicas.
    this.rebote = new THREE.PointLight('#ffe9cd', 46, 14, 2);
    this.scene.add(this.rebote);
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
    this.hemi.intensity = 1.82 - a * 0.06;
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
    if (this.estrellasMalla?.count === lista.length) { this.estrellasLista = lista; return; }
    if (this.estrellasMalla) { this.scene.remove(this.estrellasMalla); this.estrellasMalla.dispose(); }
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
    // Reciclar los mismos grupos al reintentar. El mapa siempre tiene los mismos montones.
    const anteriores = [...this.montones.values()];
    this.montones.clear();
    for (const mo of lista) {
      const p = this.rec.punto(mo.s, mo.d);
      const m = anteriores.pop();
      if (m) {
        m.g.visible = true;
        m.g.userData.recogido = false;
        m.g.position.set(p.x, 0, p.z);
        this.montones.set(mo.id, m);
        continue;
      }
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
    for (const m of anteriores) this.scene.remove(m.g);
  }
  tomarMonton(id) { const m = this.montones.get(id); if (m) { m.g.visible = false; m.g.userData.recogido = true; } }

  // ---------------------------------------------------------------- regalos (y trampas) sueltos
  ponerRegalo(g) {
    if (this.regalos.has(g.id)) return;
    const m = crearRegalo(g.trampa ? 'trampa' : g.color % 4, 1.14);
    const halo = new THREE.Mesh((this._halo ??= new THREE.RingGeometry(0.9, 1.25, 24)), g.trampa ? (this._haloT ??= new THREE.MeshBasicMaterial({ color: '#b04aff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })) : (this._haloMat ??= new THREE.MeshBasicMaterial({ color: '#ffe07a', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })));
    halo.rotation.x = -Math.PI / 2;
    const g3 = new THREE.Group();
    g3.add(m, halo);
    if (g.trampa) {
      // La señal violeta se reconoce incluso sin distinguir el color del papel.
      const ojo = new THREE.Sprite((this.trampaIcono ??= new THREE.SpriteMaterial({
        map: lienzo(128,128,(ctx) => {
          ctx.fillStyle = '#8415d1';ctx.beginPath();ctx.arc(64,64,62,0,Math.PI*2);ctx.fill();
          ctx.fillStyle = '#fff';ctx.font = 'bold 104px sans-serif';ctx.textAlign = 'center';ctx.fillText('!',64,102);
        }),depthWrite: false,
      })));
      ojo.scale.setScalar(.92);
      ojo.position.y = 2;
      g3.add(ojo);
    }
    this.scene.add(g3);
    this.regalos.set(g.id, { g: g3, caja: m, halo, giro: Math.random() * 6 });
  }
  moverRegalo(g, pos, t) {
    const r = this.regalos.get(g.id);
    if (!r) return;
    r.g.position.set(pos.x, 0, pos.z);
    r.caja.position.y = 0.7 + pos.y + (g.suelo ? Math.sin(t * 3 + g.id) * 0.12 : 0);
    r.caja.rotation.set(g.suelo ? (g.trampa ? Math.sin(t * 20) * 0.08 : 0) : t * 7, r.giro + t * 1.5, g.suelo ? 0 : t * 5);
    r.halo.visible = g.suelo;
    r.halo.scale.setScalar(1 + .1 * Math.sin(t * 4 + g.id));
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
    // La esfera de nieve es compartida. La roca, el carbón y sus sombras son únicos.
    if (m.isGroup) m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    if (m.sombra) { m.sombra.geometry.dispose(); m.sombra.material.dispose(); }
    this.cosasSueltas.delete(id);
  }
  limpiarSueltas() {
    for (const id of [...this.regalos.keys()]) this.quitarRegalo(id);
    for (const id of [...this.cosasSueltas.keys()]) this.quitarCosa(id);
  }

  ajustarCalidad() {
    // Evitar redimensionar dos veces el canvas cuando ya llegó al mínimo.
    if (this.calidad !== 'auto') return;
    const ahora = performance.now();
    this.fps.cuadros++;
    const ms = ahora - this.fps.desde;
    if (ms < 2500) return;
    const fps = this.fps.cuadros * 1000 / ms;
    this.fps = { cuadros: 0, desde: ahora, ultimo: fps };
    const paso = fps < 28 ? -.2 : fps < 42 ? -.1 : fps > 57 ? .08 : 0;
    const res = Math.max(.8, Math.min(this.maxRes, this.res + paso));
    if (res === this.res) return;
    this.res = res;
    this.renderer.setPixelRatio(res);
    this.redimensionar();
  }

  render(dt) {
    const ojo = this.camara.position;
    this.rebote.position.copy(ojo).y += 2;
    for (const zona of this.barrios) zona.visible = zona.userData.limite.distanceToPoint(ojo) < this.scene.fog.far;
    for (const o of this.lejanos) o.visible = o.position.distanceTo(ojo) < this.scene.fog.far + 45;
    for (const {g} of this.montones.values()) {
      g.visible = !g.userData.recogido && g.position.distanceToSquared(ojo) < 145 * 145;
    }
    if (this.copos?.visible) {
      const p = this.copos.geometry.attributes.position, a = p.array;
      const v = this.velNieve || 1;
      for (let i = 0; i < a.length; i += 3) {
        a[i + 1] -= dt * (2.2 + (i % 7) * 0.25) * v;
        a[i] += (Math.sin(this.reloj + i) * 0.4 + (v > 1 ? 4 : 0)) * dt;
        if (a[i + 1] < 0) a[i + 1] += 40;
        // Reciclar los copos individualmente para evitar saltos de la nube.
        a[i] -= Math.round((a[i]-ojo.x)/90)*90;
        a[i+2] -= Math.round((a[i+2]-ojo.z)/90)*90;
      }
      p.needsUpdate = true;
      this.copos.position.set(0, -10, 0);
      this.copos.frustumCulled = false;
    }
    for (const f of this.animables) f(this.reloj, this.camara.position);
    this.cielo?.animar(this.reloj, this.camara.position);
    super.render(dt);
  }
}

// El cielo: una cúpula con degradé, estrellas que aparecen de noche y la aurora (cintas que ondulan).
function crearCielo() {
  const grupo = new THREE.Group();
  const uni = { arriba: { value: new THREE.Color('#6f9fd6') }, horizonte: { value: new THREE.Color('#f2c7b0') } };
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(270, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 arriba; uniform vec3 horizonte; varying vec3 vP; void main(){ float h = clamp(vP.y * 1.6, 0.0, 1.0); gl_FragColor = vec4(mix(horizonte, arriba, pow(h, 0.7)), 1.0);\n#include <colorspace_fragment>\n}',
  }));
  cupula.renderOrder = -10;
  grupo.add(cupula);
  // estrellas del cielo
  const n = 900, pos = new Float32Array(n * 3), r = rng(5);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, y = 0.15 + r() * 0.85, rr = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * rr * 255, y * 255, Math.sin(a) * rr * 255], i * 3);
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(470, 82, 60, 1), auroraMat);
    m.position.set(0, 62 + i * 9, -164).applyAxisAngle(new THREE.Vector3(0,1,0), i * 2.094);
    m.rotation.y = i * 2.094;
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
      noche = 0.55 + 0.45 * Math.max(0, Math.min(1, a - 1.2)); // siempre de noche
      estrellas.material.opacity = noche;
      auroraUni.fuerza.value = Math.max(.66, Math.min(1, (a - 1.4) * 1.4));
    },
    animar(t, cam) {
      grupo.position.set(cam.x, 0, cam.z);
      auroraUni.t.value = t;
      for (const m of auroras) m.visible = auroraUni.fuerza.value > 0.01;
    },
  };
}
