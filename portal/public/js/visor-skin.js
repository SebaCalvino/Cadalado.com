// Visor 3D de una skin (como el de la tienda): el personaje entero, se gira arrastrando y va pasando por
// algunas animaciones solo. Devuelve { destruir } para soltar todo cuando se cierra.
import { POR_ID } from '/comun/npcs.js';

export async function visorSkin(cont, id, { anims = ['quieto', 'baila', 'festeja', 'saluda'], cada = 4.5, zoom = 1.15 } = {}) {
  const THREE = await import('/comun/vendor/three.module.min.js');
  const { crearPersona } = await import('/comun/persona3d.js');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const escena = new THREE.Scene();
  escena.add(new THREE.HemisphereLight('#fff6e8', '#4a5560', 2));
  const luz = new THREE.DirectionalLight('#fff0d8', 3); luz.position.set(-2, 3, 4); escena.add(luz);
  const borde = new THREE.DirectionalLight('#9fffd0', 2.4); borde.position.set(3, 2.5, -3); escena.add(borde);
  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const lienzo = renderer.domElement;
  lienzo.className = 'visor-skin';
  cont.append(lienzo);
  let muerto = false, raf = 0, ultimo = 0, yaw = Math.PI, girando = 0, arrastre = null, t = 0, k = 0;
  const persona = crearPersona(THREE, { ...POR_ID[id]?.look, travesuras: {} }, { sombras: false });
  await persona.listo;
  if (muerto) { persona.dispose?.(); return { destruir() {} }; }
  persona.animar('quieto', 0);
  escena.add(persona.grupo);
  const caja = new THREE.Box3().setFromObject(persona.grupo), tam = caja.getSize(new THREE.Vector3());
  const centro = new THREE.Vector3(0, caja.min.y + tam.y * 0.5, 0);
  const dist = (tam.y * zoom) / 2 / Math.tan((15 * Math.PI) / 180);
  const encuadrar = () => {
    const w = cont.clientWidth || 300, h = cont.clientHeight || 400;
    renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
  };
  encuadrar();
  const ro = new ResizeObserver(encuadrar); ro.observe(cont);
  const cuadro = (ahora) => {
    if (muerto) return;
    raf = requestAnimationFrame(cuadro);
    const dt = Math.min(0.05, (ahora - (ultimo || ahora)) / 1000); ultimo = ahora;
    t += dt;
    if (t > cada) { t = 0; k = (k + 1) % anims.length; }
    if (!arrastre) { girando *= 0.94; yaw += girando * dt; }
    persona.grupo.rotation.y = yaw;
    persona.animar('g-' + anims[k], dt);
    camara.position.set(centro.x, centro.y + dist * 0.08, centro.z + dist);
    camara.lookAt(centro);
    renderer.render(escena, camara);
  };
  raf = requestAnimationFrame(cuadro);
  // girar arrastrando (con un poco de inercia al soltar)
  const abajo = (e) => { arrastre = { x: e.clientX, t: performance.now() }; lienzo.setPointerCapture?.(e.pointerId); e.stopPropagation(); };
  const mueve = (e) => {
    if (!arrastre) return;
    const dx = e.clientX - arrastre.x, dtm = Math.max(1, performance.now() - arrastre.t);
    yaw += dx * 0.012; girando = (dx * 0.012 * 1000) / dtm;
    arrastre = { x: e.clientX, t: performance.now() };
  };
  const arriba = () => (arrastre = null);
  lienzo.addEventListener('pointerdown', abajo);
  lienzo.addEventListener('pointermove', mueve);
  lienzo.addEventListener('pointerup', arriba);
  lienzo.addEventListener('pointercancel', arriba);
  return {
    destruir() {
      muerto = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      escena.remove(persona.grupo); persona.dispose?.();
      renderer.dispose(); renderer.forceContextLoss?.();
      lienzo.remove();
    },
  };
}
