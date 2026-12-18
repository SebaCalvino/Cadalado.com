import { pinosNavidad, lucesNavidad } from '/comun/ambiente-navidad.js';
// La ciudad dibujada: piso, calles, veredas, edificios (una sola malla con el atlas), interiores de los
// locales, decoración instanciada, agua y carteles. Todo sale de lib/mapa.js.
import * as T from 'three';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';
import { EDIFICIOS, DECO, RAMPAS, AGUA, ZONAS, TIENDAS, CENTROS, CALLES, LIMITE, COSTA, MEDIA, BARRIOS, azar } from '../../../lib/mapa.js';
import { atlasFachadas, celdaUV, TAMANO, materialAtlas, asfalto, vereda, pasto, arena, baldosas, cancha, cartel, disco } from './texturas.js';
import { AFICHES, cargarAfiches, dibujarAfiche } from '../world/billboards/club.js';

// ------------------------------------------------------------------ armado de geometría
class Malla {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.cel = []; }
  // o: origen; u, v: ejes (con largo); opciones: celda, color, tu/tv (metros por repetición)
  cara(o, u, v, { celda = 'ciego', color = '#ffffff', reps = null, uvMetros = null } = {}) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v);
    const [tw, th] = TAMANO[celda] || [4, 4];
    const ru = reps?.[0] ?? (uvMetros ? lu / uvMetros : Math.max(1, Math.round(lu / tw)));
    const rv = reps?.[1] ?? (uvMetros ? lv / uvMetros : Math.max(1, Math.round(lv / th)));
    const nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], nl = Math.hypot(nx, ny, nz) || 1;
    const P = [o, [o[0] + u[0], o[1] + u[1], o[2] + u[2]], [o[0] + u[0] + v[0], o[1] + u[1] + v[1], o[2] + u[2] + v[2]], [o[0] + v[0], o[1] + v[1], o[2] + v[2]]];
    const UV = [[0, 0], [ru, 0], [ru, rv], [0, rv]];
    const col = new T.Color(color), cel = celdaUV(celda);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...P[k]); this.n.push(nx / nl, ny / nl, nz / nl); this.uv.push(...UV[k]); this.c.push(col.r, col.g, col.b); this.cel.push(...cel);
    }
  }
  // caja de piso a techo (sin la cara de abajo). caras: { n, s, e, o, arriba } → opciones de cada cara
  caja(x, y, z, w, h, d, caras = {}, base = {}) {
    const op = (k) => (caras[k] === false ? null : { ...base, ...(caras[k] || {}) });
    if (op('s')) this.cara([x - w / 2, y, z + d / 2], [w, 0, 0], [0, h, 0], op('s'));
    if (op('n')) this.cara([x + w / 2, y, z - d / 2], [-w, 0, 0], [0, h, 0], op('n'));
    if (op('e')) this.cara([x + w / 2, y, z + d / 2], [0, 0, -d], [0, h, 0], op('e'));
    if (op('o')) this.cara([x - w / 2, y, z - d / 2], [0, 0, d], [0, h, 0], op('o'));
    if (op('arriba')) this.cara([x - w / 2, y + h, z + d / 2], [w, 0, 0], [0, 0, -d], op('arriba'));
  }
  geometria() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('celda', new T.Float32BufferAttribute(this.cel, 4));
    g.computeBoundingSphere();
    return g;
  }
}

// primitivas con color de vértice, para la decoración y los detalles
function pintar(g, color) {
  const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}
