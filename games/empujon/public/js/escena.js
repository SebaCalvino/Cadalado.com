// Dibujo de Empujón: la plataforma flotando sobre la ciudad, los personajes 3D del club (crecen al tirar a otros),
// la corona del que va ganando, los objetos (guante, cáscara, bomba), efectos y cámara. Recibe una "vista" por cuadro.
import * as THREE from '/comun/vendor/three.module.min.js';
import { crearPersona } from '/comun/persona3d.js';
import { POR_ID, rngNpc } from '/comun/npcs.js';
import { dicho } from '/comun/dichos.js';
import { crearParticulas, estallido, halo } from '/pelea/js/objetos3d.js';
import { lienzo, rng, edificio, neonTexto, cieloCiudad, hileraFaroles, petalos } from '/pelea/js/calles.js';
import { MAPAS } from './motor.js';
import { sfx } from './sonido.js';

export const COLOR_EQ = ['#ff4a3a', '#3a8aff'];
// color de cada uno en todos contra todos (sale del id, igual en todas las compus)
const PALETA = ['#ff4a3a', '#3a8aff', '#5ae07a', '#ffcf4a', '#ff8ad8', '#7affc8', '#c084fc', '#ff9a3a', '#3ae0ff', '#e8e4dc'];
export const colorDe = (j) => (j.eq === 0 || j.eq === 1 ? COLOR_EQ[j.eq] : PALETA[[...String(j.id)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % PALETA.length]);
export const MAPAS_LISTA = Object.entries(MAPAS).map(([id, M]) => ({ id, nombre: M.nombre }));

// ---------------------------------------------------------------- los edificios: piso, obstáculos y peligros
const mat = (color, op = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...op });
// texturas del piso según el mapa
function texPiso(id, w, l, r) {
  const px = 48; // pixeles por metro
  return lienzo(Math.min(2048, Math.round(w * px)), Math.min(2048, Math.round(l * px)), (c, W, H) => {
    const ruido = (n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},${r() < .5 ? 0 : 255},${r() * a})`; c.fillRect(r() * W, r() * H, 3, 3); } };
    const franja = (x, y, ww, hh) => { for (let k = 0; k < Math.max(ww, hh); k += 34) { c.fillStyle = (k / 34) % 2 ? '#1a1a1a' : '#f2c94c'; ww > hh ? c.fillRect(x + k, y, 34, hh) : c.fillRect(x, y + k, ww, 34); } };
    if (id === 'puente') {
      for (let x = 0; x < W; x += 40) { const k = r(); c.fillStyle = `rgb(${110 + k * 40},${72 + k * 25},${42 + k * 15})`; c.fillRect(x, 0, 38, H); c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) c.fillRect(x + 4 + r() * 30, r() * H, 2, 30 + r() * 60); c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(x + 8, 18, 3, 0, 7); c.arc(x + 8, H - 18, 3, 0, 7); c.fill(); }
      return;
    }
    if (id === 'fabrica') {
      c.fillStyle = '#4a4f58'; c.fillRect(0, 0, W, H);
      // chapa antideslizante
      c.fillStyle = 'rgba(255,255,255,.07)';
      for (let y = 0; y < H; y += 18) for (let x = (y / 18) % 2 ? 9 : 0; x < W; x += 18) { c.save(); c.translate(x, y); c.rotate(((x + y) / 18) % 2 ? .7 : -.7); c.fillRect(-5, -1.5, 10, 3); c.restore(); }
      ruido(5000, .06);
      franja(0, 0, W, 18); franja(0, H - 18, W, 18); franja(0, 0, 18, H); franja(W - 18, 0, 18, H);
      return;
    }
    // hormigón (terraza y obra)
    c.fillStyle = id === 'obra' ? '#7a7670' : '#5c5e66'; c.fillRect(0, 0, W, H);
    ruido(W * H / 60, .05);
    c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 3;
    for (let x = 0; x < W; x += px * 2) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += px * 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    if (id === 'obra') { c.fillStyle = 'rgba(40,30,20,.18)'; for (let i = 0; i < 30; i++) { c.beginPath(); c.ellipse(r() * W, r() * H, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 7); c.fill(); } }
    franja(0, 0, W, 18); franja(0, H - 18, W, 18); franja(0, 0, 18, H); franja(W - 18, 0, 18, H);
  });
}
function piezaRect(id, p, r) {
  const g = new THREE.Group();
  const viga = id === 'obra' && p.l < 3;
  const alto = id === 'puente' ? .45 : viga ? .5 : 1.2;
  let top;
  if (viga) {
    top = lienzo(512, 128, (c, w, h) => { c.fillStyle = '#c0392b'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 4, h); c.fillStyle = '#e0e0e0'; for (let x = 20; x < w; x += 64) for (const y of [20, h - 20]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } });
  } else top = texPiso(id, p.w, p.l, r);
  const lado = mat(id === 'puente' ? '#4a2f1c' : viga ? '#8a2a20' : id === 'fabrica' ? '#2a2e36' : '#3a3c44', { metalness: viga ? .5 : 0 });
  const losa = new THREE.Mesh(new THREE.BoxGeometry(p.w, alto, p.l), [lado, lado, new THREE.MeshStandardMaterial({ map: top, roughness: .85, metalness: viga ? .4 : 0 }), lado, lado, lado]);
  losa.position.set(p.x, -alto / 2, p.z); losa.receiveShadow = true; losa.castShadow = true; g.add(losa);
  if (id === 'puente') for (const z of [-p.l / 2 + .3, p.l / 2 - .3]) { const v = new THREE.Mesh(new THREE.BoxGeometry(p.w + 1, .35, .35), mat('#3a2414')); v.position.set(p.x, -.6, p.z + z); g.add(v); }
  if (id === 'obra' && !viga) {
    // hierros asomando en el borde de la losa (de adorno, por fuera)
    const hierro = mat('#6a3a22', { metalness: .6, roughness: .5 });
    for (let i = 0; i < 16; i++) {
      const lado2 = i % 4, k = (i >> 2) / 4 + .1 + r() * .1;
      const x = lado2 < 2 ? p.x + (k - .5) * p.w : p.x + (lado2 === 2 ? -1 : 1) * (p.w / 2 + .05);
      const z = lado2 < 2 ? p.z + (lado2 ? 1 : -1) * (p.l / 2 + .05) : p.z + (k - .5) * p.l;
      const v = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .5 + r() * .5, 5), hierro); v.position.set(x, -.2, z); v.rotation.z = (r() - .5) * .5; g.add(v);
    }
  }
  return g;
}
function piezaCirculo(p, r) {
  const g = new THREE.Group();
  const tex = lienzo(1024, 1024, (c, w, h) => {
    c.fillStyle = '#9a1c1c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e0b24a'; c.lineWidth = 14;
    for (const rr of [.47, .36, .2]) { c.beginPath(); c.arc(w / 2, h / 2, w * rr, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = 'rgba(224,178,74,.85)';
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; c.beginPath(); c.arc(w / 2 + Math.cos(a) * w * .415, h / 2 + Math.sin(a) * h * .415, 14, 0, 7); c.fill(); }
    c.font = '900 italic 120px "Barlow Condensed", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(224,178,74,.9)'; c.fillText('EMPUJÓN', w / 2, h / 2 + 6);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(0,0,0,${r() * .1})`; c.fillRect(r() * w, r() * h, 2, 2); }
  });
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, .9, 72), [mat('#5a1010', { roughness: .6 }), new THREE.MeshStandardMaterial({ map: tex, roughness: .55 }), mat('#3a0a0a')]);
  tapa.position.set(p.x, -.45, p.z); tapa.receiveShadow = true; g.add(tapa);
  const borde = new THREE.Mesh(new THREE.TorusGeometry(p.r, .12, 10, 96), mat('#e0b24a', { metalness: .8, roughness: .3 }));
  borde.rotation.x = Math.PI / 2; borde.position.set(p.x, 0, p.z); g.add(borde);
  // el eje de abajo que lo hace girar
  const eje = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 30, 16), mat('#3a1a1a', { metalness: .4 })); eje.position.set(p.x, -15.9, p.z); g.add(eje);
  return g;
}
// contorno rojo de cada pieza (titila cuando se achica)
function contorno(p) {
  const pts = [];
  if (p.r) for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; pts.push(new THREE.Vector3(p.x + Math.cos(a) * p.r, .04, p.z + Math.sin(a) * p.r)); }
  else for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]) pts.push(new THREE.Vector3(p.x + sx * p.w / 2, .04, p.z + sz * p.l / 2));
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0 }));
}
function plataforma(id, M) {
  const g = new THREE.Group();
  const r = rng(13);
  g.userData.contornos = [];
  for (const p of M.piezas) {
    g.add(p.r ? piezaCirculo(p, r) : piezaRect(id, p, r));
    const c = contorno(p); g.add(c); g.userData.contornos.push(c);
  }
  // cintas (se achican con el piso)
  g.userData.cintas = [];
  for (const c of M.cintas || []) {
    const tex = lienzo(512, 64, (x, w, h) => { x.fillStyle = '#1c1d22'; x.fillRect(0, 0, w, h); x.fillStyle = '#34363e'; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 14, h); x.fillStyle = '#f2c94c'; for (let i = 8; i < w; i += 64) { x.beginPath(); x.moveTo(i, h * .25); x.lineTo(i + 18, h / 2); x.lineTo(i, h * .75); x.fill(); } });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(c.w / 4, 1);
    const banda = new THREE.Mesh(new THREE.BoxGeometry(c.w, .08, c.l), [mat('#111'), mat('#111'), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), mat('#111'), mat('#222'), mat('#222')]);
    banda.position.set(c.x, .02, c.z); banda.receiveShadow = true; g.add(banda);
    for (const s of [-1, 1]) { const baranda = new THREE.Mesh(new THREE.BoxGeometry(c.w, .14, .12), mat('#f2c94c', { metalness: .3 })); baranda.position.set(c.x, .08, c.z + s * (c.l / 2 + .03)); g.add(baranda); }
    g.userData.cintas.push({ tex, v: c.vx / 4 });
  }
  return g;
}
// obstáculos: no se achican (quedan donde están)
function obstaculo(o, r) {
  const g = new THREE.Group();
  const caja = (w, h, l, m, y = h / 2) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.y = y; b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  if (o.tipo === 'aire') {
    caja(o.w, o.h, o.l, mat('#c8ccd2', { metalness: .4, roughness: .45 }));
    const rejilla = lienzo(128, 128, (c, w, h) => { c.fillStyle = '#2a2c30'; c.beginPath(); c.arc(w / 2, h / 2, w * .45, 0, 7); c.fill(); c.strokeStyle = '#8a8e96'; c.lineWidth = 4; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w / 2, h / 2, w * (.1 + i * .065), 0, 7); c.stroke(); } });
    const tapa = new THREE.Mesh(new THREE.CircleGeometry(Math.min(o.w, o.l) * .42, 24), new THREE.MeshStandardMaterial({ map: rejilla, transparent: true })); tapa.rotation.x = -Math.PI / 2; tapa.position.y = o.h + .005; g.add(tapa);
    const aspa = new THREE.Mesh(new THREE.BoxGeometry(Math.min(o.w, o.l) * .7, .02, .12), mat('#555')); aspa.position.y = o.h - .05; g.add(aspa); g.userData.gira = aspa;
  } else if (o.tipo === 'tanque') {
    const metal = mat('#7a8a96', { metalness: .6, roughness: .4 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const pata = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .8, 6), metal); pata.position.set(sx * o.w * .38, .4, sz * o.l * .38); g.add(pata); }
    const t = new THREE.Mesh(new THREE.CylinderGeometry(o.w / 2, o.w / 2, o.h - .8, 24), mat('#3a6a8a', { metalness: .3, roughness: .5 })); t.position.y = .8 + (o.h - .8) / 2; t.castShadow = true; g.add(t);
    const techo = new THREE.Mesh(new THREE.ConeGeometry(o.w / 2 + .05, .35, 24), metal); techo.position.y = o.h + .17; g.add(techo);
    for (const y of [1.2, o.h - .3]) { const aro = new THREE.Mesh(new THREE.TorusGeometry(o.w / 2 + .01, .03, 6, 32), metal); aro.rotation.x = Math.PI / 2; aro.position.y = y; g.add(aro); }
  } else if (o.tipo === 'chimenea') {
    const lad = lienzo(128, 256, (c, w, h) => { c.fillStyle = '#5a2a1e'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) { c.fillStyle = `rgb(${130 + r() * 40},${55 + r() * 20},${40 + r() * 15})`; c.fillRect(x + 1, y + 1, 30, 14); } });
    caja(o.w, o.h, o.l, new THREE.MeshStandardMaterial({ map: lad, roughness: .95 }));
    const boca = new THREE.Mesh(new THREE.BoxGeometry(o.w * .7, .05, o.l * .7), mat('#0a0a0a')); boca.position.y = o.h + .01; g.add(boca);
    g.userData.humo = true;
  } else if (o.tipo === 'ladrillos' || o.tipo === 'cajas' || o.tipo === 'tablones' || o.tipo === 'mesa') {
    if (o.tipo === 'mesa') {
      const acero = mat('#9aa2ac', { metalness: .7, roughness: .3 });
      caja(o.w, .08, o.l, acero, o.h - .04);
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) caja(.07, o.h - .08, .07, acero).position.set(sx * (o.w / 2 - .08), (o.h - .08) / 2, sz * (o.l / 2 - .08));
      // tortas arriba (es una fábrica de tortas)
      for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .22, 18), [mat('#f4e1c8'), mat('#ff8ad8'), mat('#f4e1c8')]); t.position.set((i - 1) * .8, o.h + .11, 0); g.add(t); }
    } else {
      const madera = lienzo(128, 128, (c, w, h) => { c.fillStyle = o.tipo === 'ladrillos' ? '#9a4a32' : '#a87a48'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 4; if (o.tipo === 'ladrillos') { for (let y = 0; y < h; y += 21) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 21) % 2 ? 21 : 0; x < w; x += 42) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 21); c.stroke(); } } } else { c.strokeRect(4, 4, w - 8, h - 8); c.beginPath(); c.moveTo(4, 4); c.lineTo(w - 4, h - 4); c.stroke(); for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } } });
      const m = new THREE.MeshStandardMaterial({ map: madera, roughness: .9 });
      if (o.tipo === 'tablones') for (let i = 0; i < 4; i++) caja(o.w, o.h / 4 - .01, o.l, m, o.h / 8 + i * o.h / 4).rotation.y = (r() - .5) * .08;
      else caja(o.w, o.h, o.l, m);
      if (o.tipo !== 'tablones') { const palet = caja(o.w + .1, .12, o.l + .1, mat('#6a4a2a'), .06); palet.position.y = .06; }
    }
  }
  g.position.set(o.x, 0, o.z);
  return g;
}
// vidrios (claraboyas) y tablas flojas
function rompible(rp, r) {
  const g = new THREE.Group();
  const marco = mat('#2a2c30', { metalness: .6, roughness: .4 });
  let panel;
  if (rp.tipo === 'vidrio') {
    panel = new THREE.Mesh(new THREE.BoxGeometry(rp.w - .16, .04, rp.l - .16), new THREE.MeshStandardMaterial({ color: '#9ad8ff', transparent: true, opacity: .55, metalness: .3, roughness: .05, emissive: '#3a8aff', emissiveIntensity: .25 }));
    panel.position.y = .03; g.add(panel);
    for (const [w, l, x, z] of [[rp.w, .1, 0, -rp.l / 2], [rp.w, .1, 0, rp.l / 2], [.1, rp.l, -rp.w / 2, 0], [.1, rp.l, rp.w / 2, 0], [rp.w, .06, 0, 0], [.06, rp.l, 0, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .08, l), marco); b.position.set(x, .04, z); g.add(b); }
    // luz de adentro del edificio
    const luz = new THREE.Mesh(new THREE.PlaneGeometry(rp.w - .2, rp.l - .2), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: .35 })); luz.rotation.x = -Math.PI / 2; luz.position.y = .012; g.add(luz);
  } else {
    const tex = lienzo(256, 512, (c, w, h) => { for (let y = 0; y < h; y += 64) { const k = r(); c.fillStyle = `rgb(${150 + k * 30},${110 + k * 20},${60 + k * 12})`; c.fillRect(0, y, w, 60); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, y + 60, w, 4); } c.strokeStyle = 'rgba(60,20,0,.6)'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.stroke(); } });
    panel = new THREE.Mesh(new THREE.BoxGeometry(rp.w, .1, rp.l), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }));
    panel.position.y = .02; g.add(panel);
  }
  // el agujero que queda cuando se rompe
  const hueco = new THREE.Mesh(new THREE.BoxGeometry(rp.w - .1, .06, rp.l - .1), new THREE.MeshBasicMaterial({ color: rp.tipo === 'vidrio' ? '#050308' : '#3a0a02' }));
  hueco.position.y = .015; hueco.visible = false; g.add(hueco);
  g.position.set(rp.x, 0, rp.z);
  g.userData = { panel, hueco, base: panel.position.clone() };
  return g;
}
// la grúa: torre alta al costado, pluma por encima y una viga colgando que barre a la altura de la cintura
function grua(G) {
  const g = new THREE.Group();
  const amarillo = mat('#f2b50c', { metalness: .4, roughness: .5 });
  const reticulado = (alto) => {
    const t = new THREE.Group();
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.12, alto, .12), amarillo); p.position.set(sx * .55, alto / 2, sz * .55); t.add(p); }
    for (let y = 1; y < alto; y += 1.4) for (const rot of [0, Math.PI / 2]) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.5, .06, .06), amarillo); d.position.y = y; d.rotation.set(0, rot, .7); t.add(d); }
    return t;
  };
  const torre = reticulado(40); torre.position.set(G.x, -24, G.z - 15); g.add(torre);
  const pluma = new THREE.Mesh(new THREE.BoxGeometry(1, .9, 22), amarillo); pluma.position.set(G.x, 16.4, G.z - 8); g.add(pluma);
  const cabina = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), mat('#e8e4dc')); cabina.position.set(G.x, 15.2, G.z - 15); g.add(cabina);
  // lo que gira: cable + viga
  const gira = new THREE.Group(); gira.position.set(G.x, 0, G.z); g.add(gira);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 15.5, 6), mat('#222')); cable.position.y = 8.6; gira.add(cable);
  const gancho = new THREE.Mesh(new THREE.TorusGeometry(.25, .07, 6, 12), mat('#555', { metalness: .8 })); gancho.position.y = 1.1; gira.add(gancho);
  const rayas = lienzo(512, 32, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#1a1a1a' : '#f2c94c'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 32, 0); c.lineTo(x + 16, h); c.lineTo(x - 16, h); c.fill(); } });
  rayas.wrapS = THREE.RepeatWrapping; rayas.repeat.set(G.largo / 3, 1);
  const vigaM = new THREE.MeshStandardMaterial({ map: rayas, metalness: .4, roughness: .45 });
  const viga = new THREE.Mesh(new THREE.BoxGeometry(G.largo - .4, .32, .36), vigaM); viga.position.set(.4 + (G.largo - .4) / 2, .55, 0); viga.castShadow = true; gira.add(viga);
  for (const s of [-1, 1]) { const ala = new THREE.Mesh(new THREE.BoxGeometry(G.largo - .4, .06, .6), mat('#3a3a3a', { metalness: .6 })); ala.position.set(viga.position.x, .55 + s * .19, 0); gira.add(ala); }
  for (const x of [.6, G.largo]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .7, 4), mat('#222')); s.position.set(x * .5, .9, 0); s.rotation.z = x > 1 ? -1.1 : 0; gira.add(s); }
  const punta = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); punta.position.set(G.largo, .55, 0); gira.add(punta);
  gira.add(halo('#ff2a2a', 1, .6)); gira.children.at(-1).position.set(G.largo, .55, 0);
  g.userData.gira = gira; g.userData.punta = punta;
  return g;
}

