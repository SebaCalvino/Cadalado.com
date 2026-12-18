import { navidadActiva } from './estilos-npc.js';

const LUCES = ['#ffe6ae', '#c75a62', '#8cdbac'];

// Adornos sin colisión ni sombras. Cada tipo de pieza usa una sola malla instanciada.
export function pinosNavidad(THREE, padre, lugares) {
  if (!navidadActiva() || !lugares.length) return;
  const grupo = new THREE.Group();
  grupo.name = 'Navidad · pinos y regalos';
  const objeto = new THREE.Object3D();
  const color = new THREE.Color();
  const tanda = (geo, material, piezas) => {
    const malla = new THREE.InstancedMesh(geo, material, piezas.length);
    for (const [i, [x, y, z, sx, sy, sz, tinte]] of piezas.entries()) {
      objeto.position.set(x, y, z);
      objeto.scale.set(sx, sy, sz);
      objeto.updateMatrix();
      malla.setMatrixAt(i, objeto.matrix);
      malla.setColorAt(i, color.set(tinte));
    }
    grupo.add(malla);
  };
  const ramas = [], luces = [], cajas = [];
  for (const [x, y, z, escala = 1] of lugares) {
    for (let k = 0; k < 3; k++) {
      const r = (1.03 - k * .23) * escala, h = (1.1 + k * .62) * escala;
      ramas.push([x, y + h, z, r, 1.22 * escala, r, ['#2d6044', '#3b7753', '#59986c'][k]]);
      for (let j = 0; j < 7; j++) {
        const a = (j + k * .5) * Math.PI * 2 / 7;
        const s = .095 * escala;
        luces.push([x + Math.cos(a) * r * .86, y + h - .37 * escala, z + Math.sin(a) * r * .86, s, s, s, LUCES[j % 3]]);
      }
    }
    const punta = .2 * escala;
    luces.push([x, y + 3 * escala, z, punta, punta * 1.25, punta, LUCES[0]]);
    cajas.push([x, y + .32 * escala, z, .38 * escala, .64 * escala, .37 * escala, '#573b2e']);
    for (const [dx, dz, tinte] of [[-.76, .55, '#a13549'], [.63, .52, '#346852']]) {
      const r = .52 * escala;
      cajas.push([x + dx * escala, y + .55 * r, z + dz * escala, r, r, r, tinte]);
      cajas.push([x + dx * escala, y + .57 * r, z + dz * escala, r * .19, r * 1.04, r * 1.04, '#e4bd75']);
    }
  }
  const mate = new THREE.MeshLambertMaterial(), luminosa = new THREE.MeshBasicMaterial();
  tanda(new THREE.ConeGeometry(1, 1, 8), mate, ramas);
  tanda(new THREE.BoxGeometry(1, 1, 1), mate, cajas);
  tanda(new THREE.OctahedronGeometry(1), luminosa, luces);
  padre.add(grupo);
}

export function lucesNavidad(THREE, padre, desde, hasta, { cantidad = 22, caida = .45, talla = .085 } = {}) {
  if (!navidadActiva()) return;
  const a = new THREE.Vector3(...desde), b = new THREE.Vector3(...hasta);
  const puntos = [];
  const focos = new THREE.InstancedMesh(new THREE.OctahedronGeometry(talla), new THREE.MeshBasicMaterial(), cantidad);
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  for (let i = 0; i < cantidad; i++) {
    const t = i / (cantidad - 1);
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * caida;
    puntos.push(p);
    focos.setMatrixAt(i, matrix.makeTranslation(p.x, p.y - talla, p.z));
    focos.setColorAt(i, color.set(LUCES[i % LUCES.length]));
  }
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(puntos), new THREE.LineBasicMaterial({ color: '#163f2b' }));
  padre.add(cable, focos);
}