const sinUV = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k); return g; };
export function pieza(tipo, color, w, h, d, x = 0, y = 0, z = 0, rot = null) {
  let g;
  if (tipo === 'caja') g = new T.BoxGeometry(w, h, d);
  else if (tipo === 'cil') g = new T.CylinderGeometry(w, d ?? w, h, 8);
  else if (tipo === 'cono') g = new T.ConeGeometry(w, h, 8);
  else if (tipo === 'esfera') g = new T.IcosahedronGeometry(w, 1);
  else if (tipo === 'bola') g = new T.SphereGeometry(w, 10, 8);
  if (rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
  g.translate(x, y, z);
  return pintar(sinUV(g), color);
}
export const unir = (partes) => mergeGeometries(partes.map(sinUV), false);

// ------------------------------------------------------------------ edificios
const TONO = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();
function construirEdificios(malla, detalles) {
  for (const e of EDIFICIOS) {
    const r = azar(e.semilla || 1), y0 = .15;
    if (e.tipo === 'casa') {
      const pared = { celda: 'casa', color: e.color };
      malla.caja(e.x, y0, e.z, e.w, e.h, e.d, { arriba: false }, pared);
      // techo a dos aguas (prisma)
      const alto = 2.6, techo = { celda: 'tejas', color: e.techo };
      const x0 = e.x - e.w / 2 - .4, x1 = e.x + e.w / 2 + .4, z0 = e.z - e.d / 2 - .4, z1 = e.z + e.d / 2 + .4, yt = y0 + e.h;
      malla.cara([x0, yt, z1], [x1 - x0, 0, 0], [0, alto, -(z1 - z0) / 2], techo);
      malla.cara([x1, yt, z0], [x0 - x1, 0, 0], [0, alto, (z1 - z0) / 2], techo);
      malla.cara([x1 - .4, yt, z1 - .4], [0, 0, -(e.d)], [0, alto, 0], { celda: 'ciego', color: e.color, reps: [1, 1] });
      // hastiales (triángulos): se aproximan con dos caras bajas
      for (const s of [-1, 1]) {
        const x = s > 0 ? x1 - .4 : x0 + .4;
        detalles.push(pieza('caja', e.color, .2, alto * .9, e.d * .55, x, yt + alto * .45, e.z));
      }
      detalles.push(pieza('caja', '#6b4a33', 1.4, 2.4, .15, e.x, y0 + 1.2, e.z + e.d / 2 + .05)); // puerta
      detalles.push(pieza('caja', '#ffffff', e.w + 4, .6, .12, e.x, y0 + .3, e.z + e.d / 2 + 3)); // cerco
      if (r() < .5) detalles.push(pieza('caja', '#8a8a8a', .8, 1.6, .8, e.x + e.w / 2 - 1, yt + alto * .6, e.z)); // chimenea
      continue;
    }
    if (e.tipo === 'galpon') {
      const lado = { celda: 'galpon', color: e.color };
      malla.caja(e.x, y0, e.z, e.w, e.h, e.d, { s: { celda: 'porton', color: e.color, reps: [Math.max(1, Math.round(e.w / 11)), 1] }, n: { celda: 'porton', color: e.color, reps: [Math.max(1, Math.round(e.w / 11)), 1] }, arriba: { celda: 'galpon', color: TONO(e.color, .8) } }, lado);
      detalles.push(pieza('caja', '#555b62', e.w + .6, .5, e.d + .6, e.x, y0 + e.h + .1, e.z));
      continue;
    }
    // edificios con planta baja: locales, tiendas, torres y edificios comunes
    const pb = e.tipo === 'torre' ? 6 : 4.5;
    const fachada = e.tipo === 'torre' ? (r() < .5 ? 'torre' : 'torre2') : r() < .3 ? 'ladrillo' : r() < .5 ? 'oficina' : 'edificio';
    const color = fachada === 'ladrillo' ? '#ffffff' : e.color;
    if (e.tienda) {
      construirTienda(malla, detalles, e, pb);
    } else {
      const baja = e.tipo === 'local' || e.tipo === 'torre' ? 'vidriera' : 'ciego';
      malla.caja(e.x, y0, e.z, e.w, pb, e.d, { arriba: false }, { celda: baja, color: TONO(e.color, .92) });
    }
    malla.caja(e.x, y0 + pb, e.z, e.w, e.h - pb, e.d, { arriba: { celda: 'terraza', color: '#ffffff' } }, { celda: fachada, color });
    // cornisa y detalles del techo
    detalles.push(pieza('caja', '#f4efe6', e.w + .5, .5, e.d + .5, e.x, y0 + e.h, e.z));
    detalles.push(pieza('caja', '#efe8dc', e.w + .3, .35, e.d + .3, e.x, y0 + pb, e.z));
    const ytop = y0 + e.h + .25;
    for (let k = 0; k < 2 + Math.floor(r() * 3); k++) detalles.push(pieza('caja', '#9ea3a8', 1.6, 1.1, 1.6, e.x + (r() - .5) * (e.w - 4), ytop + .55, e.z + (r() - .5) * (e.d - 4)));
    if (r() < .5) { const x = e.x + (r() - .5) * (e.w - 6), z = e.z + (r() - .5) * (e.d - 6); detalles.push(pieza('cil', '#8a6a4a', 1.4, 2.2, 1.4, x, ytop + 2.6, z), pieza('caja', '#5b5b5b', 2.4, 1.6, 2.4, x, ytop + .8, z)); }
    if (e.tipo === 'torre') detalles.push(pieza('cil', '#c9c9c9', .12, 8, .12, e.x, ytop + 4, e.z), pieza('bola', '#ff3b3b', .3, 0, 0, e.x, ytop + 8.2, e.z));
    // toldos en los locales comunes
    if (e.tipo === 'local' && e.frente) {
      const f = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }[e.frente], ancho = (f[0] ? e.d : e.w) - 4;
      const c = ['#d6453d', '#3fb27f', '#f0a33c', '#4f8fd6', '#ec589e'][Math.floor(r() * 5)];
      detalles.push(pieza('caja', c, f[0] ? 1.8 : ancho, .2, f[0] ? ancho : 1.8, e.x + f[0] * (e.w / 2 + .9), y0 + 3.4, e.z + f[1] * (e.d / 2 + .9), f[0] ? [0, 0, -f[0] * .25] : [f[1] * .25, 0, 0]));
    }
  }
}