function alrededor(id, escena, raiz, anim, part, M) {
  const r = rng(29);
  const ciudad = (n, dMin, dVar, bajar) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = dMin + r() * dVar, w = 5 + r() * 6, h = 20 + r() * 40; edificio(raiz, { x: Math.cos(a) * d, z: Math.sin(a) * d, w, h, d: 6, color: ['#1a1a2a', '#22202e', '#1a2230'][i % 3], r, local: false }).position.y -= bajar + r() * 20; } };
  // el edificio de abajo (del tamaño del piso)
  const torreDe = (p, color, hasta = 60) => { const t = new THREE.Mesh(new THREE.BoxGeometry(p.w * .9, hasta, p.l * .9), mat(color)); t.position.set(p.x, -hasta / 2 - 1.2, p.z); raiz.add(t); return t; };
  if (id === 'plato') {
    escena.background = cieloCiudad('#090614', '#2a0f2e', '#6a1f3a', 120);
    escena.fog = new THREE.Fog('#2a0f2e', 30, 110);
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, d = 26 + r() * 14, w = 4 + r() * 4; edificio(raiz, { x: Math.cos(a) * d, z: Math.sin(a) * d - 4, w, h: 10 + r() * 14, color: ['#6a2a2a', '#3a2a3a', '#5a3a2a', '#2a3a3a'][i % 4], r, local: true, toldo: ['#c22a2a', '#2a8a4a'][i % 2], letrero: ['麵', '茶', '福', '龍'][i % 4], letreroColor: '#ffd27a', cjk: true }).position.y -= 26; }
    for (const [z, y] of [[-11, 9.5], [-6, 10.5]]) hileraFaroles(raiz, anim, { x0: -15, x1: 15, y, z, comba: 2, cada: 1.4, fase: z });
    petalos(raiz, anim, { n: 380, area: [-16, 16, -14, 12], alto: 12 });
    return { luz: ['#c8a8ff', '#2a0f1e', 1.25], clave: ['#ffe8f0', 2.1], borde: '#ff4a8a' };
  }
  if (id === 'puente') {
    escena.background = cieloCiudad('#1a0605', '#702010', '#ff6a2a', 40);
    escena.fog = new THREE.Fog('#4a1208', 30, 100);
    const lavaTex = lienzo(256, 256, (c, w, h) => { c.fillStyle = '#ff4d0a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.fillStyle = r() < .5 ? '#ffb42a' : '#a81904'; c.beginPath(); c.arc(r() * w, r() * h, 6 + r() * 24, 0, 7); c.fill(); } });
    lavaTex.wrapS = lavaTex.wrapT = THREE.RepeatWrapping; lavaTex.repeat.set(10, 10);
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshBasicMaterial({ map: lavaTex }));
    lava.rotation.x = -Math.PI / 2; lava.position.y = -22; raiz.add(lava);
    anim.push((dt) => { lavaTex.offset.x += dt * .02; lavaTex.offset.y += dt * .012; });
    const roca = new THREE.MeshStandardMaterial({ color: '#2a1714', roughness: 1, flatShading: true });
    for (const s of [-1, 1]) { const acant = new THREE.Mesh(new THREE.BoxGeometry(14, 30, 26), roca); acant.position.set(s * (M.piezas[0].w / 2 + 7), -15.2, 0); raiz.add(acant); }
    for (let i = 0; i < 10; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(5 + r() * 6, 14 + r() * 16, 7), roca); c.position.set(-50 + i * 11, -14, -40 - r() * 20); raiz.add(c); }
    const luz = new THREE.PointLight('#ff5a1a', 60, 60, 1.4); luz.position.set(0, -8, 0); raiz.add(luz);
    let acum = 0;
    anim.push((dt, t) => { luz.intensity = 55 + Math.sin(t * 2.2) * 10; acum += dt; while (acum > .04) { acum -= .04; part.emitir({ x: (Math.random() - .5) * 40, y: -18, z: (Math.random() - .5) * 30, vy: 4 + Math.random() * 4, color: Math.random() < .6 ? '#ff7a1a' : '#ffd14a', tam: .18, vida: 4, crece: -.5 }); } });
    return { luz: ['#ffb38a', '#3a0d06', 1.3], clave: ['#ffd8b8', 1.9], borde: '#ff5a1a' };
  }
  if (id === 'obra') {
    // atardecer naranja: un edificio a medio hacer
    escena.background = cieloCiudad('#1a1430', '#8a3a3a', '#ffa04a', 30);
    escena.fog = new THREE.Fog('#7a3a3a', 40, 150);
    ciudad(40, 26, 44, 34);
    for (const p of M.piezas) if (p.l > 3) {
      // columnas y losas de los pisos de abajo (esqueleto de hormigón)
      const horm = mat('#8a857c');
      for (let piso = 1; piso <= 6; piso++) {
        const y = -piso * 3.2;
        const losa = new THREE.Mesh(new THREE.BoxGeometry(p.w, .35, p.l), horm); losa.position.set(p.x, y, p.z); raiz.add(losa);
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) { const col = new THREE.Mesh(new THREE.BoxGeometry(.5, 3.2, .5), horm); col.position.set(p.x + sx * (p.w / 2 - .4), y + 1.6, p.z + sz * (p.l / 2 - .4)); raiz.add(col); }
      }
      torreDe(p, '#3a3530').position.y -= 20;
    }
    // andamio y media sombra verde al fondo
    const verde = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ color: '#2a6a3a', transparent: true, opacity: .55, side: THREE.DoubleSide })); verde.position.set(0, -9, -7.5); raiz.add(verde);
    neonTexto(raiz, anim, { x: 14, y: 2.5, z: -10, texto: 'PELIGRO', color: '#ffb000', ancho: 6, alto: 1.4, rotY: -.5 });
    return { luz: ['#ffd0a0', '#2a1a20', 1.3], clave: ['#ffe2c0', 2.2], borde: '#ff8a3a' };
  }
  if (id === 'fabrica') {
    escena.background = cieloCiudad('#05080c', '#0f2a2a', '#2a5a4a', 90);
    escena.fog = new THREE.Fog('#0f2a2a', 34, 130);
    ciudad(36, 26, 40, 34);
    torreDe(M.piezas[0], '#1e2228');
    // chimeneas de la fábrica con humo
    for (const [x, z, h] of [[-15, -11, 16], [-11, -13, 20], [15, -12, 18]]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.2, h, 16), mat('#6a3a2a')); ch.position.set(x, h / 2 - 8, z); raiz.add(ch);
      for (let y = 2; y < h; y += 3) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .35, 16), mat('#e8e4dc')); f.position.set(x, y - 8, z); raiz.add(f); }
      let ac = 0; anim.push((dt) => { ac += dt; while (ac > .09) { ac -= .09; part.emitir({ x: x + (Math.random() - .5), y: h - 8, z, vx: .6 + Math.random() * .3, vy: 1.4 + Math.random(), color: '#9a9aa8', tam: 1.4, vida: 4, crece: 2, aditivo: false, opacidad: .22 }); } });
    }
    neonTexto(raiz, anim, { x: 0, y: 5.5, z: -14, texto: 'FÁBRICA DE TORTAS', color: '#ff8ad8', ancho: 13, alto: 2.2 });
    neonTexto(raiz, anim, { x: -15, y: 2.5, z: -6, texto: 'cadalado', color: '#c5f04a', ancho: 6, alto: 1.4, rotY: .6 });
    return { luz: ['#a8fff0', '#10181a', 1.2], clave: ['#ffffff', 2.1], borde: '#3affc8' };
  }
  // terraza: arriba de un rascacielos, con la ciudad abajo
  escena.background = cieloCiudad('#04030a', '#1a0f3a', '#5a1a6a', 160);
  escena.fog = new THREE.Fog('#1a0f3a', 40, 140);
  ciudad(46, 22, 40, 30);
  torreDe(M.piezas[0], '#16161e');
  // baranda de borde rota (solo en las esquinas, no frena a nadie) y antena
  const p = M.piezas[0], baranda = mat('#8a8e96', { metalness: .7, roughness: .4 });
  for (const [sx, sz] of [[-1, -1], [1, 1]]) for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .9, 6), baranda); b.position.set(sx * (p.w / 2 - .1) - sx * k * .9, .45, sz * (p.l / 2 - .1)); raiz.add(b); }
  const antena = new THREE.Mesh(new THREE.CylinderGeometry(.06, .12, 9, 6), baranda); antena.position.set(-p.w / 2 + 1, 4.5, -p.l / 2 - .5); raiz.add(antena);
  const foco = halo('#ff2a2a', 1.2, .9); foco.position.set(-p.w / 2 + 1, 9.1, -p.l / 2 - .5); raiz.add(foco);
  anim.push((dt, t) => { foco.material.opacity = Math.sin(t * 3) > 0 ? .9 : .1; });
  neonTexto(raiz, anim, { x: 0, y: 6, z: -16, texto: 'EMPUJÓN', color: '#ff3b8b', ancho: 12, alto: 3 });
  neonTexto(raiz, anim, { x: -16, y: 3, z: -12, texto: 'cadalado', color: '#c5f04a', ancho: 7, alto: 1.6, rotY: .5 });
  return { luz: ['#9a8aff', '#1a0f20', 1.25], clave: ['#ffffff', 2.1], borde: '#3ae0ff' };
}

