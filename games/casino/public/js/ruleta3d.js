// La ruleta en 3D, como la mesa de blackjack: el salón del casino, la mesa con la rueda en el medio, Dobro de
// crupier atrás y la gente de la mesa parada alrededor. La rueda y la bola las mueve ruleta.js (con el reloj
// del servidor, así todos ven lo mismo): acá solo se dibujan. Arrastrar gira la cámara, la rueda del mouse acerca.
import * as THREE from '/comun/vendor/three.module.min.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID, NPCS } from '/comun/npcs.js';
import { armarSalon } from './salon3d.js';
import { lookDeId } from './mesa3d.js';

const RUEDA = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const ROJOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const SECTOR = 360 / 37;
const MESA_Y = 0.93;
const R = 0.92; // radio de la rueda entera (104 unidades del SVG de ruleta.js)
const U = R / 104; // una unidad del SVG en metros
const ARRIBA = MESA_Y + 0.11; // altura de la cara de la rueda
const LUGARES = 10;
// Los lugares de la mesa: sillas alrededor del óvalo, alternando izquierda y derecha, primero los de atrás
// (frente a la cámara; en el medio de atrás está Dobro). Ángulo desde el frente (+z), en grados.
const ANGULOS = [146, 124, 102, 80, 58];
function lugarMesa(lugar, extra = 0) {
  const lado = lugar % 2 ? 1 : -1, a = ANGULOS[Math.floor(lugar / 2)] * (Math.PI / 180) * lado;
  const x = Math.sin(a) * (2.62 + extra), z = Math.cos(a) * (1.94 + extra);
  return { x, z, rot: Math.atan2(x, z) }; // mirando al centro de la mesa (los personajes miran hacia -z)
}

const pol = (r, a) => [Math.sin((a * Math.PI) / 180) * r, -Math.cos((a * Math.PI) / 180) * r];

