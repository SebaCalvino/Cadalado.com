// La Carrera de Elidiprimio: la escena 3D. Hecha para que ande en las notebooks del colegio: pocas piezas, nada de sombras
// de verdad (una mancha oscura abajo de cada kart), árboles y público repetidos de una sola vez, y la
// resolución se ajusta sola según cuántos cuadros por segundo da la compu.
import * as THREE from '/comun/vendor/three.module.min.js';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { POR_ID_VEHICULO } from './vehiculos.js';

// modelos de vehículos (uno por tipo, cargado una vez y clonado para cada kart)
const modelosVehiculo = new Map();
function cargarVehiculo(v) {
  if (!modelosVehiculo.has(v.id)) {
    modelosVehiculo.set(v.id, new GLTFLoader().loadAsync(new URL(`../modelos/${v.modelo}.glb`, import.meta.url).href).then((g) => {
      const m = new THREE.Group(); m.add(g.scene); // envuelto: se respeta la escala propia del modelo
      m.rotation.y = v.frente === '+z' ? Math.PI : v.frente === '+x' ? Math.PI / 2 : v.frente === '-z' ? 0 : -Math.PI / 2;
      const envuelto = new THREE.Group(); envuelto.add(m);
      envuelto.updateMatrixWorld(true);
      const caja = new THREE.Box3().setFromObject(envuelto), tam = caja.getSize(new THREE.Vector3());
      const k = v.largo / Math.max(tam.x, tam.z);
      m.scale.setScalar(k);
      envuelto.updateMatrixWorld(true);
      const c2 = new THREE.Box3().setFromObject(envuelto), cen = c2.getCenter(new THREE.Vector3());
      m.position.set(-cen.x, -c2.min.y, -cen.z); // centrado y apoyado en el piso
      m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      return envuelto;
    }));
  }
  return modelosVehiculo.get(v.id);
}
import { crearPersona } from '/comun/persona3d.js';
import { BANQUINA } from './pista.js';
import { ITEMS } from './items.js';
import * as DECORADOS from './decorados.js';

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
    this.hemi = new THREE.HemisphereLight('#e8f6ff', '#58703a', 1.25);
    this.scene.add(this.hemi);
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
    this.neonBordes = null;
    if (this.mundo) {
      this.scene.remove(this.mundo);
      this.mundo.traverse((o) => { o.geometry?.dispose?.(); });
    }
    // de karts a esquiadores (o al revés): se rearman todos (la app los vuelve a crear)
    if (this.pista && !!this.pista.bajada !== !!pista.bajada) for (const id of [...this.karts.keys()]) this.quitarKart(id);
    this.pista = pista;
    const mundo = (this.mundo = new THREE.Group());
    this.scene.add(mundo);
    const azar = rng(7);
    const { cant, x, y, z, w, tx, tz, curva, pe } = pista;
    // en los mapas de modelo 3D el asfalto, los cordones y los muros ya vienen en el modelo
    const piso = pista.modelo && !pista.modelo.ruta ? new THREE.Group() : mundo;
    const neon = pista.decorado === 'neon'; // ciudad neón: asfalto oscuro, bordes que brillan y sin pasto
    const nada = new THREE.Group(); // lo que no va en esta pista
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
    suelo.position.set(20, pista.modelo ? (pista.decorado === 'neon' ? -40 : pista.decorado === 'nieve' ? -420 : -6) : -0.02, -90); // con mapa de modelo, el pasto propio va bien abajo (no tapa el asfalto)
    if (pista.decorado === 'neon') suelo.material = new THREE.MeshLambertMaterial({ color: '#0b0d1c' });
    mundo.add(suelo);

    // cinta a lo largo de la pista entre d1 y d2 (altura de la pista + alto), con u a lo ancho y v a lo largo
    const cinta = (d1, d2, alto = 0, vMetros = 10, filtro = null, yAbajo = null) => {
      const pos = [], uv = [], idx = [];
      let n = 0;
      for (let i = 0; i <= cant; i++) {
        const k = i % cant;
        const a = izq(k, typeof d1 === 'function' ? d1(k) : d1), b = izq(k, typeof d2 === 'function' ? d2(k) : d2);
        const da = typeof d1 === 'function' ? d1(k) : d1, db = typeof d2 === 'function' ? d2(k) : d2;
        // con peralte, cada costado va a su altura
        const ya = yAbajo ? yAbajo(k, 0) : y[k] + pe[k] * da + alto, yb = yAbajo ? yAbajo(k, 1) : y[k] + pe[k] * db + alto;
        pos.push(a[0], ya, a[1], b[0], yb, b[1]);
        const v = (i * pista.paso) / vMetros;
        uv.push(0, v, 1, v);
        // la rampa del estadio es un corte: ahí no se une lo de arriba con lo de abajo
        const corte = i > 0 && Math.abs(y[k] - y[(k - 1 + cant) % cant]) > 3;
        if (i > 0 && !corte && (!filtro || filtro(k))) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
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
      g.fillStyle = neon ? '#26232f' : '#4a4c52';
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
    piso.add(ruta);

    // banquina (pasto más oscuro) y lomas: donde la pista va alta, el pasto baja hasta el piso
    const verdeOscuro = new THREE.MeshLambertMaterial({ color: neon ? '#16131f' : '#5d8f38' });
    const borde = (lado) => cinta((k) => lado * w[k], (k) => lado * (w[k] + BANQUINA + 0.4), 0.01, 10);
    piso.add(new THREE.Mesh(borde(1), verdeOscuro), new THREE.Mesh(borde(-1), verdeOscuro));
    if (neon) {
      // costados del camino (es un viaducto sobre la ciudad): oscuros con una franja de neón
      const lateral = lienzo(64, 64, (g, W, H) => { g.fillStyle = '#121019'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff4fd8'; g.fillRect(0, 0, W, 6); g.fillStyle = '#3fd0ff'; g.fillRect(0, 10, W, 3); });
      lateral.wrapS = lateral.wrapT = THREE.RepeatWrapping;
      const matL = new THREE.MeshLambertMaterial({ map: lateral, emissive: '#ffffff', emissiveMap: lateral, emissiveIntensity: 0.6, side: THREE.DoubleSide });
      const fascia = (sg) => cinta((k) => sg * (w[k] + BANQUINA + 0.4), (k) => sg * (w[k] + BANQUINA + 0.4), 0, 8, null, (k, e) => (e ? y[k] - 4 : y[k] + 0.6));
      mundo.add(new THREE.Mesh(fascia(1), matL), new THREE.Mesh(fascia(-1), matL));
      // bordes del asfalto que brillan (rosa a la izquierda, celeste a la derecha)
      this.neonBordes = [['#ff4fd8', 1], ['#3fd0ff', -1]].map(([col, sg]) => { const m = new THREE.Mesh(cinta((k) => sg * (w[k] + 0.25), (k) => sg * (w[k] - 0.25), 0.06, 4), new THREE.MeshBasicMaterial({ color: col })); mundo.add(m); return m; });
    } else if (pista.viaducto) {
      // estadio: la subida y la curva alta van sobre un viaducto de cemento con franjas del club
      const hormigon = lienzo(128, 128, (g, W, H) => {
        g.fillStyle = '#b9bdc4'; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${azar() < 0.5 ? '90,95,104' : '230,232,236'},.2)`; g.fillRect(azar() * W, azar() * H, 3, 3); }
        g.fillStyle = LIMA; g.fillRect(0, 0, W, 12);
        g.fillStyle = '#141413'; g.fillRect(0, 12, W, 5);
        g.fillStyle = 'rgba(40,44,50,.35)'; for (let x0 = 0; x0 < W; x0 += 64) g.fillRect(x0, 17, 3, H);
      });
      hormigon.wrapS = hormigon.wrapT = THREE.RepeatWrapping;
      const matV = new THREE.MeshLambertMaterial({ map: hormigon, side: THREE.DoubleSide });
      const alto = (k) => y[k] > 0.6;
      const lado = (sg) => cinta((k) => sg * (w[k] + BANQUINA + 0.4), (k) => sg * (w[k] + BANQUINA + 0.4), 0, 12, alto, (k, e) => (e ? 0 : y[k] + pe[k] * sg * (w[k] + BANQUINA + 0.4)));
      mundo.add(new THREE.Mesh(lado(1), matV), new THREE.Mesh(lado(-1), matV));
      // la punta de la rampa: la pared del corte (de donde se sale volando)
      const ir = pista.iRampa, pr = pista.punto(pista.sRampa);
      const tapa = new THREE.Mesh(new THREE.PlaneGeometry((w[ir] + BANQUINA + 0.4) * 2, y[ir]), matV);
      tapa.position.set(pr.x, y[ir] / 2, pr.z);
      tapa.rotation.y = pr.rumbo;
      mundo.add(tapa);
    } else {
      const talud = (lado) =>
        cinta((k) => lado * (w[k] + BANQUINA + 0.4), (k) => lado * (w[k] + BANQUINA + 0.4 + y[k] * 3.2), 0, 10, (k) => y[k] > 0.05, (k, e) => (e ? 0 : y[k]));
      const loma = new THREE.MeshLambertMaterial({ color: '#679a3e', side: THREE.DoubleSide });
      if (!pista.bajada) mundo.add(new THREE.Mesh(talud(1), loma), new THREE.Mesh(talud(-1), loma)); // en la nieve el terreno es el del modelo
    }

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
    (neon ? nada : piso).add(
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
      panel(W / 4, '#141413', 'WOOOP', LIMA);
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
        const yy = y[k] + pe[k] * d(k);
        pos.push(px, yy, pz, px, yy + 1.15, pz);
        // del lado izquierdo la textura va al revés, así los carteles se leen bien desde la pista
        const u = ((i * pista.paso) / 24) * lado;
        uv.push(u, 0, u, 1);
        if (i > 0 && Math.abs(y[k] - y[(k - 1 + cant) % cant]) < 3) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: cartel, side: THREE.DoubleSide }));
    };
    (neon ? nada : piso).add(muro(1), muro(-1));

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
      g.font = '800 72px "Barlow Condensed", Arial Narrow, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(pista.bajada ? 'LA BAJADA · LARGADA' : 'LA CARRERA DE ELIDIPRIMIO', W / 2, H / 2 - 6);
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
    const pr = pista.punto(pista.iRampa >= 0 ? pista.sRampa - 2 : 0);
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
    if (pista.iRampa >= 0) mundo.add(rampa);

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

    // fichas del casino sobre la pista: cada una sube un poquito la velocidad máxima (hasta 10)
    this.lugaresFicha = pista.fichas.map((f) => ({ ...f, hasta: 0 }));
    const cara = lienzo(64, 64, (g, W) => {
      g.fillStyle = '#f2c94c'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill();
      g.strokeStyle = '#141413'; g.setLineDash([7, 5]); g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 25, 0, 7); g.stroke();
      g.fillStyle = '#141413'; g.font = '800 36px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('c', 32, 30);
    });
    const canto = new THREE.MeshLambertMaterial({ color: '#d9a92c', emissive: '#5a4200' });
    const caraMat = new THREE.MeshLambertMaterial({ map: cara, emissive: '#3a2a00' });
    this.fichas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 18).rotateX(Math.PI / 2), [canto, caraMat, caraMat], Math.max(1, this.lugaresFicha.length));
    this.fichas.count = this.lugaresFicha.length;
    mundo.add(this.fichas);

    // lo que rodea a la pista (colegio o estadio)
    const lejos = (px, pz, m) => {
      const pr = pista.proyectar(px, pz);
      return Math.abs(pr.d) > pista.punto(pr.s).w + BANQUINA + m;
    };
    const armar = DECORADOS[pista.decorado] || DECORADOS.colegio;
    this.deco = armar({ THREE, mundo, pista, u: { lienzo, izq, cinta, lejos, azar, calidad: this.calidad } }) || {};
    const c = this.deco.cielo;
    this.scene.background = new THREE.Color(c?.fondo || '#9fd3ee');
    this.scene.fog = new THREE.Fog(...(c?.niebla || ['#bfe2f2', 140, 420]));
    this.camara.far = c?.lejos || 480;
    this.camara.updateProjectionMatrix();
    const [cielo, suelo2, fuerza] = c?.ambiente || ['#e8f6ff', '#58703a', 1.25];
    this.hemi.color.set(cielo); this.hemi.groundColor.set(suelo2); this.hemi.intensity = fuerza;
    const [colSol, fSol, posSol] = c?.sol || ['#fff4dd', 1.7, [-120, 200, 80]];
    this.sol.color.set(colSol); this.sol.intensity = fSol; this.sol.position.set(...posSol);
    this.podio = null;
  }

  // ------------------------------------------------------------------ karts
  kart(id, { color = '#e0413a', look = {}, nombre = '', esYo = false, vehiculo = 'clasico' } = {}) {
    let k = this.karts.get(id);
    const firma = JSON.stringify([color, look, nombre, esYo, vehiculo]);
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
    const chasis = [new THREE.Mesh(pintado, pintura), new THREE.Mesh(oscuro, negro)];
    cuerpo.add(...chasis);
    const volante = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 14), negro);
    volante.position.set(0, 0.86, -0.42);
    volante.rotation.x = -1.0;
    const escape = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 8), metal);
    escape.rotation.x = Math.PI / 2;
    escape.position.set(0.3, 0.5, 1.2);
    cuerpo.add(volante, escape);
    chasis.push(volante, escape);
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
    chasis.push(placa);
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
    // barrilete del club: se abre al salir volando de la rampa del estadio
    const barrilete = new THREE.Group();
    const tela = new THREE.Mesh(
      (this._bGeo ??= (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1.5, -1.7, 0, 0.2, 0, 0.35, 0.9, 0, 0, -1.5, 0, 0.35, 0.9, 1.7, 0, 0.2], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0, 0, 0.6, 0.5, 1, 0.5, 0, 0.5, 1, 1, 0.6], 2)); g.computeVertexNormals(); return g; })()),
      (this._bMat ??= new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: lienzo(128, 128, (c, W, H) => { c.fillStyle = LIMA; c.fillRect(0, 0, W, H); c.fillStyle = '#141413'; c.fillRect(0, H * 0.45, W, 10); c.font = '800 60px "Barlow Condensed", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('c', W / 2, H * 0.3); }) })),
    );
    tela.position.y = 2.5;
    barrilete.scale.setScalar(1.3);
    const hilos = new THREE.LineSegments((this._hGeo ??= new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.4, 0.9, 0), new THREE.Vector3(-1.6, 2.5, 0.2), new THREE.Vector3(0.4, 0.9, 0), new THREE.Vector3(1.6, 2.5, 0.2), new THREE.Vector3(0, 0.9, -0.3), new THREE.Vector3(0, 2.5, -1.4)])), (this._hMat ??= new THREE.LineBasicMaterial({ color: '#202320' })));
    barrilete.add(tela, hilos);
    barrilete.visible = false;
    cuerpo.add(barrilete);
    // piloto
    const piloto = crearPersona(THREE, look, { nombre, colorNombre: esYo ? LIMA : '#ffffff', sombras: false, tamCartel: 0.55, tamGlobo: 0.5 });
    piloto.grupo.scale.setScalar(0.82);
    piloto.grupo.position.set(0, 0.02, 0.3);
    // en la nieve no hay kart: va parado de costado arriba de una tabla de snowboard
    const ski = !!this.pista?.bajada;
    if (ski) {
      for (const p of chasis) p.visible = false;
      for (const r of ruedas) r.visible = false;
      const tabla = new THREE.Mesh((this._tablaGeo ??= (() => {
        const forma = new THREE.Shape();
        const L = 1.45, A = 0.36; // medio largo, medio ancho
        forma.moveTo(-A, -L + A); forma.absarc(0, -L + A, A, Math.PI, 0, false);
        forma.lineTo(A, L - A); forma.absarc(0, L - A, A, 0, Math.PI, false); forma.lineTo(-A, -L + A);
        return new THREE.ExtrudeGeometry(forma, { depth: 0.07, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.12, 0);
      })()), [new THREE.MeshLambertMaterial({ color }), new THREE.MeshLambertMaterial({ color: '#f4f1ea' })]);
      const raya = new THREE.Mesh((this._rayaGeo ??= new THREE.PlaneGeometry(0.18, 2.2).rotateX(-Math.PI / 2).translate(0, 0.125, 0)), (this._rayaMat ??= new THREE.MeshBasicMaterial({ color: '#141413' })));
      cuerpo.add(tabla, raya);
      piloto.grupo.position.set(0, 0.12, 0);
      piloto.grupo.rotation.y = Math.PI / 2; // de costado, como en el snowboard
      piloto.grupo.scale.setScalar(0.95);
    }
    // vehículo elegido: el modelo reemplaza al kart dibujado (el piloto va sentado arriba)
    const v = POR_ID_VEHICULO[vehiculo];
    if (v?.modelo && !ski) {
      cargarVehiculo(v).then((base) => {
        const kk = this.karts.get(id);
        if (!kk || kk.firma !== firma) return;
        for (const p of chasis) p.visible = false;
        for (const r of ruedas) r.visible = false;
        const m = base.clone(true);
        cuerpo.add(m);
        piloto.grupo.position.set(...v.asiento);
        piloto.grupo.scale.setScalar(v.piloto || 0.82);
      }).catch(() => {});
    }
    cuerpo.add(piloto.grupo);
    piloto.listo?.then?.(() => piloto.animar(ski ? 'quieto' : 'sentado', 0.016));
    this.scene.add(grupo);
    grupo.rotation.order = 'YXZ'; // rumbo, después la inclinación de costado (peralte)
    k = { id, grupo, cuerpo, ruedas, volante, fuego, chispas, chispaMat, piloto, pintura, barrilete, abre: 0, firma, vehiculo, giroRueda: 0, cuadro: 0, ski };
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
    k.cuerpo.rotation.z = -(e.giro || 0) * (k.ski ? 0.28 : 0.06) * Math.min(1, Math.abs(e.v) / 20); // el esquiador se acuesta en la curva
    k.cuerpo.rotation.x = e.aire ? (e.planea ? 0.06 : -0.12) : 0;
    // peralte: el kart se acuesta con la pista (los remotos lo sacan de dónde están)
    const incl = e.aire ? 0 : e.incl ?? (this.pista && e.s != null ? this.pista.punto(e.s).pe : 0);
    k.grupo.rotation.z += (-Math.atan(incl || 0) - k.grupo.rotation.z) * Math.min(1, dt * 8);
    k.abre += ((e.planea ? 1 : 0) - k.abre) * Math.min(1, dt * 6);
    k.barrilete.visible = k.abre > 0.03;
    if (k.barrilete.visible) { k.barrilete.scale.setScalar(1.3 * k.abre); k.barrilete.rotation.z = Math.sin(this.reloj * 3) * 0.08 - (e.giro || 0) * 0.25; }
    k.giroRueda += (e.v || 0) * dt / 0.3;
    for (const r of k.ruedas) r.rotation.x = k.giroRueda;
    k.ruedas[0].rotation.y = k.ruedas[1].rotation.y = -(e.giro || 0) * 0.4;
    k.volante.rotation.z = (e.giro || 0) * 0.9;
    const turbo = e.turbo > 0 || e.wooop > 0;
    k.fuego.visible = !!turbo;
    if (turbo) {
      k.fuego.scale.set(1, 1, 0.8 + Math.random() * 0.6);
      k.fuego.material.color.set(e.wooop > 0 ? LIMA : '#ff9a2a');
    }
    const brillo = e.wooop > 0 ? 0.5 + Math.sin(this.reloj * 20) * 0.3 : 0;
    k.pintura.emissive?.setScalar(brillo);
    const chispa = e.derrape && e.nivel > 0;
    for (const c of k.chispas) {
      c.visible = !!(chispa || (e.derrape && Math.random() < 0.3));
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
      k.piloto.animar(k.ski ? (e.trompo > 0 ? 'muerto' : 'quieto') : 'sentado', k.acum);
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

  fichaTomada(n, hasta) {
    if (this.lugaresFicha?.[n]) this.lugaresFicha[n].hasta = hasta;
  }

  // pantallas gigantes del estadio: posiciones en vivo (o el resultado)
  pantallas(titulo, filas) {
    const p = this.deco?.pantalla;
    if (!p) return;
    const g = p.lienzo.getContext('2d'), W = p.lienzo.width, H = p.lienzo.height;
    g.fillStyle = '#0d0f12'; g.fillRect(0, 0, W, H);
    g.fillStyle = LIMA; g.fillRect(0, 0, W, 40);
    g.fillStyle = '#141413'; g.font = '800 30px "Barlow Condensed", Arial Narrow, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(titulo, 14, 21);
    g.textAlign = 'right'; g.fillText('CARRERA DE ELIDIPRIMIO', W - 14, 21);
    filas.slice(0, 6).forEach((f, i) => {
      const yy = 62 + i * 32;
      g.fillStyle = i % 2 ? '#171a1f' : '#1f232a'; g.fillRect(0, yy - 15, W, 31);
      g.fillStyle = i === 0 ? '#f2c94c' : '#f4f1ea'; g.textAlign = 'left'; g.font = '800 26px "Barlow Condensed", Arial Narrow, sans-serif';
      g.fillText(`${i + 1}º`, 14, yy);
      g.fillStyle = f.color || '#f4f1ea'; g.fillRect(58, yy - 9, 6, 18);
      g.fillStyle = f.yo ? LIMA : '#f4f1ea'; g.fillText(String(f.nombre).toUpperCase().slice(0, 18), 74, yy);
      g.fillStyle = '#9aa0a8'; g.textAlign = 'right'; g.fillText(f.dato || '', W - 14, yy);
    });
    p.textura.needsUpdate = true;
  }

  // ------------------------------------------------------------------ podio 3D
  // top: [{ nombre, look, color }] del 1º al 3º. Arma el podio con los pilotos, la copa, papelitos y fuegos.
  armarPodio(top) {
    this.quitarPodio();
    const lugar = this.deco?.podio || (() => { const p = this.pista.punto(-30, this.pista.punto(-30).w + BANQUINA + 9); return { x: p.x, z: p.z, rumbo: p.rumbo - Math.PI / 2 }; })();
    const g = new THREE.Group();
    g.position.set(lugar.x, lugar.y || 0, lugar.z);
    g.rotation.y = lugar.rumbo;
    const alturas = [2.6, 1.8, 1.2], xs = [0, -3.1, 3.1];
    const blanco = new THREE.MeshLambertMaterial({ color: '#f4f1ea' });
    // base y alfombra
    const alfombra = new THREE.Mesh(new THREE.BoxGeometry(14, 0.12, 9), new THREE.MeshLambertMaterial({ color: '#141413' }));
    alfombra.position.y = 0.06;
    g.add(alfombra);
    const filo = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.1, 0.3), new THREE.MeshBasicMaterial({ color: LIMA }));
    filo.position.set(0, 0.1, 4.5);
    g.add(filo);
    const pilotos = [];
    top.slice(0, 3).forEach((t, i) => {
      if (!t) return;
      const numero = lienzo(128, 128, (c, W, H) => { c.fillStyle = ['#f2c94c', '#cfd5dc', '#d08a4e'][i]; c.fillRect(0, 0, W, H); c.fillStyle = '#141413'; c.font = '800 96px "Barlow Condensed", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), W / 2, H / 2 + 6); });
      const cajon = new THREE.Mesh(new THREE.BoxGeometry(3, alturas[i], 3), [blanco, blanco, new THREE.MeshLambertMaterial({ color: LIMA }), blanco, new THREE.MeshBasicMaterial({ map: numero }), blanco]);
      cajon.position.set(xs[i], alturas[i] / 2 + 0.12, 0);
      g.add(cajon);
      const p = crearPersona(THREE, t.look || {}, { nombre: t.nombre, colorNombre: i === 0 ? '#f2c94c' : '#ffffff', sombras: false, tamCartel: 0.7 });
      p.grupo.position.set(xs[i], alturas[i] + 0.12, 0);
      p.grupo.scale.setScalar(1.25);
      g.add(p.grupo);
      pilotos.push({ p, anim: i === 0 ? 'festeja' : 'saluda', t: Math.random() * 2 });
    });
    // la copa del club, arriba del ganador
    const oro = new THREE.MeshStandardMaterial({ color: '#f2c94c', metalness: 0.85, roughness: 0.25, emissive: '#4a3500' });
    const perfil = [[0, 0], [0.55, 0], [0.55, 0.12], [0.18, 0.2], [0.14, 0.55], [0.22, 0.7], [0.62, 0.95], [0.72, 1.55], [0.66, 1.6], [0.5, 1.12], [0, 1.0]].map(([px, py]) => new THREE.Vector2(px, py));
    const copa = new THREE.Group();
    copa.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 24), oro));
    for (const sg of [-1, 1]) { const asa = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 16, Math.PI), oro); asa.position.set(sg * 0.7, 1.2, 0); asa.rotation.z = sg * -Math.PI / 2; copa.add(asa); }
    copa.position.set(0, alturas[0] + 3.4, 0);
    copa.scale.setScalar(1.1);
    g.add(copa);
    // papelitos de colores (una sola pieza repetida)
    const N = this.calidad === 'baja' ? 160 : 360;
    const papelitos = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.24), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
    const datos = [];
    const colores = [LIMA, '#f2c94c', '#ff4fa3', '#3fd0ff', '#f4f1ea', '#e0413a'];
    for (let i = 0; i < N; i++) {
      datos.push({ x: (Math.random() - 0.5) * 16, y: 4 + Math.random() * 14, z: (Math.random() - 0.5) * 10, vy: 1.2 + Math.random() * 1.6, giro: Math.random() * 6, f: Math.random() * 6 });
      papelitos.setColorAt(i, new THREE.Color(colores[i % colores.length]));
    }
    g.add(papelitos);
    this.scene.add(g);
    this.podio = { g, pilotos, copa, papelitos, datos, fuegos: [], proximo: 0, t: 0, centro: new THREE.Vector3(lugar.x, (lugar.y || 0) + alturas[0] + 1.5, lugar.z), rumbo: lugar.rumbo };
  }

  quitarPodio() {
    if (!this.podio) return;
    this.scene.remove(this.podio.g);
    for (const f of this.podio.fuegos) this.scene.remove(f.m);
    this.podio.pilotos.forEach((x) => x.p.dispose?.());
    this.podio = null;
  }

  // la cámara gira despacio alrededor del podio
  camaraPodio(dt) {
    const P = this.podio;
    if (!P) return;
    const a = P.rumbo + Math.sin(P.t * 0.25) * 0.55;
    const desde = new THREE.Vector3(P.centro.x + Math.sin(a) * 14, P.centro.y + 3.2, P.centro.z + Math.cos(a) * 14);
    this.mirar(desde, P.centro);
  }

  animarPodio(dt) {
    const P = this.podio;
    if (!P) return;
    P.t += dt;
    for (const x of P.pilotos) { x.t += dt; x.p.animar(x.anim, dt); }
    P.copa.rotation.y += dt * 1.2;
    P.copa.position.y += Math.sin(P.t * 2) * 0.004;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler();
    P.datos.forEach((d, i) => {
      d.y -= d.vy * dt;
      if (d.y < 0.2) d.y = 12 + Math.random() * 6;
      d.giro += dt * 4;
      q.setFromEuler(eu.set(d.giro, d.giro * 0.7, 0));
      m4.compose(new THREE.Vector3(d.x + Math.sin(P.t + d.f) * 0.4, d.y, d.z), q, e);
      P.papelitos.setMatrixAt(i, m4);
    });
    P.papelitos.instanceMatrix.needsUpdate = true;
    // fuegos artificiales: cada tanto revienta uno arriba del podio
    P.proximo -= dt;
    if (P.proximo <= 0) {
      P.proximo = 0.55 + Math.random() * 0.7;
      const col = new THREE.Color().setHSL(Math.random(), 1, 0.6);
      const n = 40, pos = new Float32Array(n * 3), vel = [];
      const cx = P.centro.x + (Math.random() - 0.5) * 30, cy = P.centro.y + 16 + Math.random() * 12, cz = P.centro.z + (Math.random() - 0.5) * 30;
      for (let i = 0; i < n; i++) { pos.set([cx, cy, cz], i * 3); const v = new THREE.Vector3().randomDirection().multiplyScalar(7 + Math.random() * 4); vel.push(v); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: this._chispa || null }));
      this.scene.add(m);
      P.fuegos.push({ m, vel, t: 0 });
    }
    for (let i = P.fuegos.length - 1; i >= 0; i--) {
      const f = P.fuegos[i];
      f.t += dt;
      const pos = f.m.geometry.attributes.position;
      f.vel.forEach((v, j) => { v.y -= 6 * dt; v.multiplyScalar(1 - dt * 0.9); pos.setXYZ(j, pos.getX(j) + v.x * dt, pos.getY(j) + v.y * dt, pos.getZ(j) + v.z * dt); });
      pos.needsUpdate = true;
      f.m.material.opacity = Math.max(0, 1 - f.t / 1.6);
      if (f.t > 1.6) { this.scene.remove(f.m); f.m.geometry.dispose(); P.fuegos.splice(i, 1); }
    }
  }

  // al cruzar la meta: la cámara se pone adelante del kart y lo mira de frente
  camaraMeta(e, dt, t) {
    const fx = -Math.sin(e.h), fz = -Math.cos(e.h);
    const a = Math.min(1, t / 1.6), giro = Math.PI * (1 - (1 - a) * (1 - a)); // de atrás a adelante
    const dist = 7.5 - a * 1.5;
    const ox = -fx * Math.cos(giro) - fz * Math.sin(giro) * 0.6, oz = -fz * Math.cos(giro) + fx * Math.sin(giro) * 0.6;
    const objetivo = new THREE.Vector3(e.x + ox * dist, e.y + 2.4 - a * 0.8, e.z + oz * dist);
    this.camPos.lerp(objetivo, Math.min(1, dt * 5));
    this.camMira.lerp(new THREE.Vector3(e.x, e.y + 1.1, e.z), Math.min(1, dt * 6));
    this.camara.position.copy(this.camPos);
    this.camara.lookAt(this.camMira);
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
    if (this.fichas && this.lugaresFicha?.length) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(), eu = new THREE.Euler();
      const ahora = performance.now();
      this.lugaresFicha.forEach((c, i) => {
        const p = this.pista.punto(c.s, c.d);
        const k = c.hasta > ahora ? 0.001 : 1;
        q.setFromEuler(eu.set(0, this.reloj * 3 + i * 0.5, 0));
        m4.compose(new THREE.Vector3(p.x, p.y + 0.75 + Math.sin(this.reloj * 3 + i) * 0.1, p.z), q, e.set(k, k, k));
        this.fichas.setMatrixAt(i, m4);
      });
      this.fichas.instanceMatrix.needsUpdate = true;
    }
    this.deco?.animar?.(this.reloj);
    if (this.neonBordes && this.pista?.decorado === 'neon') this.neonBordes.forEach((m, i) => m.material.color.setHSL((this.reloj * 0.08 + (i ? 0.53 : 0.88)) % 1, 1, 0.6 + Math.sin(this.reloj * 4 + i) * 0.08));
    this.animarPodio(dt);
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