// Local con vidriera abierta: fondo, paredes, mostrador, estantes y cartel.
function construirTienda(malla, detalles, e, pb) {
  const t = e.tienda, f = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }[e.frente], hondo = 8, y0 = .15;
  const largo = f[0] ? e.w : e.d, ancho = f[0] ? e.d : e.w;
  // caja trasera de planta baja
  const cx = e.x - f[0] * hondo / 2, cz = e.z - f[1] * hondo / 2;
  malla.caja(cx, y0, cz, f[0] ? e.w - hondo : e.w, pb, f[1] ? e.d - hondo : e.d, { arriba: false }, { celda: 'ciego', color: TONO(e.color, .92) });
  // paredes laterales del local (por dentro, color del local)
  for (const s of [-1, 1]) {
    const px = e.x + f[0] * (largo / 2 - hondo / 2) + (f[0] ? 0 : s * (ancho / 2 - .4)), pz = e.z + f[1] * (largo / 2 - hondo / 2) + (f[1] ? 0 : s * (ancho / 2 - .4));
    malla.caja(px, y0, pz, f[0] ? hondo : .8, pb, f[0] ? .8 : hondo, { arriba: false }, { celda: 'ciego', color: TONO(e.color, .92) });
  }
  // techo del local y piso
  const ix = e.x + f[0] * (largo / 2 - hondo / 2), iz = e.z + f[1] * (largo / 2 - hondo / 2);
  detalles.push(pieza('caja', '#2a2c30', f[0] ? hondo : ancho, .3, f[0] ? ancho : hondo, ix, y0 + pb - .1, iz));
  detalles.push(pieza('caja', '#d9d2c4', f[0] ? hondo : ancho - 1.6, .04, f[0] ? ancho - 1.6 : hondo, ix, y0 + .02, iz));
  // fondo pintado del color del local, estantes y mercadería
  const fx = e.x + f[0] * (largo / 2 - hondo + .3), fz = e.z + f[1] * (largo / 2 - hondo + .3);
  detalles.push(pieza('caja', t.color, f[0] ? .2 : ancho - 1.6, pb - .3, f[0] ? ancho - 1.6 : .2, fx, y0 + (pb - .3) / 2, fz));
  if (!t.auto) {
    for (let k = 0; k < 3; k++) {
      const y = y0 + 1.1 + k * .9;
      detalles.push(pieza('caja', '#6b4a33', f[0] ? .6 : ancho - 4, .08, f[0] ? ancho - 4 : .6, fx + f[0] * .4, y, fz + f[1] * .4));
      for (let i = 0; i < 9; i++) {
        const off = (i / 8 - .5) * (ancho - 5), col = ['#e04848', '#f0c040', '#4f8fd6', '#3fb27f', '#f4f1ea', '#ec589e'][(i + k) % 6];
        detalles.push(pieza('caja', col, .35, .45, .35, fx + f[0] * .4 + (f[0] ? 0 : off), y + .27, fz + f[1] * .4 + (f[1] ? 0 : off)));
      }
    }
    // mostrador
    const mx = e.x + f[0] * (largo / 2 - hondo + 2.2), mz = e.z + f[1] * (largo / 2 - hondo + 2.2);
    detalles.push(pieza('caja', '#8a5a3a', f[0] ? 1.1 : ancho - 6, 1.1, f[0] ? ancho - 6 : 1.1, mx, y0 + .55, mz), pieza('caja', '#f4efe6', f[0] ? 1.3 : ancho - 5.8, .08, f[0] ? ancho - 5.8 : 1.3, mx, y0 + 1.12, mz));
    detalles.push(pieza('caja', '#20242a', .5, .4, .4, mx + (f[0] ? 0 : 2), y0 + 1.35, mz + (f[1] ? 0 : 2))); // caja registradora
  } else {
    // taller y concesionaria: piso de garage y elevador
    detalles.push(pieza('caja', '#f2c230', f[0] ? hondo - 1 : .3, .05, f[0] ? .3 : hondo - 1, ix, y0 + .05, iz));
  }
  // marco de la vidriera
  const ox = e.x + f[0] * largo / 2, oz = e.z + f[1] * largo / 2;
  detalles.push(pieza('caja', '#222', f[0] ? .3 : ancho, .6, f[0] ? ancho : .3, ox, y0 + pb - .3, oz));
}

