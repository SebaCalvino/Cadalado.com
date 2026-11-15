// La Carrera de Elidiprimio: lo que rodea a cada pista. El colegio es liviano (notebooks); el estadio es más pesado.
// Cada función recibe { THREE, mundo, pista, u } donde `u` son las herramientas de la escena:
// lienzo (textura dibujada), izq (punto al costado de la pista), cinta, lejos, azar y calidad.
import { BANQUINA } from './pista.js';
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { PISTAS_ACTIVAS } from '/comun/susurro.js';

const LIMA = '#c5f04a';

function letrero(THREE, u, texto, { fondo = '#1e3a5f', color = '#f4f1ea', w = 512, h = 96, tam = 60 } = {}) {
  return u.lienzo(w, h, (g, W, H) => {
    g.fillStyle = fondo;
    g.fillRect(0, 0, W, H);
    g.fillStyle = color;
    g.font = `800 ${tam}px "Barlow Condensed", Arial Narrow, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(texto, W / 2, H / 2 + 3);
  });
}

// ------------------------------------------------------------------ Circuito del Colegio
export function colegio({ THREE, mundo, pista, u }) {
  const { azar } = u;
  const { cant, y, w, curva } = pista;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3();
  // árboles (dos piezas repetidas), lejos de la pista
  const cuantos = u.calidad === 'baja' ? 140 : 260;
  const arboles = [];
  for (let t = 0; arboles.length < cuantos && t < cuantos * 6; t++) {
    const px = -260 + azar() * 560, pz = -330 + azar() * 460;
    if (u.lejos(px, pz, 6)) arboles.push([px, pz, 0.8 + azar() * 0.7]);
  }
  const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6), new THREE.MeshLambertMaterial({ color: '#6b4a2b' }), arboles.length);
  const copa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 0), new THREE.MeshLambertMaterial({ color: '#3f7f34', flatShading: true }), arboles.length);
  arboles.forEach(([px, pz, k], i) => {
    m4.compose(new THREE.Vector3(px, 1.2 * k, pz), q, e.set(k, k, k));
    tronco.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(px, 3.6 * k, pz), q.setFromEuler(new THREE.Euler(0, azar() * 6, 0)), e.set(k, k * 1.15, k));
    copa.setMatrixAt(i, m4);
    copa.setColorAt(i, new THREE.Color().setHSL(0.27 + azar() * 0.06, 0.45, 0.3 + azar() * 0.1));
  });
  q.identity();
  mundo.add(tronco, copa);

  // el colegio: edificios con ventanas
  const ventanas = u.lienzo(256, 256, (g, W, H) => {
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
      const l = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(ancho * 0.8, 16), 3), new THREE.MeshBasicMaterial({ map: letrero(THREE, u, nombre) }));
      l.position.set(0, alto / 2 - 1.8, largo / 2 + 0.05);
      b.add(l);
      const l2 = l.clone();
      l2.position.z = -largo / 2 - 0.05;
      l2.rotation.y = Math.PI;
      b.add(l2);
    }
  };
  for (const c of [
    [40, -70, 46, 12, 22, 0.1, 'COLEGIO'],
    [-30, -130, 30, 9, 18, -0.4, 'GIMNASIO'],
    [110, -85, 22, 8, 16, 0.6, 'BIBLIOTECA'],
    [-75, -60, 16, 7, 14, 0.2, 'BUFFET'],
    [230, -60, 36, 14, 20, 1.4, null],
    [-190, -90, 30, 12, 20, 1.2, null],
    [60, -230, 40, 10, 18, 0.05, null],
    [-60, 60, 34, 10, 16, 0, null],
  ]) if (u.lejos(c[0], c[1], 14)) edificio(...c);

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

  // conos en las curvas cerradas (afuera del muro)
  const conos = [];
  for (let i = 0; i < cant; i += 9) if (Math.abs(curva[i]) > 0.02) conos.push(u.izq(i, Math.sign(curva[i]) * (w[i] + BANQUINA + 1.2)).concat(y[i]));
  const cono = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 0.9, 8), new THREE.MeshLambertMaterial({ color: '#ff7a1a' }), conos.length);
  conos.forEach(([px, pz, py], i) => {
    m4.compose(new THREE.Vector3(px, py + 0.45, pz), q, e.set(1, 1, 1));
    cono.setMatrixAt(i, m4);
  });
  mundo.add(cono);
  // dónde se arma el podio: al lado de la largada, del lado de adentro
  const pp = pista.punto(-30, pista.punto(-30).w + BANQUINA + 9);
  return { podio: { x: pp.x, z: pp.z, rumbo: pp.rumbo - Math.PI / 2 }, cielo: null };
}

// ------------------------------------------------------------------ Estadio del Club
// La pista da la vuelta a un óvalo: dos medias lunas (centros E y O) unidas por dos rectas.
const E = { x: 150, z: -75 }, O = { x: -190, z: -75 }, R = 75;

export function estadio({ THREE, mundo, pista, u }) {
  const { azar } = u;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3();
  // contorno del estadio a `r` metros del eje del óvalo: lista de [x, z, nx, nz] (n mira para afuera)
  const contorno = (r, pasoM = 6) => {
    const pts = [];
    const recta = E.x - O.x;
    const nR = Math.round(recta / pasoM), nC = Math.round((Math.PI * r) / pasoM);
    for (let i = 0; i < nR; i++) pts.push([O.x + (recta * i) / nR, E.z + r, 0, 1]); // recta principal (sur)
    for (let i = 0; i < nC; i++) { const a = Math.PI / 2 - (Math.PI * i) / nC; pts.push([E.x + Math.cos(a) * r, E.z + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
    for (let i = 0; i < nR; i++) pts.push([E.x - (recta * i) / nR, E.z - r, 0, -1]); // recta opuesta (norte)
    for (let i = 0; i < nC; i++) { const a = -Math.PI / 2 - (Math.PI * i) / nC; pts.push([O.x + Math.cos(a) * r, O.z + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
    return pts;
  };
  // superficie entre dos contornos (r1 a altura y1, r2 a altura y2), con la textura repetida a lo largo
  const anillo = (r1, y1, r2, y2, material, repetir = 40) => {
    const a = contorno(r1), n = a.length;
    const pos = [], uv = [], idx = [];
    let largo = 0;
    for (let i = 0; i <= n; i++) {
      const p = a[i % n];
      if (i) largo += Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]);
      pos.push(p[0], y1, p[1], p[0] + p[2] * (r2 - r1), y2, p[1] + p[3] * (r2 - r1));
      uv.push(largo / repetir, 0, largo / repetir, 1);
      if (i) idx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material);
    mundo.add(m);
    return m;
  };

  // explanada de cemento entre el muro de la pista y las tribunas
  const cemento = u.lienzo(128, 128, (g, W, H) => {
    g.fillStyle = '#8f9499';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${azar() < 0.5 ? '60,64,70' : '190,195,200'},.18)`; g.fillRect(azar() * W, azar() * H, 3, 3); }
    g.strokeStyle = 'rgba(40,44,50,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, W, H);
  });
  cemento.wrapS = cemento.wrapT = THREE.RepeatWrapping;
  const RI = R + 28; // donde arrancan las tribunas
  const RO = RI + 52; // donde terminan
  const ALTO = 34;
  anillo(R + 13.5, 0.03, RI, 0.03, new THREE.MeshLambertMaterial({ map: cemento }), 8);

  // tribunas: una rampa con la gente pintada (miles de puntitos de colores), frente con carteles y techo
  const gente = u.lienzo(1024, 512, (g, W, H) => {
    g.fillStyle = '#2a2f3a';
    g.fillRect(0, 0, W, H);
    const colores = ['#e0413a', '#2f80ed', '#f2c94c', '#f4f1ea', '#c5f04a', '#ff4fa3', '#f2994a', '#56ccf2', '#9b51e0', '#ffffff'];
    for (let fila = 0; fila < 26; fila++) {
      const yy = H - 14 - fila * 19;
      g.fillStyle = fila % 2 ? '#343a47' : '#3b4252';
      g.fillRect(0, yy - 6, W, 19);
      for (let x0 = 4; x0 < W; x0 += 13) {
        if (azar() < 0.08) continue; // algún asiento vacío
        // sectores con la hinchada de lima
        const hincha = Math.sin(x0 * 0.012 + fila * 0.4) > 0.72;
        g.fillStyle = hincha ? (azar() < 0.8 ? LIMA : '#141413') : colores[Math.floor(azar() * colores.length)];
        g.fillRect(x0, yy, 8, 9);
        g.fillStyle = ['#f0cfb4', '#d9a982', '#b98463', '#8d5b3e'][Math.floor(azar() * 4)];
        g.fillRect(x0 + 1.5, yy - 5, 5, 5);
      }
    }
  });
  gente.wrapS = THREE.RepeatWrapping;
  const tribunas = anillo(RI, 3.2, RO, ALTO, new THREE.MeshLambertMaterial({ map: gente, emissive: '#ffffff', emissiveMap: gente, emissiveIntensity: 0.22, side: THREE.DoubleSide }), 46);
  // frente de la tribuna con publicidad
  const frente = u.lienzo(1024, 96, (g, W, H) => {
    const panel = (x0, fondo, texto, color) => {
      g.fillStyle = fondo; g.fillRect(x0, 0, W / 4, H);
      g.fillStyle = color; g.font = '800 58px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(texto, x0 + W / 8, H / 2 + 3);
    };
    panel(0, '#141413', 'ESTADIO DEL CLUB', LIMA);
    panel(W / 4, LIMA, 'CADALADO', '#141413');
    panel(W / 2, '#1e3a5f', 'CASINO DOBRO', '#f2c94c');
    panel((3 * W) / 4, '#f4f1ea', 'DALE MXD', '#141413');
  });
  frente.wrapS = THREE.RepeatWrapping;
  anillo(RI, 0, RI, 3.2, new THREE.MeshBasicMaterial({ map: frente, side: THREE.DoubleSide }), 64);
  const oscuro = new THREE.MeshLambertMaterial({ color: '#1d2026', side: THREE.DoubleSide });
  anillo(RO, 0, RO, ALTO + 7, oscuro); // pared de atrás
  anillo(RO - 26, ALTO + 13, RO + 3, ALTO + 7, new THREE.MeshLambertMaterial({ color: '#e9ebee', side: THREE.DoubleSide })); // techo
  // borde de luz del techo (una tira que brilla)
  anillo(RO - 26.5, ALTO + 12.4, RO - 26, ALTO + 13.2, new THREE.MeshBasicMaterial({ color: '#fff6d8', side: THREE.DoubleSide }));

  // torres de luces
  const lampara = u.lienzo(128, 64, (g, W, H) => {
    g.fillStyle = '#2a2d33'; g.fillRect(0, 0, W, H);
    for (let fy = 0; fy < 3; fy++) for (let fx = 0; fx < 6; fx++) {
      const gr = g.createRadialGradient(11 + fx * 21, 11 + fy * 21, 1, 11 + fx * 21, 11 + fy * 21, 10);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#fff3c0'); gr.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = gr; g.fillRect(fx * 21, fy * 21, 22, 22);
    }
  });
  const brillo = u.lienzo(64, 64, (g, W) => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,225,.95)'); gr.addColorStop(0.3, 'rgba(255,240,190,.45)'); gr.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, W);
  });
  const poste = new THREE.MeshLambertMaterial({ color: '#5b616b' });
  const todo = contorno(RO + 6, 4);
  for (let k = 0; k < 8; k++) {
    const p = todo[Math.floor((todo.length * (k + 0.5)) / 8)];
    const torre = new THREE.Group();
    const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 72, 8), poste);
    palo.position.y = 36;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 1.2), [poste, poste, poste, poste, new THREE.MeshBasicMaterial({ map: lampara }), poste]);
    panel.position.y = 74;
    panel.rotation.x = 0.35;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.setScalar(60);
    halo.position.set(0, 74, 2);
    torre.add(palo, panel, halo);
    torre.position.set(p[0], 0, p[1]);
    torre.rotation.y = Math.atan2(-p[2], -p[3]); // mira hacia adentro
    mundo.add(torre);
  }

  // pantallas gigantes (las actualiza el juego con las posiciones)
  const lienzoPantalla = document.createElement('canvas');
  lienzoPantalla.width = 512;
  lienzoPantalla.height = 256;
  const texPantalla = new THREE.CanvasTexture(lienzoPantalla);
  texPantalla.colorSpace = THREE.SRGBColorSpace;
  const marco = new THREE.MeshLambertMaterial({ color: '#14161a' });
  const pantalla = (px, py, pz, rot) => {
    const gp = new THREE.Group();
    gp.add(new THREE.Mesh(new THREE.BoxGeometry(50, 26, 2), marco));
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(47, 23.5), new THREE.MeshBasicMaterial({ map: texPantalla }));
    cara.position.z = 1.05;
    gp.add(cara);
    for (const sx of [-18, 18]) {
      const pata = new THREE.Mesh(new THREE.BoxGeometry(2, py, 2), marco);
      pata.position.set(sx, -py / 2 - 13, -0.5);
      gp.add(pata);
    }
    gp.position.set(px, py + 13, pz);
    gp.rotation.y = rot;
    mundo.add(gp);
  };
  pantalla(E.x + RO - 12, ALTO + 2, E.z, -Math.PI / 2); // atrás del curvón, mira al oeste
  pantalla(-20, ALTO + 2, E.z - RO + 12, 0); // tribuna norte, mira al sur
  pantalla(O.x - RO + 12, ALTO + 2, O.z, Math.PI / 2); // atrás de la curva alta

  // boxes: edificio largo del lado de adentro de la recta principal
  const persianas = u.lienzo(512, 128, (g, W, H) => {
    g.fillStyle = '#e7e2d6'; g.fillRect(0, 0, W, H);
    g.fillStyle = LIMA; g.fillRect(0, 0, W, 16);
    g.fillStyle = '#141413'; g.fillRect(0, 16, W, 6);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = '#3a3f4a'; g.fillRect(10 + i * 72, 44, 56, 84);
      g.strokeStyle = '#555b68'; g.lineWidth = 2;
      for (let l = 52; l < 128; l += 9) { g.beginPath(); g.moveTo(10 + i * 72, l); g.lineTo(66 + i * 72, l); g.stroke(); }
      g.fillStyle = '#141413'; g.font = '800 14px Barlow, Arial'; g.textAlign = 'center';
      g.fillText(['VOLCHO', 'MARTI', 'DOBRO', 'TEO', 'MAICA', 'FAUR', PISTAS_ACTIVAS ? 'A.' : 'JULO'][i], 38 + i * 72, 39);
    }
    // el box de A.: cerrado, con un cartelito pegado
    if (PISTAS_ACTIVAS) {
      g.fillStyle = '#f2e9d4'; g.fillRect(452 + 4, 70, 48, 26);
      g.fillStyle = '#c23b3b'; g.font = '800 10px Barlow, Arial'; g.fillText('NO MOLESTAR', 480, 80); g.fillText('NI SALUDAR', 480, 92);
    }
  });
  persianas.wrapS = THREE.RepeatWrapping;
  persianas.repeat.set(2, 1);
  const pared = new THREE.MeshLambertMaterial({ map: persianas });
  const boxes = new THREE.Mesh(new THREE.BoxGeometry(110, 7, 12), [marco, marco, new THREE.MeshLambertMaterial({ color: '#cfd3d8' }), marco, pared, pared]);
  boxes.position.set(92, 3.5, -24);
  mundo.add(boxes);
  const cartelBoxes = new THREE.Mesh(new THREE.PlaneGeometry(26, 4), new THREE.MeshBasicMaterial({ map: letrero(THREE, u, 'BOXES · ELIDIPRIMIO', { fondo: '#141413', color: LIMA }) }));
  cartelBoxes.position.set(92, 9.4, -18.2);
  mundo.add(cartelBoxes);

  // el campo: el logo del club pintado en el pasto, una laguna y árboles
  const logo = u.lienzo(256, 256, (g, W) => {
    g.clearRect(0, 0, W, W);
    g.fillStyle = 'rgba(244,241,234,.9)'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.fillStyle = '#5a8c38'; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
    g.fillStyle = 'rgba(197,240,74,.95)'; g.beginPath(); g.arc(128, 128, 84, 0, 7); g.fill();
    g.fillStyle = '#141413'; g.font = '800 150px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('c', 128, 118);
  });
  const pintado = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false }));
  pintado.rotation.x = -Math.PI / 2;
  pintado.position.set(E.x - 6, 0.04, E.z);
  mundo.add(pintado);
  const laguna = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshLambertMaterial({ color: '#3f8fc4', emissive: '#12344d' }));
  laguna.rotation.x = -Math.PI / 2;
  laguna.scale.set(1.25, 0.8, 1);
  laguna.position.set(O.x + 6, 0.05, O.z - 4);
  mundo.add(laguna);
  const arboles = [];
  for (let t = 0; arboles.length < 70 && t < 900; t++) {
    const px = -250 + azar() * 470, pz = -140 + azar() * 130;
    const enLaguna = ((px - (O.x + 6)) / 40) ** 2 + ((pz - (O.z - 4)) / 27) ** 2 < 1;
    const enLogo = Math.hypot(px - (E.x - 6), pz - E.z) < 44;
    const enBoxes = Math.abs(px - 92) < 62 && Math.abs(pz + 24) < 12;
    const enPodio = Math.hypot(px + 118, pz + 34) < 36;
    if (!enLaguna && !enLogo && !enBoxes && !enPodio && u.lejos(px, pz, 7)) arboles.push([px, pz, 0.9 + azar() * 0.8]);
  }
  const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4, 6), new THREE.MeshLambertMaterial({ color: '#6b4a2b' }), arboles.length);
  const copa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 0), new THREE.MeshLambertMaterial({ color: '#3f7f34', flatShading: true }), arboles.length);
  arboles.forEach(([px, pz, k], i) => {
    m4.compose(new THREE.Vector3(px, 1.2 * k, pz), q, e.set(k, k, k));
    tronco.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(px, 3.6 * k, pz), q, e.set(k, k * 1.15, k));
    copa.setMatrixAt(i, m4);
    copa.setColorAt(i, new THREE.Color().setHSL(0.27 + azar() * 0.06, 0.45, 0.3 + azar() * 0.1));
  });
  mundo.add(tronco, copa);

  // dirigible del club dando vueltas arriba del estadio
  const tela = u.lienzo(512, 256, (g, W, H) => {
    g.fillStyle = LIMA; g.fillRect(0, 0, W, H);
    g.fillStyle = '#141413'; g.fillRect(0, H * 0.72, W, H * 0.06);
    g.font = '800 110px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('DALE MXD', W / 4, H * 0.42);
    g.fillText('CADALADO', (3 * W) / 4, H * 0.42);
  });
  const dirigible = new THREE.Group();
  const globo = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 14), new THREE.MeshLambertMaterial({ map: tela, emissive: '#3a4a10' }));
  globo.scale.set(2.6, 1, 1);
  const cabina = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 3), marco);
  cabina.position.y = -9.6;
  dirigible.add(globo, cabina);
  for (const [ry, rz] of [[1, 0], [0, 1]]) {
    const aleta = new THREE.Mesh(new THREE.BoxGeometry(6, ry ? 12 : 0.4, rz ? 12 : 0.4), marco);
    aleta.position.x = -21;
    dirigible.add(aleta);
  }
  mundo.add(dirigible);

  // cielo de atardecer (media esfera con degradé) para que las luces del estadio se luzcan
  const cielo = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 12),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, map: u.lienzo(8, 256, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#16224a'); gr.addColorStop(0.3, '#2d4a8c'); gr.addColorStop(0.44, '#7f7fb8'); gr.addColorStop(0.5, '#f0a67a'); gr.addColorStop(0.53, '#ffcf9a'); gr.addColorStop(1, '#ffcf9a');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }) }),
  );
  mundo.add(cielo);

  return {
    podio: { x: -118, z: -34, rumbo: Math.PI }, // del lado de adentro, de cara a la tribuna principal
    cielo: { fondo: '#f0a67a', niebla: ['#d9a98e', 260, 900], lejos: 1100, ambiente: ['#ffe9d2', '#4a5a3a', 1.35], sol: ['#ffd9a8', 1.5, [-300, 160, -40]] },
    pantalla: { lienzo: lienzoPantalla, textura: texPantalla },
    animar(t) {
      dirigible.position.set(-20 + Math.cos(t * 0.05) * 150, 95 + Math.sin(t * 0.3) * 3, -75 + Math.sin(t * 0.05) * 70);
      dirigible.rotation.y = -t * 0.05 - Math.PI / 2;
      tribunas.material.emissiveIntensity = 0.2 + Math.sin(t * 3) * 0.03; // la tribuna "titila" un poco
    },
  };
}

