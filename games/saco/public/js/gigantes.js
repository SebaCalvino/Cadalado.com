// El robo del saco: los gigantes de hielo (modelos armados con cristales y animados a mano).
//  · crearGigante: el gigante del costado de la calle. Respira, se asoma y ruge cuando se acerca el
//    trineo, gira hacia Papá Noel, avisa (levanta los brazos, le brillan los ojos y el pecho, se le
//    juntan cristales en los puños), golpea el piso (o tira una roca) y vuelve a la guardia. Si le pega
//    una bola de nieve se tambalea.
//  · crearGranGigante: el del glaciar, enorme, que cruza la calle caminando. Las piernas siguen a los
//    pies que calcula peligros.js; tiene corona de cristal, núcleo que late y ruge al ver el trineo.
//  · crearMarca / crearPinchos: el círculo que avisa dónde va a pegar (late y se cierra como una mira)
//    y los pinchos de hielo que salen, con la onda expansiva del golpe.
import * as THREE from '/comun/vendor/three.module.min.js';
import { brillo } from './mundo.js';

const hielo = (color, emis, intens = 0.5) => new THREE.MeshLambertMaterial({ color, emissive: emis, emissiveIntensity: intens, flatShading: true });
const MATS = {
  cuerpo: hielo('#bfe6ff', '#2a7fc0', 0.45),
  claro: hielo('#e6f8ff', '#5ab8f0', 0.55),
  oscuro: hielo('#7fb2df', '#1d5a96', 0.4),
  nieve: new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#a8c8e8', emissiveIntensity: 0.3 }),
  ojo: new THREE.MeshBasicMaterial({ color: '#d6fbff' }),
  boca: new THREE.MeshBasicMaterial({ color: '#0a2a4a' }),
};
const MATS_GRAN = {
  cuerpo: hielo('#c8d0ff', '#4a4fc8', 0.5),
  claro: hielo('#eef0ff', '#8a8af0', 0.6),
  oscuro: hielo('#8a90d8', '#2d2f8a', 0.45),
};
const ROJO = new THREE.Color('#ff4a6e');
const suave = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

// un bloque de cristal (icosaedro estirado)
const bloque = (r, mat, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat);
  m.scale.set(sx, sy, sz);
  return m;
};