// ------------------------------------------------------------------ piso
function construirPiso(escena, mats) {
  const lotes = { calle: [], vereda: [], pasto: [], arena: [], baldosas: [] };
  const losa = (x, z, w, d, h, y, lista) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y + h / 2 - .001, z); ajustarUV(g, x, z); lotes[lista].push(g); };
  const ajustarUV = (g, ox, oz) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, -p.getZ(i) / 4); };
  // la calle es un gran plano; arriba van las manzanas (veredas) y las zonas
  const calle = new T.PlaneGeometry(2 * LIMITE + 20, 2 * LIMITE + 20); calle.rotateX(-Math.PI / 2); ajustarUV(calle);
  lotes.calle.push(calle);
  for (let bz = 0; bz < 5; bz++) for (let bx = 0; bx < 5; bx++) {
    const cx = CENTROS[bx], cz = CENTROS[bz], t = BARRIOS[bz][bx];
    losa(cx, cz, 2 * MEDIA, 2 * MEDIA, .15, 0, 'vereda');
    if (t === 'casas' || t === 'parque') losa(cx, cz, 2 * MEDIA - 8, 2 * MEDIA - 8, .02, .15, 'pasto');
    if (t === 'cancha') losa(cx, cz, 2 * MEDIA - 8, 2 * MEDIA - 8, .02, .15, 'pasto');
    if (t === 'plaza') losa(cx, cz, 2 * MEDIA - 8, 2 * MEDIA - 8, .15, .15, 'baldosas');
  }
  // bordes con pasto y la playa
  for (const [x, z, w, d] of [[0, -222, 2 * LIMITE + 20, 28], [-222, -4, 28, 2 * LIMITE - 4], [222, -4, 28, 2 * LIMITE - 4]]) losa(x, z, w, d, .15, 0, 'pasto');
  losa(0, (COSTA + LIMITE + 8) / 2, 2 * LIMITE + 20, LIMITE + 8 - COSTA, .1, 0, 'arena');
  losa(0, COSTA - 3, 2 * LIMITE + 20, 6, .15, 0, 'vereda');
  const g = {};
  for (const [k, lista] of Object.entries(lotes)) {
    if (!lista.length) continue;
    const m = new T.Mesh(mergeGeometries(lista, false), mats[k]);
    m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    escena.add(m); g[k] = m;
  }
  // cancha de fútbol
  for (const zn of ZONAS) if (zn.tipo === 'cancha') {
    const m = new T.Mesh(new T.PlaneGeometry(zn.w, zn.d), new T.MeshLambertMaterial({ map: cancha() }));
    m.rotation.x = -Math.PI / 2; m.position.set(zn.x, .19, zn.z); escena.add(m);
  }
  return g;
}

// Líneas pintadas: cebrado en las esquinas y líneas de carril
function construirLineas(escena) {
  const amarillo = [], blanco = [], d = new T.Object3D();
  const add = (lista, x, z, w, l, r = 0) => lista.push([x, z, w, l, r]);
  for (const c of CALLES) {
    for (let t = -208; t < 208; t += 6) {
      if (CALLES.some((k) => Math.abs(t - k) < 10)) continue;
      add(amarillo, c, t, .2, 3); add(amarillo, t, c, 3, .2);
    }
    for (const k of CALLES) for (const s of [-1, 1]) {
      // senda peatonal antes de cada cruce
      for (let i = -3; i <= 3; i++) { add(blanco, c + i * 1.9, k + s * 10.5, 1, 3); add(blanco, k + s * 10.5, c + i * 1.9, 3, 1); }
      add(blanco, c + s * 3.4, k - s * 8.6, 6.6, .35); add(blanco, k + s * 8.6, c + s * 3.4, .35, 6.6);
    }
  }
  const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  for (const [lista, color] of [[amarillo, '#f2d04b'], [blanco, '#f4f1ea']]) {
    const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -2 }), lista.length);
    lista.forEach(([x, z, w, l], i) => { d.position.set(x, .015, z); d.scale.set(w, 1, l); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.computeBoundingSphere(); m.matrixAutoUpdate = false; escena.add(m);
  }
}

