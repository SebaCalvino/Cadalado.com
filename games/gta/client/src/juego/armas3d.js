// Armas en la mano: piezas simples. El caño apunta a +Z y la empuñadura queda en el origen.
// No se cuelgan del hueso (cada modelo tiene otra escala): se ubican en el mundo cada cuadro.
import * as T from 'three';
import { mergeGeometries } from '/comun/vendor/BufferGeometryUtils.js';

const cache = new Map();
const c = (w, h, d, x, y, z, color) => { const g = new T.BoxGeometry(w, h, d).translate(x, y, z); return pintar(g, color); };
const cil = (r, l, x, y, z, color) => pintar(new T.CylinderGeometry(r, r, l, 8).rotateX(Math.PI / 2).translate(x, y, z), color);
function pintar(g, color) { const k = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
const mat = new T.MeshLambertMaterial({ vertexColors: true });
const NEGRO = '#232428', GRIS = '#5b5f66', MADERA = '#7a4f2c';

function geometria(id) {
  if (id === 'bate') return mergeGeometries([pintar(new T.CylinderGeometry(.045, .025, .85, 8).rotateX(Math.PI / 2).translate(0, 0, .38), '#c99a5b'), cil(.03, .14, 0, 0, -.06, '#2d2d2d')]);
  if (id === 'pistola') return mergeGeometries([c(.04, .05, .22, 0, .07, .07, NEGRO), c(.035, .12, .05, 0, 0, 0, '#2b2b2b'), cil(.012, .05, 0, .08, .19, GRIS)]);
  if (id === 'escopeta') return mergeGeometries([cil(.025, .55, 0, .04, .3, GRIS), c(.05, .07, .22, 0, .02, .02, MADERA), c(.045, .1, .26, 0, -.03, -.2, MADERA), c(.04, .04, .16, 0, .0, .2, '#5a3a22')]);
  if (id === 'uzi') return mergeGeometries([c(.05, .08, .25, 0, .05, .06, NEGRO), c(.035, .16, .04, 0, -.06, .02, NEGRO), cil(.012, .06, 0, .06, .21, GRIS)]);
  if (id === 'rifle') return mergeGeometries([c(.05, .08, .46, 0, .05, .14, NEGRO), cil(.015, .3, 0, .06, .5, GRIS), c(.04, .14, .05, 0, -.05, .14, NEGRO), c(.045, .1, .22, 0, .03, -.17, '#3a3c40'), c(.03, .06, .14, 0, .13, .1, '#16171a')]);
  if (id === 'granada') return pintar(new T.IcosahedronGeometry(.06, 1), '#3d5a2a');
  return null;
}
export function modeloArma(id) {
  if (!cache.has(id)) cache.set(id, geometria(id));
  const g = cache.get(id);
  if (!g) return null;
  const m = new T.Mesh(g, mat); m.castShadow = false;
  return m;
}
// boca del caño (en coordenadas del arma)
export const BOCA = { pistola: .22, escopeta: .58, uzi: .25, rifle: .65 };

const v = new T.Vector3(), m4 = new T.Matrix4(), arriba = new T.Vector3(0, 1, 0);
// Ubica el arma en la mano: mirando hacia `dir` (si apunta) o siguiendo el antebrazo
export function ponerEnMano(arma, cuerpo, dir = null) {
  const mano = cuerpo.mano();
  if (!mano) { // figura sin huesos: al costado
    arma.position.copy(cuerpo.grupo.position).add(v.set(Math.cos(cuerpo.grupo.rotation.y) * -.35, 1.05, -Math.sin(cuerpo.grupo.rotation.y) * -.35));
    arma.rotation.set(0, cuerpo.grupo.rotation.y, 0);
    return;
  }
  let d = dir;
  if (!d) { const ab = cuerpo.antebrazo(); d = v.copy(mano).sub(ab).normalize(); }
  arma.position.copy(mano);
  m4.lookAt(new T.Vector3(), d.clone().negate(), arriba);
  arma.quaternion.setFromRotationMatrix(m4);
  // el bate se agarra "parado" cuando no se está pegando
  if (arma.userData.id === 'bate' && !dir) arma.rotateX(-1.2);
}
