// El robo del saco: los gigantes de hielo (modelos armados con cristales y animados a mano).
//  · crearGigante: el gigante del costado de la calle. Respira, gira hacia Papá Noel, levanta los brazos,
//    golpea el piso (o tira una roca) y vuelve a la guardia.
//  · crearGranGigante: el del glaciar, enorme, que cruza la calle caminando. Las piernas siguen a los
//    pies que calcula peligros.js.
//  · crearMarca / crearPinchos: el círculo que avisa dónde va a pegar y los pinchos de hielo que salen.
import * as THREE from '/comun/vendor/three.module.min.js';
import { brillo } from './mundo.js';

const hielo = (color, emis, intens = 0.5) => new THREE.MeshLambertMaterial({ color, emissive: emis, emissiveIntensity: intens, flatShading: true });
const MATS = {
  cuerpo: hielo('#bfe6ff', '#2a7fc0', 0.45),
  claro: hielo('#e6f8ff', '#5ab8f0', 0.55),
  oscuro: hielo('#7fb2df', '#1d5a96', 0.4),
  nieve: new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#a8c8e8', emissiveIntensity: 0.3 }),
  ojo: new THREE.MeshBasicMaterial({ color: '#d6fbff' }),
};
const MATS_GRAN = {
  cuerpo: hielo('#c8d0ff', '#4a4fc8', 0.5),
  claro: hielo('#eef0ff', '#8a8af0', 0.6),
  oscuro: hielo('#8a90d8', '#2d2f8a', 0.45),
};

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
  // torso y pecho
  const torso = new THREE.Group();
  torso.position.y = 4.2;
  g.add(torso);
  torso.add(bloque(1.9, mats.cuerpo, 1.25, 1.35, 0.95));
  const pecho = bloque(0.9, mats.claro, 1, 1.2, 0.6);
  pecho.position.set(0, 0.4, 1.15);
  torso.add(pecho);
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
  // cabeza con ojos que brillan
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
    return { hombro, codo, puno, l };
  });
  return { g, torso, cabeza, brazos, piernas, ojos };
}

// El gigante del costado. escala 1 ≈ 9 metros.
export function crearGigante(escala = 1.15) {
  const c = armarCuerpo(MATS, '#9ff4ff');
  c.g.scale.setScalar(escala);
  const roca = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), hielo('#d4f2ff', '#2a8fd0', 0.6));
  roca.visible = false;
  c.brazos[1].puno.add(roca);
  roca.position.y = -0.6;
  let rumbo = 0;
  return {
    grupo: c.g,
    roca,
    // estado: 'duerme' | 'alza' | 'pinchos' | 'descansa'; u: avance del estado (0..1)
    animar(estado, u, t, dt, mirar, tipo) {
      // gira hacia Papá Noel (despacio)
      if (mirar) {
        const objetivo = Math.atan2(mirar.x - c.g.position.x, mirar.z - c.g.position.z);
        let dif = objetivo - rumbo;
        dif = Math.atan2(Math.sin(dif), Math.cos(dif));
        rumbo += dif * Math.min(1, dt * 2.5);
        c.g.rotation.y = rumbo;
      }
      const respira = Math.sin(t * 1.6) * 0.04;
      let brazoX = -0.15, codoX = -0.25, inclina = respira, abre = 0.25;
      if (estado === 'alza') {
        // levanta los brazos arriba de la cabeza (temblando al final)
        const e = Math.min(1, u * 1.4);
        brazoX = -0.15 - e * 2.75;
        codoX = -0.25 - e * 0.5;
        inclina = -e * 0.22 + (u > 0.7 ? Math.sin(t * 40) * 0.02 : 0);
        abre = 0.25 - e * 0.15;
      } else if (estado === 'pinchos') {
        // el golpe: baja todo de una y se inclina hacia adelante
        const e = Math.min(1, u * 6);
        brazoX = -2.9 + e * 2.3;
        codoX = -0.75 + e * 0.4;
        inclina = -0.22 + e * 0.6;
      } else if (estado === 'descansa' && tipo === 'golpe') {
        const e = Math.min(1, u * 1.5);
        brazoX = -0.6 + e * 0.45;
        inclina = 0.38 * (1 - e) + respira;
      }
      if (tipo === 'roca') {
        // los de roca levantan un solo brazo y lanzan
        c.brazos[0].hombro.rotation.set(-0.15 + respira, 0, 0.25);
        c.brazos[0].codo.rotation.x = -0.25;
        roca.visible = estado === 'alza';
        const b = c.brazos[1];
        b.hombro.rotation.set(estado === 'alza' ? -0.15 - Math.min(1, u * 1.4) * 2.9 : estado === 'descansa' && u < 0.25 ? -3 + u * 10 : -0.15 + respira, 0, -0.2);
        b.codo.rotation.x = estado === 'alza' ? -1 : -0.25;
      } else {
        for (const b of c.brazos) {
          b.hombro.rotation.set(brazoX + respira, 0, b.l * abre);
          b.codo.rotation.x = codoX;
        }
      }
      c.torso.rotation.x = inclina;
      c.cabeza.rotation.y = Math.sin(t * 0.7) * 0.15;
      const ojos = estado === 'alza' ? 2.6 + Math.sin(t * 25) * 0.5 : 1.6;
      for (const o of c.ojos) o.scale.setScalar(ojos);
    },
  };
}

