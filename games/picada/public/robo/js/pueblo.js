// El robo del saco: el pueblo nevado. Usa la escena de La Carrera de Elidiprimio (karts, pilotos, cámara y
// calidad automática) y le cambia el mundo: calles con nieve, la laguna congelada del atajo, casas, luces,
// los boxes de donde sale todo y el túnel por donde se quiere escapar Elidiprimio.
// El trineo y los renos van aparte (ver adornos.js): la persecución no depende de ellos.
import * as THREE from '/comun/vendor/three.module.min.js';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { pinosNavidad, lucesNavidad } from '/comun/ambiente-navidad.js';
import { Escena } from '../../js/escena.js';
import { BANQUINA } from '../../js/pista.js';

const rng = (semilla) => () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);
export const COLORES_REGALO = [['#d8343f', '#f4d27a'], ['#2f7d54', '#f4f1ea'], ['#2f5fb0', '#f4d27a'], ['#f2c94c', '#c0392b'], ['#9b51e0', '#f4f1ea']];

function lienzo(w, h, dibujar) {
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

// El saco de Papá Noel: rojo, atado arriba con soga dorada, con regalos asomando.
export function crearSaco(escala = 1) {
  const g = new THREE.Group();
  const tela = new THREE.MeshLambertMaterial({ color: '#b3202c' });
  const perfil = [[0, 0], [0.42, 0.04], [0.6, 0.3], [0.62, 0.62], [0.5, 0.9], [0.24, 1.08], [0.12, 1.16], [0.16, 1.3], [0, 1.32]].map(([x, y]) => new THREE.Vector2(x, y));
  const bolsa = new THREE.Mesh(new THREE.LatheGeometry(perfil, 14), tela);
  g.add(bolsa);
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
    const [papel, cinta] = COLORES_REGALO[c % COLORES_REGALO.length];
    matsRegalo.set(c, [new THREE.MeshLambertMaterial({ color: papel, emissive: papel, emissiveIntensity: 0.18 }), new THREE.MeshLambertMaterial({ color: cinta, emissive: cinta, emissiveIntensity: 0.25 })]);
  }
  return matsRegalo.get(c);
}
// Un regalo (caja con cinta y moño). tam: lado de la caja en metros.
export function crearRegalo(color = 0, tam = 0.85) {
  const [papel, cinta] = matRegalo(color);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geoCaja, papel), new THREE.Mesh(geoCinta, cinta), new THREE.Mesh(geoMono, cinta));
  g.scale.setScalar(tam);
  return g;
}

