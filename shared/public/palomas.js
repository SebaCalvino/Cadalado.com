// Palomas (navegador): el dibujo de una paloma low poly que aletea, y la "bandada" de cada partida: pocas
// palomas que se posan a picotear en distintos lugares del mapa y vuelan de un lugar a otro. Todos los
// jugadores ven lo mismo porque dónde está cada una sale del tiempo de la partida y de su número.
// Al cazarla: salta dando vueltas, explota en plumas, sube su fantasmita con aureola y aparecen las fichas.
// (Cuando haya un modelo de paloma, alcanza con cambiar crearPaloma.)

export const N_PALOMAS = 4;
export const PREMIO_PALOMA = 150;
export const REVIVE_S = 20;
const CICLO = 16, POSADA = 9; // segundos: 9 picoteando y 7 volando al lugar siguiente

const mats = new Map();
function mat(THREE, color, extra = {}) {
  const k = color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color, ...extra }));
  return mats.get(k);
}

// Paloma de ~35 cm (el frente es -Z). Devuelve { grupo, alas, cabeza, cuerpo, patas }.
export function crearPaloma(THREE, { color = '#8d96a6' } = {}) {
  const grupo = new THREE.Group(), cuerpo = new THREE.Group();
  grupo.add(cuerpo);
  const bola = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, padre = cuerpo) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); padre.add(b); return b; };
  const gris = mat(THREE, color), claro = mat(THREE, '#b9c0cc'), oscuro = mat(THREE, '#3d4350');
  const tornasol = mat(THREE, '#4f8a6e', { emissive: '#2a1a3a', emissiveIntensity: 0.6 });
  bola(0.1, gris, 0, 0.17, 0.02, 1, 0.95, 1.7); // cuerpo
  bola(0.085, claro, 0, 0.15, -0.08, 1.05, 1, 1); // pechito
  bola(0.07, tornasol, 0, 0.25, -0.11, 1.05, 1.15, 1); // cuello tornasolado
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 0.31, -0.14);
  cuerpo.add(cabeza);
  bola(0.055, gris, 0, 0, 0, 1, 1, 1.1, cabeza);
  const pico = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 6).rotateX(-Math.PI / 2), mat(THREE, '#2d2729'));
  pico.position.set(0, -0.012, -0.075);
  cabeza.add(pico);
  bola(0.014, mat(THREE, '#f1eee8'), 0, 0.006, -0.05, 1.2, 0.8, 1, cabeza); // la carúncula blanca
  for (const s of [-1, 1]) {
    bola(0.013, mat(THREE, '#ff8a1f'), s * 0.038, 0.012, -0.025, 1, 1, 1, cabeza);
    bola(0.006, mat(THREE, '#111111'), s * 0.045, 0.013, -0.03, 1, 1, 1, cabeza);
  }
  // cola
  const cola = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.15), gris);
  cola.position.set(0, 0.17, 0.2); cola.rotation.x = -0.25;
  cuerpo.add(cola);
  const punta = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.022, 0.04), oscuro);
  punta.position.set(0, 0.155, 0.27); punta.rotation.x = -0.25;
  cuerpo.add(punta);
  // alas: bisagra en el hombro, con dos rayas oscuras
  const alas = [-1, 1].map((s) => {
    const bis = new THREE.Group();
    bis.position.set(s * 0.085, 0.21, -0.02);
    const ala = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.16), gris);
    ala.position.set(s * 0.12, 0, 0.03);
    bis.add(ala);
    for (const dz of [0.0, 0.05]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.018), oscuro); r.position.set(s * 0.06, 0.002, 0.04 + dz); bis.add(r); }
    const plumas = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, 0.13), oscuro);
    plumas.position.set(s * 0.26, -0.001, 0.05);
    bis.add(plumas);
    cuerpo.add(bis);
    return { bis, s };
  });
  // patitas rosadas
  const rosa = mat(THREE, '#e07a8a');
  const patas = [-1, 1].map((s) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 5), rosa);
    p.position.set(s * 0.035, 0.045, 0.0);
    const pie = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.05), rosa);
    pie.position.set(0, -0.045, -0.015);
    p.add(pie);
    cuerpo.add(p);
    return p;
  });
  return { grupo, cuerpo, cabeza, alas, patas };
}

// Pone las alas: abiertas (0..1) y aleteando (fase en radianes)
export function aletear(p, abiertas, fase) {
  for (const { bis, s } of p.alas) {
    // plegada: barrida hacia atrás, apoyada en el lomo; abierta: estirada al costado y aleteando
    const c = 1 - abiertas;
    bis.rotation.y = -s * 1.4 * c;
    bis.rotation.z = -s * 1.1 * c + s * Math.sin(fase) * 0.9 * abiertas;
    bis.scale.x = 1 - 0.45 * c; // plegada queda más corta (no sobresale del cuerpo)
  }
}