// ------------------------------------------------------------------ mapas de modelo 3D
// Carga el modelo del mapa (con el asfalto a la altura 0) y lo agrega al mundo.
function cargarMapa(THREE, mundo, pista, alListo) {
  const m = pista.modelo;
  new GLTFLoader().load(new URL(`../modelos/${m.archivo}.glb`, import.meta.url).href, (g) => {
    // se envuelve: el modelo puede traer su propia escala en la raíz y no hay que pisarla
    const esc = new THREE.Group(); esc.add(g.scene);
    esc.scale.setScalar(m.escala);
    esc.position.y = m.alto;
    esc.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; if (o.material) o.material.side = THREE.FrontSide; } });
    mundo.add(esc);
    alListo?.(esc);
  });
}
// cartel colgante con texto (dos caras)
function pasacalle(THREE, u, texto, { fondo = LIMA, color = '#141413', w = 30, h = 3.2 } = {}) {
  const t = letrero(THREE, u, texto, { fondo, color, w: 1024, h: 110, tam: 78 });
  // dos caras, así se lee bien de los dos lados (no espejado)
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: t });
  const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  b.rotation.y = Math.PI; g.add(a, b);
  return g;
}
// textura con la foto de Elidiprimio (la del casillero) y una frase
function cartelElidi(THREE, u, frase, fondo = LIMA) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640;
  const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, 512, 640);
  g.fillStyle = '#141413'; g.fillRect(0, 520, 512, 120);
  g.fillStyle = fondo === LIMA ? LIMA : '#f4f1ea'; g.font = '800 54px "Barlow Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(frase, 256, 580);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.onload = () => { g.drawImage(img, 6, 10, 500, 500); tex.needsUpdate = true; };
  img.src = '/img/personajes/elidiprimio.webp';
  return tex;
}

