// El robo del saco: el trineo de Papá Noel (modelo hecho en Meshy, comprimido con meshopt).
// Reemplaza lo que se ve del kart de Ferchus: las mallas del kart se esconden y el trineo cuelga del
// mismo cuerpo, así que salta, se inclina y derrapa con todo lo demás (piloto, saco y renos).
// El modelo viene con el eje largo en X y el frente (la punta enrulada de los patines) hacia -X; los karts
// miran a -Z, por eso se gira -90°.
import { GLTFLoader } from '/comun/vendor/GLTFLoader.js';
import { MeshoptDecoder } from '/comun/vendor/meshopt_decoder.js';

const URL_TRINEO = new URL('../modelos/trineo.glb', import.meta.url).href;
let carga = null;

// largo: metros de punta a punta; frente: dónde queda la punta (en -z), de donde tiran los renos.
// Devuelve { carro, interior, punta, listo }:
//  · carro: el grupo que se mueve en los golpes y derrapes; su origen es la punta del trineo, así que al
//    girarlo la cola es la que se abre (como un trineo de verdad, que lo arrastran de adelante).
//  · interior: cuelga del carro con el origen otra vez en el centro del kart; ahí van el modelo, el piloto
//    y el saco.
//  · punta: un punto en la punta del trineo, a donde van atados los tiros de los renos.
export function montarTrineo(THREE, escena, idKart, { largo = 3.1, frente = 1.5 } = {}) {
  const k = escena.karts.get(idKart);
  if (!k) return null;
  // se esconde todo lo dibujado del kart (chasis, ruedas, volante, escape, placa); quedan el piloto, el
  // fuego del turbo, las chispas del derrape y el barrilete (que acá no se usa)
  const quedan = new Set([k.piloto.grupo, k.fuego, ...k.chispas, k.barrilete]);
  for (const o of k.cuerpo.children) if (!quedan.has(o)) o.visible = false;
  for (const r of k.ruedas) r.visible = false;
  // las chispas del derrape van a la altura de los patines, un poco más atrás
  k.chispas.forEach((c, i) => c.position.set(i ? 0.5 : -0.5, 0.08, 1.25));
  k.fuego.position.set(0, 0.7, 1.75);
  carga ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(URL_TRINEO);
  const carro = new THREE.Group();
  carro.name = 'Trineo de Papá Noel';
  carro.position.z = -frente;
  carro.rotation.order = 'YXZ';
  k.cuerpo.add(carro);
  const interior = new THREE.Group();
  interior.position.z = frente;
  carro.add(interior);
  const punta = new THREE.Object3D();
  carro.add(punta);
  // el piloto viaja adentro del trineo (así salta y se sacude con él)
  interior.add(k.piloto.grupo);
  const listo = carga.then((gltf) => {
    const m = gltf.scene.clone(true);
    const caja = new THREE.Box3().setFromObject(m), tam = caja.getSize(new THREE.Vector3());
    const escala = largo / tam.x;
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = false;
      // un toque de brillo propio: de noche el rojo del trineo se perdía contra la calle
      if (o.material?.emissive) { o.material = o.material.clone(); o.material.emissive.set('#3a0c08'); o.material.emissiveIntensity = 0.6; }
    });
    m.scale.setScalar(escala);
    m.rotation.y = -Math.PI / 2; // -X del modelo → -Z del kart
    // apoyado en el piso y centrado en el largo
    m.position.set(0, -caja.min.y * escala, -((caja.min.x + caja.max.x) / 2) * escala);
    interior.add(m);
    return true;
  });
  return { carro, interior, punta, listo };
}