// ------------------------------------------------------------------ decoración instanciada
function modelosDeco() {
  const trq = '#7a5639';
  return {
    arbol: [unir([pieza('cil', trq, .18, 3, .25, 0, 1.5, 0)]), unir([pieza('esfera', '#4d9a4f', 1.8, 0, 0, 0, 4, 0), pieza('esfera', '#62b25a', 1.3, 0, 0, .7, 4.8, .4), pieza('esfera', '#3f8a46', 1.2, 0, 0, -.8, 4.5, -.3)])],
    pino: [unir([pieza('cil', trq, .2, 2, .25, 0, 1, 0)]), unir([pieza('cono', '#2f7a4a', 1.8, 3.4, 0, 0, 3.4, 0), pieza('cono', '#3a8c55', 1.3, 2.6, 0, 0, 5, 0)])],
    palmera: [unir([pieza('cil', '#9b7a55', .16, 6, .26, .5, 3, 0, [0, 0, -.16])]), unir([0, 1, 2, 3, 4, 5].map((k) => pieza('caja', '#3e9a4c', .6, .08, 3.2, 1 + Math.sin(k) * .1, 5.9, 0, [-.35, k * 1.05, 0]).translate(Math.sin(k * 1.05) * 1.5 * 0, 0, 0)))],
    farol: [unir([pieza('cil', '#3a3d44', .09, 5.4, .12, 0, 2.7, 0), pieza('caja', '#3a3d44', .12, .12, 1.6, 0, 5.3, .7), pieza('caja', '#2d3036', .5, .18, .8, 0, 5.2, 1.4)])],
    semaforo: [unir([pieza('cil', '#33363c', .1, 4.4, .12, 0, 2.2, 0), pieza('caja', '#22252a', .45, 1.3, .4, 0, 4.1, .1), pieza('caja', '#22252a', .4, 1.3, .45, .1, 4.1, 0)])],
    banco: [unir([pieza('caja', '#7a5236', 1.9, .1, .55, 0, .48, 0), pieza('caja', '#7a5236', 1.9, .5, .08, 0, .78, -.26), pieza('caja', '#2a2a2a', .08, .48, .5, -.8, .24, 0), pieza('caja', '#2a2a2a', .08, .48, .5, .8, .24, 0)])],
    tacho: [unir([pieza('cil', '#3f6e4a', .32, .9, .28, 0, .45, 0), pieza('cil', '#2f5236', .35, .08, .35, 0, .92, 0)])],
    contenedor: [unir([pieza('caja', '#3d6f4f', 1.6, 1.4, 3, 0, .75, 0), pieza('caja', '#2c503a', 1.7, .12, 3.1, 0, 1.5, 0)])],
    cajas: [unir([pieza('caja', '#b58a55', .9, .9, .9, 0, .45, 0), pieza('caja', '#a77b46', .7, .7, .7, .5, .35, .7), pieza('caja', '#c49a62', .6, .6, .6, 0, 1.2, .1)])],
    kiosco: [unir([pieza('caja', '#2f5d7c', 3.2, 2.4, 3.2, 0, 1.2, 0), pieza('caja', '#e9e2d0', 3.6, .25, 3.6, 0, 2.6, 0), pieza('caja', '#c8f449', 3.3, .5, .05, 0, 2.2, 1.62), pieza('caja', '#f4f1ea', 2, 1, .05, 0, 1.3, 1.61)])],
    sombrilla: [unir([pieza('cil', '#ddd', .05, 2.4, .05, 0, 1.2, 0)]), unir([pieza('cono', '#ffffff', 1.6, .6, 0, 0, 2.5, 0)])],
    tribuna: [unir([0, 1, 2, 3].map((k) => pieza('caja', k % 2 ? '#9aa3ad' : '#c9d1d9', 40, .8, 1.25, 0, .4 + k * .8, -1.9 + k * 1.25)))],
    arco: [unir([pieza('caja', '#ffffff', .12, 2.4, .12, -3.6, 1.2, 0), pieza('caja', '#ffffff', .12, 2.4, .12, 3.6, 1.2, 0), pieza('caja', '#ffffff', 7.3, .12, .12, 0, 2.4, 0), pieza('caja', '#dddddd', 7.2, 2.3, .03, 0, 1.2, -1.2)])],
    pileta: [unir([pieza('caja', '#f0f0f0', 9.6, .5, 6.6, 0, .25, 0)])],
  };
}

