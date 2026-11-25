// Póster de película en 3D para la portada: el elenco del club en pirámide, cada uno con sus animaciones,
// contraluces violeta y celeste, chispas que suben y la cámara que se acerca despacio.
import * as THREE from '/comun/vendor/three.module.min.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID } from '/comun/npcs.js';

// filas de adelante hacia atrás (la del medio de cada fila, al centro)
const FILAS_COMPU = [
  ['bigjeff', 'milei', 'paloma', 'trump', 'netanyahu'],
  ['charliekirk', 'dobro', 'teo', 'mati', 'trosman', 'batata'],
  ['ferchus', 'elidiprimio', 'brunorot', 'suti', 'maica', 'dorin', 'vicky'],
];
const FILAS_CEL = [
  ['milei', 'paloma', 'trump'],
  ['bigjeff', 'netanyahu', 'charliekirk', 'dobro'],
  ['teo', 'mati', 'trosman', 'ferchus'],
];
// gestos "de póster": se van turnando, cada uno a su ritmo
const EPICOS = ['festeja', 'musculos', 'pina', 'pavoneo', 'baila', 'patada', 'saluda'];
// los de adelante, siempre de pie y mirando a cámara (como en el póster)
const DE_PIE = ['musculos', 'festeja', 'pavoneo', 'saluda'];

