// El robo del saco: los seis renos de Papá Noel atados al trineo de Ferchus.
// Van en tres parejas adelante del trineo, con pechera, cincha y cascabeles pegados al hueso del pecho
// (así siguen el galope) y tiros de cuero que unen cada reno con el de atrás y la última pareja con el
// trineo: nunca quedan flotando sueltos. Corren con "deer_run" (el galope largo que parece que vuelan),
// más rápido o más lento según la velocidad, y paran con "fawn_idle01".
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { clone as clonarEsqueleto } from '/comun/vendor/SkeletonUtils.js';

const URL_RENO = new URL('../modelos/reno.glb', import.meta.url).href;
let cargaReno = null;

// frente: cuánto sobresale el trineo hacia adelante desde el centro del kart (metros, en -z)
// altoTiro: a qué altura salen los tiros del frente del trineo
// ancla: (opcional) un objeto en la punta del trineo; si el trineo se mueve (golpes, derrapes) los tiros
// lo siguen en vez de quedar atados a un punto fijo
export function atarRenos(THREE, escena, idKart, { frente = 1.6, altoTiro = 0.55, anchoTiro = 0.42, largo = 1.5, separacion = 1.85, lado = 0.6, ancla = null } = {}) {
  const k = escena.karts.get(idKart);
  if (!k) return null;
  cargaReno ??= new GLTFLoader().loadAsync(URL_RENO);
  const equipo = new THREE.Group();
  equipo.name = 'Renos de Papá Noel';
  k.cuerpo.add(equipo);
  const renos = [];
  const cuero = new THREE.MeshLambertMaterial({ color: '#7a1020' });
  const oro = new THREE.MeshStandardMaterial({ color: '#ffd36e', metalness: 0.8, roughness: 0.3 });
  const tiroMat = new THREE.MeshLambertMaterial({ color: '#5a2414' });
  const geoTiro = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2); // de 0 a 1 en +z
  const tiros = [];
  const listo = cargaReno.then((gltf) => {
    const clip = (n) => gltf.animations.find((a) => a.name === n);
    const corre = clip('deer_run'), quieto = clip('fawn_idle01') || corre;
    // medidas del modelo (en su pose de reposo) para escalarlo al largo pedido
    const caja = new THREE.Box3().setFromObject(gltf.scene), tam = caja.getSize(new THREE.Vector3());
    const escala = largo / tam.z;
    for (let i = 0; i < 6; i++) {
      const fila = Math.floor(i / 2), izq = i % 2 === 0;
      const m = clonarEsqueleto(gltf.scene);
      m.traverse((o) => { if (o.isSkinnedMesh || o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
      const huesos = {};
      m.traverse((o) => { if (o.isBone) huesos[o.name] = o; });
      // el modelo mira a +z; el kart avanza hacia -z
      const pivote = new THREE.Group();
      pivote.rotation.y = Math.PI;
      pivote.scale.setScalar(escala);
      pivote.add(m);
      const x = izq ? -lado : lado, z = -(frente + 0.45 + largo * 0.5 + fila * separacion);
      pivote.position.set(x, 0, z);
      equipo.add(pivote);
      // el arnés se mide sobre el galope (los huesos animados no coinciden con la pose de reposo del archivo)
      const mezcla = new THREE.AnimationMixer(m);
      const aCorre = mezcla.clipAction(corre), aQuieto = mezcla.clipAction(quieto);
      aCorre.play(); aQuieto.play(); aQuieto.setEffectiveWeight(0);
      mezcla.update(0);
      pivote.updateMatrixWorld(true);
      // arnés: va en el espacio del reno (no colgado del hueso, que tiene escala despareja) y se acomoda
      // en cada cuadro a la línea panza → pecho → cuello del galope
      const pecho = huesos.chest || huesos.spine2, cuello = huesos.neck_01 || pecho, panza = huesos.spine_03 || huesos.spine_04 || pecho;
      const radio = 0.115;
      const arnes = new THREE.Group();
      pivote.add(arnes);
      const pechera = new THREE.Mesh(new THREE.TorusGeometry(radio, 0.022, 8, 24), cuero);
      const cincha = new THREE.Mesh(new THREE.TorusGeometry(radio * 1.15, 0.026, 8, 24), cuero);
      const lomo = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 1), cuero);
      const hebilla = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.02), oro);
      const cascabeles = [-0.06, 0, 0.06].map((dx) => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), oro); c.userData.dx = dx; return c; });
      const ancla = [-1, 1].map((s) => { const o = new THREE.Object3D(); o.userData.s = s; return o; });
      arnes.add(pechera, cincha, lomo, hebilla, ...cascabeles, ...ancla);
      const enPivote = (hueso, v) => pivote.worldToLocal(hueso.getWorldPosition(v));
      const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), eje = new THREE.Vector3(), arriba = new THREE.Vector3(), lat = new THREE.Vector3();
      const q = new THREE.Quaternion(), mat = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
      const lomoA = new THREE.Vector3(), lomoB = new THREE.Vector3(), dorsal = new THREE.Vector3();
      const acomodar = () => {
        const pP = enPivote(pecho, v1), pC = enPivote(cuello, v2), pB = enPivote(panza, v3);
        eje.subVectors(pC, pB).normalize();
        lat.set(1, 0, 0).cross(eje).negate(); // arriba del lomo, perpendicular al eje
        arriba.copy(lat).normalize();
        lat.crossVectors(arriba, eje).normalize();
        mat.makeBasis(lat, arriba, eje); q.setFromRotationMatrix(mat);
        pechera.position.copy(pP).lerp(pC, 0.3); pechera.quaternion.copy(q); pechera.scale.set(1, 1.25, 1);
        cincha.position.copy(pB).lerp(pP, 0.15); cincha.quaternion.copy(q); cincha.scale.set(1, 1.25, 1);
        lomoA.copy(pechera.position).addScaledVector(arriba, radio * 1.25);
        lomoB.copy(cincha.position).addScaledVector(arriba, radio * 1.44);
        lomo.position.copy(lomoA).lerp(lomoB, 0.5); lomo.quaternion.setFromUnitVectors(Z, dorsal.subVectors(lomoB, lomoA).normalize()); lomo.scale.z = lomoA.distanceTo(lomoB);
        hebilla.position.copy(lomoB); hebilla.quaternion.copy(q);
        for (const c of cascabeles) c.position.copy(pechera.position).addScaledVector(arriba, -radio * 1.3).addScaledVector(lat, c.userData.dx);
        for (const o of ancla) o.position.copy(pechera.position).addScaledVector(lat, o.userData.s * radio * 1.02);
      };
      acomodar();
      aCorre.time = (i * 0.137) % corre.duration; // cada uno a su paso, para que no galopen en espejo
      aQuieto.time = (i * 0.83) % quieto.duration;
      renos.push({ pivote, x, z, curva: 0, mezcla, aCorre, aQuieto, ancla, fila, izq, acomodar });
    }
    // tiros: cada reno al de atrás (mismo lado) y la última pareja al frente del trineo
    const frenteTrineo = (izq, s) => new THREE.Vector3((izq ? -lado : lado) * 0.55 + s * anchoTiro * 0.5, altoTiro, -frente);
    for (const r of renos) {
      const atras = renos.find((o) => o.izq === r.izq && o.fila === r.fila - 1);
      for (const s of [[0, -1], [1, 1]]) {
        const malla = new THREE.Mesh(geoTiro, tiroMat);
        equipo.add(malla);
        const fijo = atras ? null : frenteTrineo(r.izq, s[1]);
        tiros.push({ malla, desde: r.ancla[s[0]], hasta: atras ? atras.ancla[s[0]] : null, fijo, enAncla: fijo && ancla ? fijo.clone().setZ(0) : null });
      }
    }
    return true;
  });

  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  let mezclaRun = 0, reloj = 0;
  return {
    equipo, listo,
    // v: velocidad del kart (m/s); dt en segundos
    animar(v, dt, giro = 0, vuelo = 0) {
      reloj += dt;
      if (!renos.length) return;
      const rapido = Math.min(1, Math.abs(v) / 6);
      mezclaRun += (rapido - mezclaRun) * Math.min(1, dt * 4);
      const ritmo = 0.6 + Math.min(0.75, Math.abs(v) / 40);
      for (const r of renos) {
        // La primera pareja se inclina antes y el resto sigue describiendo un arco.
        const fase = reloj * 9 + r.fila * 1.15 + (r.izq ? 0 : .7);
        r.curva += (giro * rapido - r.curva) * (1 - Math.exp(-dt * (5 + 3*r.fila)));
        const avance = mezclaRun * Math.sin(fase);
        const angulo = r.curva * (.16 + r.fila * .06);
        r.pivote.position.set(r.x - r.z * Math.sin(angulo) * .65,
          (.036 + vuelo * .09) * (mezclaRun + avance) + vuelo * (.14 + r.fila * .1),
          r.z * Math.cos(angulo) + avance * .06);
        r.pivote.rotation.set(.035 * avance, Math.PI - angulo, r.curva * .14, 'YXZ');
        r.aCorre.setEffectiveWeight(mezclaRun); r.aQuieto.setEffectiveWeight(1 - mezclaRun);
        r.aCorre.timeScale = ritmo;
        r.mezcla.update(dt);
      }
      equipo.updateMatrixWorld(true);
      for (const r of renos) r.acomodar();
      equipo.updateMatrixWorld(true);
      ancla?.updateWorldMatrix(true, false);
      for (const t of tiros) {
        equipo.worldToLocal(t.desde.getWorldPosition(pa));
        if (t.hasta) equipo.worldToLocal(t.hasta.getWorldPosition(pb));
        else if (t.enAncla) equipo.worldToLocal(ancla.localToWorld(pb.copy(t.enAncla)));
        else pb.copy(t.fijo);
        const largoTiro = pa.distanceTo(pb);
        t.malla.position.copy(pa);
        t.malla.scale.set(0.018, 0.018, largoTiro);
        t.malla.lookAt(equipo.localToWorld(pb));
      }
    },
  };
}