// La parte que gira, pintada en un canvas con las mismas medidas que el SVG (números, casilleros, cono).
function texGira() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  const k = 512 / 81; // el disco que gira llega hasta r=81
  g.translate(512, 512);
  const arco = (r1, r2, a0, a1, fill) => {
    const rad = (a) => ((a - 90) * Math.PI) / 180;
    g.beginPath();
    g.arc(0, 0, r1 * k, rad(a0), rad(a1));
    g.arc(0, 0, r2 * k, rad(a1), rad(a0), true);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  g.fillStyle = '#2b1a0e';
  g.beginPath(); g.arc(0, 0, 81 * k, 0, Math.PI * 2); g.fill();
  const FILL = (n) => (n === 0 ? '#0a8f3c' : ROJOS.has(n) ? '#b8102a' : '#141414');
  RUEDA.forEach((n, i) => {
    const a0 = i * SECTOR - SECTOR / 2, a1 = a0 + SECTOR;
    arco(80, 68, a0, a1, FILL(n));
    arco(68, 56, a0, a1, FILL(n));
    g.save();
    g.globalAlpha = 0.28;
    arco(68, 56, a0, a1, '#000');
    g.restore();
    const [tx, ty] = pol(74 * k, i * SECTOR);
    g.save();
    g.translate(tx, ty);
    g.rotate((i * SECTOR * Math.PI) / 180);
    g.fillStyle = '#fff';
    g.font = `800 ${7.4 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 0, 0);
    g.restore();
    // separadores dorados
    g.strokeStyle = '#e8c766';
    g.lineWidth = 0.9 * k;
    const [x0, y0] = pol(80 * k, a0), [x1, y1] = pol(55 * k, a0);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  });
  g.strokeStyle = '#d4af37';
  for (const r of [80.5, 68, 55.5]) { g.lineWidth = (r === 68 ? 0.6 : 1.2) * k; g.beginPath(); g.arc(0, 0, r * k, 0, Math.PI * 2); g.stroke(); }
  const cono = g.createRadialGradient(0, 0, 4 * k, 0, 0, 55 * k);
  cono.addColorStop(0, '#9a6a3a');
  cono.addColorStop(1, '#3b2414');
  g.fillStyle = cono;
  g.beginPath(); g.arc(0, 0, 55 * k, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a3820';
  g.beginPath(); g.arc(0, 0, 34 * k, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#d4af37'; g.lineWidth = 0.9 * k; g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// La parte fija: el aro de madera con la pista de la bola.
function texFija() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  const k = 512 / 104;
  g.translate(512, 512);
  const madera = g.createRadialGradient(0, 0, 80 * k, 0, 0, 104 * k);
  madera.addColorStop(0, '#5a3a1e');
  madera.addColorStop(0.55, '#2a1a0d');
  madera.addColorStop(0.75, '#6b4324');
  madera.addColorStop(1, '#2a160a');
  g.fillStyle = madera;
  g.beginPath(); g.arc(0, 0, 104 * k, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#d4af37'; g.lineWidth = 1.4 * k;
  g.beginPath(); g.arc(0, 0, 96 * k, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, 103 * k, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Paño de la mesa: verde con la guarda dorada y el nombre del casino.
function texPano() {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 640;
  const g = cv.getContext('2d');
  const fondo = g.createRadialGradient(512, 320, 60, 512, 320, 620);
  fondo.addColorStop(0, '#13803f');
  fondo.addColorStop(1, '#063d1d');
  g.fillStyle = fondo;
  g.fillRect(0, 0, 1024, 640);
  g.strokeStyle = '#e8c766'; g.lineWidth = 6;
  g.beginPath(); g.ellipse(512, 320, 470, 280, 0, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.ellipse(512, 320, 450, 262, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#f8d777';
  g.textAlign = 'center';
  g.font = '900 46px "Barlow Condensed", sans-serif';
  g.fillText('EL CASINO DE DOBRO', 512, 600 - 18);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// el look 3D de un bot: si se llama como alguien del elenco, es esa persona
const npcPorNombre = (nombre) => NPCS.find((n) => n.nombre === nombre || n.nombre?.split(' ')[0] === nombre);

export class MesaRuleta {
  constructor(contenedor) {
    this.cont = contenedor;
    this.canvas = document.createElement('canvas');
    contenedor.prepend(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camara = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
    this.vista = { yaw: 0, pitch: 0.82, dist: 5.4, yawObj: 0, pitchObj: 0.82, distObj: 5.4 };
    this.reloj = 0;
    this.personas = new Map(); // id → { persona, lugar }

    // luces: lámpara grande sobre la rueda y ambiente cálido
    this.scene.add(new THREE.HemisphereLight(0xffe2b8, 0x20140c, 0.85));
    const lampara = new THREE.SpotLight(0xfff1d6, 70, 14, 0.7, 0.45, 1.5);
    lampara.position.set(0, 5.2, 0.3);
    lampara.target.position.set(0, MESA_Y, 0);
    lampara.castShadow = true;
    lampara.shadow.mapSize.set(1024, 1024);
    this.scene.add(lampara, lampara.target);
    const brillo = new THREE.PointLight(0xffc86a, 6, 3.2, 1.6);
    brillo.position.set(0, ARRIBA + 0.9, 0);
    this.scene.add(brillo);
    this.salon = armarSalon(this.scene, { centroZ: 0 });

    // la mesa: óvalo de madera con paño verde
    const madera = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.45, metalness: 0.1 });
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 64), madera);
    tapa.scale.set(2.0, 1, 1.32);
    tapa.position.y = MESA_Y - 0.07;
    tapa.castShadow = tapa.receiveShadow = true;
    this.scene.add(tapa);
    const acolchado = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 10, 80), new THREE.MeshStandardMaterial({ color: 0x2a160b, roughness: 0.4 }));
    acolchado.rotation.x = -Math.PI / 2;
    acolchado.scale.set(1.97, 1.29, 1);
    acolchado.position.y = MESA_Y + 0.02;
    this.scene.add(acolchado);
    const pano = new THREE.Mesh(new THREE.CircleGeometry(1, 80), new THREE.MeshStandardMaterial({ map: texPano(), roughness: 0.95 }));
    pano.rotation.x = -Math.PI / 2;
    pano.scale.set(1.91, 1.24, 1);
    pano.position.y = MESA_Y + 0.003;
    pano.receiveShadow = true;
    this.scene.add(pano);
    const pie = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, MESA_Y - 0.14, 24), new THREE.MeshStandardMaterial({ color: 0x24150a }));
    pie.position.y = (MESA_Y - 0.14) / 2;
    this.scene.add(pie);

    // la rueda: el cuenco de madera (fijo), el aro con la pista y el disco que gira con su torreta dorada
    const oro = new THREE.MeshStandardMaterial({ color: 0xe8c766, metalness: 0.85, roughness: 0.25 });
    const cuenco = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 0.9, ARRIBA - MESA_Y + 0.03, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a2212, roughness: 0.5, metalness: 0.15 }));
    cuenco.position.y = MESA_Y + (ARRIBA - MESA_Y + 0.03) / 2;
    cuenco.castShadow = true;
    this.scene.add(cuenco);
    const aro = new THREE.Mesh(new THREE.RingGeometry(81 * U, R * 1.02, 96, 1), new THREE.MeshStandardMaterial({ map: texFija(), roughness: 0.5, metalness: 0.1 }));
    // la textura del aro es cuadrada: se mapea por posición (no por las UV del anillo)
    const pos = aro.geometry.attributes.position, uv = aro.geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * R * 1.0), 0.5 + pos.getY(i) / (2 * R * 1.0));
    aro.rotation.x = -Math.PI / 2;
    aro.position.y = ARRIBA + 0.03;
    aro.receiveShadow = true;
    this.scene.add(aro);
    // rombos dorados de la pista
    for (let k = 0; k < 8; k++) {
      const [x, z] = pol(86 * U, k * 45 + 22.5);
      const r = new THREE.Mesh(new THREE.OctahedronGeometry(0.022), oro);
      r.scale.set(0.7, 0.5, 1.6);
      r.position.set(x, ARRIBA + 0.04, z);
      r.rotation.y = -((k * 45 + 22.5) * Math.PI) / 180;
      this.scene.add(r);
    }
    const borde = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 0.018, 8, 96), oro);
    borde.rotation.x = -Math.PI / 2;
    borde.position.y = ARRIBA + 0.035;
    this.scene.add(borde);

    this.disco = new THREE.Group();
    this.disco.position.y = ARRIBA;
    const cara = new THREE.Mesh(new THREE.CircleGeometry(81 * U, 96), new THREE.MeshStandardMaterial({ map: texGira(), roughness: 0.35, metalness: 0.1 }));
    cara.rotation.x = -Math.PI / 2;
    cara.receiveShadow = true;
    this.disco.add(cara);
    // el cono del medio un poco levantado y la torreta (cruz dorada)
    const cono = new THREE.Mesh(new THREE.CylinderGeometry(20 * U, 34 * U, 0.05, 48), new THREE.MeshStandardMaterial({ color: 0x6b4324, roughness: 0.4, metalness: 0.2 }));
    cono.position.y = 0.025;
    this.disco.add(cono);
    for (let k = 0; k < 4; k++) {
      const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 60 * U, 10), oro);
      brazo.rotation.z = Math.PI / 2;
      brazo.rotation.y = (k * Math.PI) / 4;
      brazo.position.y = 0.075;
      this.disco.add(brazo);
      const punta = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), oro);
      const [x, z] = pol(30 * U, k * 45);
      punta.position.set(x, 0.075, z);
      this.disco.add(punta);
      const punta2 = punta.clone();
      punta2.position.set(-x, 0.075, -z);
      this.disco.add(punta2);
    }
    const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.12, 14), oro);
    eje.position.y = 0.06;
    const tope = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), oro);
    tope.position.y = 0.13;
    this.disco.add(eje, tope);
    this.disco.traverse((o) => (o.castShadow = true));
    this.scene.add(this.disco);

    this.bola = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.1, emissive: 0x222222 }));
    this.bola.castShadow = true;
    this.scene.add(this.bola);
    this.ponerRueda(0, 0, -91);

    // Dobro, el crupier, del otro lado de la rueda
    this.dobro = crearPersona(THREE, { ...POR_ID.dobro.look, smoking: true }, { nombre: 'Dobro', colorNombre: '#f2c94c', tamCartel: 0.3, tamGlobo: 0.26 });
    this.dobro.grupo.position.set(0, 0, -1.75);
    this.dobro.grupo.rotation.y = Math.PI; // de frente a la mesa (y a la cámara)
    this.scene.add(this.dobro.grupo);

    // las sillas (como en la mesa de blackjack): asiento rojo, pata dorada y respaldo
    const tela = new THREE.MeshStandardMaterial({ color: 0x7a1f2b, roughness: 0.6 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xb8902c, metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < LUGARES; i++) {
      const { x, z, rot } = lugarMesa(i);
      const silla = new THREE.Group();
      const asiento = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), tela);
      asiento.position.y = 0.52;
      const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), metal);
      pata.position.y = 0.25;
      const respaldo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), tela);
      respaldo.position.set(0, 0.8, 0.27);
      silla.add(asiento, pata, respaldo);
      silla.position.set(x, 0, z);
      silla.rotation.y = rot;
      silla.traverse((o) => (o.castShadow = true));
      this.scene.add(silla);
    }

    this.redimensionar();
    this._resize = () => this.redimensionar();
    addEventListener('resize', this._resize);
    this.controlesCamara();
    this.ultimo = performance.now();
    const loop = (ms) => {
      this.raf = requestAnimationFrame(loop);
      this.cuadro(Math.min(0.1, (ms - this.ultimo) / 1000));
      this.ultimo = ms;
    };
    this.raf = requestAnimationFrame(loop);
  }

  redimensionar() {
    const w = this.cont.clientWidth || 800;
    const h = this.cont.clientHeight || 480;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    // en pantallas angostas (el celular) la cámara se aleja para que entre la mesa con la gente
    const lejos = 5.4 * Math.min(1.7, Math.max(1, 1.5 / (w / h)));
    if (Math.abs(this.vista.distObj - (this.distBase || 5.4)) < 0.01) this.vista.distObj = this.vista.dist = lejos;
    this.distBase = lejos;
  }

  controlesCamara() {
    let arr = null;
    this.canvas.addEventListener('pointerdown', (e) => { arr = { x: e.clientX, y: e.clientY }; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!arr) return;
      this.vista.yawObj = Math.max(-1.3, Math.min(1.3, this.vista.yawObj - (e.clientX - arr.x) * 0.005));
      this.vista.pitchObj = Math.max(0.3, Math.min(1.4, this.vista.pitchObj + (e.clientY - arr.y) * 0.004));
      arr = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointerup', () => (arr = null));
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.vista.distObj = Math.max(1.8, Math.min(7, this.vista.distObj + e.deltaY * 0.003));
    }, { passive: false });
  }

  // ang: giro de la rueda en grados (como el SVG); (x, y): la bola en unidades del SVG
  ponerRueda(ang, x, y) {
    this.disco.rotation.y = (-ang * Math.PI) / 180;
    const radio = Math.hypot(x, y);
    // en la pista (afuera) va más alta; al caer a los casilleros, baja
    const alto = radio > 82 ? 0.055 : radio > 68 ? 0.02 + ((radio - 68) / 14) * 0.035 : 0.018;
    this.bola.position.set(x * U, ARRIBA + alto, y * U);
  }

  // la gente de la mesa: parada alrededor (a los costados y atrás; adelante queda la cámara)
  gente(lista, { look, color } = {}) {
    const ids = new Set(lista.map((x) => x.id));
    for (const [id, p] of this.personas) if (!ids.has(id)) { this.scene.remove(p.persona.grupo); this.personas.delete(id); }
    const ocupados = new Set([...this.personas.values()].map((p) => p.lugar));
    for (const x of lista.slice(0, LUGARES)) {
      if (this.personas.has(x.id)) continue;
      let lugar = 0;
      while (ocupados.has(lugar)) lugar++;
      ocupados.add(lugar);
      const npc = x.bot ? npcPorNombre(x.nombre) : null;
      const l = npc ? { ...npc.look } : look?.(x.id) || lookDeId(x.id, color?.(x.id) || '#7aa2ff');
      const p = crearPersona(THREE, l, { nombre: x.nombre + (x.yo ? ' (vos)' : ''), colorNombre: x.yo ? '#c5f04a' : '#fff', tamCartel: 0.26, tamGlobo: 0.18 });
      // sentado en su silla, mirando a la rueda (los modelos de Meshy son más anchos: un poco más atrás)
      const silla = lugarMesa(lugar, l.modelo ? 0.17 : -0.03);
      p.grupo.position.set(silla.x, 0.06, silla.z); // la cadera queda apoyada en el asiento
      p.grupo.rotation.y = silla.rot;
      this.scene.add(p.grupo);
      this.personas.set(x.id, { persona: p, lugar, nombre: x.nombre });
    }
  }
  decir(nombre, texto) {
    for (const p of this.personas.values()) if (p.nombre === nombre) p.persona.decir(texto, 4.5);
  }
  dobroDice(texto) { this.dobro.decir(texto, 3.5); }

  cuadro(dt) {
    this.reloj += dt;
    const v = this.vista;
    const k = 1 - Math.exp(-dt * 6);
    v.yaw += (v.yawObj - v.yaw) * k;
    v.pitch += (v.pitchObj - v.pitch) * k;
    v.dist += (v.distObj - v.dist) * k;
    const objetivo = new THREE.Vector3(0, ARRIBA + 0.2, -0.1);
    this.camara.position.set(Math.sin(v.yaw) * Math.cos(v.pitch) * v.dist, objetivo.y + Math.sin(v.pitch) * v.dist, Math.cos(v.yaw) * Math.cos(v.pitch) * v.dist + objetivo.z);
    this.camara.lookAt(objetivo);
    for (const p of this.personas.values()) p.persona.animar('sentado', dt);
    this.dobro.animar('quieto', dt);
    this.salon?.animar(this.reloj);
    this.renderer.render(this.scene, this.camara);
  }

  destruir() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this._resize);
    this.renderer.dispose();
  }
}