function armarCuerpo(mats, ojosColor) {
  const g = new THREE.Group();
  // piernas
  const piernas = [-1, 1].map((l) => {
    const p = bloque(0.9, mats.oscuro, 1, 1.9, 1);
    p.position.set(l * 1.2, 1.7, 0);
    g.add(p);
    return p;
  });
  // torso y pecho (el pecho tiene su propio material: se enciende cuando avisa)
  const torso = new THREE.Group();
  torso.position.y = 4.2;
  g.add(torso);
  torso.add(bloque(1.9, mats.cuerpo, 1.25, 1.35, 0.95));
  const matPecho = mats.claro.clone();
  const pecho = bloque(0.9, matPecho, 1, 1.2, 0.6);
  pecho.position.set(0, 0.4, 1.15);
  torso.add(pecho);
  // el núcleo: una luz adentro del pecho que late
  const nucleo = brillo(ojosColor, 2.6);
  nucleo.position.set(0, 0.4, 1.5);
  torso.add(nucleo);
  // cristales en la espalda (la cresta)
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4 - Math.abs(i - 2) * 0.4, 5), mats.claro);
    c.position.set((i - 2) * 0.7, 1.6 + (2 - Math.abs(i - 2)) * 0.3, -1.1);
    c.rotation.x = -0.5;
    torso.add(c);
  }
  // nieve en los hombros
  for (const l of [-1, 1]) {
    const n = bloque(0.75, MATS.nieve, 1.3, 0.5, 1.1);
    n.position.set(l * 1.9, 1.55, 0);
    torso.add(n);
  }
  // cabeza con ojos que brillan y una mandíbula que se abre para rugir
  const cabeza = new THREE.Group();
  cabeza.position.set(0, 2.4, 0.2);
  torso.add(cabeza);
  cabeza.add(bloque(1.0, mats.cuerpo, 1.1, 0.95, 1));
  const ojos = [-1, 1].map((l) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), MATS.ojo);
    o.position.set(l * 0.38, 0.1, 0.9);
    const b = brillo(ojosColor, 1.6);
    b.position.copy(o.position).add(new THREE.Vector3(0, 0, 0.1));
    cabeza.add(o, b);
    return b;
  });
  const mandibula = new THREE.Group();
  mandibula.position.set(0, -0.45, 0.25);
  cabeza.add(mandibula);
  const quijada = bloque(0.62, mats.oscuro, 1.25, 0.45, 1.15);
  quijada.position.set(0, -0.12, 0.35);
  mandibula.add(quijada);
  const boca = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.5), MATS.boca);
  boca.position.set(0, -0.36, 0.72);
  cabeza.add(boca);
  const garganta = brillo(ojosColor, 1.2);
  garganta.position.set(0, -0.4, 0.85);
  cabeza.add(garganta);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.1, 5), mats.claro);
    c.position.set((i - 1) * 0.5, 0.95, -0.1);
    c.rotation.z = (i - 1) * -0.35;
    cabeza.add(c);
  }
  // brazos: hombro → antebrazo → puño
  const brazos = [-1, 1].map((l) => {
    const hombro = new THREE.Group();
    hombro.position.set(l * 2.35, 1.05, 0);
    torso.add(hombro);
    const brazo = bloque(0.7, mats.oscuro, 0.9, 1.7, 0.9);
    brazo.position.y = -1.3;
    hombro.add(brazo);
    const codo = new THREE.Group();
    codo.position.y = -2.5;
    hombro.add(codo);
    const ante = bloque(0.7, mats.cuerpo, 0.95, 1.5, 0.95);
    ante.position.y = -1.0;
    codo.add(ante);
    const puno = bloque(1.05, mats.claro);
    puno.position.y = -2.1;
    codo.add(puno);
    // la carga del puño: un resplandor y tres esquirlas que giran alrededor
    const carga = new THREE.Group();
    carga.position.y = -2.1;
    codo.add(carga);
    const luz = brillo(ojosColor, 3);
    const esquirlas = [0, 1, 2].map(() => { const e = brillo('#ffffff', 0.7); carga.add(e); return e; });
    carga.add(luz);
    carga.visible = false;
    return { hombro, codo, puno, l, carga, luz, esquirlas };
  });
  return { g, torso, cabeza, brazos, piernas, ojos, nucleo, matPecho, mandibula, garganta };
}

