// Efectos: partículas (humo, fuego, chispas, polvo, plata), trazos de bala, fogonazos, explosiones,
// marcadores de misión, fichas y billetes. Todo en pocas mallas reutilizadas.
import * as T from 'three';
import { disco } from './texturas.js';

const MAX = 1600;
class Particulas {
  constructor(escena, aditivo) {
    const g = new T.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 4); this.tam = new Float32Array(MAX);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('color', new T.BufferAttribute(this.col, 4).setUsage(T.DynamicDrawUsage));
    g.setAttribute('tam', new T.BufferAttribute(this.tam, 1).setUsage(T.DynamicDrawUsage));
    const tex = disco();
    this.mat = new T.ShaderMaterial({
      uniforms: { uMapa: { value: tex }, uEscala: { value: 600 } },
      vertexShader: 'attribute vec4 color; attribute float tam; uniform float uEscala; varying vec4 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = tam * uEscala / max(.1, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMapa; varying vec4 vC; void main(){ float a = texture2D(uMapa, gl_PointCoord).a * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb, a); }',
      transparent: true, depthWrite: false, blending: aditivo ? T.AdditiveBlending : T.NormalBlending,
    });
    this.malla = new T.Points(g, this.mat); this.malla.frustumCulled = false; this.malla.renderOrder = 5;
    escena.add(this.malla);
    this.p = []; this.g = g;
  }
  // p: { x,y,z, vx,vy,vz, vida, tam, crece, color:[r,g,b], alfa, gravedad, roce }
  sumar(p) { if (this.p.length >= MAX) this.p.shift(); p.t = 0; this.p.push(p); }
  actualizar(dt) {
    let n = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const p = this.p[i]; p.t += dt;
      if (p.t >= p.vida) { this.p[i] = this.p[this.p.length - 1]; this.p.pop(); continue; }
    }
    for (const p of this.p) {
      const k = p.t / p.vida, roce = Math.pow(p.roce ?? .5, dt);
      p.vx *= roce; p.vz *= roce; p.vy = p.vy * roce - (p.gravedad ?? 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.piso != null && p.y < p.piso) { p.y = p.piso; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
      this.pos.set([p.x, p.y, p.z], n * 3);
      const c = p.color2 ? [p.color[0] + (p.color2[0] - p.color[0]) * k, p.color[1] + (p.color2[1] - p.color[1]) * k, p.color[2] + (p.color2[2] - p.color[2]) * k] : p.color;
      this.col.set([c[0], c[1], c[2], (p.alfa ?? 1) * (k < .1 ? k * 10 : 1 - (k - .1) / .9)], n * 4);
      this.tam[n] = p.tam * (1 + (p.crece || 0) * k);
      n++;
    }
    this.g.setDrawRange(0, n);
    for (const k of ['position', 'color', 'tam']) this.g.attributes[k].needsUpdate = true;
  }
}