function cartel(THREE, texto, color = '#f2c94c', alto = 0.5) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
  const g = cv.getContext('2d');
  g.font = '900 64px "Barlow Condensed", Arial Narrow, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#141413'; g.strokeText(texto, 128, 50);
  g.fillStyle = color; g.fillText(texto, 128, 50);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(alto * 256 / 96, alto, 1); s.renderOrder = 12;
  return s;
}

const azar = (n) => { let x = (n ^ 0x9e3779b9) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

// Bandada de una partida.
// lugar(i, k): punto del piso { x, y, z } donde se posa la paloma i la vez k (lo elige cada juego).
// escala: tamaño de las palomas (en el Battle Shmitz los personajes son más grandes).
export class Bandada {
  constructor(THREE, escena, { lugar, escala = 1, cantidad = N_PALOMAS, altoVuelo = 7 } = {}) {
    this.THREE = THREE; this.escena = escena; this.lugar = lugar; this.escala = escala; this.altoVuelo = altoVuelo;
    this.raiz = new THREE.Group();
    escena.add(this.raiz);
    this.efectos = [];
    this.palomas = Array.from({ length: cantidad }, (_, i) => {
      const p = crearPaloma(THREE, { color: ['#8d96a6', '#9aa2ae', '#7d8697', '#a39d97'][i % 4] });
      p.grupo.scale.setScalar(escala);
      this.raiz.add(p.grupo);
      return { ...p, i, g: 0, muere: -1e9, desfase: azar(i * 31 + 7) * CICLO, pos: new THREE.Vector3(), viva: true };
    });
  }

  // Dónde está la paloma i (generación g) en el segundo t de la partida.
  donde(i, g, t, out) {
    const P = this.palomas[i];
    const u = t + P.desfase;
    const k = Math.floor(u / CICLO) + g * 13 + i * 5;
    const f = u - Math.floor(u / CICLO) * CICLO;
    const A = this.lugar(i, k);
    if (f < POSADA) {
      // picotea y da saltitos por ahí cerca
      const a = azar(k * 7 + i) * 6.28 + f * 0.3;
      const r = 0.6 * this.escala;
      out.set(A.x + Math.cos(a) * r * Math.sin(f * 0.7), A.y, A.z + Math.sin(a) * r * Math.sin(f * 0.7));
      return { vuela: false, f, rumbo: a + Math.PI / 2 };
    }
    const B = this.lugar(i, k + 1);
    const v = (f - POSADA) / (CICLO - POSADA);
    const e = v * v * (3 - 2 * v);
    const d = Math.hypot(B.x - A.x, B.z - A.z);
    const alto = this.altoVuelo * this.escala + d * 0.15;
    out.set(A.x + (B.x - A.x) * e, A.y + (B.y - A.y) * e + Math.sin(v * Math.PI) * alto, A.z + (B.z - A.z) * e);
    return { vuela: true, f, rumbo: Math.atan2(-(B.x - A.x), -(B.z - A.z)), v };
  }

  // Lo que dice el servidor: { muertas: { i: generación }, ult } (ult en ms del servidor; ahora: ms del servidor)
  sincronizar(estado, ahoraServidor, tPartida) {
    const muertas = estado?.muertas || {};
    if (estado && estado.partida !== this.partida) {
      // partida nueva: todas vivas otra vez
      this.partida = estado.partida;
      for (const P of this.palomas) { P.g = 0; P.viva = true; P.muere = -1e9; }
    }
    for (const P of this.palomas) {
      const g = muertas[P.i] || 0;
      if (g > P.g) {
        // la cazó alguien (o confirmó la mía)
        const hace = ahoraServidor && estado.ult?.[P.i] ? Math.max(0, (ahoraServidor - estado.ult[P.i]) / 1000) : 0;
        if (P.viva && hace < 3) this.efectoMuerte(P, false);
        P.g = g;
        P.viva = false;
        P.muere = tPartida - hace;
      }
    }
  }

  // Cada cuadro. t: segundos de la partida (el mismo para todos).
  actualizar(t, dt, verCerca = null) {
    this.t = t;
    for (const P of this.palomas) {
      if (!P.viva && t - P.muere >= REVIVE_S) P.viva = true; // volvió (en otro lugar: la generación cambió)
      P.grupo.visible = P.viva && (!verCerca || verCerca(P.pos));
      if (!P.viva) continue;
      const s = this.donde(P.i, P.g, t, P.pos);
      P.grupo.position.copy(P.pos);
      P.grupo.rotation.y = s.rumbo;
      P.grupo.rotation.x = 0;
      if (s.vuela) {
        aletear(P, 1, t * 22 + P.i);
        P.cuerpo.rotation.x = -0.15;
        P.cabeza.rotation.x = 0.2;
      } else {
        aletear(P, 0, 0);
        P.cuerpo.rotation.x = 0;
        // picoteo: baja la cabeza a los saltos
        const pic = Math.max(0, Math.sin(t * 5 + P.i * 2));
        P.cabeza.rotation.x = pic * pic * 0.9;
        P.cuerpo.position.y = Math.abs(Math.sin(t * 3 + P.i)) * 0.03;
      }
    }
    this.animarEfectos(dt);
  }

  // Paloma viva cerca de un punto (para atropellarla, pisarla o pegarle). Devuelve { i, g } o null.
  tocar(x, y, z, radio) {
    let mejor = null, md = radio * radio;
    for (const P of this.palomas) {
      if (!P.viva) continue;
      const d = (P.pos.x - x) ** 2 + ((P.pos.y + 0.18 * this.escala) - y) ** 2 + (P.pos.z - z) ** 2;
      if (d < md) { md = d; mejor = P; }
    }
    return mejor && { i: mejor.i, g: mejor.g };
  }

  // Paloma viva que cruza un tiro (origen y dirección normalizada). Devuelve { i, g, dist } o null.
  rayo(o, dir, largo = 200, grosor = 0.7) {
    let mejor = null;
    for (const P of this.palomas) {
      if (!P.viva) continue;
      const cx = P.pos.x - o.x, cy = P.pos.y + 0.18 * this.escala - o.y, cz = P.pos.z - o.z;
      const t = cx * dir.x + cy * dir.y + cz * dir.z;
      if (t < 0 || t > largo) continue;
      const d2 = cx * cx + cy * cy + cz * cz - t * t;
      if (d2 < (grosor * this.escala) ** 2 && (!mejor || t < mejor.dist)) mejor = { i: P.i, g: P.g, dist: t };
    }
    return mejor;
  }

  // La cacé yo: animación al toque (el servidor después confirma y paga).
  cazar(i, premio = PREMIO_PALOMA) {
    const P = this.palomas[i];
    if (!P?.viva) return false;
    this.efectoMuerte(P, premio);
    P.viva = false;
    P.muere = this.t ?? 0;
    P.g += 1;
    return true;
  }

  efectoMuerte(P, premio) {
    const THREE = this.THREE, E = this.escala;
    const base = P.pos.clone();
    // la paloma "de mentira" que sale volando dando vueltas
    const muerta = crearPaloma(THREE, { color: '#8d96a6' });
    muerta.grupo.scale.setScalar(E);
    muerta.grupo.position.copy(base);
    aletear(muerta, 1, 1.2);
    this.raiz.add(muerta.grupo);
    this.efectos.push({ tipo: 'vuelta', obj: muerta.grupo, vida: 1.1, vy: 5 * E, base });
    // plumas
    const geo = (this._pluma ??= new THREE.PlaneGeometry(0.06, 0.13));
    for (let k = 0; k < 22; k++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: k % 3 ? '#c9ced6' : '#f4f1ea', side: THREE.DoubleSide, transparent: true }));
      m.scale.setScalar(E);
      m.position.copy(base).add(new THREE.Vector3(0, 0.2 * E, 0));
      const a = Math.random() * 6.28, sube = 1 + Math.random() * 2.5;
      this.raiz.add(m);
      this.efectos.push({ tipo: 'pluma', obj: m, vida: 2.2 + Math.random(), v: new THREE.Vector3(Math.cos(a) * 1.6 * E, sube * E, Math.sin(a) * 1.6 * E), giro: Math.random() * 8, f: Math.random() * 6 });
    }
    // el fantasmita con aureola que se va al cielo
    const alma = crearPaloma(THREE, { color: '#ffffff' });
    alma.grupo.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }); } });
    const aureola = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 18), new THREE.MeshBasicMaterial({ color: '#ffd84a' }));
    aureola.rotation.x = Math.PI / 2; aureola.position.set(0, 0.42, -0.14);
    alma.grupo.add(aureola);
    alma.grupo.scale.setScalar(E * 1.1);
    alma.grupo.position.copy(base);
    this.raiz.add(alma.grupo);
    this.efectos.push({ tipo: 'alma', obj: alma.grupo, p: alma, vida: 2.6, t: 0 });
    // las fichas (solo para quien la cazó)
    if (premio) {
      const c = cartel(THREE, `+${premio}`, '#f2c94c', 0.7 * Math.max(1, E * 1.2));
      c.position.copy(base).add(new THREE.Vector3(0, 0.9 * E, 0));
      this.raiz.add(c);
      this.efectos.push({ tipo: 'texto', obj: c, vida: 1.8, vy: 1.4 * E });
      const g = cartel(THREE, 'CURRUCUCÚ', '#ffffff', 0.38 * Math.max(1, E * 1.2));
      g.position.copy(base).add(new THREE.Vector3(0, 1.5 * E, 0));
      this.raiz.add(g);
      this.efectos.push({ tipo: 'texto', obj: g, vida: 1.4, vy: 0.8 * E });
    }
  }

  animarEfectos(dt) {
    for (let k = this.efectos.length - 1; k >= 0; k--) {
      const e = this.efectos[k];
      e.vida -= dt;
      const o = e.obj;
      if (e.tipo === 'vuelta') {
        e.vy -= 14 * this.escala * dt;
        o.position.y = Math.max(e.base.y, o.position.y + e.vy * dt);
        o.rotation.y += dt * 18; o.rotation.z += dt * 9;
        o.scale.setScalar(this.escala * Math.max(0.01, Math.min(1, e.vida * 2)));
      } else if (e.tipo === 'pluma') {
        e.v.y = Math.max(-0.5 * this.escala, e.v.y - 4 * this.escala * dt);
        e.v.x *= 1 - dt * 1.5; e.v.z *= 1 - dt * 1.5;
        o.position.addScaledVector(e.v, dt);
        o.position.x += Math.sin(e.f + e.vida * 4) * dt * 0.4 * this.escala;
        o.rotation.set(e.vida * e.giro, e.vida * 3, Math.sin(e.vida * 5) * 0.8);
        o.material.opacity = Math.min(1, e.vida);
      } else if (e.tipo === 'alma') {
        e.t += dt;
        o.position.y += dt * 1.6 * this.escala;
        aletear(e.p, 1, e.t * 9);
        o.traverse((m) => { if (m.isMesh && m.material.opacity != null && m.material.color.getHex() === 0xffffff) m.material.opacity = 0.55 * Math.min(1, e.vida); });
      } else if (e.tipo === 'texto') {
        o.position.y += e.vy * dt;
        o.material.opacity = Math.min(1, e.vida * 1.5);
      }
      if (e.vida <= 0) {
        o.removeFromParent();
        // la paloma que da vueltas usa los materiales compartidos: esos no se tiran
        if (e.tipo === 'pluma' || e.tipo === 'alma') o.traverse((m) => { if (m.isMesh) m.material.dispose(); });
        if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); }
        this.efectos.splice(k, 1);
      }
    }
  }

  destruir() {
    this.raiz.removeFromParent();
    this.efectos = [];
  }
}

