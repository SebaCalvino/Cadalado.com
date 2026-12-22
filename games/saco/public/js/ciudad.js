// El robo del saco: la ciudad navideña. Calles angostas con casas pegadas a los dos lados (dos y tres
// pisos, entramado de madera, ladrillo o tablas pintadas, vidrieras encendidas, techos con nieve, luces
// en los aleros y guirnaldas de pino), faroles, guirnaldas de luces que cruzan la calle, pinos
// decorados, pilas de regalos, bastones de caramelo, muñecos de nieve gigantes y terroríficos (ojos que
// brillan, dientes y cuernos de ramas: siguen con la cabeza al que pasa), el árbol gigante del mercado y
// el castillo de Navidad de la meta.
// Todo lo repetido va unido en pocas mallas (una por material, por tandas cercanas) o instanciado, así
// la cámara puede omitir los barrios fuera de encuadre.
import * as THREE from '/comun/vendor/three.module.min.js';
import { lienzo, texBrillo, crearRegalo, COLORES_REGALO } from './mundo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sinIndice = (g) => (g.index ? g.toNonIndexed() : g);
// matriz de un objeto: posición, giro (rx, ry, rz en orden YXZ) y escala
const M = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));

// Junta geometrías por material y las une en mallas (de a tandas, para que la cámara descarte lo que no ve).
class Lote {
  constructor() {
    this.zonas = new Map();
    this.pintura = new THREE.MeshLambertMaterial({ vertexColors: true });
  }
  add(geo, mat, m4) {
    // Agrupar por cercanía real, incluso cuando las casas se generan en otro orden.
    const m = m4.elements, clave = Math.floor((m[12] + 45) / 124) + ',' + Math.floor((m[14] + 62) / 124);
    if (!this.zonas.has(clave)) this.zonas.set(clave, new Map());
    const lote = this.zonas.get(clave);
    const copia = geo.clone().applyMatrix4(m4);
    // La madera y los muros sólidos comparten una sola pasada por barrio.
    if (mat.isMeshLambertMaterial && !mat.map && !mat.transparent && mat.emissive.getHex() === 0 && mat.side === THREE.FrontSide) {
      copia.userData = { tinte: mat.color };
      mat = this.pintura;
    }
    if (!lote.has(mat)) lote.set(mat, []);
    lote.get(mat).push(copia);
  }
  // fijo: el padre es el mundo y no se mueve, así que las matrices se congelan. Un lote armado
  // adentro de un grupo que después se ubica (el castillo) tiene que seguir a su padre.
  armar(padre, { fijo = true } = {}) {
    for (const lote of this.zonas.values()) {
      const zona = new THREE.Group();
      for (const [mat, partes] of lote) zona.add(new THREE.Mesh(unir(partes), mat));
      if (fijo) {
        zona.userData.limite = new THREE.Box3().setFromObject(zona);
        zona.updateMatrixWorld(true);
        zona.traverse(o => { o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; });
      }
      padre.add(zona);
    }
    this.zonas.clear();
  }
}
// une geometrías sin índice que tienen position, normal y uv
function unir(lista) {
  let n = 0;
  for (const g of lista) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const colores = lista[0].userData.tinte ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of lista) {
    const c = g.attributes.position.count;
    if (colores) for (let i = o; i < o + c; i++) g.userData.tinte.toArray(colores, 3*i);
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (colores) geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

// Cada lamparita ocupa un solo vértice. El halo y el núcleo se dibujan juntos.
class Focos {
  constructor() { this.pos = []; this.col = []; this.tam = []; }
  add(x, y, z, color, tam = .09) {
    this.pos.push(x, y, z);
    const c = new THREE.Color(color);
    this.col.push(c.r, c.g, c.b);
    this.tam.push(tam);
  }
  armar(padre) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('tam', new THREE.Float32BufferAttribute(this.tam, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      uniforms: { alto: { value: 600 }, t: { value: 0 } },
      vertexShader: `
        attribute float tam;
        uniform float alto,t;
        varying vec3 tono; varying float intensidad;
        void main(){
          vec4 p = modelViewMatrix * vec4(position,1.);
          float d = max(1.,-p.z);
          float luz = .88 + .12 * sin(t*2.5 + position.x*.8 + position.z);
          gl_Position = projectionMatrix * p;
          gl_PointSize = clamp(4.8 * tam * alto * luz/d, 2., 112.);
          tono = sqrt(color);
          intensidad = luz*(1.-smoothstep(55.,145.,d));
        }`,
      fragmentShader: `
        varying vec3 tono; varying float intensidad;
        void main(){
          float r = length(gl_PointCoord-.5)*2.;
          float nucleo = 1.-smoothstep(.22,.38,r);
          gl_FragColor = vec4(tono + .28*nucleo, intensidad*min(1.,nucleo+pow(max(0.,1.-r),2.)*.72));
        }`,
    });
    const luces = new THREE.Points(geo, material);
    luces.onBeforeRender = renderer => { material.uniforms.alto.value = renderer.domElement.height; };
    padre.add(luces);
    this.material = material;
  }
}