// ------------------------------------------------------------------ Autódromo de Elidiprimio
export function autodromo({ THREE, mundo, pista, u }) {
  const S = pista.modelo.escala;
  cargarMapa(THREE, mundo, pista);
  // piso de alrededor (el modelo termina en un borde)
  const borde = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ color: '#4e7a36' }));
  borde.rotation.x = -Math.PI / 2; borde.position.y = -6;
  mundo.add(borde);
  const marco = new THREE.MeshLambertMaterial({ color: '#14161a' });

  // pasacalles con frases de Elidiprimio arriba de las rectas
  const frases = ['¿QUÉ HACEN, MANGA DE WOPS?', 'DALE MXD, DALE DALE MXD', '¡BAJEN A DESAYUNAR!', 'WOOOOOOOOOOOP', '¡QUE SE VAN LOS MICROS, WOP!'];
  const colgados = [];
  [[0.18, 0], [0.5, 1], [0.78, 2], [0.95, 3], [0.33, 4]].forEach(([f, i]) => {
    const p = pista.punto(f * pista.L);
    const pc = pasacalle(THREE, u, frases[i], i % 2 ? { fondo: '#141413', color: LIMA } : {});
    pc.position.set(p.x, 8.5, p.z);
    pc.rotation.y = p.rumbo;
    mundo.add(pc);
    for (const lado of [-1, 1]) {
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10, 0.5), marco);
      poste.position.set(p.x + p.tz * lado * (p.w + 2.5), 5, p.z - p.tx * lado * (p.w + 2.5));
      mundo.add(poste);
    }
    pc.scale.x = (p.w * 2 + 5) / 30;
    colgados.push(pc);
  });

  // banderas que flamean a lo largo de la recta de arriba (por afuera)
  const banderas = [];
  const geoBandera = () => new THREE.PlaneGeometry(3, 1.8, 10, 1);
  for (let i = 0; i < 12; i++) {
    const p = pista.punto((i / 12) * pista.L * 0.32 - pista.L * 0.06, -(pista.w[0] + 7));
    const asta = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 6), marco);
    asta.position.set(p.x, 3.5, p.z);
    const geo = geoBandera();
    const tela = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: i % 3 === 0 ? LIMA : i % 3 === 1 ? '#141413' : '#ff6b2c', side: THREE.DoubleSide }));
    tela.position.set(p.x + 1.5, 6.1, p.z);
    mundo.add(asta, tela);
    banderas.push({ geo, base: Float32Array.from(geo.attributes.position.array), fase: i * 0.7 });
  }

  // Elidiprimio gigante (cartón) en el medio de la pista, saludando
  const gigante = new THREE.Group();
  const carton = new THREE.Mesh(new THREE.PlaneGeometry(14, 17.5), new THREE.MeshBasicMaterial({ map: cartelElidi(THREE, u, 'WOOOP'), side: THREE.DoubleSide }));
  carton.position.y = 9.5;
  const pata = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), marco); pata.position.y = 0.5;
  gigante.add(carton, pata);
  gigante.position.set(0.25 * S, 0, 0.0 * S);
  mundo.add(gigante);
  // globo con "WOOOP" que aparece arriba del gigante de vez en cuando
  const globo = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), new THREE.MeshBasicMaterial({ map: letrero(THREE, u, '¿QUÉ HACEN, WOPS?', { fondo: '#ffffff', color: '#141413', w: 768, h: 160, tam: 92 }), transparent: true, side: THREE.DoubleSide }));
  globo.position.set(0, 21, 0);
  gigante.add(globo);

  // dirigible con la cara de Elidiprimio
  const dirigible = new THREE.Group();
  const tela = u.lienzo(512, 256, (g, W, H) => {
    g.fillStyle = '#141413'; g.fillRect(0, 0, W, H);
    g.fillStyle = LIMA; g.fillRect(0, H * 0.72, W, H * 0.06);
    g.font = '800 96px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MAXDREAM', W / 4, H * 0.42);
    g.fillText('ELIDIPRIMIO', (3 * W) / 4, H * 0.42);
  });
  const globoD = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 14), new THREE.MeshLambertMaterial({ map: tela, emissive: '#1a1a1a' }));
  globoD.scale.set(2.6, 1, 1);
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(9, 11), new THREE.MeshBasicMaterial({ map: cartelElidi(THREE, u, 'MXD', '#141413'), side: THREE.DoubleSide }));
  cara.position.set(0, -2, 9.2);
  const cara2 = cara.clone(); cara2.position.z = -9.2; cara2.rotation.y = Math.PI;
  const cabina = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 3), marco); cabina.position.y = -9.6;
  dirigible.add(globoD, cara, cara2, cabina);
  mundo.add(dirigible);

  // pantallas gigantes (las actualiza el juego con las posiciones)
  const lienzoPantalla = document.createElement('canvas');
  lienzoPantalla.width = 512; lienzoPantalla.height = 256;
  const texPantalla = new THREE.CanvasTexture(lienzoPantalla);
  texPantalla.colorSpace = THREE.SRGBColorSpace;
  for (const [px, pz, rot] of [[-0.05 * S, -0.06 * S, Math.PI], [-0.05 * S, 0.09 * S, 0]]) {
    const gp = new THREE.Group();
    gp.add(new THREE.Mesh(new THREE.BoxGeometry(30, 15.5, 1.2), marco));
    const caraP = new THREE.Mesh(new THREE.PlaneGeometry(28, 14), new THREE.MeshBasicMaterial({ map: texPantalla }));
    caraP.position.z = 0.65; gp.add(caraP);
    for (const sx of [-10, 10]) { const pt = new THREE.Mesh(new THREE.BoxGeometry(1, 10, 1), marco); pt.position.set(sx, -12, 0); gp.add(pt); }
    gp.position.set(px, 18, pz); gp.rotation.y = rot;
    mundo.add(gp);
  }

  return {
    podio: { x: -0.5 * S, z: 0.02 * S, rumbo: Math.PI },
    cielo: { fondo: '#9fd3ee', niebla: ['#cfe8f5', 260, 900], lejos: 1100, ambiente: ['#f2f7ff', '#5c6b4a', 1.5], sol: ['#fff4dd', 1.6, [-200, 300, 120]] },
    pantalla: { lienzo: lienzoPantalla, textura: texPantalla },
    animar(t) {
      dirigible.position.set(Math.cos(t * 0.06) * 0.7 * S, 70 + Math.sin(t * 0.4) * 2, Math.sin(t * 0.06) * 0.35 * S);
      dirigible.rotation.y = -t * 0.06 - Math.PI / 2;
      gigante.rotation.y = Math.sin(t * 0.5) * 0.5;
      carton.position.y = 9.5 + Math.abs(Math.sin(t * 2.2)) * 0.6;
      globo.visible = Math.sin(t * 0.7) > 0.55;
      for (const b of banderas) {
        const a = b.geo.attributes.position;
        for (let i = 0; i < a.count; i++) { const x0 = b.base[i * 3]; a.setZ(i, Math.sin(t * 5 + x0 * 2 + b.fase) * 0.25 * (x0 + 1.5) / 3); }
        a.needsUpdate = true;
      }
    },
  };
}