const RECORTABLES = ['arbol', 'pino', 'palmera', 'banco', 'tacho', 'cajas', 'sombrilla'];
function construirDeco(escena, densidad, lista = DECO) {
  const modelos = modelosDeco(), d = new T.Object3D(), por = {};
  const r = azar(3);
  for (const it of lista) {
    if (!modelos[it.tipo]) continue;
    // la densidad baja saltea árboles y bancos (nunca los faroles ni los semáforos)
    (por[it.tipo] ||= []).push({ ...it, orden: r() });
  }
  // los recortables quedan en orden al azar: al bajar la densidad en vivo se saca una parte pareja de toda la ciudad
  for (const [tipo, items] of Object.entries(por)) if (RECORTABLES.includes(tipo)) items.sort((a, b) => a.orden - b.orden);
  const mallas = [];
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  for (const [tipo, items] of Object.entries(por)) {
    for (const [k, geo] of modelos[tipo].entries()) {
      const m = new T.InstancedMesh(geo, material, items.length);
      items.forEach((it, i) => {
        d.position.set(it.x, it.y ?? (tipo === 'tribuna' || tipo === 'arco' ? .15 : .15), it.z); d.rotation.set(0, it.r ?? (it.x * 13 + it.z * 7) % 6.28, 0);
        const s = it.s ?? 1; d.scale.set(s, s, s); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
        if (tipo === 'sombrilla' && k === 1) m.setColorAt(i, new T.Color(it.color));
      });
      m.castShadow = ['arbol', 'pino', 'palmera'].includes(tipo); m.receiveShadow = false;
      if (RECORTABLES.includes(tipo)) { m.userData.total = items.length; m.count = Math.ceil(items.length * densidad); }
      m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.updateMatrix(); escena.add(m); mallas.push(m);
    }
  }
  // contenedores del puerto: cajas de color, apiladas
  const conts = DECO.filter((x) => x.tipo === 'container');
  if (conts.length) {
    const geo = unir([pieza('caja', '#ffffff', 2.9, 2.6, 7.4, 0, 1.3, 0), ...[-3, -2, -1, 0, 1, 2, 3].map((k) => pieza('caja', '#d8d8d8', 3, 2.4, .1, 0, 1.3, k))]);
    const n = conts.reduce((a, c) => a + c.alto, 0), m = new T.InstancedMesh(geo, material, n);
    let i = 0;
    for (const c of conts) for (let k = 0; k < c.alto; k++) { d.position.set(c.x, .15 + k * 2.65, c.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i++, new T.Color(c.color)); }
    escena.add(m); mallas.push(m);
  }
  return mallas;
}

// Faroles y semáforos que se prenden: lámparas instanciadas (de noche brillan)
function construirLuces(escena) {
  const faroles = DECO.filter((d) => d.tipo === 'farol'), sem = DECO.filter((d) => d.tipo === 'semaforo');
  const d = new T.Object3D();
  const lampara = new T.InstancedMesh(new T.BoxGeometry(.4, .06, .7), new T.MeshBasicMaterial({ color: '#fff4c8' }), faroles.length);
  faroles.forEach((f, i) => { d.position.set(f.x, .15, f.z); d.rotation.set(0, f.r || 0, 0); d.updateMatrix(); const m = new T.Matrix4().makeTranslation(0, 5.1, 1.4); lampara.setMatrixAt(i, d.matrix.clone().multiply(m)); });
  escena.add(lampara);
  // focos de semáforo: por poste, 3 hacia cada calle
  const geo = new T.SphereGeometry(.11, 6, 4), focos = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: '#ffffff' }), sem.length * 6);
  const ejes = [];
  sem.forEach((s, i) => {
    for (const [k, eje] of [[0, 'x'], [1, 'z']].entries()) {
      for (let j = 0; j < 3; j++) {
        // cara hacia la calle horizontal (+z del poste) y hacia la vertical (+x)
        const off = eje[1] === 'x' ? new T.Vector3(.12, 4.5 - j * .4, .31) : new T.Vector3(.33, 4.5 - j * .4, .02);
        d.position.set(s.x, .15, s.z); d.rotation.set(0, 0, 0); d.updateMatrix();
        focos.setMatrixAt(i * 6 + k * 3 + j, d.matrix.clone().multiply(new T.Matrix4().makeTranslation(off.x, off.y, off.z)));
        ejes.push({ idx: i * 6 + k * 3 + j, eje: eje[1], luz: j });
      }
    }
  });
  focos.instanceColor = new T.InstancedBufferAttribute(new Float32Array(sem.length * 18), 3);
  escena.add(focos);
  return { lampara, focos, ejes, faroles };
}
// Fase del semáforo (igual para todos los navegadores: sale de la hora del servidor)
export function faseSemaforo(t) {
  const c = (t / 1000) % 18;
  return c < 8 ? { x: 'verde', z: 'rojo' } : c < 9.5 ? { x: 'amarillo', z: 'rojo' } : c < 16.5 ? { x: 'rojo', z: 'verde' } : { x: 'rojo', z: 'amarillo' };
}
const COLOR_LUZ = { rojo: [0, new T.Color('#ff2b2b')], amarillo: [1, new T.Color('#ffc21a')], verde: [2, new T.Color('#3dff6a')] }, APAGADA = new T.Color('#2a2a2a');