// El gigante del costado. escala 1 ≈ 9 metros.
export function crearGigante(escala = 1.15) {
  const c = armarCuerpo(MATS, '#9ff4ff');
  c.g.scale.setScalar(escala);
  const roca = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), hielo('#d4f2ff', '#2a8fd0', 0.6));
  roca.visible = false;
  c.brazos[1].puno.add(roca);
  roca.position.y = -0.6;
  const colorOjo = new THREE.Color('#9ff4ff');
  const emisPecho = c.matPecho.emissive.clone();
  let rumbo = null, rugido = 0, asomo = 0, yaRugio = false, pega = 0, pegaLado = 1;
  return {
    grupo: c.g,
    roca,
    // una bola de nieve le pegó: se tambalea un rato
    pegado(lado = 1) { pega = 1.3; pegaLado = lado; rugido = Math.max(rugido, 0.6); },
    // estado: 'duerme' | 'alza' | 'pinchos' | 'descansa'; u: avance del estado (0..1)
    // cerca: 0..1, qué tan cerca viene el trineo (para asomarse y rugir). Devuelve 'ruge' al empezar
    // a rugir (para el sonido).
    animar(estado, u, t, dt, mirar, tipo, cerca = 0) {
      let ev = null;
      // gira hacia Papá Noel (despacio; el primer cuadro arranca mirando la calle)
      rumbo ??= c.g.rotation.y;
      if (mirar) {
        const objetivo = Math.atan2(mirar.x - c.g.position.x, mirar.z - c.g.position.z);
        let dif = objetivo - rumbo;
        dif = Math.atan2(Math.sin(dif), Math.cos(dif));
        rumbo += dif * Math.min(1, dt * (estado === 'alza' ? 4 : 2.5));
        c.g.rotation.y = rumbo;
      }
      // se asoma cuando viene el trineo, y ruge una vez al verlo
      asomo += ((estado === 'duerme' ? cerca : 0) - asomo) * Math.min(1, dt * 3);
      if (cerca > 0.55 && !yaRugio && estado === 'duerme') { yaRugio = true; rugido = 1.2; ev = 'ruge'; }
      if (cerca < 0.05 && estado === 'duerme') yaRugio = false;
      if (estado === 'alza' && u < 0.05 && rugido < 0.3) rugido = 0.9;
      rugido = Math.max(0, rugido - dt);
      pega = Math.max(0, pega - dt);
      const respira = Math.sin(t * 1.6) * 0.04;
      let brazoX = -0.15 - asomo * 0.35, codoX = -0.25 - asomo * 0.4, inclina = respira + asomo * 0.28, abre = 0.25 + asomo * 0.2;
      let agacha = 0, carga = 0;
      if (estado === 'alza') {
        // levanta los brazos arriba de la cabeza, se agacha para tomar envión y tiembla al final
        const e = suave(u * 1.5);
        brazoX = -0.15 - e * 2.75;
        codoX = -0.25 - e * 0.5;
        inclina = -e * 0.25 + (u > 0.65 ? Math.sin(t * 46) * 0.025 * (u - 0.5) * 2 : 0);
        abre = 0.25 - e * 0.15;
        agacha = suave((u - 0.55) / 0.45) * 0.35;
        carga = suave(u * 1.2);
      } else if (estado === 'pinchos') {
        // el golpe: baja todo de una, con rebote, y queda apoyado en el piso
        const e = 1 - Math.pow(1 - Math.min(1, u * 7), 3);
        const rebote = u > 0.14 && u < 0.4 ? Math.sin(((u - 0.14) / 0.26) * Math.PI) * 0.12 : 0;
        brazoX = -2.9 + e * 2.5 - rebote;
        codoX = -0.75 + e * 0.45;
        inclina = -0.25 + e * 0.68;
        agacha = 0.35 - e * 0.1;
      } else if (estado === 'descansa' && tipo === 'golpe') {
        const e = suave(u * 1.4);
        brazoX = -0.4 + e * 0.25;
        inclina = 0.43 * (1 - e) + respira;
        agacha = 0.25 * (1 - e);
      }
      // la bola de nieve: se va para atrás, la cabeza se sacude y los brazos se abren
      let tambalea = 0;
      if (pega > 0) {
        const p = pega / 1.3;
        tambalea = Math.sin((1 - p) * Math.PI * 5) * p;
        inclina -= 0.3 * p;
        abre += 0.35 * p;
        brazoX += 0.4 * p;
      }
      if (tipo === 'roca') {
        // los de roca levantan un solo brazo y lanzan (con giro de hombros)
        c.brazos[0].hombro.rotation.set(-0.15 + respira - asomo * 0.3, 0, 0.25 + asomo * 0.2);
        c.brazos[0].codo.rotation.x = -0.25;
        roca.visible = estado === 'alza';
        if (roca.visible) roca.rotation.set(t * 3, t * 2, 0);
        const b = c.brazos[1];
        const lanza = estado === 'descansa' && u < 0.25 ? -3 + u * 10 : null;
        b.hombro.rotation.set(estado === 'alza' ? -0.15 - suave(u * 1.4) * 2.9 : lanza ?? -0.15 + respira - asomo * 0.3, 0, -0.2);
        b.codo.rotation.x = estado === 'alza' ? -1 : -0.25;
        c.torso.rotation.y = estado === 'alza' ? suave(u * 1.4) * 0.35 : lanza != null ? -0.4 * (1 - u * 4) : 0;
      } else {
        for (const b of c.brazos) {
          b.hombro.rotation.set(brazoX + respira, 0, b.l * abre);
          b.codo.rotation.x = codoX;
        }
        c.torso.rotation.y = 0;
      }
      c.torso.rotation.x = inclina;
      c.torso.rotation.z = tambalea * 0.18 * pegaLado;
      c.torso.position.y = 4.2 - agacha;
      for (const p of c.piernas) p.scale.y = 1.9 * (1 - agacha * 0.25);
      c.cabeza.rotation.set(-asomo * 0.2 + tambalea * 0.25, Math.sin(t * 0.7) * 0.15 * (1 - asomo) + tambalea * 0.4 * pegaLado, 0);
      // la mandíbula: ruge al ver el trineo y al empezar el ataque
      const boca = rugido > 0 ? Math.min(1, rugido * 3) * (0.75 + Math.sin(t * 30) * 0.25) : 0;
      c.mandibula.rotation.x = boca * 0.55;
      c.garganta.scale.setScalar(0.4 + boca * 2.2);
      // ojos y pecho: celestes en guardia, se ponen rojos y laten cuando avisa
      const alerta = estado === 'alza' ? carga : estado === 'pinchos' ? 1 - u : 0;
      const ojos = 1.6 + asomo * 0.5 + alerta * (1.6 + Math.sin(t * (14 + 20 * u)) * 0.6) + (pega > 0 ? Math.random() * 1.5 : 0);
      colorOjo.set('#9ff4ff').lerp(ROJO, alerta);
      for (const o of c.ojos) { o.scale.setScalar(ojos); o.material.color.copy(colorOjo); }
      c.nucleo.material.color.copy(colorOjo);
      c.nucleo.scale.setScalar(2 + alerta * (2.5 + Math.sin(t * (10 + 24 * u)) * 1) + Math.sin(t * 2) * 0.3);
      c.matPecho.emissive.copy(emisPecho).lerp(ROJO, alerta * 0.8);
      c.matPecho.emissiveIntensity = 0.55 + alerta * 0.9;
      // los puños se cargan de cristales mientras avisa
      for (const b of c.brazos) {
        const ve = carga > 0.02 && (tipo !== 'roca' || b.l > 0);
        b.carga.visible = ve;
        if (!ve) continue;
        b.luz.scale.setScalar(1.5 + carga * 3.5 + Math.sin(t * 20) * 0.4);
        b.luz.material.color.copy(colorOjo);
        b.esquirlas.forEach((e, i) => {
          const a = t * 6 + (i * Math.PI * 2) / 3, r = 1.6 * (1.2 - carga * 0.6);
          e.position.set(Math.cos(a) * r, Math.sin(a * 0.7) * 0.6, Math.sin(a) * r);
          e.scale.setScalar(0.4 + carga * 0.6);
        });
      }
      return ev;
    },
  };
}

