import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AGARRES, crearAgarre } from '../public/js/agarre.js';
import { ARMAS } from '../public/js/mundo.js';

test('cada modelo del Royale tiene mango y boca alineados con su orientación', () => {
  assert.deepEqual(Object.keys(AGARRES).sort(), Object.keys(ARMAS).sort());
  for (const { mango, boca, apoyo, escala } of Object.values(AGARRES)) {
    assert.ok(boca[2] < mango[2]);
    assert.ok(!apoyo || apoyo[2] < mango[2]);
    assert.ok(escala > 0);
  }
});

function brazo(grupo, lado) {
  const hombro = new THREE.Group(), codo = new THREE.Group(), mano = new THREE.Group();
  hombro.position.set(.22 * lado, 1.3, 0);
  codo.position.y = mano.position.y = -.23;
  grupo.add(hombro);
  hombro.add(codo);
  codo.add(mano);
  return { hombro, codo, mano };
}

test('el rifle acompaña ambas manos y suelta la pose al volver a animar', () => {
  const grupo = new THREE.Group(), soporte = new THREE.Group(), raiz = new THREE.Group();
  raiz.position.set(450, 11, 83);
  raiz.rotation.y = 1.4;
  raiz.add(grupo);
  grupo.scale.setScalar(10);
  grupo.add(soporte);
  const izquierda = brazo(grupo, -1), derecha = brazo(grupo, 1);
  const agarre = crearAgarre(THREE, { grupo, brazos: { izquierda, derecha } }, soporte);
  const base = derecha.hombro.quaternion.clone();
  const rifle = AGARRES.rifle;
  for (const elev of [-.4, 0, .5]) {
    agarre.posar(rifle, { elev });
    const p = soporte.getWorldPosition(new THREE.Vector3());
    const u = derecha.mano.getWorldPosition(new THREE.Vector3());
    assert.ok(u.distanceTo(p) < .001);
    const ap = new THREE.Vector3(...rifle.apoyo).sub(new THREE.Vector3(...rifle.mango)).multiplyScalar(rifle.escala);
    const izq = izquierda.mano.getWorldPosition(new THREE.Vector3());
    assert.ok(izq.distanceTo(soporte.localToWorld(ap)) < .15);
    agarre.restaurar();
    assert.ok(derecha.hombro.quaternion.equals(base));
  }
});