// ------------------------------------------------------------------ agua
function materialAgua(uniformes) {
  return new T.ShaderMaterial({
    uniforms: { uT: uniformes.tiempo, uNoche: uniformes.noche, uCielo: uniformes.colorCielo },
    vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT; uniform float uNoche; uniform vec3 uCielo; varying vec3 vP;
      void main(){
        float o = sin(vP.x*.35+uT*1.3)*.5+sin(vP.z*.42-uT*1.1)*.5+sin((vP.x+vP.z)*.9+uT*2.)*.25;
        vec3 base = mix(vec3(.12,.47,.62), vec3(.2,.62,.74), o*.5+.5);
        base = mix(base, uCielo, .25);
        float brillo = smoothstep(.95,1.2,o) * (1.-uNoche);
        vec3 c = base*(1.-uNoche*.7) + brillo*.35;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------ carteles del club y de los locales
async function construirCarteles(escena, uniformes) {
  const carteles = [];
  for (const t of TIENDAS) {
    const e = t.edificio; if (!e) continue;
    const f = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }[t.frente];
    const largo = f[0] ? e.w : e.d;
    const tex = cartel(t.nombre, t.color);
    const mat = new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: .25 });
    const m = new T.Mesh(new T.PlaneGeometry(12, 3), mat);
    m.position.set(e.x + f[0] * (largo / 2 + .25), 6.4, e.z + f[1] * (largo / 2 + .25));
    m.rotation.y = Math.atan2(f[0], f[1]);
    escena.add(m); carteles.push(mat);
  }
  const afiches = await cargarAfiches();
  const altos = EDIFICIOS.filter((e) => e.tipo === 'edificio' || e.tipo === 'torre' || e.tipo === 'local').sort((a, b) => (a.semilla % 7) - (b.semilla % 7));
  afiches.forEach((a, i) => {
    const e = altos[(i * 5) % altos.length]; if (!e) return;
    const c = document.createElement('canvas'); c.width = 512; c.height = 384;
    dibujarAfiche(c.getContext('2d'), 0, 0, 512, 384, a);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: .15 });
    const lado = i % 4, f = [[0, 1], [1, 0], [0, -1], [-1, 0]][lado];
    const m = new T.Mesh(new T.PlaneGeometry(10, 7.5), mat);
    m.position.set(e.x + f[0] * (e.w / 2 + .3), Math.min(e.h - 4, 12 + (i % 3) * 4), e.z + f[1] * (e.d / 2 + .3));
    m.rotation.y = Math.atan2(f[0], f[1]);
    escena.add(m); carteles.push(mat);
  });
  void AFICHES; void uniformes;
  return carteles;
}

// Fuente y estatua de la plaza: "El creador", en dorado
function construirPlaza(escena) {
  const g = unir([
    pieza('cil', '#e8e1d0', 4.6, .9, 4.8, 0, .75, 0), pieza('cil', '#d9d2c0', 1.2, 1.4, 1.4, 0, 1.6, 0),
    pieza('caja', '#cfc7b4', 1.6, 1.6, 1.6, 0, 3, 0),
  ]);
  escena.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })));
  const agua = new T.Mesh(new T.CircleGeometry(4.2, 24), new T.MeshBasicMaterial({ color: '#6cc9e0', transparent: true, opacity: .85 }));
  agua.rotation.x = -Math.PI / 2; agua.position.y = 1.16; escena.add(agua);
  const oro = new T.MeshStandardMaterial({ color: '#e8b923', metalness: .85, roughness: .3 });
  const estatua = new T.Group();
  const p = (geo, x, y, z, rx = 0, rz = 0) => { const m = new T.Mesh(geo, oro); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); estatua.add(m); };
  p(new T.CapsuleGeometry(.42, 1, 4, 8), 0, 5.2, 0); p(new T.SphereGeometry(.38, 12, 10), 0, 6.35, 0);
  p(new T.CapsuleGeometry(.14, .9, 4, 6), -.55, 5.6, 0, 0, 2.6); p(new T.CapsuleGeometry(.14, .8, 4, 6), .55, 5.1, 0, 0, -.25);
  p(new T.CapsuleGeometry(.17, 1, 4, 6), -.2, 4, 0); p(new T.CapsuleGeometry(.17, 1, 4, 6), .2, 4, 0);
  p(new T.CylinderGeometry(.5, .5, .12, 12), 0, 6.7, 0);
  estatua.position.y = .15; escena.add(estatua);
  // placa
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#2b2416'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#e8b923'; x.font = '900 30px system-ui'; x.textAlign = 'center'; x.fillText('EL CREADOR', 128, 42);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(1.4, .35), new T.MeshBasicMaterial({ map: tex })); m.position.set(0, 3, s * .81); m.rotation.y = s > 0 ? 0 : Math.PI; escena.add(m); }
  return estatua;
}

// Rampas: cuña con rayas
function construirRampas(escena) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  for (const rp of RAMPAS) {
    const g = new T.BufferGeometry(), w = rp.w, d = rp.d, h = rp.alto;
    // cuña que sube hacia +z en espacio local
    const v = [[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, 0, d / 2], [-w / 2, 0, d / 2], [-w / 2, h, d / 2], [w / 2, h, d / 2]];
    const caras = [[0, 1, 5], [0, 5, 4], [2, 3, 4], [2, 4, 5], [1, 2, 5], [3, 0, 4]];
    const pos = [];
    for (const c of caras) for (const k of c) pos.push(...v[k]);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const col = []; for (let i = 0; i < pos.length / 3; i++) col.push(...(Math.floor(i / 6) % 2 ? [.95, .76, .18] : [.25, .25, .28]));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const m = new T.Mesh(g, mat);
    m.position.set(rp.x, .15, rp.z);
    m.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, o: -Math.PI / 2 }[rp.dir];
    escena.add(m);
  }
}