// ---------------------------------------------------------------- skin: La Paloma (personaje jugable)
// Una paloma gigante con el mismo "contrato" que los personajes (grupo, animar, decir, manos…).
const S_SKIN = 5; // paloma de ~1,8 m
export function crearPersonaPaloma(THREE, look = {}, opciones = {}, { sprite, liberarSprite }) {
  const { nombre = '', colorNombre = '#ffffff', tamCartel = 0.65, tamGlobo = 0.5 } = opciones;
  const grupo = new THREE.Group();
  const p = crearPaloma(THREE, { color: look.colorPaloma || '#8d96a6' });
  p.grupo.scale.setScalar(S_SKIN);
  grupo.add(p.grupo);
  const cabeza = p.cabeza;
  const cartel = nombre ? sprite(THREE, nombre, colorNombre, 'rgba(20,20,19,.76)', tamCartel) : null;
  if (cartel) { cartel.position.y = 2.13; grupo.add(cartel); }
  // "manos" invisibles a la altura del pecho (ahí se enganchan las armas y las cosas que agarra)
  const manoI = new THREE.Object3D(), manoD = new THREE.Object3D();
  manoI.position.set(0.32, 0.95, -0.45); manoD.position.set(-0.32, 0.95, -0.45);
  grupo.add(manoI, manoD);
  let globo = null, globoHasta = 0, reloj = 0, gesto = null, gestoHasta = 0, estadoAntes = '', desde = 0;
  const alias = { idle: 'quieto', caminar: 'camina', correr: 'corre', morir: 'muerto', muerte: 'muerto', celebrar: 'festeja', disparar: 'dispara' };
  const api = {
    grupo, cabeza, altura: 2, listo: Promise.resolve(),
    manos: { izquierda: manoI, derecha: manoD },
    expresar() {},
    gesto(id) { gesto = id; gestoHasta = reloj + 3; },
    decir(texto, seg = 4.5) {
      if (globo) { grupo.remove(globo); liberarSprite(globo); }
      globo = sprite(THREE, texto, '#141413', '#ffffff', tamGlobo, true);
      globo.position.y = 2.2 + tamCartel + globo.scale.y / 2; grupo.add(globo); globoHasta = reloj + seg;
    },
    animar(estado = 'quieto', dt = 0) {
      if (estado && typeof estado === 'object') {
        const e = estado;
        estado = e.muerto || e.vivo === false ? 'muerto' : e.caido ? 'tirado' : e.golpe ? 'golpe' : e.festeja ? 'festeja' : e.dispara ? 'dispara'
          : e.corre ? 'corre' : e.mueve || e.velocidad > 0.05 ? 'camina' : 'quieto';
      }
      estado = alias[estado] || estado;
      dt = Math.max(0, Math.min(dt, 0.1)); reloj += dt;
      if (gesto && reloj < gestoHasta && (estado === 'quieto' || estado === 'sentado')) estado = gesto === 'saluda' || gesto === 'festeja' || gesto === 'baila' || gesto === 'voltereta' ? gesto : 'festeja';
      if (estado !== estadoAntes) { estadoAntes = estado; desde = reloj; if (estado === 'festeja' || estado === 'baila') api.decir('¡CURRUCUCÚ!', 2.5); }
      const t = reloj, c = p.cuerpo;
      c.rotation.set(0, 0, 0); c.position.set(0, 0, 0); p.grupo.position.y = 0;
      p.patas.forEach((l) => { l.rotation.x = 0; l.visible = true; });
      cabeza.position.z = -0.14; cabeza.rotation.set(0, 0, 0);
      let alas = 0, fase = 0;
      if (estado === 'camina' || estado === 'corre') {
        // el cabeceo de paloma: la cabeza va y viene, el cuerpo se bambolea
        const f = estado === 'corre' ? 13 : 8;
        p.patas.forEach((l, i) => { l.rotation.x = Math.sin(t * f + i * Math.PI) * 0.6; });
        c.rotation.z = Math.sin(t * f) * 0.09;
        c.position.y = Math.abs(Math.sin(t * f)) * 0.012;
        cabeza.position.z = -0.14 - Math.max(0, Math.sin(t * f)) * 0.05;
        if (estado === 'corre') { alas = 0.35; fase = t * 18; }
      } else if (estado === 'festeja' || estado === 'saluda' || estado === 'salta') {
        alas = 1; fase = t * 20;
        p.grupo.position.y = Math.abs(Math.sin(t * 6)) * 0.35;
      } else if (estado === 'baila') {
        alas = 0.6; fase = t * 10;
        c.rotation.y = Math.sin(t * 5) * 0.5; c.rotation.z = Math.sin(t * 10) * 0.12;
        cabeza.position.z = -0.14 - Math.max(0, Math.sin(t * 10)) * 0.06;
      } else if (estado === 'voltereta') {
        c.rotation.x = -((reloj - desde) % 1) * Math.PI * 2; p.grupo.position.y = Math.sin(((reloj - desde) % 1) * Math.PI) * 0.5; alas = 1; fase = t * 20;
      } else if (estado === 'muerto' || estado === 'tirado') {
        c.rotation.z = Math.PI / 2; c.position.y = 0.06; alas = 0.4;
        p.patas.forEach((l) => { l.rotation.x = -0.8; });
      } else if (estado === 'golpe') {
        c.rotation.x = 0.35; alas = 0.8; fase = 1;
      } else if (estado === 'sentado') {
        // en el kart o la tabla: las patitas no se ven y el cuerpo baja
        p.patas.forEach((l) => { l.visible = false; });
        p.grupo.position.y = -0.2;
      } else if (estado === 'dispara' || estado === 'apunta') {
        alas = 0.15; fase = 0.5; cabeza.position.z = -0.17;
      } else {
        // quieta: de vez en cuando picotea el piso
        const pic = Math.max(0, Math.sin(t * 1.3)) ** 6;
        cabeza.rotation.x = pic * 1.1; cabeza.rotation.y = Math.sin(t * 0.5) * 0.3;
        c.rotation.x = pic * 0.25;
      }
      aletear(p, alas, fase);
      if (globo && reloj > globoHasta) { grupo.remove(globo); liberarSprite(globo); globo = null; }
    },
    dispose() {
      if (globo) liberarSprite(globo);
      if (cartel) liberarSprite(cartel);
      grupo.removeFromParent();
    },
  };
  api.animar('quieto', 0);
  return api;
}