// ---------------------------------------------------------------- objetos 3D
function corona() {
  const g = new THREE.Group();
  const oro = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: .9, roughness: .25, emissive: '#7a5a08', emissiveIntensity: .5 });
  const aro = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .09, 20, 1, true), oro); aro.material.side = THREE.DoubleSide; g.add(aro);
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.045, .14, 4), oro); const a = i / 5 * Math.PI * 2; p.position.set(Math.cos(a) * .16, .1, Math.sin(a) * .16); g.add(p); const gema = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshStandardMaterial({ color: ['#ff3b5c', '#3ae0ff', '#5ae07a'][i % 3], emissive: '#ffffff', emissiveIntensity: .3 })); gema.position.set(Math.cos(a) * .172, 0, Math.sin(a) * .172); g.add(gema); }
  g.add(halo('#ffd27a', .9, .45));
  return g;
}
function crearObjeto(tipo) {
  const g = new THREE.Group();
  if (tipo === 'guante') {
    const rojo = new THREE.MeshStandardMaterial({ color: '#e0201a', roughness: .35 });
    const puno = new THREE.Mesh(new THREE.SphereGeometry(.32, 18, 14), rojo); puno.scale.set(1, .85, 1.15); g.add(puno);
    const pulgar = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), rojo); pulgar.position.set(.22, -.05, .12); g.add(pulgar);
    const puno2 = new THREE.Mesh(new THREE.CylinderGeometry(.2, .22, .3, 14), new THREE.MeshStandardMaterial({ color: '#f4f1ea' })); puno2.rotation.z = Math.PI / 2; puno2.position.x = -.36; g.add(puno2);
    g.add(halo('#ff4a3a', 1.4, .45));
  } else if (tipo === 'banana') {
    const am = new THREE.MeshStandardMaterial({ color: '#ffd84a', roughness: .5 });
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.09, .5, 6), am); p.rotation.z = Math.PI / 2 + .6; p.rotation.y = i / 4 * Math.PI * 2; p.position.y = .05; g.add(p); }
    g.add(halo('#ffd84a', 1.1, .4));
  } else {
    const negro = new THREE.MeshStandardMaterial({ color: '#141418', roughness: .3, metalness: .4 });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 18, 14), negro));
    const mecha = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .2, 6), new THREE.MeshStandardMaterial({ color: '#c8a070' })); mecha.position.y = .36; g.add(mecha);
    const chispa = halo('#ffcf4a', .4, 1); chispa.position.y = .48; g.add(chispa); g.userData.chispa = chispa;
    g.add(halo('#ff5a1a', 1.2, .35));
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------------------------------------------------------------- escena
export function crearEscena(lienzoCanvas, { mapa = 'terraza' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzoCanvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(38, 16 / 9, .1, 400);
  const part = crearParticulas(escena, 800);
  const M = MAPAS[mapa] || MAPAS.terraza;
  const raiz = new THREE.Group(); escena.add(raiz);
  const anim = [];
  const amb = alrededor(mapa, escena, raiz, anim, part, M);
  escena.add(new THREE.HemisphereLight(amb.luz[0], amb.luz[1], amb.luz[2]));
  const clave = new THREE.DirectionalLight(amb.clave[0], amb.clave[1]);
  clave.position.set(-8, 24, 12); clave.castShadow = true; clave.shadow.mapSize.set(2048, 2048);
  Object.assign(clave.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 70 });
  escena.add(clave, clave.target);
  const borde = new THREE.DirectionalLight(amb.borde, 1); borde.position.set(10, 8, -14); escena.add(borde);
  const pista = plataforma(mapa, M); escena.add(pista);
  // obstáculos, vidrios y grúa (no se achican)
  const r3 = rng(41);
  const obst = (M.obstaculos || []).map((o) => { const g = obstaculo(o, r3); escena.add(g); return g; });
  const romp = (M.rompibles || []).map((rp) => { const g = rompible(rp, r3); escena.add(g); return g; });
  const gruaG = M.grua ? grua(M.grua) : null; if (gruaG) escena.add(gruaG);
  // tamaño del lugar (para la cámara)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of M.piezas) { const w = p.r || p.w / 2, l = p.r || p.l / 2; x0 = Math.min(x0, p.x - w); x1 = Math.max(x1, p.x + w); z0 = Math.min(z0, p.z - l); z1 = Math.max(z1, p.z + l); }
  const tamLugar = Math.max(x1 - x0, (z1 - z0) * 1.6);

  const jug = new Map(), objs = new Map(), trampas = [], bombas = [];
  let ultimoEv = 0, reloj = 0, sacudida = 0, camPos = new THREE.Vector3(0, 18, 20), camMira = new THREE.Vector3(), hablaHasta = 0;
  const coronaMesh = corona(); coronaMesh.visible = false; escena.add(coronaMesh);
  const npcDe = new Map();

  function armar(jugadores) {
    // jugadores: [{ id, npc, nombre, humano }]
    for (const j of jugadores) npcDe.set(j.id, j);
    return sumar(jugadores.map((j) => j.id));
  }
  async function sumar(ids) {
    const prom = [];
    for (const id of ids) {
      if (jug.has(id)) continue;
      const info = npcDe.get(id) || { npc: 'julo' };
      const base = POR_ID[info.npc]?.look || {};
      const look = { ...base, travesuras: {}, alBailar: null, alGesto: null };
      const p = crearPersona(THREE, look, { sombras: true, nombre: info.humano ? info.nombre : '', colorNombre: '#ffffff', tamCartel: .38, tamGlobo: .45 });
      const pivote = new THREE.Group(); pivote.add(p.grupo); escena.add(pivote);
      const aro = new THREE.Mesh(new THREE.RingGeometry(.38, .5, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false }));
      aro.rotation.x = -Math.PI / 2; aro.position.y = .03; pivote.add(aro);
      const flecha = new THREE.Mesh(new THREE.ConeGeometry(.16, .3, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); flecha.rotation.x = Math.PI; flecha.position.y = 2.6; flecha.visible = false; pivote.add(flecha);
      const L = { id, info, look: base, p, pivote, aro, flecha, clave: '', t: 0, listo: false, decirT: 0, estrellas: 0 };
      prom.push(p.listo?.then(() => { L.listo = true; }));
      jug.set(id, L);
    }
    return Promise.all(prom.filter(Boolean));
  }
  function sacar(id) { const L = jug.get(id); if (!L) return; L.p.dispose?.(); L.pivote.removeFromParent(); jug.delete(id); }

  function hablar(id, situacion, semilla, prob = 1) {
    const L = jug.get(id);
    if (!L || !L.listo || reloj < hablaHasta || reloj < L.decirT) return;
    const r = rngNpc((semilla * 2654435761 + id.length * 31) >>> 0);
    if (r() > prob) return;
    const t = dicho(L.info.npc, situacion, 'alguien', r);
    if (t) { L.p.decir?.(t, 2.8); L.decirT = reloj + 7; hablaHasta = reloj + 2.2; }
  }

  const clip = (L, n, op) => L.p.clip?.(n, op);
  function animar(L, j, dt) {
    if (!L.listo || !L.p.clip) { L.p.animar?.(j.est === 'corre' ? 'corre' : 'quieto', dt); return; }
    const clave = j.est;
    const reinicio = clave !== L.clave || (['empuja', 'aturdido'].includes(clave) && j.t < L.t - .05);
    if (reinicio) {
      if (clave === 'quieto') clip(L, ['Short_Breathe_and_Look_Around', 'Idle_03'], { vez: false, fundido: .2 });
      else if (clave === 'corre') clip(L, ['Running'], { vez: false, dur: .62, fundido: .15 });
      else if (clave === 'carga') clip(L, ['Left_Hook_from_Guard'], { congelar: true, desde: .03, fundido: .1 });
      else if (clave === 'empuja') clip(L, ['Shield_Push_Left', 'Left_Hook_from_Guard'], { desde: .25, hasta: .55, dur: .3, fundido: .05 });
      else if (clave === 'agarra') clip(L, ['Shield_Push_Left'], { congelar: true, desde: .45, fundido: .1 });
      else if (clave === 'agarrado') clip(L, ['Unsteady_Walk', 'Shot_and_Blown_Back'], { vez: false, dur: .8, fundido: .1 });
      else if (clave === 'aturdido') clip(L, ['Shot_and_Blown_Back'], { desde: .02, hasta: .22, dur: .35, fundido: .05 });
      else if (clave === 'resbala') clip(L, ['Shot_and_Fall_Backward', 'Shot_and_Blown_Back'], { desde: .1, hasta: .45, dur: .7, fundido: .05 });
      else if (clave === 'salta') clip(L, ['Jump_Over_Obstacle', 'Run_and_Leap'], { desde: .3, hasta: .7, dur: .6, fundido: .06 });
      else if (clave === 'cae') clip(L, ['Shot_and_Fall_Backward', 'Shot_and_Blown_Back'], { desde: .1, hasta: .5, dur: 1.1, fundido: .05 });
      else if (clave === 'festeja') clip(L, [L.look?.clips?.festeja, L.look?.clips?.baila, 'Hip_Hop_Dance_4', 'Hop_with_Arms_Raised'].flat().filter(Boolean), { vez: false, fundido: .3 });
      else if (clave === 'triste') clip(L, ['Headache_Relief', 'Unsteady_Walk'], { vez: false, fundido: .3 });
      L.clave = clave;
    }
    L.t = j.t;
    L.p.animar('clip', dt);
    // cargando: tiembla un poco; cayendo: da vueltas
    const g = L.p.grupo;
    g.position.x = j.est === 'carga' ? (Math.random() - .5) * .04 * (1 + j.carga * 2) : 0;
    g.rotation.x = j.est === 'cae' ? Math.min(1.4, j.t * 2) : j.est === 'agarrado' ? .5 : 0;
  }

  function alEvento(ev, v) {
    const pos = (id) => { const L = jug.get(id); return L ? L.pivote.position : null; };
    if (ev.k === 'empujon') {
      const p = pos(ev.b); if (p) estallido(part, p.x, 1.1, { color: ev.guante ? '#ff4a3a' : '#fff3c4', color2: '#ffffff', n: ev.fuerte ? 26 : 12, vel: ev.fuerte ? 6 : 3.5, tam: ev.fuerte ? .32 : .2, vida: .35, z: p.z });
      sfx(ev.fuerte ? 'fuerte' : 'empujon'); if (ev.fuerte) sacudida = Math.max(sacudida, .18);
      const L = jug.get(ev.b); if (L) L.estrellas = .9;
    } else if (ev.k === 'aire') sfx('aire');
    else if (ev.k === 'agarra') sfx('agarra');
    else if (ev.k === 'revolea') { sfx('revolea'); hablar(ev.a, 'gana', ev.n, .35); }
    else if (ev.k === 'zafa') sfx('aire');
    else if (ev.k === 'salto') sfx('salto');
    else if (ev.k === 'borde') { sfx('cae'); hablar(ev.a, 'pierde', ev.n, .45); }
    else if (ev.k === 'tirada') { sfx('tirada'); hablar(ev.a, 'gana', ev.n, .5); }
    else if (ev.k === 'vuelve') { const p = pos(ev.a); if (p) estallido(part, p.x, 1, { color: '#ffffff', color2: '#c5f04a', n: 20, vel: 2, tam: .25, vida: .6, z: p.z }); }
    else if (ev.k === 'objeto') sfx('objeto');
    else if (ev.k === 'resbala') { sfx('resbala'); hablar(ev.a, 'pierde', ev.n, .6); }
    else if (ev.k === 'boom') { sfx('boom'); sacudida = .45; estallido(part, ev.x, .8, { color: '#ff7a1a', color2: '#ffd14a', n: 60, vel: 8, tam: .5, vida: .7, z: ev.z }); estallido(part, ev.x, .5, { color: '#3a3a3a', n: 30, vel: 3, tam: .9, vida: 1.4, aditivo: false, crece: 1.5, z: ev.z }); }
    else if (ev.k === 'rompe') {
      sfx(ev.tipo === 'vidrio' ? 'vidrio' : 'madera'); sacudida = Math.max(sacudida, .2);
      estallido(part, ev.x, .2, { color: ev.tipo === 'vidrio' ? '#cfefff' : '#a87a48', color2: '#ffffff', n: 50, vel: 4, tam: .16, vida: .8, g: 9, z: ev.z, aditivo: ev.tipo === 'vidrio' });
    } else if (ev.k === 'grua') { sfx('grua'); sacudida = Math.max(sacudida, .25); const p = pos(ev.a); if (p) estallido(part, p.x, .8, { color: '#f2c94c', color2: '#ffffff', n: 22, vel: 5, tam: .25, vida: .4, z: p.z }); hablar(ev.a, 'pierde', ev.n, .5); }
    else if (ev.k === 'eliminado') sfx('eliminado');
    else if (ev.k === 'rondaFin') sfx('ronda');
    else if (ev.k === 'arranca') sfx('arranca');
    else if (ev.k === 'achica') sfx('achica');
    else if (ev.k === 'fin') sfx('fin');
  }

  function actualizar(v, dt, { mios = [] } = {}) {
    reloj += dt;
    for (const fn of anim) fn(dt, reloj);
    part.actualizar(dt);
    if (!v) return render(dt);
    for (const ev of v.ev || []) if (ev.n > ultimoEv) { ultimoEv = ev.n; alEvento(ev, v); }
    // la plataforma se achica (y el plato gira)
    pista.scale.set(v.area, 1, v.area);
    if (M.giro) pista.rotation.y = -M.giro * (v.t || 0);
    const achicando = v.area < .999 && v.fase === 'juego';
    for (const c of pista.userData.contornos) c.material.opacity = achicando ? .55 + Math.sin(reloj * 8) * .4 : 0;
    for (const c of pista.userData.cintas) c.tex.offset.x -= c.v * dt;
    for (const g of obst) {
      if (g.userData.gira) g.userData.gira.rotation.y += dt * 9;
      if (g.userData.humo && Math.random() < .2) part.emitir({ x: g.position.x, y: 1.8, z: g.position.z, vx: .3, vy: 1, color: '#8a8a96', tam: .6, vida: 2, crece: 1.4, aditivo: false, opacidad: .18 });
    }
    // vidrios: tiemblan y se ponen blancos antes de romperse
    romp.forEach((g, i) => {
      const rr = v.rotos?.[i] || { roto: 0, carga: 0 }, roto = rr.roto > 0;
      const { panel, hueco, base } = g.userData;
      panel.visible = !roto; hueco.visible = roto;
      if (!roto) {
        const c = rr.carga || 0;
        panel.position.x = base.x + (c > .3 ? (Math.random() - .5) * .05 * c : 0);
        if (panel.material.emissive) panel.material.emissive.set(c > .5 ? '#ffffff' : '#3a8aff'), panel.material.emissiveIntensity = .25 + c * .6;
        else panel.material.color.setRGB(1, 1 - c * .5, 1 - c * .6);
      }
    });
    // la grúa
    if (gruaG) { gruaG.userData.gira.rotation.y = -(v.t || 0) * M.grua.vel; gruaG.userData.punta.material.color.set(Math.sin(reloj * 10) > 0 ? '#ff2a2a' : '#5a0a0a'); }
    // personajes
    const lid = v.jug.find((j) => j.corona);
    const vivos = new Set(v.jug.map((j) => j.id));
    for (const id of [...jug.keys()]) if (!vivos.has(id)) sacar(id);
    for (const j of v.jug) {
      const L = jug.get(j.id); if (!L) continue;
      const fuera = j.est === 'fuera';
      L.pivote.visible = !fuera;
      if (fuera) continue;
      const k = Math.min(1, dt * 22);
      L.pivote.position.x += (j.x - L.pivote.position.x) * k;
      L.pivote.position.z += (j.z - L.pivote.position.z) * k;
      L.pivote.position.y += (j.y - L.pivote.position.y) * k;
      const obj = Math.atan2(-Math.cos(j.ang), -Math.sin(j.ang));
      let d = obj - L.pivote.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      L.pivote.rotation.y += d * Math.min(1, dt * 16);
      const esc = L.p.grupo.scale.x + ((j.escala || 1) - L.p.grupo.scale.x) * Math.min(1, dt * 6);
      L.p.grupo.scale.setScalar(esc);
      L.aro.material.color.set(colorDe(j));
      L.aro.scale.setScalar(esc * (mios.includes(j.id) ? 1.2 + Math.sin(reloj * 8) * .06 : 1));
      L.aro.visible = j.y < .6;
      L.flecha.visible = mios.includes(j.id); L.flecha.position.y = 2.4 * esc + .2 + Math.sin(reloj * 6) * .08; L.flecha.material.color.set(colorDe(j));
      // invulnerable al volver: titila
      L.p.grupo.visible = !(j.invul > 0 && Math.sin(reloj * 30) > .3);
      animar(L, j, dt);
      // estrellitas de aturdido
      if (L.estrellas > 0 || j.est === 'aturdido' || j.est === 'resbala') {
        L.estrellas -= dt;
        if (Math.random() < .5) { const a = reloj * 8 + Math.random(); part.emitir({ x: L.pivote.position.x + Math.cos(a) * .35, y: L.pivote.position.y + 2 * esc, z: L.pivote.position.z + Math.sin(a) * .35, color: '#ffe14a', tam: .14, vida: .3 }); }
      }
      // guante: brilla rojo; cargando: brillo que crece
      if (j.guante && Math.random() < .4) part.emitir({ x: L.pivote.position.x, y: L.pivote.position.y + 1.2 * esc, z: L.pivote.position.z, vy: .5, color: '#ff4a3a', tam: .2, vida: .4 });
      if (j.est === 'carga' && Math.random() < .6) part.emitir({ x: L.pivote.position.x + (Math.random() - .5) * .6, y: L.pivote.position.y + .3 + Math.random() * 1.2 * esc, z: L.pivote.position.z, vy: 1.5, color: j.carga > .7 ? '#ff5a1a' : '#ffd27a', tam: .14 + j.carga * .12, vida: .35 });
      if (j.est === 'cae' && Math.random() < .5) part.emitir({ x: L.pivote.position.x, y: L.pivote.position.y + 1, z: L.pivote.position.z, vy: 3, color: '#ffffff', tam: .2, vida: .4, opacidad: .5 });
    }
    // corona sobre la cabeza del líder
    const LL = lid && jug.get(lid.id);
    coronaMesh.visible = !!LL && LL.pivote.visible && lid.est !== 'cae';
    if (LL) {
      const cab = LL.p.cabeza.getWorldPosition(new THREE.Vector3());
      coronaMesh.position.set(cab.x, cab.y + .28 * (lid.escala || 1), cab.z); coronaMesh.rotation.y += dt * 1.5; coronaMesh.scale.setScalar(lid.escala || 1);
    }
    // objetos
    const hay = new Set();
    for (const o of v.objetos || []) {
      hay.add(o.id);
      let g = objs.get(o.id);
      if (!g) { g = crearObjeto(o.tipo); escena.add(g); objs.set(o.id, g); estallido(part, o.x, .6, { color: '#ffffff', n: 14, vel: 2, tam: .2, vida: .4, z: o.z }); }
      g.position.set(o.x, .55 + Math.sin(reloj * 3 + o.id) * .12, o.z); g.rotation.y += dt * 2;
    }
    for (const [id, g] of objs) if (!hay.has(id)) { g.removeFromParent(); objs.delete(id); }
    // cáscaras y bombas (se rearman cada cuadro: son pocas)
    while (trampas.length < (v.trampas || []).length) { const g = crearObjeto('banana'); g.scale.setScalar(.8); escena.add(g); trampas.push(g); }
    trampas.forEach((g, i) => { const t = v.trampas?.[i]; g.visible = !!t; if (t) g.position.set(t.x, .08, t.z); });
    while (bombas.length < (v.bombas || []).length) { const g = crearObjeto('bomba'); escena.add(g); bombas.push(g); }
    bombas.forEach((g, i) => { const b = v.bombas?.[i]; g.visible = !!b; if (b) { g.position.set(b.x, .3, b.z); const s = 1 + (1.5 - b.t) * .25 + Math.sin(reloj * 30) * .05; g.scale.setScalar(s); if (Math.random() < .7) part.emitir({ x: b.x, y: .8, z: b.z, vy: 1.5, color: '#ffcf4a', tam: .1, vida: .2 }); } });
    camaraSigue(v, dt, mios);
    render(dt);
  }

  function camaraSigue(v, dt, mios) {
    // vista de arriba en diagonal; se acerca un poco a tu jugador
    const tam = tamLugar;
    const yo = v.jug.find((j) => mios.includes(j.id) && j.est !== 'fuera');
    // un poco hacia donde está la acción (el promedio de todos) y un poco hacia vos
    const en = v.jug.filter((j) => j.est !== 'fuera' && j.est !== 'cae');
    const mx = en.length ? en.reduce((a, j) => a + j.x, 0) / en.length : 0, mz = en.length ? en.reduce((a, j) => a + j.z, 0) / en.length : 0;
    const cx = (yo ? yo.x * .35 : 0) + mx * .25, cz = (yo ? yo.z * .3 : 0) + mz * .2;
    const d = tam * .6 * (.75 + v.area * .25);
    const pos = new THREE.Vector3(cx, d * .78, cz + d * .82);
    const mira = new THREE.Vector3(cx, 0, cz + .5);
    const k = Math.min(1, dt * 2.5);
    camPos.lerp(pos, k); camMira.lerp(mira, k);
  }
  function render(dt) {
    const w = lienzoCanvas.clientWidth, h = lienzoCanvas.clientHeight;
    if (w && h && (lienzoCanvas.width !== Math.round(w * renderer.getPixelRatio()) || lienzoCanvas.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); }
    sacudida = Math.max(0, sacudida - dt);
    const angosto = Math.max(1, 1.45 / Math.max(.5, camara.aspect));
    const dir = camPos.clone().sub(camMira).multiplyScalar(angosto - 1);
    camara.position.copy(camPos).add(dir).add(new THREE.Vector3((Math.random() - .5) * sacudida, (Math.random() - .5) * sacudida, 0));
    camara.lookAt(camMira);
    renderer.render(escena, camara);
  }

  return { armar, sumar, sacar, actualizar, renderer, escena, camara, destruir() { for (const L of jug.values()) L.p.dispose?.(); part.destruir(); renderer.dispose(); } };
}