// El gran gigante del glaciar: tres veces más grande. Las piernas van a donde están los pies.
export function crearGranGigante() {
  const c = armarCuerpo(MATS_GRAN, '#ffb0f0');
  const grupo = new THREE.Group();
  c.g.scale.setScalar(3.6);
  // las piernas del cuerpo armado no se usan: van piernas largas hasta los pies
  for (const p of c.piernas) p.visible = false;
  grupo.add(c.g);
  // corona de cristal y hombreras con pinchos: se lo ve de lejos
  for (let i = 0; i < 7; i++) {
    const alto = 1.5 + (3 - Math.abs(i - 3)) * 0.5;
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.28, alto, 5), MATS_GRAN.claro);
    const a = ((i - 3) / 3) * 1.1;
    cr.position.set(Math.sin(a) * 0.9, 1.0 + alto * 0.4, Math.cos(a) * 0.3 - 0.1);
    cr.rotation.z = -a * 0.45;
    c.cabeza.add(cr);
  }
  for (const l of [-1, 1]) for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6 - i * 0.3, 5), MATS_GRAN.claro);
    p.position.set(l * (1.6 + i * 0.45), 2.1 - i * 0.15, -0.2 + i * 0.2);
    p.rotation.z = -l * (0.4 + i * 0.2);
    c.torso.add(p);
  }
  const aura = brillo('#c070ff', 20);
  aura.material.opacity = 0.35;
  c.torso.add(aura);
  const pies = [0, 1].map(() => {
    const pie = new THREE.Group();
    const bota = bloque(1.9, MATS_GRAN.claro, 1.2, 0.7, 1.6);
    bota.position.y = 1.2;
    pie.add(bota);
    // garras de hielo adelante de cada bota
    for (const x of [-0.8, 0, 0.8]) { const g = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.3, 4), MATS_GRAN.cuerpo); g.position.set(x, 0.5, 2.2); g.rotation.x = Math.PI / 2; pie.add(g); }
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(2.8, 24), new THREE.MeshBasicMaterial({ color: '#120a30', transparent: true, opacity: 0.45, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2;
    // la marca roja donde va a apoyar el pie que está en el aire
    const aviso = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 32), new THREE.MeshBasicMaterial({ color: '#ff4a6e', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    aviso.rotation.x = -Math.PI / 2;
    grupo.add(pie, sombra, aviso);
    const pierna = bloque(1.5, MATS_GRAN.oscuro, 1, 1, 1);
    grupo.add(pierna);
    return { pie, sombra, pierna, aviso };
  });
  const tmp = new THREE.Vector3();
  let rugido = 0;
  return {
    grupo,
    // ruge: abre la boca, levanta los brazos y le estalla el núcleo
    rugir() { rugido = 2.2; },
    // centro y pies en coordenadas del mundo; alto: cuánto está levantado cada pie. mirar: el trineo
    animar(centro, piesW, t, rumbo, { mirar = null, dt = 1 / 60 } = {}) {
      rugido = Math.max(0, rugido - dt);
      const r = rugido > 0 ? Math.min(1, rugido * 1.5, (2.2 - rugido) * 4) : 0;
      // al apoyar un pie el cuerpo baja un poco (se siente el peso)
      const apoyo = Math.min(...piesW.map((p) => p.alto));
      const cadera = new THREE.Vector3(centro.x, 14.5 + Math.sin(t * 3.4) * 0.5 - (apoyo < 0.3 ? 0.4 : 0), centro.z);
      c.g.position.set(centro.x, cadera.y - 4.2 * 3.6 + 1.7 * 3.6 + 2, centro.z);
      c.g.rotation.y = rumbo;
      c.torso.rotation.z = Math.sin(t * 1.7) * 0.07;
      c.torso.rotation.x = -r * 0.25 + 0.08;
      for (const b of c.brazos) {
        const balanceo = -0.3 + Math.sin(t * 1.7 + b.l) * 0.45;
        b.hombro.rotation.set(balanceo * (1 - r) - r * 2.6, 0, b.l * (0.35 + r * 0.5));
        b.codo.rotation.x = -0.5 - r * 0.4;
        b.carga.visible = r > 0.1;
        if (b.carga.visible) { b.luz.scale.setScalar(3 + r * 4); b.esquirlas.forEach((e, i) => { const a = t * 5 + i * 2.1; e.position.set(Math.cos(a) * 1.8, Math.sin(a) * 0.5, Math.sin(a) * 1.8); }); }
      }
      // la cabeza sigue al trineo
      if (mirar) {
        const a = Math.atan2(mirar.x - centro.x, mirar.z - centro.z) - rumbo;
        c.cabeza.rotation.y = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(a), Math.cos(a))));
        c.cabeza.rotation.x = 0.25;
      }
      c.mandibula.rotation.x = r * (0.6 + Math.sin(t * 28) * 0.1);
      c.garganta.scale.setScalar(0.5 + r * 3);
      for (const o of c.ojos) o.scale.setScalar(2 + Math.sin(t * 6) * 0.3 + r * 2.5);
      c.nucleo.scale.setScalar(3 + Math.sin(t * 3.4) * 0.8 + r * 5);
      c.matPecho.emissiveIntensity = 0.7 + Math.sin(t * 3.4) * 0.2 + r * 0.8;
      aura.material.opacity = 0.25 + Math.sin(t * 1.7) * 0.08 + r * 0.3;
      piesW.forEach((p, i) => {
        const P = pies[i];
        P.pie.position.set(p.x, p.alto, p.z);
        P.pie.rotation.y = rumbo;
        P.pie.rotation.x = -Math.min(0.35, p.alto * 0.08);
        P.sombra.position.set(p.x, 0.07, p.z);
        P.sombra.scale.setScalar(1 + p.alto * 0.15);
        P.sombra.material.opacity = 0.5 - p.alto * 0.05;
        P.aviso.position.set(p.x, 0.09, p.z);
        P.aviso.material.opacity = p.alto > 0.2 ? 0.35 + Math.sin(t * 18) * 0.25 : 0;
        P.aviso.scale.setScalar(p.alto > 0.2 ? 0.8 + p.alto * 0.06 : 1);
        // la pierna: un bloque estirado de la cadera al pie
        const h = new THREE.Vector3(centro.x + (i ? 1 : -1) * 2.8 * Math.cos(rumbo), cadera.y, centro.z - (i ? 1 : -1) * 2.8 * Math.sin(rumbo));
        const f = tmp.set(p.x, p.alto + 2, p.z);
        P.pierna.position.copy(h).lerp(f, 0.5);
        const largo = h.distanceTo(f);
        P.pierna.scale.set(1.1, largo / 3, 1.1);
        P.pierna.lookAt(f);
        P.pierna.rotateX(Math.PI / 2);
      });
    },
  };
}