export class Efectos {
  constructor(escena, graficos) {
    this.escena = escena; this.graficos = graficos;
    this.humo = new Particulas(escena, false); this.luz = new Particulas(escena, true);
    // trazos de bala
    this.trazos = []; const tg = new T.BufferGeometry(); this.trazoPos = new Float32Array(64 * 6);
    tg.setAttribute('position', new T.BufferAttribute(this.trazoPos, 3).setUsage(T.DynamicDrawUsage));
    this.trazoMalla = new T.LineSegments(tg, new T.LineBasicMaterial({ color: '#ffe7a3', transparent: true, opacity: .85 })); this.trazoMalla.frustumCulled = false; escena.add(this.trazoMalla);
    // fogonazo
    this.fogonazos = [];
    this.fogMat = new T.SpriteMaterial({ map: disco('rgba(255,240,190,1)', 'rgba(255,140,30,0)'), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
    // luz de explosiones (una sola, se mueve)
    this.boomLuz = new T.PointLight('#ffb060', 0, 30, 1.6); escena.add(this.boomLuz); this.boomT = 0;
    // fogonazo con luz: dos luces fijas que se prenden y apagan (sumar o sacar luces recompila todos los materiales)
    this.focos = [0, 1].map(() => { const l = new T.PointLight('#ffcf7a', 0, 8, 2); escena.add(l); return { l, t: 0 }; });
    this.anillos = [];
    this.marcadores = new Map();
  }
  get k() { return this.graficos.particulas ?? 1; }
  // ---- sueltos
  chispas(x, y, z, n = 8, color = [1, .8, .4]) {
    for (let i = 0; i < n * this.k; i++) this.luz.sumar({ x, y, z, vx: (Math.random() - .5) * 8, vy: Math.random() * 5 + 1, vz: (Math.random() - .5) * 8, vida: .25 + Math.random() * .25, tam: .09, color, gravedad: 14, roce: .3 });
  }
  polvo(x, y, z, n = 6, color = [.75, .7, .62]) {
    for (let i = 0; i < n * this.k; i++) this.humo.sumar({ x: x + (Math.random() - .5) * .6, y: y + .1, z: z + (Math.random() - .5) * .6, vx: (Math.random() - .5) * 2, vy: Math.random() * 1.2, vz: (Math.random() - .5) * 2, vida: .8 + Math.random() * .6, tam: .5, crece: 2, color, alfa: .5, roce: .4 });
  }
  impacto(x, y, z, carne = false) {
    if (carne) { for (let i = 0; i < 6 * this.k; i++) this.humo.sumar({ x, y, z, vx: (Math.random() - .5) * 3, vy: Math.random() * 2, vz: (Math.random() - .5) * 3, vida: .35, tam: .18, crece: 1, color: [.85, .12, .15], alfa: .8, gravedad: 6, roce: .5 }); }
    else { this.chispas(x, y, z, 5); this.polvo(x, y, z, 2, [.6, .6, .6]); }
  }
  golpe(x, y, z) { for (let i = 0; i < 8 * this.k; i++) this.luz.sumar({ x, y, z, vx: (Math.random() - .5) * 5, vy: (Math.random() - .5) * 5, vz: (Math.random() - .5) * 5, vida: .18, tam: .16, color: [1, .95, .75], roce: .1 }); }
  humoAuto(x, y, z, negro = false) {
    if (Math.random() > .6 * this.k) return;
    this.humo.sumar({ x: x + (Math.random() - .5) * .5, y, z: z + (Math.random() - .5) * .5, vx: (Math.random() - .5) * .6, vy: 1.4 + Math.random(), vz: (Math.random() - .5) * .6, vida: 1.6, tam: .6, crece: 3, color: negro ? [.12, .12, .12] : [.55, .55, .55], alfa: negro ? .7 : .4, roce: .6 });
  }
  fuego(x, y, z, tam = 1) {
    if (Math.random() > .8 * this.k) return;
    this.luz.sumar({ x: x + (Math.random() - .5) * tam, y: y + Math.random() * .3, z: z + (Math.random() - .5) * tam, vx: 0, vy: 2 + Math.random() * 1.5, vz: 0, vida: .55, tam: .5 * tam, crece: -.5, color: [1, .75, .25], color2: [.9, .2, .05], roce: .5 });
  }
  goma(x, z, y = .05) { if (Math.random() < .5 * this.k) this.humo.sumar({ x, y: y + .2, z, vx: (Math.random() - .5), vy: .6, vz: (Math.random() - .5), vida: 1.1, tam: .5, crece: 2.5, color: [.85, .85, .85], alfa: .35, roce: .5 }); }
  nitro(x, y, z) { this.luz.sumar({ x, y, z, vx: (Math.random() - .5), vy: .2, vz: (Math.random() - .5), vida: .2, tam: .35, color: [.4, .7, 1], color2: [.9, .4, 1], roce: .2 }); }
  plata(x, y, z) { for (let i = 0; i < 10; i++) this.luz.sumar({ x, y, z, vx: (Math.random() - .5) * 3, vy: 3 + Math.random() * 2, vz: (Math.random() - .5) * 3, vida: .7, tam: .14, color: [.5, 1, .45], gravedad: 9, roce: .6 }); }
  explosion(x, y, z, radio = 7) {
    const k = this.k;
    for (let i = 0; i < 40 * k; i++) { const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * radio * 1.4; this.luz.sumar({ x, y: y + .5, z, vx: Math.cos(a) * v, vy: Math.random() * 7, vz: Math.sin(a) * v, vida: .5 + Math.random() * .4, tam: 1.1, crece: 1, color: [1, .85, .4], color2: [1, .25, .05], roce: .15 }); }
    for (let i = 0; i < 26 * k; i++) { const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 4; this.humo.sumar({ x, y: y + 1, z, vx: Math.cos(a) * v, vy: 2 + Math.random() * 4, vz: Math.sin(a) * v, vida: 2.5 + Math.random(), tam: 1.6, crece: 3, color: [.2, .18, .16], color2: [.45, .43, .4], alfa: .75, roce: .45 }); }
    this.chispas(x, y + .5, z, 20, [1, .7, .3]);
    this.boomLuz.position.set(x, y + 3, z); this.boomLuz.intensity = 60; this.boomT = .6;
    // anillo de onda expansiva en el piso
    const m = new T.Mesh(new T.RingGeometry(.6, 1, 32), new T.MeshBasicMaterial({ color: '#ffd08a', transparent: true, opacity: .8, depthWrite: false, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + .2, z); this.escena.add(m); this.anillos.push({ m, t: 0, radio });
  }
  disparo(desde, hasta, conTrazo = true) {
    const s = new T.Sprite(this.fogMat); s.position.copy(desde); s.scale.setScalar(.55 + Math.random() * .3); this.escena.add(s); this.fogonazos.push({ s, t: .05 });
    if (conTrazo && this.trazos.length < 64) this.trazos.push({ a: desde.clone(), b: hasta.clone(), t: .07 });
    const f = this.focos.find((x) => x.t <= 0); if (f) { f.l.position.copy(desde); f.l.intensity = 6; f.t = .05; }
  }
  // ---- marcadores: { id, x, z, tipo: 'meta'|'dador'|'tienda'|'blanco', color }
  marcador(id, x, z, tipo = 'meta', color = '#ffd21f') {
    let m = this.marcadores.get(id);
    if (!m) {
      const g = new T.Group();
      if (tipo === 'meta' || tipo === 'blanco') {
        const haz = new T.Mesh(new T.CylinderGeometry(tipo === 'meta' ? 2.6 : 1, tipo === 'meta' ? 2.6 : 1, 40, 24, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide, fog: false }));
        haz.position.y = 20; g.add(haz);
      }
      const anillo = new T.Mesh(new T.RingGeometry(tipo === 'meta' ? 2.2 : 1.1, tipo === 'meta' ? 2.7 : 1.4, 32), new T.MeshBasicMaterial({ color, transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide }));
      anillo.rotation.x = -Math.PI / 2; anillo.position.y = .08; g.add(anillo);
      if (tipo === 'dador' || tipo === 'tienda') {
        const flecha = new T.Mesh(new T.ConeGeometry(.28, .5, 4), new T.MeshBasicMaterial({ color })); flecha.rotation.x = Math.PI; flecha.position.y = 2.7; g.add(flecha); g.userData.flecha = flecha;
      }
      this.escena.add(g); m = { g, tipo }; this.marcadores.set(id, m);
    }
    m.g.position.set(x, 0, z); m.vivo = true; m.g.visible = true;
    return m;
  }
  limpiarMarcadores(conservar) { for (const [id, m] of this.marcadores) if (!conservar.has(id)) { m.g.removeFromParent(); this.marcadores.delete(id); } }
  actualizar(dt, t) {
    this.humo.actualizar(dt); this.luz.actualizar(dt);
    let n = 0;
    for (let i = this.trazos.length - 1; i >= 0; i--) { const z = this.trazos[i]; z.t -= dt; if (z.t <= 0) { this.trazos.splice(i, 1); continue; } }
    for (const z of this.trazos) { this.trazoPos.set([z.a.x, z.a.y, z.a.z, z.b.x, z.b.y, z.b.z], n * 6); n++; }
    this.trazoMalla.geometry.setDrawRange(0, n * 2); this.trazoMalla.geometry.attributes.position.needsUpdate = true;
    for (let i = this.fogonazos.length - 1; i >= 0; i--) { const f = this.fogonazos[i]; f.t -= dt; if (f.t <= 0) { f.s.removeFromParent(); this.fogonazos.splice(i, 1); } }
    for (const f of this.focos) if (f.t > 0) { f.t -= dt; if (f.t <= 0) f.l.intensity = 0; }
    if (this.boomT > 0) { this.boomT -= dt; this.boomLuz.intensity = Math.max(0, this.boomT / .6) * 60; }
    for (let i = this.anillos.length - 1; i >= 0; i--) { const a = this.anillos[i]; a.t += dt; const k = a.t / .45; a.m.scale.setScalar(1 + k * a.radio * 1.4); a.m.material.opacity = .8 * (1 - k); if (k >= 1) { a.m.removeFromParent(); a.m.geometry.dispose(); a.m.material.dispose(); this.anillos.splice(i, 1); } }
    for (const m of this.marcadores.values()) {
      if (m.g.userData.flecha) m.g.userData.flecha.position.y = 2.6 + Math.sin(t * 3) * .15;
      if (m.g.children[0]?.geometry?.type === 'CylinderGeometry') m.g.children[0].material.opacity = .16 + Math.sin(t * 4) * .06;
    }
  }
}

// Fichas doradas (coleccionables) y billetes tirados: instanciados, giran
export class Recolectables {
  constructor(escena) {
    this.fichas = new T.InstancedMesh(new T.CylinderGeometry(.42, .42, .08, 20).rotateX(Math.PI / 2), new T.MeshLambertMaterial({ color: '#ffcf3a', emissive: '#7a5200' }), 32);
    this.billetes = new T.InstancedMesh(new T.BoxGeometry(.5, .04, .25), new T.MeshLambertMaterial({ color: '#59c768', emissive: '#14421b' }), 40);
    this.fichas.count = 0; this.billetes.count = 0; this.fichas.frustumCulled = this.billetes.frustumCulled = false;
    escena.add(this.fichas, this.billetes); this.d = new T.Object3D();
  }
  actualizar(fichas, billetes, t, alturaSuelo) {
    const d = this.d;
    this.fichas.count = fichas.length;
    fichas.forEach((f, i) => { d.position.set(f.x, alturaSuelo(f.x, f.z) + 1.1 + Math.sin(t * 2 + i) * .15, f.z); d.rotation.set(0, t * 2 + i, 0); d.scale.setScalar(1); d.updateMatrix(); this.fichas.setMatrixAt(i, d.matrix); });
    this.fichas.instanceMatrix.needsUpdate = true;
    this.billetes.count = Math.min(40, billetes.length);
    billetes.slice(0, 40).forEach((b, i) => { d.position.set(b.x, alturaSuelo(b.x, b.z) + .35 + Math.sin(t * 3 + i) * .08, b.z); d.rotation.set(0, t * 1.5 + i, .2); d.scale.setScalar(1); d.updateMatrix(); this.billetes.setMatrixAt(i, d.matrix); });
    this.billetes.instanceMatrix.needsUpdate = true;
  }
}
