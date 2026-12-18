// Puntos de contacto en las coordenadas de los modelos 3D del Royale (el caño mira a -Z).
export const AGARRES = {
  pistola: { mango: [0, -.65, 1.1], boca: [0, 1.3, -5.6], escala: .058 },
  subfusil: { mango: [0, -.6, 1.6], apoyo: [-.5, .1, -3.3], boca: [0, 1.3, -7.7], escala: .054 },
  escopeta: { mango: [0, -.35, 2.8], apoyo: [-.5, .38, -4.2], boca: [0, 1.6, -10], escala: .05 },
  rifle: { mango: [0, -.65, 1.8], apoyo: [-.55, .3, -4.5], boca: [0, 1.4, -9.5], escala: .054 },
  francotirador: { mango: [0, -.6, 1.8], apoyo: [-.5, .25, -4.1], boca: [0, 1.4, -14], escala: .054 },
  rpg: { mango: [0, -.7, 1.5], apoyo: [0, -.65, -2.5], boca: [0, 1.6, -10], escala: .052 },
  catalizador: { mango: [0, -.6, 2.2], apoyo: [-.6, .25, -3.4], boca: [0, 1.6, -10.1], escala: .051 },
};

// Orienta los brazos después de animar el cuerpo. Guarda la pose de base para
// devolverle el control al clip antes del siguiente fotograma.
export function crearAgarre(THREE, persona, soporte) {
  const poses = new Map(), modificados = new Set();
  const hombro = new THREE.Vector3(), codo = new THREE.Vector3(), mano = new THREE.Vector3();
  const eje = new THREE.Vector3(), plano = new THREE.Vector3(), destino = new THREE.Vector3(), curva = new THREE.Vector3();
  const desde = new THREE.Vector3(), hacia = new THREE.Vector3(), q = new THREE.Quaternion(), padre = new THREE.Quaternion(), inversa = new THREE.Quaternion();
  const punto = new THREE.Vector3(), palma = new THREE.Vector3(), derecha = new THREE.Vector3(), izquierda = new THREE.Vector3();
  const arriba = new THREE.Vector3(), frente = new THREE.Vector3(), rotacion = new THREE.Quaternion();
  const grupo = persona.grupo;
  const apoyoLocal = new THREE.Vector3(), apoyoMundo = new THREE.Vector3(), ajuste = new THREE.Vector3();
  const alcance = (b) => {
    pos(b.hombro, hombro);
    pos(b.mano, mano);
    if (!b.codo) return hombro.distanceTo(mano);
    pos(b.codo, codo);
    return hombro.distanceTo(codo) + codo.distanceTo(mano);
  };
  const pos = (h, v) => h.getWorldPosition(v);

  function girar(hueso, origen, actual, objetivo) {
    desde.subVectors(actual, origen).normalize();
    hacia.subVectors(objetivo, origen).normalize();
    hueso.parent.getWorldQuaternion(padre);
    q.setFromUnitVectors(desde, hacia);
    if (!poses.has(hueso)) poses.set(hueso, new THREE.Quaternion());
    if (!modificados.has(hueso)) poses.get(hueso).copy(hueso.quaternion);
    modificados.add(hueso);
    hueso.quaternion.premultiply(inversa.copy(padre).invert().multiply(q).multiply(padre));
  }

  function resolver(brazo, objetivo, lado) {
    pos(brazo.hombro, hombro);
    pos(brazo.mano, mano);
    if (!brazo.codo) {
      girar(brazo.hombro, hombro, mano, objetivo);
      return;
    }
    pos(brazo.codo, codo);
    const superior = codo.distanceTo(hombro), inferior = mano.distanceTo(codo);
    if (Math.min(superior, inferior) < .0001) return;
    eje.subVectors(objetivo, hombro);
    const largo = THREE.MathUtils.clamp(eje.length(), Math.abs(superior - inferior) + .0001, superior + inferior - .0001);
    eje.normalize();
    destino.copy(hombro).addScaledVector(eje, largo);
    // Codos hacia abajo y afuera, sin estirar los huesos si el arma queda lejos.
    plano.copy(arriba).negate().addScaledVector(derecha, lado * .58);
    plano.addScaledVector(eje, -plano.dot(eje)).normalize();
    const avance = (superior ** 2 + largo ** 2 - inferior ** 2) / (2 * largo);
    curva.copy(hombro).addScaledVector(eje, avance).addScaledVector(plano, Math.sqrt(Math.max(0, superior ** 2 - avance ** 2)));
    girar(brazo.hombro, hombro, codo, curva);
    pos(brazo.codo, codo);
    pos(brazo.mano, mano);
    girar(brazo.codo, codo, mano, destino);
    if (brazo.dedo) {
      pos(brazo.mano, mano);
      pos(brazo.dedo, palma);
      curva.copy(mano).addScaledVector(arriba, -.9).addScaledVector(frente, .32);
      girar(brazo.mano, mano, palma, curva);
    }
  }

  return {
    restaurar() {
      for (const hueso of modificados) hueso.quaternion.copy(poses.get(hueso));
      modificados.clear();
    },
    posar(arma, { elev = 0, recargando = false, pulso = 0 } = {}) {
      const der = persona.brazos?.derecha, izq = persona.brazos?.izquierda;
      soporte.rotation.set(elev - (recargando ? .2 : 0), recargando ? .12 : 0, pulso);
      if (arma.apoyo) apoyoLocal.fromArray(arma.apoyo).sub(palma.fromArray(arma.mango)).multiplyScalar(arma.escala);
      if (der) {
        grupo.getWorldQuaternion(rotacion);
        arriba.set(0, 1, 0).applyQuaternion(rotacion);
        frente.set(0, 0, -1).applyQuaternion(rotacion);
        derecha.set(1, 0, 0).applyQuaternion(rotacion);
        const largo = alcance(der);
        punto.copy(hombro);
        // Un alcance relativo funciona con brazos cortos, modelos grandes y la pose agachada.
        punto.addScaledVector(frente, largo * (arma.apoyo ? .19 : .61))
          .addScaledVector(arriba, largo * (-.29 + elev * .32 - (recargando ? .13 : 0)))
          .addScaledVector(derecha, -largo * (arma.apoyo ? .32 : .19));
        if (izq && arma.apoyo) {
          // Acerca el arma lo suficiente para que el segundo punto de apoyo
          // quede al alcance de la otra mano incluso con el caño elevado.
          const radio = alcance(izq) * .92;
          soporte.position.copy(grupo.worldToLocal(ajuste.copy(punto)));
          soporte.localToWorld(apoyoMundo.copy(apoyoLocal));
          ajuste.subVectors(apoyoMundo, hombro);
          const distancia = ajuste.length();
          if (distancia > radio) punto.addScaledVector(ajuste, (radio - distancia) / distancia);
        }
        resolver(der, punto, 1);
        pos(der.mano, punto);
        if (der.dedo) punto.lerp(pos(der.dedo, palma), .45);
      } else {
        // Los modelos rígidos no tienen codo. Se usa el enganche de su mano, si lo tienen.
        pos(persona.manos.derecha, punto);
      }
      soporte.position.copy(grupo.worldToLocal(punto));
      if (izq && arma.apoyo) {
        soporte.localToWorld(izquierda.copy(apoyoLocal));
        if (izq.dedo) izquierda.addScaledVector(arriba, pos(izq.mano, mano).distanceTo(pos(izq.dedo, palma)) * .4);
        resolver(izq, izquierda, -1);
      }
    },
  };
}