// Brillos (halos de faroles, estrellas, ventanas grandes): una nube de puntos con el brillo redondo.
class Halos {
  constructor() { this.pos = []; this.col = []; this.tam = []; }
  add(x, y, z, color, tam = 3) { this.pos.push(x, y, z); const c = new THREE.Color(color); this.col.push(c.r, c.g, c.b); this.tam.push(tam); }
  armar(padre) {
    if (!this.pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('tam', new THREE.Float32BufferAttribute(this.tam, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      uniforms: { mapa: { value: texBrillo() }, escala: { value: 520 } },
      vertexShader: 'attribute float tam; varying vec3 vC; uniform float escala; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = tam * escala / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D mapa; varying vec3 vC; void main(){ vec4 t = texture2D(mapa, gl_PointCoord); gl_FragColor = vec4(vC * t.a * 0.9, t.a); }',
    });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    padre.add(p);
    this.material = mat;
  }
}

// ------------------------------------------------------------------ texturas de las fachadas
// Cada estilo: color de pared, cómo se dibuja la pared y el color del entramado.
const ESTILOS = [
  { pared: '#efe2c6', cuerpo: '#e6d6b6', viga: '#5b3a24', dibujo: 'tudor' },
  { pared: '#7d4b2b', cuerpo: '#6e4024', viga: '#4a2a16', dibujo: 'tablas' },
  { pared: '#9b3b2d', cuerpo: '#8a3326', viga: '#f2ead8', dibujo: 'ladrillo' },
  { pared: '#2f5a44', cuerpo: '#294f3b', viga: '#efe7d2', dibujo: 'tablas' },
  { pared: '#d8c39a', cuerpo: '#cdb68a', viga: '#6b4426', dibujo: 'tudor' },
  { pared: '#3d5e8c', cuerpo: '#34527c', viga: '#f3ecdc', dibujo: 'liso' },
];
function pared(g, W, H, e, r) {
  g.fillStyle = e.pared; g.fillRect(0, 0, W, H);
  if (e.dibujo === 'tablas') {
    for (let y = 0; y < H; y += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, W, 2); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y + 2, W, 3); }
  } else if (e.dibujo === 'ladrillo') {
    g.fillStyle = 'rgba(240,215,195,.28)';
    for (let y = 0, f = 0; y < H; y += 14, f++) { g.fillRect(0, y, W, 2); for (let x = (f % 2) * 18; x < W; x += 36) g.fillRect(x, y, 2, 14); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '60,15,10' : '200,110,80'},.18)`; g.fillRect(r() * W, r() * H, 34, 12); }
  } else {
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 6, 6); }
  }
}
function ventana(g, x, y, w, h, e, emis) {
  if (!emis) { g.fillStyle = '#f4efe2'; g.fillRect(x - 6, y - 6, w + 12, h + 12); }
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#ffe8a6'); gr.addColorStop(1, '#ff9a3c');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  // cortinas y la silueta de un adorno
  g.fillStyle = emis ? 'rgba(120,40,10,.55)' : 'rgba(150,40,30,.6)';
  g.fillRect(x, y, w * 0.18, h); g.fillRect(x + w * 0.82, y, w * 0.18, h);
  g.fillStyle = emis ? '#000' : e.viga;
  g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h * 0.42, w, 5);
  if (!emis) {
    // macetero con nieve
    g.fillStyle = '#6a3f22'; g.fillRect(x - 8, y + h + 4, w + 16, 12);
    g.fillStyle = '#ffffff'; g.fillRect(x - 10, y + h, w + 20, 6);
    g.fillStyle = '#2f6b45'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + 4 + i * (w / 5.2), y + h + 2, 5, 0, 7); g.fill(); }
    g.fillStyle = '#d8203a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + 10 + i * (w / 2.6), y + h + 1, 3, 0, 7); g.fill(); }
  }
}
function entramado(g, W, H, e) {
  if (e.dibujo !== 'tudor') return;
  g.fillStyle = e.viga;
  g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H); g.fillRect(0, 0, W, 12); g.fillRect(0, H - 12, W, 12);
  g.lineWidth = 11; g.strokeStyle = e.viga;
  g.beginPath(); g.moveTo(14, H - 12); g.lineTo(80, 12); g.moveTo(W - 14, H - 12); g.lineTo(W - 80, 12); g.stroke();
}
// el piso alto: una ventana grande por módulo de 4 m
function texPiso(e, emis, r) {
  return lienzo(320, 256, (g, W, H) => {
    if (emis) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else { pared(g, W, H, e, r); entramado(g, W, H, e); }
    ventana(g, 100, 54, 120, 132, e, emis);
  });
}
// la planta baja: vidriera de negocio y puerta con corona
function texNegocio(e, emis, r, k) {
  return lienzo(320, 256, (g, W, H) => {
    if (emis) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else {
      pared(g, W, H, e, r);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, H - 26, W, 26);
    }
    // vidriera
    const x = 22, y = 56, w = 176, h = 160;
    if (!emis) { g.fillStyle = '#3a2416'; g.fillRect(x - 8, y - 8, w + 16, h + 16); }
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#fff0c2'); gr.addColorStop(1, '#ffad4f');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    // lo que se vende: regalos, bolas y un pinito
    const cols = ['#d8343f', '#2f7d54', '#2f5fb0', '#f2c94c', '#9b51e0'];
    for (let i = 0; i < 7; i++) { g.fillStyle = cols[(i + k) % 5]; g.fillRect(x + 10 + i * 23, y + h - 34 - (i % 2) * 12, 18, 24 + (i % 2) * 12); }
    g.fillStyle = '#1f6b3c'; g.beginPath(); g.moveTo(x + w - 40, y + 30); g.lineTo(x + w - 12, y + h - 40); g.lineTo(x + w - 68, y + h - 40); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[(i + 2) % 5]; g.beginPath(); g.arc(x + 20 + i * 26, y + 30 + (i % 2) * 22, 7, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(60,30,10,.7)'; g.fillRect(x + w / 2 - 2, y, 4, h);
    // Rótulos de cada tienda y cinta de los paquetes. Se pintan sólo una vez.
    const nombre = ['GINGER', 'NOËL', 'TOYS', 'COCOA', 'NORTH POLE', 'CANDY'][k % 6];
    g.fillStyle = ['#8e1837', '#125844', '#1d3862'][k % 3];
    g.fillRect(30, 12, 160, 34);
    g.textAlign = 'center';
    g.font = 'bold 21px sans-serif';
    g.fillStyle = '#ffdf99';
    g.fillText(nombre, 110, 37, 143);
    for (let i = 0; i < 7; i++) {
      g.fillRect(x + 17 + i * 23, y + h - 34 - (i % 2) * 12, 4, 24 + (i % 2) * 12);
    }
    // puerta
    const px = 222, pw = 76;
    if (!emis) {
      g.fillStyle = ['#7a1f2b', '#1f5a3c', '#5b3a24'][k % 3]; g.fillRect(px, 70, pw, H - 70);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px + 8, 150, pw - 16, 3); g.fillRect(px + 8, 200, pw - 16, 3);
      g.strokeStyle = '#1e5a30'; g.lineWidth = 11; g.beginPath(); g.arc(px + pw / 2, 120, 19, 0, 7); g.stroke();
      g.fillStyle = '#d8203a'; g.beginPath(); g.moveTo(px + pw / 2, 136); g.lineTo(px + pw / 2 - 10, 148); g.lineTo(px + pw / 2 + 10, 148); g.fill();
      g.fillStyle = '#f2c94c'; g.beginPath(); g.arc(px + pw - 14, 190, 4, 0, 7); g.fill();
    }
    g.fillStyle = '#ffd88a'; g.fillRect(px + 16, 80, pw - 32, 18);
  });
}
// el frontón (el triángulo del techo): ventanita redonda
function texFronton(e, emis, r) {
  return lienzo(256, 256, (g, W, H) => {
    if (emis) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else {
      pared(g, W, H, e, r);
      if (e.dibujo === 'tudor') { g.fillStyle = e.viga; g.fillRect(W / 2 - 7, 0, 14, H); g.fillRect(0, H - 14, W, 14); }
    }
    if (!emis) { g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(W / 2, H * 0.62, 34, 0, 7); g.fill(); }
    const gr = g.createRadialGradient(W / 2, H * 0.62, 4, W / 2, H * 0.62, 28);
    gr.addColorStop(0, '#fff2c8'); gr.addColorStop(1, '#ffa040');
    g.fillStyle = gr; g.beginPath(); g.arc(W / 2, H * 0.62, 27, 0, 7); g.fill();
    g.fillStyle = emis ? '#000' : e.viga; g.fillRect(W / 2 - 2, H * 0.62 - 27, 4, 54); g.fillRect(W / 2 - 27, H * 0.62 - 2, 54, 4);
  });
}
// edificios de atrás: muchas ventanas chicas (algunas encendidas)
function texEdificio(e, emis, r) {
  return lienzo(256, 256, (g, W, H) => {
    if (emis) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else pared(g, W, H, e, r);
    for (let y = 18; y < H - 20; y += 64) for (let x = 14; x < W - 20; x += 62) {
      const prendida = r() < 0.62;
      if (!prendida && emis) continue;
      g.fillStyle = prendida ? (r() < 0.5 ? '#ffd27a' : '#ffb35a') : '#1b2238';
      g.fillRect(x, y, 34, 42);
      if (!emis) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 16, y, 3, 42); }
    }
  });
}
function repetir(t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function materialFachada(color, emisiva) {
  return new THREE.MeshLambertMaterial({ map: repetir(color), emissive: '#ffffff', emissiveMap: repetir(emisiva), emissiveIntensity: 1.15 });
}

// ------------------------------------------------------------------ piezas base (sin índice, para unir)
const BASE = {
  caja: sinIndice(new THREE.BoxGeometry(1, 1, 1)),
  plano: sinIndice(new THREE.PlaneGeometry(1, 1)),
  cilindro: sinIndice(new THREE.CylinderGeometry(0.5, 0.5, 1, 8)),
  cono: sinIndice(new THREE.ConeGeometry(0.5, 1, 8)),
  cono6: sinIndice(new THREE.ConeGeometry(0.5, 1, 6)),
  esfera: sinIndice(new THREE.IcosahedronGeometry(0.5, 0)),
};
// el frontón: un triángulo de 1 x 1 (base de -0.5 a 0.5, punta arriba) con uv
BASE.triangulo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  return g;
})();
// una corona de pino (de frente, en el plano xy)
BASE.corona = sinIndice(new THREE.TorusGeometry(0.72, 0.24, 6, 14));
// una guirnalda de pino que cuelga en tres comba, de x -0.5 a 0.5
BASE.guirnalda = sinIndice(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  V(-0.5, 0, 0), V(-0.33, -0.22, 0.05), V(-0.17, 0, 0), V(0, -0.22, 0.05), V(0.17, 0, 0), V(0.33, -0.22, 0.05), V(0.5, 0, 0),
]), 30, 0.09, 5, false));
// geometría de un plano con uv repetidas (u veces a lo ancho, v a lo alto)
const planoUV = (u, v) => {
  const g = BASE.plano.clone();
  const a = g.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v);
  return g;
};

// ------------------------------------------------------------------ la ciudad
// ctx: { mundo, rec, azar, adentro, BANQUINA, huecos: [[x, z, r]], plazas: [[x, z, r]] }
export function armarCiudad(ctx) {
  const { mundo, rec, azar, adentro, BANQUINA } = ctx;
  const lote = new Lote(), focos = new Focos(), halos = new Halos();
  const caminos = [rec.ruta, ...rec.atajos.map((a) => a.c)];
  const animables = [];

  // materiales
  const fachadas = ESTILOS.map((e, k) => ({
    e,
    piso: materialFachada(texPiso(e, false, azar), texPiso(e, true, azar)),
    negocio: materialFachada(texNegocio(e, false, azar, k), texNegocio(e, true, azar, k)),
    fronton: materialFachada(texFronton(e, false, azar), texFronton(e, true, azar)),
    cuerpo: new THREE.MeshLambertMaterial({ color: e.cuerpo }),
  }));
  const edificios = ESTILOS.map((e) => materialFachada(texEdificio(e, false, azar), texEdificio(e, true, azar)));
  const matNieve = new THREE.MeshLambertMaterial({ color: '#f5f8ff', emissive: '#5c74a0', emissiveIntensity: 0.32 });
  const matPino = new THREE.MeshLambertMaterial({ color: '#137e61', emissive: '#0b2a18', emissiveIntensity: 0.4, flatShading: true });
  const matMadera = new THREE.MeshLambertMaterial({ color: '#4a2c1a' });
  const matHierro = new THREE.MeshLambertMaterial({ color: '#1d1c22' });
  const matFarol = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
  const matChimenea = new THREE.MeshLambertMaterial({ color: '#6b3226' });
  const rayas = (a, b) => repetir(lienzo(64, 64, (g, W, H) => { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 8, H); }));
  const toldos = [rayas('#c0392b', '#f4efe2'), rayas('#1f6b45', '#f4efe2'), rayas('#7a1f2b', '#e8c35a')].map((t) => new THREE.MeshLambertMaterial({ map: t, emissive: '#3a1a10', emissiveIntensity: 0.35 }));
  const matBaston = new THREE.MeshLambertMaterial({ map: repetir(lienzo(64, 256, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#d8203a'; for (let y = -W; y < H + W; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + W * 0.8); g.lineTo(W, y + W * 0.8 + 18); g.lineTo(0, y + 18); g.fill(); } })), emissive: '#401010', emissiveIntensity: 0.3 });

  const oro = new THREE.MeshBasicMaterial({ color: '#ffdf77' });
  const rubi = new THREE.MeshLambertMaterial({ color: '#ff2649', emissive: '#922039' });
  const estrella = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * i / 8, radio = i % 2 ? .32 : i % 4 ? .72 : 1;
    estrella[i ? 'lineTo' : 'moveTo'](Math.cos(a) * radio, Math.sin(a) * radio);
  }
  const farolEstrella = new THREE.ExtrudeGeometry(estrella, { depth: .12, bevelEnabled: false });
  // ---------------------------------------------------------------- ¿hay lugar?
  // grilla de lo que ya se ocupó (círculos), para no encimar casas en las curvas de adentro
  const grilla = new Map();
  const celda = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
  const ocupar = (x, z, r) => { const k = celda(x, z); if (!grilla.has(k)) grilla.set(k, []); grilla.get(k).push([x, z, r]); };
  const libre = (x, z, r) => {
    const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [ox, oz, or] of grilla.get(`${cx + i},${cz + j}`) || []) if (Math.hypot(ox - x, oz - z) < or + r) return false;
    return true;
  };
  for (const [x, z, r] of ctx.huecos) ocupar(x, z, r);
  const enPlaza = (x, z, m = 0) => ctx.plazas.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + m);
  // ¿un rectángulo (centro, frente hacia (fx, fz), ancho, fondo) pisa alguna calle?
  const pisaCalle = (x, z, fx, fz, an, fo, margen = 0.2) => {
    const rx = fz, rz = -fx; // derecha
    for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0.5], [0, -0.5], [0, 0], [-0.5, 0], [0.5, 0]]) {
      const px = x + rx * u * an + fx * v * fo, pz = z + rz * u * an + fz * v * fo;
      if (adentro(px, pz, margen)) return true;
    }
    return false;
  };

  // ---------------------------------------------------------------- una casa
  // (x, z): el medio del frente, sobre la vereda. (fx, fz): hacia dónde mira el frente.
  let nCasa = 0;
  const casa = (x, z, fx, fz, an, pisos, k, { carameloso = false, carambanos = false } = {}) => {
    const fo = 9 + azar() * 2;
    const cx = x - fx * fo / 2, cz = z - fz * fo / 2;
    const ry = Math.atan2(fx, fz);
    const T = new THREE.Matrix4().compose(V(cx, 0, cz), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(1, 1, 1));
    const en = (m) => T.clone().multiply(m);
    const f = fachadas[k % fachadas.length];
    const alto = pisos * 3.3;
    // el cuerpo, la fachada (planta baja + pisos) y el frontón
    lote.add(BASE.caja, f.cuerpo, en(M(0, alto / 2, 0, 0, an, alto, fo)));
    // Las paredes que asoman en las curvas también tienen ventanas encendidas.
    for (const lado of [-1, 1]) {
      lote.add(planoUV(2, pisos), f.piso,
        en(M(lado * (an / 2 + .025), alto / 2, 0, lado * Math.PI / 2, fo, alto, 1)));
    }
    const mod = Math.max(1, Math.round(an / 4));
    lote.add(planoUV(mod, 1), f.negocio, en(M(0, 1.65, fo / 2 + 0.02, 0, an, 3.3, 1)));
    if (pisos > 1) lote.add(planoUV(mod, pisos - 1), f.piso, en(M(0, 3.3 + (alto - 3.3) / 2, fo / 2 + 0.02, 0, an, alto - 3.3, 1)));
    const altoTecho = an * 0.5 + 0.6;
    lote.add(BASE.triangulo, f.fronton, en(M(0, alto, fo / 2 + 0.02, 0, an, altoTecho, 1)));
    lote.add(BASE.triangulo, f.cuerpo, en(M(0, alto, -fo / 2 - 0.02, Math.PI, an, altoTecho, 1)));
    lote.add(planoUV(mod, pisos), f.piso, en(M(0, alto / 2, -fo / 2 - 0.03, Math.PI, an, alto, 1)));
    // el techo: dos aguas con nieve, que sobresalen adelante
    const pend = Math.atan2(altoTecho, an / 2), largo = Math.hypot(altoTecho, an / 2) + 0.7;
    for (const l of [-1, 1]) {
      lote.add(BASE.caja, matNieve, en(M(l * (an / 4 + 0.12), alto + altoTecho / 2 + 0.12, 0.4, 0, largo, 0.45, fo + 1.6, 0, -l * pend)));
    }
    // Fachadas de casitas de jengibre, con glaseado y botones de caramelo.
    const frente = fo / 2 + .12;
    for (const signo of [-1, 1]) {
      lote.add(BASE.cilindro, matBaston, en(M(signo * (an/2 - .16), alto/2, frente, 0, .38, alto, .38)));
      for (let j = 0; j < 7; j++) {
        const u = j / 7;
        lote.add(BASE.esfera, j % 2 ? rubi : oro, en(M(signo * (an/2 * (1-u)), alto + u*altoTecho - .33, frente, 0, .42,.42,.31)));
      }
    }
    lote.add(BASE.caja, matNieve, en(M(0, 3.45, fo/2+.65, 0, an*.96, .27, 1.65, .35)));
    // chimenea
    if (azar() < 0.6) {
      const chx = (azar() - 0.5) * an * 0.4, chz = -fo * 0.2;
      lote.add(BASE.caja, matChimenea, en(M(chx, alto + altoTecho * 0.7, chz, 0, 0.9, 2.4, 0.9)));
      lote.add(BASE.caja, matNieve, en(M(chx, alto + altoTecho * 0.7 + 1.25, chz, 0, 1.1, 0.25, 1.1)));
    }
    // toldo sobre la vidriera y guirnalda de pino entre la planta baja y el piso
    lote.add(BASE.caja, toldos[(k + nCasa) % toldos.length], en(M(0, 3.1, fo / 2 + 0.7, 0, an * 0.92, 0.12, 1.5, 0.42)));
    lote.add(BASE.guirnalda, matPino, en(M(0, 3.55, fo / 2 + 0.18, 0, an, 1.4, 1)));
    // moños rojos y focos en la guirnalda
    const p = (lx, ly, lz) => V(lx, ly, lz).applyMatrix4(T);
    for (let i = 0; i <= 3; i++) { const q = p(-an / 2 + i * an / 3, 3.55, fo / 2 + 0.3); focos.add(q.x, q.y, q.z, '#d8203a', 0.16); }
    // luces en el borde del techo (como en las fotos: blancas cálidas o de colores)
    const colorines = azar() < 0.35;
    const n = Math.round(an * 1.6);
    for (let i = 0; i <= n; i++) {
      const t = i / n, lx = -an / 2 - 0.3 + t * (an + 0.6), ly = alto + 0.1 + (1 - Math.abs(t * 2 - 1)) * (altoTecho + 0.15);
      const q = p(lx, ly, fo / 2 + 1.1);
      focos.add(q.x, q.y, q.z, colorines ? ['#ff5a5a', '#ffd36e', '#6ec8ff', '#7dff9a'][i % 4] : '#ffe7a8', 0.085);
    }
    // carámbanos en el alero (en el callejón del hielo)
    if (carambanos) for (let i = 0; i < an * 1.5; i++) { const q = p(-an / 2 + (i + 0.5) / 1.5, alto - 0.3, fo / 2 + 0.35); lote.add(BASE.cono6, matHieloC, M(q.x, q.y - 0.3, q.z, 0, 0.18, 0.8 + azar() * 0.7, 0.18, Math.PI)); }
    // bastones de caramelo en la puerta (en Candy Lane)
    if (carameloso) for (const l of [-1, 1]) { const q = p(an * 0.32 + l * 0.9, 0, fo / 2 + 0.5); lote.add(BASE.cilindro, matBaston, M(q.x, 1.1, q.z, 0, 0.2, 2.2, 0.2)); }
    // un pinito con regalos al lado de la puerta, a veces
    if (pisos > 1 && azar() < 0.7) {
      // una corona con moño rojo en el medio del primer piso
      const q = p(0, 5.1, fo / 2 + 0.12);
      lote.add(BASE.corona, matPino, M(q.x, q.y, q.z, Math.atan2(fx, fz), 1, 1, 1));
      const m = p(0, 4.55, fo / 2 + 0.25);
      lote.add(BASE.caja, matMono, M(m.x, m.y, m.z, Math.atan2(fx, fz), 0.5, 0.36, 0.12));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const f2 = p(Math.cos(a) * 0.72, 5.1 + Math.sin(a) * 0.72, fo / 2 + 0.3); focos.add(f2.x, f2.y, f2.z, i % 2 ? '#ffd36e' : '#ff4d5e', 0.09); }
    }
    if (azar() < 0.45) { const q = p(an / 2 - 0.9, 0, fo / 2 + 0.9); pinitos.push([q.x, q.z, 0.65 + azar() * 0.25]); pilas.push([q.x - fz * 0.2 + fx * 0.4, q.z + fx * 0.2 + fz * 0.4, 3]); }
    nCasa++;
  };
  const matHieloC = new THREE.MeshLambertMaterial({ color: '#dff6ff', emissive: '#4aa8e8', emissiveIntensity: 0.6, transparent: true, opacity: 0.9 });
  const pinitos = [], pilas = [], faroles = [];
  const matMono = new THREE.MeshLambertMaterial({ color: '#c41e2e', emissive: '#4a0810', emissiveIntensity: 0.5 });

  // ---------------------------------------------------------------- casas a lo largo de cada calle
  const izq = (c, s, d) => c.punto(s, d);
  for (const [ic, c] of caminos.entries()) {
    const esAtajo = ic > 0;
    for (const lado of [-1, 1]) {
      let s = esAtajo ? 14 : 2;
      let k = Math.floor(azar() * 6);
      while (s < c.L - (esAtajo ? 14 : 2)) {
        const an = 6.5 + azar() * 3.5;
        const p0 = c.punto(s + an / 2);
        const off = p0.w + BANQUINA + 0.6;
        const fr = izq(c, s + an / 2, lado * off); // medio del frente
        // el frente mira a la calle
        const fx = -lado * p0.tz, fz = lado * p0.tx;
        const fo = 10;
        const cx = fr.x - fx * fo / 2, cz = fr.z - fz * fo / 2;
        const r = Math.min(an, fo) * 0.5;
        if (!enPlaza(cx, cz, 4) && libre(cx, cz, r) && !pisaCalle(cx, cz, fx, fz, an * 0.98, fo * 0.98, 0.3)) {
          casa(fr.x, fr.z, fx, fz, an, azar() < 0.45 ? 3 : 2, k++, { carameloso: ic === 1, carambanos: ic === 2 });
          ocupar(cx, cz, r);
          // edificio de atrás (más alto): la ciudad se ve tupida
          if (!esAtajo || azar() < 0.5) {
            const fo2 = 10, d2 = off + fo + 2 + fo2 / 2;
            const b = izq(c, s + an / 2, lado * d2);
            const an2 = an + 1;
            if (!enPlaza(b.x, b.z, 4) && libre(b.x, b.z, Math.min(an2, fo2) * 0.45) && !pisaCalle(b.x, b.z, fx, fz, an2, fo2, 0.5)) {
              const alto2 = 10 + azar() * 9;
              const T2 = M(b.x, 0, b.z, Math.atan2(fx, fz));
              const mat = edificios[(k + 3) % edificios.length];
              lote.add(BASE.caja, fachadas[(k + 3) % fachadas.length].cuerpo, T2.clone().multiply(M(0, alto2 / 2, 0, 0, an2, alto2, fo2)));
              lote.add(planoUV(Math.round(an2 / 4), Math.round(alto2 / 4)), mat, T2.clone().multiply(M(0, alto2 / 2, fo2 / 2 + 0.03, 0, an2, alto2, 1)));
              lote.add(BASE.caja, matNieve, T2.clone().multiply(M(0, alto2 + 0.2, 0, 0, an2 + 0.4, 0.4, fo2 + 0.4)));
              ocupar(b.x, b.z, Math.min(an2, fo2) * 0.45);
            }
          }
        }
        // faroles contra la pared cada tanto
        if (Math.floor(s / 17) !== Math.floor((s + an) / 17)) faroles.push(izq(c, s + an, lado * (p0.w + BANQUINA + 0.2)));
        s += an + (azar() < 0.08 ? 3 : 0.15);
      }
    }
  }

  // ---------------------------------------------------------------- faroles con su charco de luz
  const charcos = [];
  for (const f of faroles) {
    // en los cruces, la vereda de una calle puede caer en el medio de la otra
    if (enPlaza(f.x, f.z) || adentro(f.x, f.z)) continue;
    lote.add(BASE.cilindro, matHierro, M(f.x, 2.2, f.z, 0, 0.16, 4.4, 0.16));
    lote.add(BASE.caja, matFarol, M(f.x, 4.55, f.z, 0, 0.42, 0.55, 0.42));
    lote.add(BASE.cono, matHierro, M(f.x, 5.0, f.z, 0, 0.7, 0.4, 0.7));
    halos.add(f.x, 4.55, f.z, '#ffc870', 3.4);
    charcos.push(f);
  }
  {
    const tex = lienzo(128, 128, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,190,110,.55)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
    const geo = unir(charcos.map((f) => BASE.plano.clone().applyMatrix4(M(f.x, 0.06, f.z, 0, 11, 11, 1, -Math.PI / 2))));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.renderOrder = 1;
    mundo.add(m);
  }

  // ---------------------------------------------------------------- guirnaldas de luces que cruzan la calle
  const cables = [];
  const guirnalda = (a, b, alto, caida, n, colores) => {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = alto - Math.sin(t * Math.PI) * caida;
      if (prev) cables.push(prev.x, prev.y, prev.z, x, y, z);
      prev = { x, y, z };
      if (i > 0 && i < n) focos.add(x, y - 0.12, z, colores[i % colores.length], 0.11);
    }
  };
  for (const [ic, c] of caminos.entries()) {
    for (let s = 12; s < c.L - 8; s += ic ? 13 : 15) {
      const p = c.punto(s), d = p.w + BANQUINA + 0.5;
      const a = c.punto(s, d), b = c.punto(s, -d);
      if (enPlaza(a.x, a.z) || enPlaza(b.x, b.z)) continue;
      const cols = Math.floor(s / 15) % 3 === 0 ? ['#ff5a5a', '#ffd36e', '#6ec8ff', '#7dff9a'] : ['#ffe7a8', '#ffd38a'];
      guirnalda(a, b, 7.6, 1.3, 22, cols);
      // Tiras de faroles de papel. El centro se mantiene libre para volar.
      const tramo = rec.acto(ic ? rec.atajos[ic-1].sA : s);
      if (Math.floor(s / 15) % 2 === 0) for (const lado of [-1, 1]) {
        const q = c.punto(s, lado * d * .66);
        const x = q.x, z = q.z;
        lote.add(BASE.cilindro, oro, M(x, 6.65, z, 0, .045, 1, .045));
        lote.add(farolEstrella, oro, M(x, 6, z, p.rumbo, .82, .82, 1));
        halos.add(x, 6, z, ['#ffa633','#64d8ff','#ed77ff'][tramo], 3.6);
      }
      // una estrella dorada colgando en el medio, cada tanto
      if (Math.floor(s / 15) % 4 === 1) {
        lote.add(farolEstrella, oro, M(p.x, 6.2, p.z, p.rumbo, .72, .72, 1));
        halos.add(p.x, 5.6, p.z, '#ffd36e', 5);
      }
    }
  }
  {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
    const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#1b2a1f' }));
    l.frustumCulled = false;
    mundo.add(l);
  }

  // ---------------------------------------------------------------- pinos decorados y pilas de regalos
  const pino = (x, z, e, luces = true) => {
    for (let k = 0; k < 3; k++) lote.add(BASE.cono, matPino, M(x, (1.3 + k * 1.05) * e, z, k, (2.6 - k * 0.62) * e, 1.7 * e, (2.6 - k * 0.62) * e));
    lote.add(BASE.cilindro, matMadera, M(x, 0.35 * e, z, 0, 0.35 * e, 0.7 * e, 0.35 * e));
    lote.add(BASE.esfera, oro, M(x, 4.15 * e, z, 0, 0.42 * e, 0.42 * e, 0.42 * e));
    halos.add(x, 4.15 * e, z, '#ffe07a', 2.2 * e);
    if (!luces) return;
    for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) {
      const a = (j + k * 0.5) * Math.PI / 4, r = (1.05 - k * 0.28) * e;
      focos.add(x + Math.cos(a) * r, (0.75 + k * 1.05) * e, z + Math.sin(a) * r, ['#ff5a5a', '#ffd36e', '#6ec8ff', '#ffffff'][(j + k) % 4], 0.11 * e);
    }
  };
  for (const [x, z, e] of pinitos) pino(x, z, e);
  // regalos: dos mallas instanciadas (cajas y cintas)
  const cajas = [];
  const pila = (x, z, n, tam = 0.6) => {
    for (let i = 0; i < n; i++) {
      const a = azar() * 6.28, r = azar() * 0.6 * Math.sqrt(n);
      const t = tam * (0.7 + azar() * 0.6);
      cajas.push([x + Math.cos(a) * r, t / 2 + (i > 4 && azar() < 0.5 ? t * 0.9 : 0), z + Math.sin(a) * r, t, azar() * 3, Math.floor(azar() * 5)]);
    }
  };
  for (const [x, z, n] of pilas) pila(x, z, n);

  // ---------------------------------------------------------------- las plazas: el mercado con el árbol gigante y la pista de hielo
  for (const pl of ctx.plazasDeco) {
    const [x, z, r, tipo] = pl;
    // piso de la plaza: adoquines con nieve
    const piso = new THREE.Mesh(new THREE.CircleGeometry(r, 40), ctx.matAdoquin);
    piso.rotation.x = -Math.PI / 2; piso.position.set(x, 0.015, z);
    mundo.add(piso);
    if (tipo === 'arbol') arbolGigante(x, z);
    if (tipo === 'pista') {
      const hielo = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 40), new THREE.MeshLambertMaterial({ color: '#cfeeff', emissive: '#4a90c8', emissiveIntensity: 0.4 }));
      hielo.rotation.x = -Math.PI / 2; hielo.position.set(x, 0.03, z);
      mundo.add(hielo);
    }
    // puestitos del mercado alrededor, pinos y regalos
    const nP = Math.round(r / 3.2);
    for (let i = 0; i < nP; i++) {
      const a = (i / nP) * Math.PI * 2 + 0.3;
      const px = x + Math.cos(a) * r * 0.8, pz = z + Math.sin(a) * r * 0.8;
      if (adentro(px, pz, 3)) continue;
      if (i % 3 === 0) puesto(px, pz, a + Math.PI / 2, i);
      else if (i % 3 === 1) pino(px, pz, 1.1 + azar() * 0.5);
      else pila(px, pz, 6, 0.8);
    }
  }
  function puesto(x, z, ry, i) {
    const T = M(x, 0, z, ry);
    const en = (m) => T.clone().multiply(m);
    lote.add(BASE.caja, matMadera, en(M(0, 0.55, 0, 0, 3.2, 1.1, 1.6)));
    for (const l of [-1, 1]) lote.add(BASE.caja, matMadera, en(M(l * 1.5, 1.6, -0.7, 0, 0.14, 3.2, 0.14)));
    lote.add(BASE.caja, toldos[i % toldos.length], en(M(0, 3.25, -0.1, 0, 3.6, 0.14, 2.4, -0.25)));
    lote.add(BASE.caja, matNieve, en(M(0, 3.42, -0.1, 0, 3.6, 0.16, 2.4, -0.25)));
    for (let k = 0; k < 9; k++) { const q = V(-1.6 + k * 0.4, 3.05, 1.1).applyMatrix4(T); focos.add(q.x, q.y, q.z, '#ffe7a8', 0.08); }
    const q = V(0, 1.6, 0.4).applyMatrix4(T); halos.add(q.x, q.y, q.z, '#ffb060', 3);
  }
  function arbolGigante(x, z) {
    const verde = new THREE.MeshLambertMaterial({ color: '#1d5f3e', emissive: '#08281a', emissiveIntensity: 0.5, flatShading: true });
    for (let i = 0; i < 6; i++) lote.add(BASE.cono, verde, M(x, 4 + i * 4.4, z, i, (19 - i * 2.8), 7.5, (19 - i * 2.8)));
    lote.add(BASE.cilindro, matMadera, M(x, 2, z, 0, 2.6, 4, 2.6));
    for (let i = 0; i < 260; i++) {
      const y = 1.5 + azar() * 26, rr = Math.max(0.6, (9.4 - (y - 1.5) * 0.33)) * 0.97, a = azar() * Math.PI * 2;
      focos.add(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, ['#ff4d5e', '#ffd36e', '#6ec8ff', '#ffffff', '#7dff9a'][i % 5], i % 7 === 0 ? 0.42 : 0.18);
    }
    // espiral de luces doradas
    for (let i = 0; i < 160; i++) { const t = i / 160, y = 2 + t * 25, rr = (9.4 - (y - 1.5) * 0.33) + 0.2, a = t * Math.PI * 9; focos.add(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, '#ffe7a8', 0.13); }
    const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), new THREE.MeshBasicMaterial({ color: '#ffe07a', toneMapped: false }));
    estrella.scale.set(1, 1, 0.35);
    estrella.position.set(x, 31, z);
    mundo.add(estrella);
    halos.add(x, 31, z, '#ffe9a0', 26);
    animables.push((t) => { estrella.rotation.y = t * 0.9; });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; pila(x + Math.cos(a) * 11, z + Math.sin(a) * 11, 4, 1.1); }
  }

  // ---------------------------------------------------------------- muñecos de nieve gigantes (terroríficos)
  for (const [x, z, e, ry] of ctx.munecos) {
    const m = munecoTerrorifico(e);
    m.grupo.position.set(x, 0, z);
    m.grupo.rotation.y = ry ?? azar() * 6;
    mundo.add(m.grupo);
    animables.push(m.animar);
    pila(x + Math.sin((ry ?? 0)) * 4 * e, z + Math.cos((ry ?? 0)) * 4 * e, 4, 1.5 * e);
  }

  // ---------------------------------------------------------------- bastones de caramelo en las esquinas
  for (const [x, z, ry, e] of ctx.bastones) {
    lote.add(BASE.cilindro, matBaston, M(x, 3.5 * e, z, 0, 0.7 * e, 7 * e, 0.7 * e));
    const curva = sinIndice(new THREE.TorusGeometry(1.1, 0.35, 8, 14, Math.PI));
    lote.add(curva, matBaston, M(x + Math.cos(ry) * 1.1 * e, 7 * e, z - Math.sin(ry) * 1.1 * e, ry, e, e, e));
  }

  // ---------------------------------------------------------------- se arma todo
  lote.armar(mundo);
  focos.armar(mundo);
  animables.push(t => { focos.material.uniforms.t.value = t; });
  halos.armar(mundo);
  if (cajas.length) {
    const mCaja = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: '#331a10', emissiveIntensity: 0.5 }), cajas.length);
    const mCinta = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, 1.04, 0.22), new THREE.MeshLambertMaterial({ emissive: '#403010', emissiveIntensity: 0.4 }), cajas.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    cajas.forEach(([x, y, z, t, ry, col], i) => {
      o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(t); o.updateMatrix();
      mCaja.setMatrixAt(i, o.matrix); mCaja.setColorAt(i, c.set(COLORES_REGALO[col][0]));
      mCinta.setMatrixAt(i, o.matrix); mCinta.setColorAt(i, c.set(COLORES_REGALO[col][1]));
    });
    mundo.add(mCaja, mCinta);
  }
  return { animables, halos };
}

// ------------------------------------------------------------------ el muñeco de nieve terrorífico
// Tres bolas grumosas, ojos celestes que brillan, boca de dientes, nariz de zanahoria torcida, cuernos
// de ramas, bufanda roja y brazos de ramas con garras. Respira, mueve los brazos y sigue con la cabeza
// a la cámara cuando está cerca.
export function munecoTerrorifico(escala = 1) {
  const grupo = new THREE.Group();
  const nieve = new THREE.MeshLambertMaterial({ color: '#f2f6ff', emissive: '#5a6f96', emissiveIntensity: 0.35, flatShading: true });
  const rama = new THREE.MeshLambertMaterial({ color: '#4a2e1c', flatShading: true });
  const bufanda = new THREE.MeshLambertMaterial({ color: '#b3202c', emissive: '#3a0508', emissiveIntensity: 0.4 });
  const bola = (r, y) => {
    const g = new THREE.IcosahedronGeometry(r, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + Math.sin(v.x * 3.1) * Math.cos(v.z * 2.7) * 0.06 + Math.sin(v.y * 5) * 0.03); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, nieve);
    m.position.y = y;
    return m;
  };
  const cuerpo = new THREE.Group();
  grupo.add(cuerpo);
  cuerpo.add(bola(2.6, 2.3), bola(1.95, 6.0));
  // la cabeza (gira)
  const cabeza = new THREE.Group();
  cabeza.position.y = 9.0;
  cuerpo.add(cabeza);
  cabeza.add(bola(1.6, 0));
  cuerpo.rotation.x = 0.16; // encorvado, sobre la calle
  const ojoMat = new THREE.MeshBasicMaterial({ color: '#ff5a1f', toneMapped: false });
  const negro = new THREE.MeshBasicMaterial({ color: '#07050a' });
  const ojos = [];
  for (const l of [-1, 1]) {
    // cuencas hundidas y rasgadas hacia el medio (cara de enojo)
    const cuenca = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), negro);
    cuenca.position.set(l * 0.62, 0.38, 1.12); cuenca.scale.set(1.25, 0.62, 0.7); cuenca.rotation.z = l * 0.5;
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), ojoMat);
    ojo.position.set(l * 0.6, 0.34, 1.4); ojo.scale.set(1.3, 0.7, 0.6); ojo.rotation.z = l * 0.5;
    cabeza.add(cuenca, ojo);
    ojos.push(ojo);
    // ceja de rama, bien bajada
    const ceja = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.3), rama);
    ceja.position.set(l * 0.58, 0.78, 1.28); ceja.rotation.z = l * -0.55;
    cabeza.add(ceja);
  }
  const brilloOjos = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: '#ff3a10', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  brilloOjos.scale.set(3.6, 1.6, 1);
  brilloOjos.position.set(0, 0.36, 1.6);
  cabeza.add(brilloOjos);
  // boca: una sonrisa enorme de oreja a oreja (una media luna oscura), con brillo rojo y dientes torcidos
  const arriba = (x) => -0.12 - 0.32 * (1 - x * x), abajo = (x) => -0.12 - 0.95 * (1 - x * x);
  const forma = new THREE.Shape();
  const N = 16;
  for (let i = 0; i <= N; i++) { const x = -1.05 + (2.1 * i) / N; i ? forma.lineTo(x, arriba(x / 1.05)) : forma.moveTo(x, arriba(x / 1.05)); }
  for (let i = N; i >= 0; i--) { const x = -1.05 + (2.1 * i) / N; forma.lineTo(x, abajo(x / 1.05)); }
  const boca = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshBasicMaterial({ color: '#1c0306', side: THREE.DoubleSide }));
  boca.position.set(0, -0.12, 1.47); boca.rotation.x = -0.32;
  cabeza.add(boca);
  const garganta = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: '#ff2a10', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  garganta.scale.set(1.5, 0.6, 1); garganta.position.set(0, -0.75, 1.6);
  cabeza.add(garganta);
  const diente = new THREE.MeshLambertMaterial({ color: '#fffbe8', emissive: '#6a6050', emissiveIntensity: 0.4 });
  for (let i = 0; i < 9; i++) {
    const u = -0.8 + (1.6 * i) / 8;
    for (const deArriba of [true, false]) {
      if (!deArriba && i % 2) continue;
      const largo = (deArriba ? 0.32 : 0.26) + ((i * 7) % 3) * 0.06;
      const d = new THREE.Mesh(new THREE.ConeGeometry(0.085, largo, 4), diente);
      const y = deArriba ? arriba(u) - largo / 2 + 0.03 : abajo(u) + largo / 2 - 0.03;
      d.position.set(u * 1.05, y - 0.12, 1.52 + (deArriba ? 0.06 : -0.05));
      d.rotation.set(-0.32, 0, deArriba ? Math.PI + ((i % 3) - 1) * 0.12 : ((i % 3) - 1) * 0.12);
      cabeza.add(d);
    }
  }
  const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.4, 7), new THREE.MeshLambertMaterial({ color: '#e56f1a' }));
  nariz.rotation.set(Math.PI / 2 + 0.15, 0, 0.2);
  nariz.position.set(0.05, 0.05, 1.9);
  cabeza.add(nariz);
  // cuernos de ramas
  const ramita = (padre, x, y, z, largo, rx, rz, nivel = 0) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05 + 0.04 * (2 - nivel), 0.08 + 0.05 * (2 - nivel), largo, 5).translate(0, largo / 2, 0), rama);
    r.position.set(x, y, z); r.rotation.set(rx, 0, rz);
    padre.add(r);
    if (nivel < 2) for (const k of [-1, 1]) ramita(r, 0, largo * (0.55 + nivel * 0.15), 0, largo * 0.55, k * 0.25, k * 0.6, nivel + 1);
  };
  for (const l of [-1, 1]) ramita(cabeza, l * 0.7, 1.0, -0.1, 1.5, -0.15, l * -0.5);
  // bufanda
  const cuello = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.36, 8, 18), bufanda);
  cuello.rotation.x = Math.PI / 2; cuello.position.y = 7.8;
  const punta = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.6, 0.22), bufanda);
  punta.position.set(0.8, 6.6, 1.55); punta.rotation.set(0.25, 0, 0.18);
  cuerpo.add(cuello, punta);
  // brazos de ramas con garras
  const brazos = [-1, 1].map((l) => {
    const hombro = new THREE.Group();
    hombro.position.set(l * 1.75, 6.5, 0.2);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 4.2, 6).translate(0, 2.1, 0), rama);
    b.rotation.z = l * -1.05;
    hombro.add(b);
    for (let i = 0; i < 4; i++) {
      const garra = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.2, 5).translate(0, 0.6, 0), rama);
      garra.position.set(0, 4.1, 0);
      garra.rotation.set((i - 1.5) * 0.45, 0, l * 0.5 + (i - 1.5) * 0.2);
      b.add(garra);
    }
    cuerpo.add(hombro);
    return hombro;
  });
  // botones de carbón
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshLambertMaterial({ color: '#16161a' })); c.position.set(0, 5.4 + i * 0.75 - 0.6, 1.86 - Math.abs(i - 1) * 0.08); cuerpo.add(c); }
  grupo.scale.setScalar(escala);
  const fase = Math.random() * 6;
  const dir = V();
  return {
    grupo,
    animar(t, cam) {
      cuerpo.scale.set(1 + Math.sin(t * 1.3 + fase) * 0.015, 1 - Math.sin(t * 1.3 + fase) * 0.015, 1);
      brazos.forEach((h, i) => { h.rotation.z = Math.sin(t * 0.9 + fase + i * 1.7) * 0.22; h.rotation.x = Math.sin(t * 0.6 + i) * 0.25; });
      const pulso = 0.7 + Math.sin(t * 4 + fase) * 0.3;
      garganta.material.opacity = 0.35 + pulso * 0.3;
      brilloOjos.material.opacity = pulso;
      for (const o of ojos) o.scale.setScalar(0.85 + pulso * 0.3);
      // mira a la cámara si está cerca
      if (cam) {
        dir.copy(cam).sub(grupo.position);
        const ang = Math.atan2(dir.x, dir.z) - grupo.rotation.y;
        const cerca = dir.length() < 70;
        const obj = cerca ? Math.atan2(Math.sin(ang), Math.cos(ang)) : Math.sin(t * 0.3 + fase) * 0.5;
        const lim = Math.max(-1.4, Math.min(1.4, obj));
        cabeza.rotation.y += (lim - cabeza.rotation.y) * 0.05;
        cabeza.rotation.z = Math.sin(t * 0.7 + fase) * 0.08;
      }
    },
  };
}

// ------------------------------------------------------------------ el castillo de Navidad (la meta)
// Como en la foto: muros de piedra rosada, torres con techos cónicos azules cargados de nieve y puntas
// doradas, almenas, guirnaldas con moños rojos, coronas, banderines, ventanas encendidas y el portón con
// un árbol de Navidad adentro. El frente mira a +z; el castillo se extiende hacia -z (hacia adelante en
// la ruta). Las dos hojas del portón se cierran si Elidiprimio se escapa.
export function castilloNavidad(azar) {
  const grupo = new THREE.Group();
  const lote = new Lote(400), focos = new Focos(), halos = new Halos();
  const piedra = new THREE.MeshLambertMaterial({ map: repetir(lienzo(256, 256, (g, W, H) => {
    g.fillStyle = '#e8c6c0'; g.fillRect(0, 0, W, H);
    for (let y = 0, f = 0; y < H; y += 32, f++) {
      g.fillStyle = 'rgba(120,70,80,.28)'; g.fillRect(0, y, W, 3);
      for (let x = (f % 2) * 32; x < W; x += 64) g.fillRect(x, y, 3, 32);
    }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${azar() < 0.5 ? '255,240,235' : '150,100,110'},.12)`; g.fillRect(azar() * W, azar() * H, 20, 10); }
  })), emissive: '#4a2a3a', emissiveIntensity: 0.35 });
  const piedraOscura = new THREE.MeshLambertMaterial({ color: '#6c6274', emissive: '#1a1424', emissiveIntensity: 0.4 });
  const techo = new THREE.MeshLambertMaterial({ map: lienzo(128, 256, (g, W, H) => {
    g.fillStyle = '#3b5f9e'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 12) { g.fillStyle = 'rgba(10,25,60,.35)'; g.fillRect(0, y, W, 2); for (let x = (y / 12 % 2) * 8; x < W; x += 16) g.fillRect(x, y, 2, 12); }
    // nieve: arriba de la textura es la base del cono; la punta queda abajo
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(250,252,255,1)'); gr.addColorStop(0.28, 'rgba(250,252,255,.95)'); gr.addColorStop(0.42, 'rgba(250,252,255,0)'); gr.addColorStop(0.62, 'rgba(250,252,255,0)'); gr.addColorStop(0.75, 'rgba(250,252,255,.9)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }), emissive: '#1a2a55', emissiveIntensity: 0.45 });
  const nieve = new THREE.MeshLambertMaterial({ color: '#f6f9ff', emissive: '#6a7aa8', emissiveIntensity: 0.35 });
  const oro = new THREE.MeshLambertMaterial({ color: '#ffd36e', emissive: '#a8741a', emissiveIntensity: 0.6 });
  const vidrio = new THREE.MeshBasicMaterial({ color: '#ffcf7a', toneMapped: false });
  const pino = new THREE.MeshLambertMaterial({ color: '#137e61', emissive: '#0b2a18', emissiveIntensity: 0.45, flatShading: true });
  const rojo = new THREE.MeshLambertMaterial({ color: '#c41e2e', emissive: '#4a0810', emissiveIntensity: 0.5 });
  const cono = sinIndice(new THREE.ConeGeometry(0.5, 1, 16, 1, true));
  const cil = sinIndice(new THREE.CylinderGeometry(0.5, 0.5, 1, 16));

  const muro = (x, z, an, al, fo, mat = piedra) => {
    lote.add(BASE.caja, mat, M(x, al / 2, z, 0, an, al, fo));
    lote.add(BASE.caja, nieve, M(x, al + 0.15, z, 0, an + 0.3, 0.3, fo + 0.3));
    // almenas con nieve y luces
    for (let i = 0; i < an / 2.2; i++) {
      const mx = x - an / 2 + 1.1 + i * 2.2;
      if (i % 2 === 0) { lote.add(BASE.caja, mat, M(mx, al + 0.9, z + fo / 2 - 0.4, 0, 1.1, 1.4, 0.8)); lote.add(BASE.caja, nieve, M(mx, al + 1.7, z + fo / 2 - 0.4, 0, 1.25, 0.22, 0.95)); }
      focos.add(mx, al + 0.35, z + fo / 2 + 0.15, i % 3 ? '#ffe7a8' : '#ff5a5a', 0.12);
    }
  };
  const torre = (x, z, r, al, altoTecho, ventanas = 3) => {
    lote.add(cil, piedra, M(x, al / 2, z, 0, r * 2, al, r * 2));
    lote.add(cil, nieve, M(x, al + 0.2, z, 0, r * 2.3, 0.4, r * 2.3));
    lote.add(cono, techo, M(x, al + altoTecho / 2 + 0.3, z, 0, r * 2.5, altoTecho, r * 2.5));
    lote.add(BASE.esfera, oro, M(x, al + altoTecho + 0.6, z, 0, 0.8, 0.8, 0.8));
    lote.add(BASE.cilindro, oro, M(x, al + altoTecho + 1.6, z, 0, 0.12, 2.2, 0.12));
    // banderín
    lote.add(BASE.caja, rojo, M(x + 0.9, al + altoTecho + 2.3, z, 0, 1.6, 0.8, 0.06));
    for (let v = 0; v < ventanas; v++) {
      const y = al * (0.35 + v * 0.18);
      lote.add(BASE.caja, vidrio, M(x, y, z + r - 0.05, 0, 0.9, 1.6, 0.2));
      halos.add(x, y, z + r + 0.3, '#ffb060', 2.6);
    }
    // luces en espiral bajando por el techo
    for (let i = 0; i < 26; i++) { const t = i / 26, a = t * Math.PI * 6; const rr = r * 1.25 * (1 - t) + 0.2; focos.add(x + Math.cos(a) * rr, al + 0.4 + t * altoTecho, z + Math.sin(a) * rr, '#ffe7a8', 0.11); }
  };
  // la terraza de piedra oscura y los muros
  lote.add(BASE.caja, piedraOscura, M(0, 1.4, -22, 0, 78, 2.8, 40));
  muro(-17, -4, 22, 15, 4);
  muro(17, -4, 22, 15, 4);
  muro(0, -12, 30, 22, 4);
  muro(-27, -14, 4, 17, 20);
  muro(27, -14, 4, 17, 20);
  // la torre del homenaje con techo empinado
  lote.add(BASE.caja, piedra, M(0, 17, -24, 0, 20, 34, 14));
  lote.add(BASE.cono6, techo, M(0, 34 + 9, -24, Math.PI / 4, 26, 18, 18));
  for (let f = 0; f < 3; f++) for (let c = -1; c <= 1; c++) { lote.add(BASE.caja, vidrio, M(c * 5.5, 14 + f * 6, -16.9, 0, 1.6, 2.6, 0.2)); halos.add(c * 5.5, 14 + f * 6, -16.4, '#ffb060', 3); }
  // las torres
  torre(-9, -2, 3.6, 21, 11, 3);
  torre(9, -2, 3.6, 21, 11, 3);
  torre(-29, -4, 4.4, 25, 13, 4);
  torre(29, -4, 4.4, 25, 13, 4);
  torre(-15, -20, 3.8, 34, 15, 4);
  torre(15, -20, 3.8, 34, 15, 4);
  torre(0, -36, 3.4, 48, 20, 5);
  torre(-26, -30, 3, 30, 12, 3);
  torre(26, -30, 3, 30, 12, 3);
  // el portón: arco encendido con un árbol de Navidad adentro
  const arco = new THREE.Shape();
  arco.moveTo(-4.6, 0); arco.lineTo(-4.6, 7); arco.absarc(0, 7, 4.6, Math.PI, 0, true); arco.lineTo(4.6, 0); arco.lineTo(-4.6, 0);
  const luzPorton = new THREE.Mesh(new THREE.ShapeGeometry(arco, 16), new THREE.MeshBasicMaterial({ map: lienzo(64, 128, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ffd7a0'); gr.addColorStop(1, '#ff8a4a'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }), toneMapped: false }));
  luzPorton.position.set(0, 0, -1.9);
  // las uv del arco: de 0 a 1 en el alto
  {
    const p = luzPorton.geometry.attributes.position, uv = luzPorton.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 4.6) / 9.2, p.getY(i) / 11.6);
  }
  grupo.add(luzPorton);
  halos.add(0, 5, -1.2, '#ffb070', 16);
  const marco = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.6, 8, 20, Math.PI), piedraOscura);
  marco.position.set(0, 7, -1.85);
  grupo.add(marco);
  for (const l of [-1, 1]) lote.add(BASE.caja, piedraOscura, M(l * 5.1, 3.5, -1.85, 0, 1.2, 7, 1.2));
  // el árbol de adentro
  for (let k = 0; k < 4; k++) lote.add(BASE.cono, pino, M(0, 1.6 + k * 1.6, -4.5, k, 5.6 - k * 1.25, 2.6, 5.6 - k * 1.25));
  for (let i = 0; i < 60; i++) { const y = 0.8 + azar() * 6.4, rr = (2.8 - y * 0.36) * 0.95, a = azar() * 6.28; focos.add(Math.cos(a) * rr, y, -4.5 + Math.sin(a) * rr, ['#ff4d5e', '#ffd36e', '#6ec8ff', '#ffffff'][i % 4], 0.14); }
  lote.add(BASE.esfera, oro, M(0, 8.4, -4.5, 0, 0.9, 0.9, 0.3));
  halos.add(0, 8.4, -4.4, '#ffe07a', 5);
  // Cada hoja es medio arco (el borde de arriba sigue la curva del marco), con tablas, herrajes
  // dorados y una corona. Cerradas, las dos tapan justo la luz del portón.
  const R = 4.5, RECTO = 7;
  const tablas = new THREE.MeshLambertMaterial({ map: lienzo(128, 256, (g, W, H) => {
    g.fillStyle = '#6a3a22'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 21) { g.fillStyle = 'rgba(30,12,4,.55)'; g.fillRect(x, 0, 3, H); g.fillStyle = 'rgba(255,190,130,.08)'; g.fillRect(x + 4, 0, 6, H); }
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(40,18,8,.25)'; g.fillRect(Math.random() * W, Math.random() * H, 1.5, 12 + Math.random() * 30); }
  }), emissive: '#22100a', emissiveIntensity: 0.45 });
  const hojas = [-1, 1].map((lado) => {
    const piv = new THREE.Group();
    piv.position.set(lado * R, 0, -1.6);
    // en el espacio del pivote: x = 0 es la bisagra y x = -lado·R el centro del portón
    const forma = new THREE.Shape();
    const xs = (u) => -lado * u;
    forma.moveTo(0, 0);
    forma.lineTo(0, RECTO);
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (lado < 0 ? 1 - i / 32 : i / 32);
      const cx = Math.cos(a) * R, cy = Math.sin(a) * R;
      forma.lineTo(xs(R) + cx, RECTO + cy);
    }
    forma.lineTo(xs(R), 0);
    forma.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.42, bevelEnabled: false, curveSegments: 1 });
    geo.translate(0, 0, -0.21);
    // uv planas: el ancho de la hoja y el alto total
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.abs(pos.getX(i)) / R, pos.getY(i) / (RECTO + R));
    const hoja = new THREE.Mesh(geo, tablas);
    piv.add(hoja);
    // herrajes: tres bandas doradas y la manija
    for (const y of [1.6, 4.4, 7.2]) {
      // a esa altura la hoja va del centro del portón hasta la curva del arco
      const largo = y > RECTO ? Math.sqrt(R * R - (y - RECTO) ** 2) : R;
      const banda = new THREE.Mesh(new THREE.BoxGeometry(largo - 0.2, 0.28, 0.08), oro);
      banda.position.set(-lado * (R - largo / 2), y, 0.24);
      piv.add(banda);
    }
    const manija = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 14), oro);
    manija.position.set(xs(R - 0.55), 4.9, 0.3);
    const corona = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.27, 8, 16), pino);
    corona.position.set(xs(R / 2), 8.2, 0.3);
    const mono = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.15), rojo);
    mono.position.set(xs(R / 2), 7.3, 0.42);
    piv.add(manija, corona, mono);
    piv.rotation.y = lado * 1.45;
    grupo.add(piv);
    return piv;
  });
  // guirnaldas de pino con moños rojos sobre los muros
  for (const [x0, x1, y, z] of [[-28, -6, 13.2, -1.7], [6, 28, 13.2, -1.7], [-14, 14, 20, -9.7]]) {
    const n = Math.round((x1 - x0) / 4);
    for (let i = 0; i < n; i++) {
      const a = x0 + i * 4, b = a + 4;
      lote.add(BASE.guirnalda, pino, M((a + b) / 2, y, z, 0, 4, 2, 1.4));
      lote.add(BASE.caja, rojo, M(a, y + 0.1, z + 0.3, 0, 0.7, 0.55, 0.2));
      focos.add(a, y - 0.5, z + 0.35, '#ffd36e', 0.12);
    }
  }
  // coronas en las torres del portón y banderines rojos colgando
  for (const l of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.42, 8, 18), pino);
    c.position.set(l * 9, 15, 1.65);
    grupo.add(c);
    lote.add(BASE.caja, rojo, M(l * 9, 13.6, 1.75, 0, 0.9, 0.7, 0.2));
    for (const x of [l * 15, l * 21]) lote.add(BASE.plano, rojo, M(x, 10, -1.95, 0, 2.2, 5.5, 1));
  }
  // pinos iluminados y bastones a los dos lados de la entrada
  const pinoGrande = (x, z, e) => {
    for (let k = 0; k < 3; k++) lote.add(BASE.cono, pino, M(x, (1.3 + k * 1.05) * e, z, k, (2.6 - k * 0.62) * e, 1.7 * e, (2.6 - k * 0.62) * e));
    for (let i = 0; i < 26; i++) { const y = (0.6 + azar() * 3.2) * e, rr = (1.2 - (y / e) * 0.27) * e, a = azar() * 6.28; focos.add(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, ['#ff4d5e', '#ffd36e', '#6ec8ff', '#ffffff'][i % 4], 0.12 * e); }
    lote.add(BASE.esfera, oro, M(x, 4.2 * e, z, 0, 0.4 * e, 0.4 * e, 0.4 * e));
    halos.add(x, 4.2 * e, z, '#ffe07a', 2 * e);
  };
  for (const l of [-1, 1]) for (let i = 0; i < 4; i++) pinoGrande(l * (8 + (i % 2) * 2.5), 6 + i * 7, 1.4 + (i % 2) * 0.4);
  for (const l of [-1, 1]) pinoGrande(l * 19, 3, 2.2);
  lote.armar(grupo, { fijo: false });
  focos.armar(grupo);
  halos.armar(grupo);
  const fase = azar() * 6;
  return {
    grupo, hojas,
    animar(t) { if (halos.material) halos.material.uniforms.escala.value = 520 + Math.sin(t * 2 + fase) * 30; },
  };
}