// ------------------------------------------------------------------ Ciudad Neón
export function neon({ THREE, mundo, pista, u }) {
  cargarMapa(THREE, mundo, pista);
  const aditivo = (color, op = 0.5) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  // autos voladores con estela de luz
  const voladores = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 2.4), new THREE.MeshLambertMaterial({ color: '#1a1830', emissive: i % 2 ? '#ff4fd8' : '#3fd0ff', emissiveIntensity: 0.5 }));
    const estela = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.8), aditivo(i % 2 ? '#ff4fd8' : '#3fd0ff', 0.55));
    estela.position.x = 10; estela.rotation.x = Math.PI / 2;
    g.add(cuerpo, estela);
    mundo.add(g);
    voladores.push({ g, r: 120 + (i % 3) * 55, h: 55 + (i % 4) * 14, v: (0.12 + (i % 5) * 0.03) * (i % 2 ? 1 : -1), f: i * 0.7, cx: -40 + (i % 3) * 40, cz: -60 + (i % 2) * 50 });
  }
  // holograma de Elidiprimio arriba del lago
  const holo = new THREE.Group();
  const caraHolo = new THREE.Mesh(new THREE.PlaneGeometry(36, 45), new THREE.MeshBasicMaterial({ map: cartelElidi(THREE, u, 'WOOOOOP', '#141413'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const aro = new THREE.Mesh(new THREE.TorusGeometry(28, 0.6, 8, 48), aditivo('#3fd0ff', 0.8)); aro.rotation.x = Math.PI / 2; aro.position.y = -26;
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(26, 6, 50, 24, 1, true), aditivo('#3fd0ff', 0.12)); haz.position.y = -50;
  holo.add(caraHolo, aro, haz);
  holo.position.set(40, 85, -20);
  mundo.add(holo);
  // reflectores que barren el cielo
  const reflectores = [];
  for (const [x, z] of [[-150, 120], [-60, 170], [160, 60], [-170, -150]]) {
    const r = new THREE.Mesh(new THREE.ConeGeometry(14, 220, 16, 1, true), aditivo('#b9a4ff', 0.08));
    r.geometry.translate(0, -110, 0); r.rotation.z = Math.PI; // la punta abajo, se abre para arriba
    const base = new THREE.Group(); base.position.set(x, 20, z); base.add(r);
    mundo.add(base); reflectores.push({ base, r, f: x * 0.01 });
  }
  const borde = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ color: '#0b0d1c' }));
  borde.rotation.x = -Math.PI / 2; borde.position.y = -60;
  mundo.add(borde);
  return {
    podio: { x: -150, z: 25, rumbo: Math.PI / 2 },
    cielo: { fondo: '#0b0d1f', niebla: ['#121530', 300, 1400], lejos: 1600, ambiente: ['#c9c4ff', '#1d1430', 1.7], sol: ['#e7d3ff', 1.3, [-200, 300, 120]] },
    animar(t) {
      for (const v of voladores) { const a = t * v.v + v.f; v.g.position.set(v.cx + Math.cos(a) * v.r, v.h + Math.sin(t * 0.8 + v.f) * 3, v.cz + Math.sin(a) * v.r); v.g.rotation.y = -a + (v.v > 0 ? -Math.PI / 2 : Math.PI / 2); }
      holo.rotation.y = t * 0.5; holo.position.y = 85 + Math.sin(t * 1.2) * 3;
      caraHolo.material.opacity = 0.7 + Math.sin(t * 9) * 0.08 + (Math.sin(t * 1.7) > 0.97 ? -0.5 : 0); // titila como holograma
      for (const r of reflectores) { r.base.rotation.set(Math.sin(t * 0.4 + r.f) * 0.5, 0, Math.cos(t * 0.3 + r.f) * 0.5); }
    },
  };
}

// ------------------------------------------------------------------ La Bajada (ski)
export function nieve({ THREE, mundo, pista, u }) {
  cargarMapa(THREE, mundo, pista);
  const borde = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: '#e8f1f8' }));
  borde.rotation.x = -Math.PI / 2; borde.position.y = -400;
  mundo.add(borde);
  // el podio va en la recta de la llegada, abajo de la bandera FINISH
  const pp = pista.punto(pista.sMeta - 42);
  return { podio: { x: pp.x, y: pp.y, z: pp.z, rumbo: pp.rumbo }, cielo: { fondo: '#bcdcf2', niebla: ['#dcecf7', 400, 1800], lejos: 2200, ambiente: ['#ffffff', '#9fb4c8', 1.7], sol: ['#fff6e6', 1.6, [-200, 400, 150]] } };
}