// El gran gigante del glaciar: tres veces más grande. Las piernas van a donde están los pies.
export function crearGranGigante() {
  const c = armarCuerpo(MATS_GRAN, '#ffb0f0');
  const grupo = new THREE.Group();
  c.g.scale.setScalar(3.4);
  // las piernas del cuerpo armado no se usan: van piernas largas hasta los pies
  for (const p of c.piernas) p.visible = false;
  grupo.add(c.g);
  const pies = [0, 1].map(() => {
    const pie = new THREE.Group();
    const bota = bloque(1.9, MATS_GRAN.claro, 1.2, 0.7, 1.6);
    bota.position.y = 1.2;
    pie.add(bota);
    const sombra = new THREE.Mesh(new THREE.CircleGeometry(2.8, 24), new THREE.MeshBasicMaterial({ color: '#120a30', transparent: true, opacity: 0.45, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2;
    grupo.add(pie, sombra);
    const pierna = bloque(1.5, MATS_GRAN.oscuro, 1, 1, 1);
    grupo.add(pierna);
    return { pie, sombra, pierna };
  });
  const tmp = new THREE.Vector3();
  return {
    grupo,
    // centro y pies en coordenadas del mundo; alto: cuánto está levantado cada pie
    animar(centro, piesW, t, rumbo) {
      const cadera = new THREE.Vector3(centro.x, 13.5 + Math.sin(t * 3.4) * 0.4, centro.z);
      c.g.position.set(centro.x, cadera.y - 4.2 * 3.4 + 1.7 * 3.4 + 2, centro.z);
      c.g.rotation.y = rumbo;
      c.torso.rotation.z = Math.sin(t * 1.7) * 0.06;
      for (const b of c.brazos) { b.hombro.rotation.set(-0.3 + Math.sin(t * 1.7 + b.l) * 0.35, 0, b.l * 0.35); b.codo.rotation.x = -0.5; }
      for (const o of c.ojos) o.scale.setScalar(1.8 + Math.sin(t * 6) * 0.3);
      piesW.forEach((p, i) => {
        const P = pies[i];
        P.pie.position.set(p.x, p.alto, p.z);
        P.pie.rotation.y = rumbo;
        P.sombra.position.set(p.x, 0.07, p.z);
        P.sombra.scale.setScalar(1 + p.alto * 0.15);
        P.sombra.material.opacity = 0.5 - p.alto * 0.05;
        // la pierna: un bloque estirado de la cadera al pie
        const h = new THREE.Vector3(centro.x + (i ? 1 : -1) * 2.6 * Math.cos(rumbo), cadera.y, centro.z - (i ? 1 : -1) * 2.6 * Math.sin(rumbo));
        const f = tmp.set(p.x, p.alto + 2, p.z);
        P.pierna.position.copy(h).lerp(f, 0.5);
        const largo = h.distanceTo(f);
        P.pierna.scale.set(1, largo / 3, 1);
        P.pierna.lookAt(f);
        P.pierna.rotateX(Math.PI / 2);
      });
    },
  };
}

// La marca del golpe: un anillo con un disco que se va llenando (rojo hielo) mientras el gigante avisa.
export function crearMarca(radio) {
  const g = new THREE.Group();
  const anillo = new THREE.Mesh(new THREE.RingGeometry(radio - 0.35, radio, 40), new THREE.MeshBasicMaterial({ color: '#ff5a6a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  const relleno = new THREE.Mesh(new THREE.CircleGeometry(radio - 0.35, 40), new THREE.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  anillo.rotation.x = relleno.rotation.x = -Math.PI / 2;
  anillo.position.y = 0.09;
  relleno.position.y = 0.08;
  g.add(anillo, relleno);
  return {
    grupo: g,
    // u: 0..1 (lo que falta para el golpe)
    poner(u, t) {
      relleno.scale.setScalar(Math.max(0.01, u));
      anillo.material.opacity = 0.55 + Math.sin(t * (10 + u * 20)) * 0.35;
    },
  };
}

// Los pinchos de hielo que salen del piso cuando pega.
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
  return {
    grupo: g,
    // u: 0..1 de la vida de los pinchos (suben rápido, después se hunden)
    poner(u) {
      const e = u < 0.15 ? u / 0.15 : u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
      for (const [i, c] of conos.entries()) { c.scale.set(1, Math.max(0.01, e * (0.8 + (i % 3) * 0.2)), 1); c.position.y = e * 0.9; }
    },
  };
}
