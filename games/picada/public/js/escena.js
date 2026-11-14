// Chapamax Kart: la escena 3D. Hecha para que ande en las notebooks del colegio: pocas piezas, nada de sombras
// de verdad (una mancha oscura abajo de cada kart), árboles y público repetidos de una sola vez, y la
// resolución se ajusta sola según cuántos cuadros por segundo da la compu.
import * as THREE from '/comun/vendor/three.module.min.js';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { crearPersona } from '/comun/persona3d.js';
import { BANQUINA } from './pista.js';
import { ITEMS } from './items.js';

const LIMA = '#c5f04a';
const rng = (semilla) => () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);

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

// Calidad: "auto" ajusta la resolución mientras se juega.
export function calidadGuardada() {
  try {
    return localStorage.getItem('picada.calidad') || 'auto';
  } catch {
    return 'auto';
  }
}

export class Escena {
  constructor(canvas, { calidad = calidadGuardada() } = {}) {
    this.canvas = canvas;
    this.calidad = calidad;
    const alta = calidad === 'alta';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: alta, powerPreference: 'high-performance' });
    this.maxRes = alta ? Math.min(devicePixelRatio, 1.75) : calidad === 'baja' ? 0.7 : Math.min(devicePixelRatio, 1.25);
    this.res = calidad === 'baja' ? 0.7 : Math.min(1, this.maxRes);
    this.renderer.setPixelRatio(this.res);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9fd3ee');
    this.scene.fog = new THREE.Fog('#bfe2f2', 140, 420);
    this.camara = new THREE.PerspectiveCamera(68, 1, 0.3, 480);
    this.scene.add(new THREE.HemisphereLight('#e8f6ff', '#58703a', 1.25));
    this.sol = new THREE.DirectionalLight('#fff4dd', 1.7);
    this.sol.position.set(-120, 200, 80);
    this.scene.add(this.sol);
    this.karts = new Map();
    this.cosas = new Map(); // proyectiles y medialunas
    this.efectos = [];
    this.reloj = 0;
    this.fps = { cuadros: 0, desde: performance.now() };
    this.camPos = new THREE.Vector3(0, 8, 12);
    this.camMira = new THREE.Vector3();
    this.redimensionar();
  }

  redimensionar() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ pista
  construirPista(pista) {
    if (this.mundo) {
      this.scene.remove(this.mundo);
      this.mundo.traverse((o) => { o.geometry?.dispose?.(); });
    }
    this.pista = pista;
    const mundo = (this.mundo = new THREE.Group());
    this.scene.add(mundo);
    const azar = rng(7);
    const { cant, x, y, z, w, tx, tz, curva } = pista;
    const izq = (i, d) => [x[i] + tz[i] * d, z[i] - tx[i] * d]; // punto a d metros a la izquierda

    // pasto (una textura con manchas, repetida)
    const pasto = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#6fa043';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${azar() < 0.5 ? '40,80,20' : '150,190,90'},${0.08 + azar() * 0.12})`;
        g.fillRect(azar() * W, azar() * H, 2 + azar() * 6, 2 + azar() * 6);
      }
    });
    pasto.wrapS = pasto.wrapT = THREE.RepeatWrapping;
    pasto.repeat.set(90, 90);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ map: pasto }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.set(20, -0.02, -90);
    mundo.add(suelo);

    // cinta a lo largo de la pista entre d1 y d2 (altura de la pista + alto), con u a lo ancho y v a lo largo
    const cinta = (d1, d2, alto = 0, vMetros = 10, filtro = null, yAbajo = null) => {
      const pos = [], uv = [], idx = [];
      let n = 0;
      for (let i = 0; i <= cant; i++) {
        const k = i % cant;
        const a = izq(k, typeof d1 === 'function' ? d1(k) : d1), b = izq(k, typeof d2 === 'function' ? d2(k) : d2);
        const ya = yAbajo ? yAbajo(k, 0) : y[k] + alto, yb = yAbajo ? yAbajo(k, 1) : y[k] + alto;
        pos.push(a[0], ya, a[1], b[0], yb, b[1]);
        const v = (i * pista.paso) / vMetros;
        uv.push(0, v, 1, v);
        if (i > 0 && (!filtro || filtro(k))) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
        n += 2;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };

    // asfalto con líneas blancas a los costados
    const asfalto = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#4a4c52';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 2600; i++) {
        const c = 60 + azar() * 40;
        g.fillStyle = `rgba(${c},${c},${c + 6},.5)`;
        g.fillRect(azar() * W, azar() * H, 2, 2);
      }
      g.fillStyle = '#eceae2';
      g.fillRect(6, 0, 7, H);
      g.fillRect(W - 13, 0, 7, H);
      g.fillStyle = 'rgba(236,234,226,.55)';
      for (let v = 0; v < H; v += 64) g.fillRect(W / 2 - 3, v, 6, 30);
    });
    asfalto.wrapS = asfalto.wrapT = THREE.RepeatWrapping;
    const ruta = new THREE.Mesh(cinta((k) => w[k], (k) => -w[k], 0.02, 14), new THREE.MeshLambertMaterial({ map: asfalto }));
    mundo.add(ruta);

    // banquina (pasto más oscuro) y lomas: donde la pista va alta, el pasto baja hasta el piso
    const verdeOscuro = new THREE.MeshLambertMaterial({ color: '#5d8f38' });
    const borde = (lado) => cinta((k) => lado * w[k], (k) => lado * (w[k] + BANQUINA + 0.4), 0.01, 10);
    mundo.add(new THREE.Mesh(borde(1), verdeOscuro), new THREE.Mesh(borde(-1), verdeOscuro));
    const talud = (lado) =>
      cinta((k) => lado * (w[k] + BANQUINA + 0.4), (k) => lado * (w[k] + BANQUINA + 0.4 + y[k] * 3.2), 0, 10, (k) => y[k] > 0.05, (k, e) => (e ? 0 : y[k]));
    const loma = new THREE.MeshLambertMaterial({ color: '#679a3e', side: THREE.DoubleSide });
    mundo.add(new THREE.Mesh(talud(1), loma), new THREE.Mesh(talud(-1), loma));

    // cordones rojos y blancos en las curvas
    const cordon = lienzo(64, 128, (g, W, H) => {
      for (let v = 0; v < H; v += 32) {
        g.fillStyle = (v / 32) % 2 ? '#f4f1ea' : '#e0413a';
        g.fillRect(0, v, W, 32);
      }
    });
    cordon.wrapS = cordon.wrapT = THREE.RepeatWrapping;
    const enCurva = (k) => Math.abs(curva[k]) > 0.011;
    const matCordon = new THREE.MeshLambertMaterial({ map: cordon });
    mundo.add(
      new THREE.Mesh(cinta((k) => w[k] + 1.3, (k) => w[k] - 0.1, 0.05, 4, enCurva), matCordon),
      new THREE.Mesh(cinta((k) => -w[k] + 0.1, (k) => -w[k] - 1.3, 0.05, 4, enCurva), matCordon),
    );

    // muros con carteles del club (dos caras, una sola pieza por lado)
    const cartel = lienzo(1024, 128, (g, W, H) => {
      const panel = (x0, fondo, texto, color) => {
        g.fillStyle = fondo;
        g.fillRect(x0, 0, W / 4, H);
        g.fillStyle = color;
        g.font = '800 64px "Barlow Condensed", Arial Narrow, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(texto, x0 + W / 8, H / 2 + 4);
      };
      panel(0, LIMA, 'CADALADO', '#141413');
      panel(W / 4, '#141413', 'CHAPAMAX', LIMA);
      panel(W / 2, '#f4f1ea', 'MXD', '#141413');
      panel((3 * W) / 4, '#1e3a5f', 'CASINO DOBRO', '#f2c94c');
    });
    cartel.wrapS = THREE.RepeatWrapping;
    const muro = (lado) => {
      const d = (k) => lado * (w[k] + BANQUINA);
      const geo = new THREE.BufferGeometry();
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= cant; i++) {
        const k = i % cant;
        const [px, pz] = izq(k, d(k));
        pos.push(px, y[k], pz, px, y[k] + 1.15, pz);
        // del lado izquierdo la textura va al revés, así los carteles se leen bien desde la pista
        const u = ((i * pista.paso) / 24) * lado;
        uv.push(u, 0, u, 1);
        if (i > 0) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: cartel, side: THREE.DoubleSide }));
    };
    mundo.add(muro(1), muro(-1));

    // largada: franja a cuadros, arco con cartel y la grilla pintada
    const cuadros = lienzo(128, 32, (g, W, H) => {
      for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 ? '#141413' : '#f4f1ea';
        g.fillRect(i * 8, j * 8, 8, 8);
      }
    });
    const p0 = pista.punto(0);
    const linea = new THREE.Mesh(new THREE.PlaneGeometry(p0.w * 2, 2.4), new THREE.MeshLambertMaterial({ map: cuadros }));
    linea.rotation.set(-Math.PI / 2, 0, p0.rumbo + Math.PI / 2);
    linea.position.set(p0.x, p0.y + 0.04, p0.z);
    mundo.add(linea);
    const arco = new THREE.Group();
    const oscuro = new THREE.MeshLambertMaterial({ color: '#202320' });
    for (const lado of [-1, 1]) {
      const pilar = new THREE.Mesh(new THREE.BoxGeometry(1, 7, 1), oscuro);
      pilar.position.set(lado * (p0.w + BANQUINA + 0.6), 3.5, 0);
      arco.add(pilar);
    }
    const banner = lienzo(1024, 160, (g, W, H) => {
      g.fillStyle = '#141413';
      g.fillRect(0, 0, W, H);
      g.fillStyle = LIMA;
      g.fillRect(0, H - 14, W, 14);
      g.font = '800 96px "Barlow Condensed", Arial Narrow, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('CHAPAMAX KART', W / 2, H / 2 - 6);
      g.font = '700 30px Barlow, Arial, sans-serif';
      g.fillStyle = '#f4f1ea';
      g.fillText('cadalado', W - 110, H - 36);
    });
    const viga = new THREE.Mesh(new THREE.BoxGeometry((p0.w + BANQUINA + 1.1) * 2, 2.2, 0.6), [oscuro, oscuro, oscuro, oscuro, new THREE.MeshBasicMaterial({ map: banner }), new THREE.MeshBasicMaterial({ map: banner })]);
    viga.position.y = 7.4;
    arco.add(viga);
    arco.position.set(p0.x, p0.y, p0.z);
    arco.rotation.y = p0.rumbo;
    mundo.add(arco);

    // rampa: un labio a rayas en la punta de la loma
    const pr = pista.punto(pista.sRampa - 2);
    const rayas = lienzo(128, 32, (g, W, H) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#141413' : '#ffd23a';
        g.beginPath();
        g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 8, H); g.lineTo(i * 16 - 8, H);
        g.fill();
      }
    });
    const rampa = new THREE.Mesh(new THREE.BoxGeometry(pr.w * 2, 0.35, 4), [oscuro, oscuro, new THREE.MeshLambertMaterial({ map: rayas }), oscuro, oscuro, oscuro]);
    rampa.position.set(pr.x, pr.y + 0.12, pr.z);
    rampa.rotation.set(0, pr.rumbo, 0);
    rampa.rotateX(0.12);
    mundo.add(rampa);

    // placas de turbo: flechas que corren
    this.flechas = lienzo(64, 128, (g, W, H) => {
      g.fillStyle = '#2b0f22';
      g.fillRect(0, 0, W, H);
      for (let v = 0; v < H; v += 64) {
        g.fillStyle = '#ff4fa3';
        g.beginPath();
        g.moveTo(8, v + 44); g.lineTo(W / 2, v + 12); g.lineTo(W - 8, v + 44); g.lineTo(W - 20, v + 52); g.lineTo(W / 2, v + 28); g.lineTo(20, v + 52);
        g.fill();
      }
    });
    this.flechas.wrapT = THREE.RepeatWrapping;
    const matFlecha = new THREE.MeshBasicMaterial({ map: this.flechas });
    for (const t of pista.turbos) {
      const p = pista.punto(t.s + t.largo / 2, t.d);
      const placa = new THREE.Mesh(new THREE.PlaneGeometry(t.ancho, t.largo), matFlecha);
      placa.rotation.set(-Math.PI / 2, 0, p.rumbo);
      placa.position.set(p.x, p.y + 0.05, p.z);
      mundo.add(placa);
    }

    // cajas del club (de cartón, con el logo): se agarran pasando por arriba
    const caja = lienzo(128, 128, (g, W, H) => {
      g.fillStyle = '#c99a5b';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#b3854a';
      g.fillRect(0, H / 2 - 9, W, 18);
      g.strokeStyle = '#8a6334';
      g.lineWidth = 6;
      g.strokeRect(3, 3, W - 6, H - 6);
      g.fillStyle = LIMA;
      g.beginPath();
      g.arc(W / 2, H / 2, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#141413';
      g.font = '800 46px "Barlow Condensed", Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('c', W / 2, H / 2 + 2);
    });
    this.lugaresCaja = [];
    for (const s of pista.cajas) {
      const p = pista.punto(s);
      for (let j = -2; j <= 2; j++) this.lugaresCaja.push({ s, d: j * (p.w / 2.6), hasta: 0 });
    }
    this.cajas = new THREE.InstancedMesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), new THREE.MeshLambertMaterial({ map: caja, emissive: '#2a3a10' }), this.lugaresCaja.length);
    mundo.add(this.cajas);

    // árboles (dos piezas repetidas), lejos de la pista
    const lejos = (px, pz, m) => Math.abs(pista.proyectar(px, pz).d) > pista.punto(pista.proyectar(px, pz).s).w + BANQUINA + m;
    const cuantos = this.calidad === 'baja' ? 140 : 260;
    const arboles = [];
    for (let t = 0; arboles.length < cuantos && t < cuantos * 6; t++) {
      const px = -260 + azar() * 560, pz = -330 + azar() * 460;
      if (lejos(px, pz, 6)) arboles.push([px, pz, 0.8 + azar() * 0.7]);
    }
    const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6), new THREE.MeshLambertMaterial({ color: '#6b4a2b' }), arboles.length);
    const copa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 0), new THREE.MeshLambertMaterial({ color: '#3f7f34', flatShading: true }), arboles.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3();
    arboles.forEach(([px, pz, k], i) => {
      m4.compose(new THREE.Vector3(px, 1.2 * k, pz), q, e.set(k, k, k));
      tronco.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(px, 3.6 * k, pz), q.setFromEuler(new THREE.Euler(0, azar() * 6, 0)), e.set(k, k * 1.15, k));
      copa.setMatrixAt(i, m4);
      copa.setColorAt(i, new THREE.Color().setHSL(0.27 + azar() * 0.06, 0.45, 0.3 + azar() * 0.1));
    });
    q.identity();
    mundo.add(tronco, copa);

    // el colegio: edificios con ventanas adentro del circuito
    const ventanas = lienzo(256, 256, (g, W, H) => {
      g.fillStyle = '#e9ddc6';
      g.fillRect(0, 0, W, H);
      for (let fy = 0; fy < 4; fy++) for (let fx = 0; fx < 4; fx++) {
        g.fillStyle = '#5c87a8';
        g.fillRect(14 + fx * 60, 16 + fy * 60, 36, 34);
        g.fillStyle = '#ffffff55';
        g.fillRect(14 + fx * 60, 16 + fy * 60, 36, 6);
      }
    });
    ventanas.wrapS = ventanas.wrapT = THREE.RepeatWrapping;
    const techo = new THREE.MeshLambertMaterial({ color: '#b2553f' });
    const edificio = (px, pz, ancho, alto, largo, rot, nombre) => {
      const tx2 = ventanas.clone();
      tx2.needsUpdate = true;
      tx2.repeat.set(Math.max(1, Math.round(ancho / 9)), Math.max(1, Math.round(alto / 7)));
      const pared = new THREE.MeshLambertMaterial({ map: tx2 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, largo), [pared, pared, techo, techo, pared, pared]);
      b.position.set(px, alto / 2, pz);
      b.rotation.y = rot;
      mundo.add(b);
      if (nombre) {
        const letrero = lienzo(512, 96, (g, W, H) => {
          g.fillStyle = '#1e3a5f';
          g.fillRect(0, 0, W, H);
          g.fillStyle = '#f4f1ea';
          g.font = '800 60px "Barlow Condensed", Arial, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(nombre, W / 2, H / 2 + 3);
        });
        const l = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(ancho * 0.8, 16), 3), new THREE.MeshBasicMaterial({ map: letrero }));
        l.position.set(0, alto / 2 - 1.8, largo / 2 + 0.05);
        b.add(l);
        const l2 = l.clone();
        l2.position.z = -largo / 2 - 0.05;
        l2.rotation.y = Math.PI;
        b.add(l2);
      }
    };
    const candidatos = [
      [40, -70, 46, 12, 22, 0.1, 'COLEGIO'],
      [-30, -130, 30, 9, 18, -0.4, 'GIMNASIO'],
      [110, -85, 22, 8, 16, 0.6, 'BIBLIOTECA'],
      [-75, -60, 16, 7, 14, 0.2, 'BUFFET'],
      [230, -60, 36, 14, 20, 1.4, null],
      [-190, -90, 30, 12, 20, 1.2, null],
      [60, -230, 40, 10, 18, 0.05, null],
      [-60, 60, 34, 10, 16, 0, null],
    ];
    for (const c of candidatos) if (lejos(c[0], c[1], 14)) edificio(...c);

    // tribuna con público al lado de la recta principal
    const tribuna = new THREE.Group();
    const escalones = new THREE.MeshLambertMaterial({ color: '#7d8590' });
    for (let f = 0; f < 5; f++) {
      const esc = new THREE.Mesh(new THREE.BoxGeometry(48, 0.6, 2), escalones);
      esc.position.set(0, 0.3 + f * 0.6, f * 2);
      tribuna.add(esc);
    }
    const publico = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 1.1, 0.45), new THREE.MeshLambertMaterial(), 160);
    for (let i = 0; i < 160; i++) {
      const f = i % 5, c = Math.floor(i / 5);
      m4.compose(new THREE.Vector3(-23 + c * 1.45 + azar() * 0.3, 1.15 + f * 0.6, f * 2 - 0.2), q, e.set(1, 0.85 + azar() * 0.3, 1));
      publico.setMatrixAt(i, m4);
      publico.setColorAt(i, new THREE.Color().setHSL(azar(), 0.6, 0.55));
    }
    tribuna.add(publico);
    const pt = pista.punto(40, -(pista.punto(40).w + BANQUINA + 4));
    tribuna.position.set(pt.x, 0, pt.z);
    tribuna.rotation.y = pt.rumbo + Math.PI / 2;
    mundo.add(tribuna);
    this.publico = publico;

    // conos en las curvas cerradas (afuera del muro)
    const conos = [];
    for (let i = 0; i < cant; i += 9) if (Math.abs(curva[i]) > 0.02) conos.push(izq(i, Math.sign(curva[i]) * (w[i] + BANQUINA + 1.2)));
    const cono = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 0.9, 8), new THREE.MeshLambertMaterial({ color: '#ff7a1a' }), conos.length);
    conos.forEach(([px, pz], i) => {
      const k = Math.min(cant - 1, Math.max(0, pista.proyectar(px, pz).i));
      m4.compose(new THREE.Vector3(px, y[k] + 0.45, pz), q, e.set(1, 1, 1));
      cono.setMatrixAt(i, m4);
    });
    mundo.add(cono);
  }

  // ------------------------------------------------------------------ karts
  kart(id, { color = '#e0413a', look = {}, nombre = '', esYo = false } = {}) {
    let k = this.karts.get(id);
    const firma = JSON.stringify([color, look, nombre, esYo]);
    if (k && k.firma === firma) return k;
    if (k) this.quitarKart(id);
    const grupo = new THREE.Group();
    const cuerpo = new THREE.Group(); // lo que se inclina y salta
    grupo.add(cuerpo);
    const pintura = new THREE.MeshLambertMaterial({ color });
    const negro = new THREE.MeshLambertMaterial({ color: '#1b1c1f' });
    const metal = new THREE.MeshLambertMaterial({ color: '#9aa0a8' });
    // chasis, pontones y alerón (geometrías juntadas en una sola pieza por material)
    const g = (geo, px, py, pz, rx = 0) => geo.translate(0, 0, 0).rotateX(rx).translate(px, py, pz);
    const pintado = mergeGeometries([
      g(new THREE.BoxGeometry(1.15, 0.28, 2.1), 0, 0.42, 0),
      g(new THREE.BoxGeometry(0.95, 0.3, 0.7), 0, 0.5, -0.95, -0.25), // trompa
      g(new THREE.BoxGeometry(0.35, 0.32, 1.1), -0.72, 0.42, 0.05),
      g(new THREE.BoxGeometry(0.35, 0.32, 1.1), 0.72, 0.42, 0.05),
      g(new THREE.BoxGeometry(1.5, 0.08, 0.42), 0, 1.02, 1.12), // alerón
    ]);
    const oscuro = mergeGeometries([
      g(new THREE.BoxGeometry(0.62, 0.55, 0.12), 0, 0.72, 0.42, -0.25), // respaldo
      g(new THREE.BoxGeometry(0.08, 0.5, 0.08), -0.55, 0.78, 1.05),
      g(new THREE.BoxGeometry(0.08, 0.5, 0.08), 0.55, 0.78, 1.05),
      g(new THREE.BoxGeometry(1.4, 0.16, 0.22), 0, 0.3, -1.33), // paragolpes
    ]);
    cuerpo.add(new THREE.Mesh(pintado, pintura), new THREE.Mesh(oscuro, negro));
    const volante = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 14), negro);
    volante.position.set(0, 0.86, -0.42);
    volante.rotation.x = -1.0;
    const escape = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 8), metal);
    escape.rotation.x = Math.PI / 2;
    escape.position.set(0.3, 0.5, 1.2);
    cuerpo.add(volante, escape);
    // ruedas
    const ruedaGeo = (this._rueda ??= new THREE.CylinderGeometry(0.3, 0.3, 0.3, 12).rotateZ(Math.PI / 2));
    const ruedas = [];
    for (const [rx, rz, ancha] of [[-0.78, -0.82, 1], [0.78, -0.82, 1], [-0.8, 0.82, 1.25], [0.8, 0.82, 1.25]]) {
      const r = new THREE.Mesh(ruedaGeo, negro);
      r.position.set(rx, 0.3, rz);
      r.scale.x = ancha;
      cuerpo.add(r);
      ruedas.push(r);
    }
    // número con la inicial
    const placa = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.36),
      new THREE.MeshBasicMaterial({ map: lienzo(64, 48, (c, W, H) => { c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, W, H); c.fillStyle = '#141413'; c.font = '800 38px Barlow, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText((nombre || '?')[0].toUpperCase(), W / 2, H / 2 + 2); }) }),
    );
    placa.position.set(0, 0.6, -1.3);
    placa.rotation.set(0, Math.PI, 0);
    placa.rotateX(-0.3);
    cuerpo.add(placa);
    // mancha de sombra
    const sombra = new THREE.Mesh(
      (this._sombraGeo ??= new THREE.PlaneGeometry(2.2, 3)),
      (this._sombraMat ??= new THREE.MeshBasicMaterial({ map: lienzo(64, 64, (c, W, H) => { const gr = c.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }), transparent: true, depthWrite: false })),
    );
    sombra.rotation.x = -Math.PI / 2;
    grupo.add(sombra);
    // fuego del turbo y chispas del derrape
    const fuego = new THREE.Mesh((this._fuegoGeo ??= new THREE.ConeGeometry(0.16, 0.8, 8).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: '#ff9a2a', transparent: true, opacity: 0.85 }));
    fuego.position.set(0.3, 0.5, 1.72);
    fuego.visible = false;
    cuerpo.add(fuego);
    const chispaMat = new THREE.SpriteMaterial({ map: (this._chispa ??= lienzo(32, 32, (c, W) => { const gr = c.createRadialGradient(16, 16, 1, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, W); })), color: LIMA, blending: THREE.AdditiveBlending, depthWrite: false });
    const chispas = [-0.85, 0.85].map((cx) => {
      const sp = new THREE.Sprite(chispaMat);
      sp.position.set(cx, 0.15, 1.0);
      sp.scale.setScalar(0.6);
      sp.visible = false;
      cuerpo.add(sp);
      return sp;
    });
    // piloto
    const piloto = crearPersona(THREE, look, { nombre, colorNombre: esYo ? LIMA : '#ffffff', sombras: false, tamCartel: 0.55, tamGlobo: 0.5 });
    piloto.grupo.scale.setScalar(0.82);
    piloto.grupo.position.set(0, 0.02, 0.3);
    cuerpo.add(piloto.grupo);
    piloto.listo?.then?.(() => piloto.animar('sentado', 0.016));
    this.scene.add(grupo);
    k = { id, grupo, cuerpo, ruedas, volante, fuego, chispas, chispaMat, piloto, pintura, firma, giroRueda: 0, cuadro: 0 };
    this.karts.set(id, k);
    return k;
  }

  hayKart(id) {
    return this.karts.has(id);
  }

  quitarKart(id) {
    const k = this.karts.get(id);
    if (!k) return;
    this.scene.remove(k.grupo);
    k.piloto.dispose?.();
    this.karts.delete(id);
  }

  quitarKartsSi(filtro) {
    for (const id of [...this.karts.keys()]) if (filtro(id)) this.quitarKart(id);
  }

  // e: { x, y, z, h, v, derrape, nivel, turbo, trompo, wooop, aire, salto, giro }
  moverKart(id, e, dt, camPos) {
    const k = this.karts.get(id);
    if (!k) return;
    k.grupo.position.set(e.x, e.y, e.z);
    k.grupo.rotation.y = e.h + (e.derrape ? e.derrape * -0.32 : 0);
    k.cuerpo.position.y = e.salto > 0 ? Math.sin((e.salto / 0.18) * Math.PI) * 0.25 : 0;
    k.cuerpo.rotation.z = -(e.giro || 0) * 0.06 * Math.min(1, Math.abs(e.v) / 20);
    k.cuerpo.rotation.x = e.aire ? -0.12 : 0;
    k.giroRueda += (e.v || 0) * dt / 0.3;
    for (const r of k.ruedas) r.rotation.x = k.giroRueda;
    k.ruedas[0].rotation.y = k.ruedas[1].rotation.y = -(e.giro || 0) * 0.4;
    k.volante.rotation.z = (e.giro || 0) * 0.9;
    const turbo = e.turbo > 0 || e.wooop > 0;
    k.fuego.visible = turbo;
    if (turbo) {
      k.fuego.scale.set(1, 1, 0.8 + Math.random() * 0.6);
      k.fuego.material.color.set(e.wooop > 0 ? LIMA : '#ff9a2a');
    }
    const brillo = e.wooop > 0 ? 0.5 + Math.sin(this.reloj * 20) * 0.3 : 0;
    k.pintura.emissive?.setScalar(brillo);
    const chispa = e.derrape && e.nivel > 0;
    for (const c of k.chispas) {
      c.visible = chispa || (e.derrape && Math.random() < 0.3);
      if (c.visible) c.scale.setScalar((e.nivel || 0.5) * 0.28 + Math.random() * 0.35);
    }
    k.chispaMat.color.set(['#d7dbe0', LIMA, '#ffcf3a', '#ff4fa3'][e.nivel || 0]);
    // el piloto: lejos se anima menos seguido (ahorra mucho en las notebooks)
    const dist = camPos ? k.grupo.position.distanceTo(camPos) : 0;
    k.piloto.grupo.visible = dist < 110;
    k.cuadro++;
    const cada = dist < 30 ? 1 : dist < 60 ? 3 : 6;
    k.acum = (k.acum || 0) + dt;
    if (k.piloto.grupo.visible && k.cuadro % cada === 0) {
      k.piloto.animar(e.trompo > 0 ? 'sentado' : 'sentado', k.acum);
      k.acum = 0;
    }
  }

  decir(id, texto, seg = 4) {
    this.karts.get(id)?.piloto.decir(texto, seg);
  }

  // ------------------------------------------------------------------ cajas, proyectiles, efectos
  cajaTomada(n, hasta) {
    if (this.lugaresCaja?.[n]) this.lugaresCaja[n].hasta = hasta;
  }

  ponerCosa(p) {
    if (this.cosas.has(p.id)) return;
    let m;
    if (p.tipo === 'tiza') {
      m = new THREE.Mesh((this._tiza ??= new THREE.CylinderGeometry(0.09, 0.09, 0.7, 8).rotateZ(Math.PI / 2)), new THREE.MeshLambertMaterial({ color: '#f7f5ef', emissive: '#555' }));
    } else if (p.tipo === 'resumen') {
      // avioncito de papel
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.8, -0.6, 0.05, 0.5, 0, -0.12, 0.4, 0, 0, -0.8, 0, -0.12, 0.4, 0.6, 0.05, 0.5], 3));
      geo.computeVertexNormals();
      m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#f4f8ff', side: THREE.DoubleSide, emissive: '#2a3b55' }));
      m.scale.setScalar(1.4);
    } else {
      // medialuna
      m = new THREE.Mesh((this._medialuna ??= new THREE.TorusGeometry(0.42, 0.2, 8, 14, Math.PI * 1.3)), new THREE.MeshLambertMaterial({ color: '#e0a54a', emissive: '#4a2a05' }));
      m.rotation.x = -Math.PI / 2;
    }
    this.scene.add(m);
    this.cosas.set(p.id, m);
  }

  quitarCosa(id) {
    const m = this.cosas.get(id);
    if (m) this.scene.remove(m);
    this.cosas.delete(id);
  }

  moverCosa(p) {
    const m = this.cosas.get(p.id);
    if (!m || !this.pista) return;
    const q = this.pista.punto(p.s, p.d);
    if (p.tipo === 'medialuna') {
      m.position.set(q.x, q.y + 0.25, q.z);
      m.rotation.z = p.t * 0.6;
    } else {
      m.position.set(q.x, q.y + (p.tipo === 'resumen' ? 1.2 + Math.sin(p.t * 8) * 0.15 : 0.6), q.z);
      m.rotation.y = q.rumbo;
      if (p.tipo === 'tiza') m.rotation.x = p.t * 25;
    }
  }

  // anillo que se agranda (shofar) o destello (golpe)
  onda(x, y, z, color = '#d9b26a', radio = 15) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y + 0.6, z);
    this.scene.add(m);
    this.efectos.push({ m, t: 0, dur: 0.7, radio });
  }

  // ------------------------------------------------------------------ cámara y dibujo
  seguir(e, dt, { mirarAtras = false, turbo = false } = {}) {
    const atras = mirarAtras ? -1 : 1;
    const fx = -Math.sin(e.h), fz = -Math.cos(e.h);
    const dist = 6.3 + Math.min(1.6, Math.abs(e.v) * 0.04);
    const objetivo = new THREE.Vector3(e.x - fx * dist * atras, e.y + 2.9, e.z - fz * dist * atras);
    const f = 1 - Math.pow(0.0008, dt);
    this.camPos.lerp(objetivo, f);
    this.camMira.lerp(new THREE.Vector3(e.x + fx * 4 * atras, e.y + 1.1, e.z + fz * 4 * atras), Math.min(1, f * 1.4));
    this.camara.position.copy(this.camPos);
    this.camara.lookAt(this.camMira);
    const fov = turbo ? 80 : 68 + Math.min(6, Math.abs(e.v) * 0.18);
    if (Math.abs(this.camara.fov - fov) > 0.1) {
      this.camara.fov += (fov - this.camara.fov) * Math.min(1, dt * 4);
      this.camara.updateProjectionMatrix();
    }
  }

  // cámara libre (menú, podio)
  mirar(desde, hacia) {
    this.camara.position.copy(desde);
    this.camPos.copy(desde);
    this.camara.lookAt(hacia);
    this.camMira.copy(hacia);
  }

  render(dt) {
    this.reloj += dt;
    if (this.flechas) this.flechas.offset.y -= dt * 1.6;
    // cajas: giran, flotan y desaparecen un rato cuando alguien las agarra
    if (this.cajas && this.pista) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), eu = new THREE.Euler();
      const ahora = performance.now();
      this.lugaresCaja.forEach((c, i) => {
        const p = this.pista.punto(c.s, c.d);
        const escala = c.hasta > ahora ? 0.001 : 1;
        q.setFromEuler(eu.set(0.4, this.reloj * 1.6 + i, 0.2));
        m4.compose(new THREE.Vector3(p.x, p.y + 1.1 + Math.sin(this.reloj * 2.5 + i) * 0.18, p.z), q, e.set(escala, escala, escala));
        this.cajas.setMatrixAt(i, m4);
      });
      this.cajas.instanceMatrix.needsUpdate = true;
    }
    for (let i = this.efectos.length - 1; i >= 0; i--) {
      const f = this.efectos[i];
      f.t += dt;
      const u = f.t / f.dur;
      f.m.scale.setScalar(1 + u * f.radio * 0.75);
      f.m.material.opacity = 0.85 * (1 - u);
      if (u >= 1) {
        this.scene.remove(f.m);
        f.m.geometry.dispose();
        this.efectos.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camara);
    this.ajustarCalidad();
  }

  // Resolución automática: si la compu no llega a ~45 cuadros por segundo, baja; si sobra, sube.
  ajustarCalidad() {
    if (this.calidad !== 'auto') return;
    const ahora = performance.now();
    this.fps.cuadros++;
    const pasado = ahora - this.fps.desde;
    if (pasado < 2500) return;
    const fps = (this.fps.cuadros * 1000) / pasado;
    this.fps = { cuadros: 0, desde: ahora, ultimo: fps };
    let res = this.res;
    if (fps < 42 && res > 0.55) res = Math.max(0.55, res - (fps < 28 ? 0.2 : 0.1));
    else if (fps > 57 && res < this.maxRes) res = Math.min(this.maxRes, res + 0.08);
    if (res !== this.res) {
      this.res = res;
      this.renderer.setPixelRatio(res);
      this.redimensionar();
    }
  }

  destruir() {
    this.renderer.dispose();
    this.scene.traverse((o) => { o.geometry?.dispose?.(); });
  }
}