// La marca del golpe: un disco que se va llenando, un anillo que late cada vez más rápido y un segundo
// anillo de afuera que se cierra sobre el círculo como una mira (cuando se juntan, pega).
export function crearMarca(radio) {
  const g = new THREE.Group();
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
  const anillo = new THREE.Mesh(new THREE.RingGeometry(radio - 0.35, radio, 48), mat('#ff5a6a', 0.9));
  const relleno = new THREE.Mesh(new THREE.CircleGeometry(radio - 0.35, 48), mat('#ff3b5c', 0.35));
  const mira = new THREE.Mesh(new THREE.RingGeometry(radio - 0.12, radio + 0.12, 48), mat('#ffd0d8', 0.8));
  // cuatro muescas que giran
  const muescas = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 1.1), mat('#ffffff', 0.85));
    const a = (i * Math.PI) / 2;
    m.position.set(Math.cos(a) * (radio + 0.6), Math.sin(a) * (radio + 0.6), 0);
    m.rotation.z = a + Math.PI / 2;
    muescas.add(m);
  }
  for (const m of [anillo, relleno, mira, muescas]) m.rotation.x = -Math.PI / 2;
  anillo.position.y = 0.09;
  relleno.position.y = 0.08;
  mira.position.y = 0.1;
  muescas.position.y = 0.1;
  g.add(anillo, relleno, mira, muescas);
  return {
    grupo: g,
    // u: 0..1 (lo que falta para el golpe)
    poner(u, t) {
      const late = Math.sin(t * (8 + u * 26));
      relleno.scale.setScalar(Math.max(0.01, suave(u)));
      relleno.material.opacity = 0.25 + u * 0.25 + Math.max(0, late) * 0.1;
      anillo.material.opacity = 0.6 + late * 0.3;
      anillo.scale.setScalar(1 + Math.max(0, late) * 0.04 * (0.5 + u));
      mira.scale.setScalar(1 + (1 - suave(u)) * 1.1);
      mira.material.opacity = 0.35 + u * 0.55;
      muescas.scale.setScalar(1 + (1 - u) * 0.8);
      muescas.rotation.z = t * 1.5;
    },
  };
}