export function montarPoster(canvas, { alCargar = () => {} } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog('#160c2e', 14, 30);
  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

  // luces: llave cálida de frente, contraluces violeta y celeste, y un toque lima desde abajo
  escena.add(new THREE.HemisphereLight('#c9b8ff', '#1a1030', 1.2));
  const llave = new THREE.DirectionalLight('#ffe6cc', 2.4); llave.position.set(-3, 6, -8); escena.add(llave);
  const violeta = new THREE.DirectionalLight('#9b5cff', 5); violeta.position.set(-6, 5, 8); escena.add(violeta);
  const celeste = new THREE.DirectionalLight('#38c8ff', 4.2); celeste.position.set(7, 4, 7); escena.add(celeste);
  const lima = new THREE.PointLight('#c5f04a', 18, 14, 2); lima.position.set(0, -0.5, -2.5); escena.add(lima);

  // chispas que suben
  const N = 420, pos = new Float32Array(N * 3), vel = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 22; pos[i * 3 + 1] = Math.random() * 9 - 1; pos[i * 3 + 2] = Math.random() * 12 - 3; vel[i] = 0.25 + Math.random() * 0.7; }
  const geoChispas = new THREE.BufferGeometry(); geoChispas.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const puntito = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#ffd9a8'); r.addColorStop(1, 'rgba(255,160,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const chispas = new THREE.Points(geoChispas, new THREE.PointsMaterial({ size: 0.09, map: puntito, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffc88a' }));
  escena.add(chispas);

  // rayos de luz detrás del elenco
  const haz = (color, x, rot, ancho) => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d');
    const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 8, 256);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, 30), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(x, 3, 9); m.rotation.z = rot; m.rotation.y = Math.PI; escena.add(m); return m;
  };
  const haces = [haz('#9b5cff', -3, 0.5, 0.5), haz('#38c8ff', 3.5, -0.45, 0.35), haz('#ffffff', 0.5, 0.08, 0.18), haz('#c5f04a', -6, 0.9, 0.25)];

  const personas = [];
  let filas = innerWidth < 700 ? FILAS_CEL : FILAS_COMPU;
  // los personajes miran a -Z: la cámara va de ese lado
  filas.forEach((fila, f) => {
    const sep = f === 0 ? 1.45 : 1.3, z = f * 1.7, y = f * 0.62, medio = (fila.length - 1) / 2;
    fila.forEach((id, i) => {
      const n = POR_ID[id];
      if (!n) return;
      const x = (i - medio) * sep * (1 + f * 0.08);
      const quien = { id, x, y, z, rot: -(i - medio) * 0.12, gesto: 'quieto', hasta: 0, p: null, aparece: 0, fila: f };
      quien.retraso = 0.15 + f * 0.25 + Math.abs(i - medio) * 0.12;
      personas.push(quien);
    });
  });
  // se cargan de a uno (adelante primero) para no trabar la página
  (async () => {
    for (const q of [...personas].sort((a, b) => a.fila - b.fila || Math.abs(a.x) - Math.abs(b.x))) {
      try {
        const { contagia, alBailar, ...look } = POR_ID[q.id].look;
        const p = crearPersona(THREE, { ...look, travesuras: {} }, { sombras: false });
        await p.listo;
        p.grupo.position.set(q.x, q.y - 2.5, q.z);
        p.grupo.rotation.y = q.rot;
        p.grupo.traverse((o) => { if (o.isSprite) o.visible = false; });
        escena.add(p.grupo);
        q.p = p; q.aparece = reloj;
        q.hasta = reloj + q.retraso + 0.8;
        alCargar(personas.filter((x) => x.p).length, personas.length);
      } catch {}
    }
  })();

  function medir() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
  }
  addEventListener('resize', medir);
  medir();

  let reloj = 0, antes = performance.now(), activo = true, raf = 0, mx = 0, my = 0, mxs = 0, mys = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
  const vis = new IntersectionObserver(([e]) => { activo = e.isIntersecting; if (activo && !raf) raf = requestAnimationFrame(cuadro); });
  vis.observe(canvas);

  function cuadro(ms) {
    raf = activo ? requestAnimationFrame(cuadro) : 0;
    const dt = Math.min(0.05, (ms - antes) / 1000); antes = ms; reloj += dt;
    // cámara: baja, mirando un poco para arriba (plano heroico), acercándose despacio y siguiendo el mouse
    mxs += (mx - mxs) * Math.min(1, dt * 2); mys += (my - mys) * Math.min(1, dt * 2);
    const cel = innerWidth < 700, acerca = Math.min(1, reloj / 9);
    const dist = (cel ? 17 : 11.2) - acerca * 1.2;
    camara.position.set(mxs * 1.6 + Math.sin(reloj * 0.15) * 0.4, 0.4 - mys * 0.6, -dist);
    camara.lookAt(0, cel ? -1.05 : 0.35, 1.5);
    for (const q of personas) {
      if (!q.p) continue;
      // suben desde abajo, con rebote
      const t = Math.max(0, Math.min(1, (reloj - q.aparece - q.retraso * 0.4) / 0.9));
      const s = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * 4.5) : 1;
      q.p.grupo.position.y = q.y - 2.5 * (1 - s);
      // gestos épicos que se turnan
      if (reloj > q.hasta) {
        const lista = q.fila === 0 ? DE_PIE : EPICOS;
        q.gesto = q.gesto === 'quieto' ? lista[Math.floor(Math.random() * lista.length)] : 'quieto';
        q.hasta = reloj + (q.gesto === 'quieto' ? 1.6 + Math.random() * 2.4 : 2.2 + Math.random() * 1);
      }
      q.p.animar('g-' + q.gesto, dt);
      if ((q.oculta = (q.oculta || 0) + 1) % 20 === 0) q.p.grupo.traverse((o) => { if (o.isSprite) o.visible = false; }); // sin globos ni carteles
    }
    // chispas
    const a = geoChispas.attributes.position.array;
    for (let i = 0; i < N; i++) { a[i * 3 + 1] += vel[i] * dt; a[i * 3] += Math.sin(reloj + i) * dt * 0.1; if (a[i * 3 + 1] > 8) a[i * 3 + 1] = -1.5; }
    geoChispas.attributes.position.needsUpdate = true;
    haces.forEach((m, i) => (m.material.opacity = 0.22 + Math.sin(reloj * (0.6 + i * 0.2) + i) * 0.12));
    lima.intensity = 14 + Math.sin(reloj * 2) * 4;
    renderer.render(escena, camara);
  }
  raf = requestAnimationFrame(cuadro);
  return { personas };
}