// ------------------------------------------------------------------ todo junto
export async function construirCiudad(escena, graficos, uniformes) {
  const atlas = atlasFachadas();
  const mats = {
    calle: new T.MeshLambertMaterial({ map: asfalto() }), vereda: new T.MeshLambertMaterial({ map: vereda() }), pasto: new T.MeshLambertMaterial({ map: pasto() }),
    arena: new T.MeshLambertMaterial({ map: arena() }), baldosas: new T.MeshLambertMaterial({ map: baldosas() }),
  };
  const piso = construirPiso(escena, mats);
  construirLineas(escena);
  const malla = new Malla(), detalles = [];
  construirEdificios(malla, detalles);
  const fachadas = new T.Mesh(malla.geometria(), materialAtlas(atlas, uniformes));
  fachadas.castShadow = true; fachadas.receiveShadow = true; fachadas.matrixAutoUpdate = false;
  escena.add(fachadas);
  const det = new T.Mesh(unir(detalles), new T.MeshLambertMaterial({ vertexColors: true }));
  det.castShadow = true; det.matrixAutoUpdate = false; escena.add(det);
  construirRampas(escena);
  const deco = construirDeco(escena, graficos.deco);
  const luces = construirLuces(escena);
  const estatua = construirPlaza(escena);
  pinosNavidad(T, escena, [[-9, .22, -9, 1.85], [9, .22, -9, 1.85], [-9, .22, 9, 1.85], [9, .22, 9, 1.85]]);
  lucesNavidad(T, escena, [-11, 5.8, -11], [11, 5.8, -11], { cantidad: 36, talla: .16 });
  lucesNavidad(T, escena, [-11, 5.8, 11], [11, 5.8, 11], { cantidad: 36, talla: .16 });
  // agua: mar alrededor, lago del parque y piletas
  const aguaMat = materialAgua(uniformes);
  const mar = new T.Mesh(new T.PlaneGeometry(2400, 2400), aguaMat); mar.rotation.x = -Math.PI / 2; mar.position.y = -.6; escena.add(mar);
  for (const a of AGUA) { const m = new T.Mesh(new T.PlaneGeometry(a.w, a.d), aguaMat); m.rotation.x = -Math.PI / 2; m.position.set(a.x, a.pileta ? .45 : .17, a.z); escena.add(m); }
  // muelles
  const madera = new T.MeshLambertMaterial({ vertexColors: true });
  for (const d of DECO.filter((x) => x.tipo === 'muelle')) {
    const largo = d.largo ? 30 : 8, partes = [pieza('caja', '#9b7550', 4, .3, largo, 0, .9, d.largo ? largo / 2 - 6 : 0)];
    for (let k = 0; k < largo; k += 4) for (const s of [-1, 1]) partes.push(pieza('cil', '#6b4f33', .15, 2.4, .15, s * 1.8, -.2, (d.largo ? -6 : -largo / 2) + k));
    const m = new T.Mesh(unir(partes), madera); m.position.set(d.x, 0, d.z); escena.add(m);
  }
  const carteles = await construirCarteles(escena, uniformes);
  // el borde: un murito
  const muro = unir([[0, -LIMITE - .5, 2 * LIMITE, 1], [-LIMITE - .5, 0, 1, 2 * LIMITE], [LIMITE + .5, 0, 1, 2 * LIMITE]].map(([x, z, w, d]) => pieza('caja', '#bdb5a6', w, 1.4, d, x, .7, z)));
  escena.add(new T.Mesh(muro, new T.MeshLambertMaterial({ vertexColors: true })));
  let ultimaFase = '';
  return {
    piso, fachadas, deco, luces, estatua, carteles, mats,
    // de noche se prenden ventanas, faroles y carteles; los semáforos cambian con la hora del servidor
    actualizar(t, noche) {
      luces.lampara.material.color.setScalar(.45 + noche * .9);
      for (const c of carteles) c.emissiveIntensity = .15 + noche * .85;
      const f = faseSemaforo(t), clave = f.x + f.z;
      if (clave !== ultimaFase) {
        ultimaFase = clave;
        for (const e of luces.ejes) {
          const estado = f[e.eje], [idx, color] = COLOR_LUZ[estado];
          luces.focos.instanceColor.setXYZ(e.idx, ...(idx === e.luz ? [color.r, color.g, color.b] : [APAGADA.r, APAGADA.g, APAGADA.b]));
        }
        luces.focos.instanceColor.needsUpdate = true;
      }
    },
  };
}
export { disco };
