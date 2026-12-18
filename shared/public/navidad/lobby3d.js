// La lobby en Navidad: piso nevado, pinos grandes con luces que titilan y estrella, pilas de regalos
// adelante, un muñeco de nieve, bastones de caramelo, guirnaldas entre los pinos y nieve que cae.
// Todo es decorado (sin colisión); devuelve animar(t, dt) para las luces y la nieve.
const LUCES = ['#ffd36e', '#ff4d5e', '#5cf08a', '#6ec8ff', '#fff3d1'];
const PAPELES = [['#d8203a', '#ffd36e'], ['#1f8a4c', '#f4f1ea'], ['#2a5fb8', '#ffd36e'], ['#ffd36e', '#d8203a'], ['#f4f1ea', '#d8203a'], ['#7b3fd1', '#ffd36e']];

export function montarNavidadLobby(THREE, escena, { chico = false } = {}) {
  const raiz = new THREE.Group();
  raiz.name = 'Navidad · lobby';
  escena.add(raiz);
  const focos = []; // [malla instanciada, colores base]
  const mate = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...extra });

  // ---- piso nevado (por encima del piso oscuro de la lobby) y montículos
  const nieveMat = mate('#eef5fb', { roughness: .95 });
  const piso = new THREE.Mesh(new THREE.CircleGeometry(13, 64), nieveMat.clone());
  piso.material.transparent = true; piso.material.opacity = .78;
  piso.rotation.x = -Math.PI / 2; piso.position.y = .001; piso.receiveShadow = true;
  raiz.add(piso);
  const lomas = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), nieveMat, 14);
  const o = new THREE.Object3D();
  [[-5.2, 5.5, 1.8], [5.4, 5, 2], [-3.4, 9, 2.4], [3.2, 9.4, 2.2], [0, 11, 3], [-6.5, 1.5, 1.3], [6.6, 1.8, 1.4], [-3.4, -3.6, .7], [3.5, -3.5, .7], [-7.5, 8, 2], [7.5, 8, 2], [-4.4, -1.2, .8], [4.4, -1, .8], [0, 7.5, 1.4]]
    .forEach(([x, z, r], i) => { o.position.set(x, -r * .62, z); o.scale.set(r * 1.4, r, r * 1.2); o.updateMatrix(); lomas.setMatrixAt(i, o.matrix); });
  lomas.receiveShadow = true; raiz.add(lomas);

  // ---- pinos: conos apilados con puntas nevadas, bolas y luces que titilan, estrella arriba
  const geoCono = new THREE.ConeGeometry(1, 1, 10), geoBola = new THREE.SphereGeometry(1, 12, 8), geoLuz = new THREE.SphereGeometry(1, 8, 6);
  const verde = ['#1d5a36', '#24703f', '#2f8a4c'];
  function pino(x, z, e) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e);
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, .6, 8), mate('#5a3a26')); tronco.position.y = .3; g.add(tronco);
    const pisos = [[1.25, 1.3, .55], [1.0, 1.15, 1.25], [.74, 1.0, 1.9], [.48, .85, 2.5]];
    const bolas = [], luces = [];
    pisos.forEach(([r, h, y], k) => {
      const cono = new THREE.Mesh(geoCono, mate(verde[k % 3], { roughness: .85 })); cono.scale.set(r, h, r); cono.position.y = y + h / 2; cono.castShadow = !chico; g.add(cono);
      const nieve = new THREE.Mesh(geoCono, nieveMat); nieve.scale.set(r * .42, h * .3, r * .42); nieve.position.y = y + h * .86; g.add(nieve);
      for (let j = 0; j < 7 + k; j++) {
        const a = j / (7 + k) * Math.PI * 2 + k * .6, rr = r * .78, yy = y + h * .22;
        bolas.push([Math.cos(a) * rr, yy, Math.sin(a) * rr, PAPELES[(j + k) % PAPELES.length][0]]);
        const a2 = a + .4;
        luces.push([Math.cos(a2) * r * .62, y + h * .5, Math.sin(a2) * r * .62]);
      }
    });
    const mb = new THREE.InstancedMesh(geoBola, new THREE.MeshStandardMaterial({ roughness: .25, metalness: .5 }), bolas.length);
    bolas.forEach(([bx, by, bz, c], i) => { o.position.set(bx, by, bz); o.scale.setScalar(.075); o.updateMatrix(); mb.setMatrixAt(i, o.matrix); mb.setColorAt(i, new THREE.Color(c)); });
    g.add(mb);
    const ml = new THREE.InstancedMesh(geoLuz, new THREE.MeshBasicMaterial({ toneMapped: false }), luces.length);
    const base = luces.map((p, i) => { o.position.set(...p); o.scale.setScalar(.065); o.updateMatrix(); ml.setMatrixAt(i, o.matrix); const c = new THREE.Color(LUCES[i % LUCES.length]); ml.setColorAt(i, c); return c; });
    g.add(ml); focos.push([ml, base]);
    // estrella
    const forma = new THREE.Shape();
    for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .13 : .3; k ? forma.lineTo(Math.cos(a) * r, Math.sin(a) * r) : forma.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const estrella = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: .06, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: '#ffd36e', toneMapped: false }));
    estrella.position.set(0, 3.5, -.03); g.add(estrella); g.userData.estrella = estrella;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo(THREE), color: '#ffd36e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(1.6); halo.position.y = 3.52; g.add(halo); g.userData.halo = halo;
    // regalos al pie
    regalos(g, [[-.9, .7], [.85, .6], [.2, 1.05], [-.3, -.9]], .42);
    raiz.add(g);
    return g;
  }

  // ---- regalos: caja + cinta cruzada + moño
  function regalos(padre, lugares, tam = .5) {
    lugares.forEach(([x, z, t = tam], i) => {
      const [papel, cinta] = PAPELES[(i + Math.round(x * 3 + z * 5) + 12) % PAPELES.length];
      const s = t * (.75 + ((i * 37) % 10) / 20), alto = s * (.7 + ((i * 13) % 5) / 10);
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = (i * 1.3) % 1.2 - .6;
      const caja = new THREE.Mesh(new THREE.BoxGeometry(s, alto, s), mate(papel, { roughness: .5 })); caja.position.y = alto / 2; caja.castShadow = !chico; g.add(caja);
      const cm = mate(cinta, { roughness: .35, metalness: .3 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, alto * 1.02, s * .16), cm); c1.position.y = alto / 2; g.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(s * .16, alto * 1.02, s * 1.02), cm); c2.position.y = alto / 2; g.add(c2);
      for (const lado of [-1, 1]) { const m = new THREE.Mesh(new THREE.TorusGeometry(s * .16, s * .05, 6, 12), cm); m.position.set(lado * s * .13, alto + s * .1, 0); m.rotation.set(0, Math.PI / 2, lado * .5); g.add(m); }
      padre.add(g);
    });
  }

  // ---- muñeco de nieve
  function muneco(x, z, e, giro) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(e); g.rotation.y = giro;
    [[.55, .5], [.4, 1.25], [.29, 1.82]].forEach(([r, y]) => { const b = new THREE.Mesh(geoBola, nieveMat); b.scale.setScalar(r); b.position.y = y; b.castShadow = !chico; g.add(b); });
    const negro = mate('#141414');
    for (const dx of [-.1, .1]) { const ojo = new THREE.Mesh(geoBola, negro); ojo.scale.setScalar(.035); ojo.position.set(dx, 1.9, -.26); g.add(ojo); }
    for (const y of [1.15, 1.3, 1.45]) { const b = new THREE.Mesh(geoBola, negro); b.scale.setScalar(.04); b.position.set(0, y, -.39); g.add(b); }
    const nariz = new THREE.Mesh(new THREE.ConeGeometry(.05, .3, 8), mate('#ff7a1a')); nariz.rotation.x = -Math.PI / 2; nariz.position.set(0, 1.82, -.4); g.add(nariz);
    const bufanda = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 8, 20), mate('#d8203a')); bufanda.rotation.x = Math.PI / 2; bufanda.position.y = 1.6; g.add(bufanda);
    const punta = new THREE.Mesh(new THREE.BoxGeometry(.12, .4, .05), mate('#d8203a')); punta.position.set(.18, 1.42, -.26); punta.rotation.z = .2; g.add(punta);
    const sombrero = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .3, 14), negro); sombrero.position.y = 2.2; g.add(sombrero);
    const ala = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .04, 16), negro); ala.position.y = 2.06; g.add(ala);
    const brazoMat = mate('#5a3a26');
    for (const lado of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .7, 5), brazoMat); b.position.set(lado * .6, 1.4, 0); b.rotation.z = lado * -1.0; g.add(b); }
    raiz.add(g);
  }

  // ---- bastón de caramelo
  function baston(x, z, e, giro) {
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(.08, 1.72, 0), new THREE.Vector3(.32, 1.8, 0), new THREE.Vector3(.5, 1.6, 0)]);
    const tex = rayado(THREE);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 40, .08, 10), new THREE.MeshStandardMaterial({ map: tex, roughness: .35 }));
    m.position.set(x, 0, z); m.scale.setScalar(e); m.rotation.y = giro; m.castShadow = !chico;
    raiz.add(m);
  }

  // ---- guirnalda de luces colgando entre dos puntos
  function guirnalda(a, b, n = 26, caida = .8) {
    const pa = new THREE.Vector3(...a), pb = new THREE.Vector3(...b), pts = [];
    const ml = new THREE.InstancedMesh(geoLuz, new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    const base = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = pa.clone().lerp(pb, t); p.y -= Math.sin(t * Math.PI) * caida; pts.push(p);
      o.position.copy(p).y -= .1; o.scale.setScalar(.075); o.updateMatrix(); ml.setMatrixAt(i, o.matrix);
      const c = new THREE.Color(LUCES[i % LUCES.length]); ml.setColorAt(i, c); base.push(c);
    }
    raiz.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#163f2b' })), ml);
    focos.push([ml, base]);
  }

  // composición: el pino grande atrás al centro, dos a los costados, regalos adelante, muñeco y bastones
  const pinos = [pino(0, 9.5, 2.3), pino(-4.3, 6.2, 1.55), pino(4.3, 6.2, 1.55)];
  if (!chico) pinos.push(pino(-6.8, 3.2, 1.2), pino(6.8, 3.2, 1.2));
  regalos(raiz, [[-1.15, -2.4, .46], [-1.55, -1.95, .38], [-.85, -1.75, .3], [1.2, -2.35, .48], [1.6, -1.9, .36], [.9, -1.7, .28], [-.35, 3.6, .4], [.45, 3.7, .34]]);
  muneco(-2.2, -.6, .8, .5);
  baston(2.25, -.9, .85, -2.2); baston(2.0, -1.3, .65, -1.6);
  guirnalda([-4.3, 3.6, 6.2], [0, 4.4, 9.5], 22, .7);
  guirnalda([0, 4.4, 9.5], [4.3, 3.6, 6.2], 22, .7);
  guirnalda([-4.3, 3.2, 6.2], [4.3, 3.2, 6.2], 34, 1.1);

  // luces cálidas que hacen brillar los pinos
  for (const [x, z] of [[0, 8], [-4, 5], [4, 5]]) { const l = new THREE.PointLight('#ffb35c', 6, 7, 1.6); l.position.set(x, 2.4, z); raiz.add(l); }

  // ---- nieve que cae
  const N = chico ? 350 : 800;
  const pos = new Float32Array(N * 3), vel = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 20; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = -6 + Math.random() * 18; vel[i] = .5 + Math.random() * .8; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const copos = new THREE.Points(geo, new THREE.PointsMaterial({ map: brillo(THREE), color: '#ffffff', size: .12, transparent: true, depthWrite: false, opacity: .95 }));
  raiz.add(copos);

  const tmp = new THREE.Color();
  return {
    raiz,
    animar(t, dt) {
      for (let i = 0; i < N; i++) {
        pos[i * 3 + 1] -= vel[i] * dt; pos[i * 3] += Math.sin(t * .7 + i) * dt * .15;
        if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 9;
      }
      geo.attributes.position.needsUpdate = true;
      // luces: cada una prende y apaga a su ritmo
      for (const [ml, base] of focos) {
        for (let i = 0; i < base.length; i++) { const k = .35 + .65 * (.5 + .5 * Math.sin(t * 3 + i * 1.7)); ml.setColorAt(i, tmp.copy(base[i]).multiplyScalar(k)); }
        ml.instanceColor.needsUpdate = true;
      }
      for (const p of pinos) { p.userData.estrella.rotation.y = t * .8; p.userData.halo.material.opacity = .65 + Math.sin(t * 2.4) * .25; }
    },
  };
}

let _brillo = null;
function brillo(THREE) {
  if (_brillo) return _brillo;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff'); gr.addColorStop(.35, '#ffffffaa'); gr.addColorStop(1, '#fff0');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _brillo = new THREE.CanvasTexture(c); _brillo.colorSpace = THREE.SRGBColorSpace;
  return _brillo;
}
let _rayado = null;
function rayado(THREE) {
  if (_rayado) return _rayado;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d8203a'; for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * 24, 0); g.lineTo(k * 24 + 12, 0); g.lineTo(k * 24 + 12 + 64, 64); g.lineTo(k * 24 + 64, 64); g.fill(); }
  _rayado = new THREE.CanvasTexture(c); _rayado.wrapS = _rayado.wrapT = THREE.RepeatWrapping; _rayado.repeat.set(1, 6); _rayado.colorSpace = THREE.SRGBColorSpace;
  return _rayado;
}