// Los pinchos de hielo que salen del piso cuando pega, con la onda expansiva y un anillo de nieve.
export function crearPinchos(radio) {
  const g = new THREE.Group();
  const mat = hielo('#dff6ff', '#3aa8e8', 0.7);
  const conos = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.2, r = (i % 3) * radio * 0.3 + 0.4;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.45 + (i % 3) * 0.12, 2.6 + (i % 4) * 0.7, 5), mat);
    c.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    c.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    g.add(c);
    conos.push(c);
  }
  const onda = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  onda.rotation.x = -Math.PI / 2;
  onda.position.y = 0.15;
  const domo = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const destello = brillo('#e8fbff', radio * 3);
  destello.position.y = 1;
  g.add(onda, domo, destello);
  return {
    grupo: g,
    // u: 0..1 de la vida de los pinchos (suben rápido, después se hunden)
    poner(u) {
      const e = u < 0.12 ? 1 - Math.pow(1 - u / 0.12, 3) : u > 0.75 ? 1 - suave((u - 0.75) / 0.25) : 1;
      const sobra = u > 0.12 && u < 0.3 ? Math.sin(((u - 0.12) / 0.18) * Math.PI) * 0.15 : 0;
      for (const [i, c] of conos.entries()) { c.scale.set(1, Math.max(0.01, (e + sobra) * (0.8 + (i % 3) * 0.2)), 1); c.position.y = e * 0.9; }
      const o = Math.min(1, u / 0.45);
      onda.scale.setScalar(radio * (1 + o * 2.6));
      onda.material.opacity = (1 - o) * 0.9;
      domo.scale.set(radio * (0.6 + o * 1.6), radio * (0.5 + o * 0.6), radio * (0.6 + o * 1.6));
      domo.material.opacity = (1 - o) * 0.35;
      destello.material.opacity = Math.max(0, 1 - u * 5);
    },
  };
}