export class EscenaPueblo extends Escena {
  construirPueblo(rec) {
    const { ruta, atajo } = rec;
    this.pista = ruta; // moverKart usa la pista para el peralte (acá todo es plano)
    this.rec = rec;
    const mundo = (this.mundo = new THREE.Group());
    this.scene.add(mundo);
    const azar = rng(11);

    // cielo de atardecer de invierno
    this.scene.background = new THREE.Color('#a9c1dc');
    this.scene.fog = new THREE.Fog('#c7d6e8', 90, 380);
    this.camara.far = 460;
    this.camara.updateProjectionMatrix();
    this.hemi.color.set('#eef5ff'); this.hemi.groundColor.set('#8ea3bd'); this.hemi.intensity = 1.35;
    this.sol.color.set('#ffe2b8'); this.sol.intensity = 1.25; this.sol.position.set(-160, 120, 60);

    // nieve
    const nieve = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#eef3f8'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${azar() < 0.5 ? '190,205,225' : '255,255,255'},${0.2 + azar() * 0.4})`; g.fillRect(azar() * W, azar() * H, 2 + azar() * 4, 2 + azar() * 3); }
    });
    nieve.wrapS = nieve.wrapT = THREE.RepeatWrapping;
    nieve.repeat.set(110, 110);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), new THREE.MeshLambertMaterial({ map: nieve }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.set(100, -0.03, 260);
    mundo.add(suelo);

    // ¿este punto cae adentro de algún camino (con su banquina)?
    const adentro = (px, pz, margen = 0, sin = null) => [ruta, atajo].some((c) => {
      if (c === sin) return false;
      const q = c.proyectar(px, pz);
      const p = c.punto(q.s);
      const fuera = q.s <= 0.01 || q.s >= c.L - 0.01; // pasado de las puntas no cuenta
      return !fuera && Math.abs(q.d) < p.w + BANQUINA + margen;
    });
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

    // calle: nieve pisada con huellas de ruedas
    const calle = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#9aa6b6'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 2200; i++) { const c = 140 + azar() * 70; g.fillStyle = `rgba(${c},${c + 6},${c + 16},.45)`; g.fillRect(azar() * W, azar() * H, 2, 2); }
      g.fillStyle = 'rgba(110,120,136,.55)';
      for (const x0 of [W * 0.3, W * 0.36, W * 0.64, W * 0.7]) g.fillRect(x0, 0, 8, H);
      g.fillStyle = '#f4f7fb'; g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H);
    });
    calle.wrapS = calle.wrapT = THREE.RepeatWrapping;
    const matCalle = new THREE.MeshLambertMaterial({ map: calle });
    mundo.add(new THREE.Mesh(cinta(ruta, (i) => ruta.w[i], (i) => -ruta.w[i], 0.02, 14), matCalle));

    // el atajo: un sendero sobre la laguna congelada (hielo celeste con rayas)
    const hielo = lienzo(256, 256, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#bfe4f4'); gr.addColorStop(1, '#8fc6e4');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) { g.beginPath(); const x0 = azar() * W, y0 = azar() * H; g.moveTo(x0, y0); g.lineTo(x0 + (azar() - 0.5) * 90, y0 + (azar() - 0.5) * 90); g.stroke(); }
    });
    hielo.wrapS = hielo.wrapT = THREE.RepeatWrapping;
    const medio = atajo.punto(atajo.L / 2);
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
    mundo.add(new THREE.Mesh(cinta(atajo, (i) => atajo.w[i], (i) => -atajo.w[i], 0.03, 8, (i) => i > 12 && i < atajo.cant - 12), new THREE.MeshLambertMaterial({ map: sendero, emissive: '#3d6f8f', emissiveIntensity: 0.2 })));

    // banquinas de nieve (los "muros"): se cortan donde se juntan los dos caminos
    const matBanco = new THREE.MeshLambertMaterial({ color: '#f7fbff', emissive: '#7d93ad', emissiveIntensity: 0.18, side: THREE.DoubleSide });
    for (const c of [ruta, atajo]) {
      const otro = c === ruta ? atajo : ruta;
      for (const lado of [-1, 1]) {
        const d = (i) => lado * (c.w[i] + BANQUINA - 0.2);
        const libre = (i) => { const [px, pz] = izq(c, i, d(i)); return !adentro(px, pz, -0.5, c) || !(() => { const q = otro.proyectar(px, pz); return q.s > 0.5 && q.s < otro.L - 0.5; })(); };
        const tramo = (i) => libre(i) && libre(i - 1);
        // dos caras: la que mira a la calle y la de arriba (un lomo redondeado)
        mundo.add(new THREE.Mesh(cinta(c, d, (i) => d(i) + lado * 1.4, 0, 10, tramo, 1.0), matBanco));
        mundo.add(new THREE.Mesh(cinta(c, (i) => d(i) + lado * 1.4, (i) => d(i) + lado * 3.2, 1.0, 10, tramo, 0), matBanco));
      }
    }

    // largada: los boxes (el taller de Papá Noel) a la izquierda de la calle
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
    // pila de regalos en la puerta del taller
    for (let i = 0; i < 9; i++) {
      const r = crearRegalo(i, 0.7 + azar() * 0.5);
      r.position.set(-8 + (i % 3) * 1.1 + azar() * 0.3, 0.4 + Math.floor(i / 3) * 0.75, 7.6 + azar() * 0.6);
      r.rotation.y = azar();
      boxes.add(r);
    }
    const ladoBoxes = ruta.punto(26, ruta.punto(26).w + BANQUINA + 8);
    boxes.position.set(ladoBoxes.x, 0, ladoBoxes.z);
    boxes.rotation.y = p0.rumbo - Math.PI / 2;
    mundo.add(boxes);
    this.lugarBoxes = { x: ladoBoxes.x, z: ladoBoxes.z, rumbo: p0.rumbo };

    // arco de largada con guirnalda
    const arco = (s, texto, colorFondo) => {
      const p = ruta.punto(s);
      const g = new THREE.Group();
      const oscuro = new THREE.MeshLambertMaterial({ color: '#2b1d16' });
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

    // la bifurcación: dos carteles bien visibles
    const flecha = (s, d, texto, fondo, giro) => {
      const p = ruta.punto(s, d);
      const g = new THREE.Group();
      const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 6), madera);
      palo.position.y = 1.7;
      const tabla = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.6), new THREE.MeshBasicMaterial({ map: cartel(texto, { fondo, tam: 46 }), side: THREE.DoubleSide }));
      tabla.position.y = 3.3;
      tabla.rotation.y = giro;
      g.add(palo, tabla);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = p.rumbo + Math.PI;
      mundo.add(g);
    };
    flecha(rec.sA - 30, ruta.punto(rec.sA - 30).w + 2.2, '← RUTA LARGA · REGALOS', '#7a1f2b', 0.25);
    flecha(rec.sA - 30, -(ruta.punto(rec.sA - 30).w + 2.2), 'ATAJO · LAGUNA →', '#1d5577', -0.25);

    // casas del pueblo: cuerpo, techo a dos aguas con nieve, ventanas prendidas y chimenea
    const paredes = ['#c9473f', '#2f6b4f', '#d9a441', '#6b4a8c', '#3b6ea8', '#e8dcc4'].map((c) => new THREE.MeshLambertMaterial({ color: c }));
    const vidrio = new THREE.MeshBasicMaterial({ color: '#ffd36e' });
    // techo a dos aguas: un prisma triangular de 1×1×1 (base abajo, cumbrera arriba, a lo largo de z)
    const triangulo = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
    const geoTecho = new THREE.ExtrudeGeometry(triangulo, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    const casa = (x, z, rumbo, k) => {
      const g = new THREE.Group();
      const an = 7 + azar() * 4, fo = 6 + azar() * 3, al = 4 + azar() * 2.5;
      const c = new THREE.Mesh(geoCaja, paredes[k % paredes.length]);
      c.scale.set(an, al, fo);
      c.position.y = al / 2;
      const t = new THREE.Mesh(geoTecho, techo);
      t.scale.set(an * 1.14, 2.4 + an * 0.18, fo * 1.12);
      t.position.y = al;
      for (const vx of [-an / 4, an / 4]) {
        const v = new THREE.Mesh(geoCaja, vidrio);
        v.scale.set(1.1, 1.2, 0.1);
        v.position.set(vx, al * 0.55, fo / 2 + 0.03);
        g.add(v);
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
    for (const c of [ruta, atajo]) {
      const cada = c === ruta ? 19 : 26;
      for (let s = 30; s < c.L - 10; s += cada) {
        const p = c.punto(s);
        for (const lado of [-1, 1]) {
          const dist = p.w + BANQUINA + 7 + azar() * 6;
          const q = c.punto(s, lado * dist);
          if (adentro(q.x, q.z, 7)) continue;
          const enLaguna = Math.hypot((q.x - laguna.position.x) / 74, (q.z - laguna.position.z) / 136) < 1;
          if (c === ruta && !enLaguna && azar() < 0.62 && s < rec.sMeta - 30) casa(q.x, q.z, p.rumbo + (lado > 0 ? Math.PI / 2 : -Math.PI / 2), k++);
          else {
            const r = c.punto(s + cada / 2, lado * (p.w + BANQUINA + 3.5 + azar() * 3));
            if (!adentro(r.x, r.z, 1)) pinos.push([r.x, 0, r.z, 1.4 + azar() * 0.6]);
          }
        }
      }
    }
    // bosque alrededor
    for (let i = 0; i < 160; i++) {
      const x = -200 + azar() * 600, z = -120 + azar() * 760;
      if (!adentro(x, z, 14)) pinos.push([x, 0, z, 2 + azar() * 2.2]);
    }
    pinosNavidad(THREE, mundo, pinos);
    // guirnaldas cruzando la calle del pueblo
    for (let s = 90; s < rec.sMeta - 20; s += 60) {
      const p = ruta.punto(s);
      const a = ruta.punto(s, p.w + 3.2), b = ruta.punto(s, -(p.w + 3.2));
      lucesNavidad(THREE, mundo, [a.x, 6.5, a.z], [b.x, 6.5, b.z], { cantidad: 20, caida: 0.9, talla: 0.12 });
    }
    // muñecos de nieve al costado de la laguna
    const blanco = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8aa0ba', emissiveIntensity: 0.15 });
    const naranja = new THREE.MeshLambertMaterial({ color: '#f07f22' });
    for (const f of [0.3, 0.55, 0.8]) {
      const p = atajo.punto(atajo.L * f, (f === 0.55 ? -1 : 1) * (atajo.punto(atajo.L * f).w + BANQUINA + 3));
      const m = new THREE.Group();
      [[0.9, 0.9], [0.62, 2.2], [0.42, 3.1]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), blanco); b.position.y = y; m.add(b); });
      const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 6).rotateX(Math.PI / 2), naranja);
      nariz.position.set(0, 3.1, 0.45);
      m.add(nariz);
      m.position.set(p.x, 0, p.z);
      m.rotation.y = p.rumbo;
      mundo.add(m);
    }

    // la meta: la boca del túnel en la montaña, por donde se escapa Elidiprimio
    const pm = ruta.punto(rec.sMeta);
    const montaña = new THREE.Group();
    const roca = new THREE.MeshLambertMaterial({ color: '#6f7f92' });
    const cono = new THREE.Mesh(new THREE.ConeGeometry(60, 52, 9), roca);
    cono.position.set(0, 20, -44);
    const gorro = new THREE.Mesh(new THREE.ConeGeometry(27, 22, 9), techo);
    gorro.position.set(0, 40.5, -44);
    const boca = new THREE.Mesh(new THREE.CircleGeometry(8.5, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0f1218' }));
    boca.position.set(0, 0.01, -1.2);
    const marco = new THREE.Mesh(new THREE.TorusGeometry(9, 1.1, 8, 24, Math.PI), new THREE.MeshLambertMaterial({ color: '#8b6a4a' }));
    marco.position.set(0, 0, -1);
    const letreroMeta = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), new THREE.MeshBasicMaterial({ map: cartel('SALIDA DEL PUEBLO', { fondo: '#2b1d16', ancho: 1024, tam: 76 }) }));
    letreroMeta.position.set(0, 11.4, -0.6);
    montaña.add(cono, gorro, boca, marco, letreroMeta);
    montaña.position.set(pm.x, 0, pm.z);
    montaña.rotation.y = pm.rumbo;
    mundo.add(montaña);
    this.lugarMeta = { x: pm.x, z: pm.z, rumbo: pm.rumbo };
    // montañas lejanas
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 420 + azar() * 60;
      const m = new THREE.Mesh(new THREE.ConeGeometry(70 + azar() * 60, 90 + azar() * 70, 7), roca);
      m.position.set(100 + Math.cos(a) * r, 30, 260 + Math.sin(a) * r);
      const n = new THREE.Mesh(new THREE.ConeGeometry(34, 34, 7), techo);
      n.position.set(m.position.x, m.position.y + m.geometry.parameters.height / 2 - 14, m.position.z);
      mundo.add(m, n);
    }

    // nieve que cae alrededor de la cámara
    const copos = 900;
    const pos = new Float32Array(copos * 3);
    for (let i = 0; i < copos; i++) { pos[i * 3] = (azar() - 0.5) * 90; pos[i * 3 + 1] = azar() * 40; pos[i * 3 + 2] = (azar() - 0.5) * 90; }
    const geoCopos = new THREE.BufferGeometry();
    geoCopos.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const copo = lienzo(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    this.copos = new THREE.Points(geoCopos, new THREE.PointsMaterial({ map: copo, size: 0.35, transparent: true, depthWrite: false, opacity: 0.9 }));
    this.copos.frustumCulled = false;
    this.scene.add(this.copos);

    // los regalos que andan sueltos por la calle
    this.regalos = new Map();
  }

  ponerRegalo(g) {
    if (this.regalos.has(g.id)) return;
    const m = crearRegalo(g.color);
    // un anillo dorado abajo, para que se vean de lejos
    const halo = new THREE.Mesh((this._halo ??= new THREE.RingGeometry(0.9, 1.25, 24)), (this._haloMat ??= new THREE.MeshBasicMaterial({ color: '#ffe07a', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })));
    halo.rotation.x = -Math.PI / 2;
    const g3 = new THREE.Group();
    g3.add(m, halo);
    this.scene.add(g3);
    this.regalos.set(g.id, { g: g3, caja: m, halo, giro: Math.random() * 6 });
  }

  moverRegalo(g, pos, t) {
    const r = this.regalos.get(g.id);
    if (!r) return;
    r.g.position.set(pos.x, 0, pos.z);
    r.caja.position.y = 0.45 + pos.y + (g.suelo ? Math.sin(t * 3 + g.id) * 0.12 : 0);
    r.caja.rotation.set(g.suelo ? 0 : t * 7, r.giro + t * 1.5, g.suelo ? 0 : t * 5);
    r.halo.visible = g.suelo;
    r.halo.position.y = 0.06;
  }

  quitarRegalo(id) {
    const r = this.regalos.get(id);
    if (!r) return;
    this.scene.remove(r.g);
    this.regalos.delete(id);
  }

  render(dt) {
    if (this.copos) {
      const p = this.copos.geometry.attributes.position, a = p.array;
      for (let i = 0; i < a.length; i += 3) {
        a[i + 1] -= dt * (2.2 + (i % 7) * 0.25);
        a[i] += Math.sin(this.reloj + i) * dt * 0.4;
        if (a[i + 1] < 0) a[i + 1] += 40;
      }
      p.needsUpdate = true;
      this.copos.position.set(Math.round(this.camara.position.x / 10) * 10, this.camara.position.y - 18, Math.round(this.camara.position.z / 10) * 10);
    }
    super.render(dt);
  }
}
