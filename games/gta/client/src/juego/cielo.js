// Cielo, sol, luna, estrellas, nubes y niebla. La hora sale del reloj del servidor: todos ven el mismo
// atardecer. Una hora del juego dura un minuto real (el día entero, 24 minutos).
import * as T from 'three';

const COLORES = [
  // hora, cenit, horizonte, luz del sol, intensidad del sol, ambiente
  [0, '#0b1026', '#1b2440', '#8fa6ff', .15, .35],
  [5, '#1d2147', '#5a4b6e', '#ffb48a', .3, .45],
  [6.5, '#5b8ccf', '#f6b27a', '#ffcf9e', 1.1, .9],
  [9, '#4c9be6', '#bfe3f7', '#fff3df', 2.2, 1.35],
  [15, '#3d8fe0', '#b8def5', '#fff6e6', 2.3, 1.4],
  [18.3, '#5b6fbf', '#ff9a5c', '#ffb070', 1.3, 1],
  [19.6, '#2b2f63', '#d0606a', '#ff8a6a', .5, .6],
  [21, '#0e1330', '#26294a', '#8fa6ff', .18, .38],
  [24, '#0b1026', '#1b2440', '#8fa6ff', .15, .35],
];
const mezclar = (h) => {
  let i = 0; while (COLORES[i + 1][0] < h) i++;
  const a = COLORES[i], b = COLORES[i + 1], k = (h - a[0]) / (b[0] - a[0]);
  const c = (j) => new T.Color(a[j]).lerp(new T.Color(b[j]), k);
  return { cenit: c(1), horizonte: c(2), sol: c(3), intensidad: a[4] + (b[4] - a[4]) * k, ambiente: a[5] + (b[5] - a[5]) * k };
};
// Un día entero dura 30 minutos reales: 24 de día (6 a 20 h) y 6 de noche (20 a 6 h), así casi siempre hay luz.
const DIA = 24 * 60000, NOCHE = 6 * 60000;
export const horaDe = (t, ciclo = true) => {
  if (!ciclo) return 16.5;
  const k = t % (DIA + NOCHE);
  return k < DIA ? 6 + k / DIA * 14 : (20 + (k - DIA) / NOCHE * 10) % 24;
};

export function crearCielo(escena, graficos, uniformes) {
  const geo = new T.SphereGeometry(900, 24, 12);
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uCenit: { value: new T.Color() }, uHorizonte: { value: new T.Color() }, uSol: { value: new T.Vector3(0, 1, 0) }, uNoche: uniformes.noche, uT: uniformes.tiempo },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uCenit, uHorizonte, uSol; uniform float uNoche, uT; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        float y = max(vD.y, 0.);
        vec3 c = mix(uHorizonte, uCenit, pow(y, .55));
        float s = max(dot(vD, normalize(uSol)), 0.);
        c += vec3(1.,.85,.6) * pow(s, 600.) * 4. * (1.-uNoche*.8) + vec3(1.,.7,.45) * pow(s, 8.) * .25;
        vec3 q = floor(vD * 260.);
        float e = step(.9965, h(q)) * uNoche * smoothstep(.05,.3,y) * (.6+.4*sin(uT*2.+h(q)*30.));
        c += vec3(e);
        if (vD.y < 0.) c = mix(uHorizonte, uHorizonte*.6, min(1., -vD.y*4.));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const cielo = new T.Mesh(geo, mat); cielo.frustumCulled = false; cielo.renderOrder = -1; escena.add(cielo);

  const hemi = new T.HemisphereLight('#dceaff', '#7c6f62', 1.3); escena.add(hemi);
  const sol = new T.DirectionalLight('#fff0dc', 2.2); escena.add(sol); escena.add(sol.target);
  escena.fog = new T.Fog('#bfe3f7', 60, graficos.distancia);
  // nubes: planos con textura blanda, muy lejos (solo en medio para arriba)
  const nubes = new T.Group();
  {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 9; i++) { const x = 30 + Math.random() * 68, y = 50 + Math.random() * 28, r = 18 + Math.random() * 22, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const tex = new T.CanvasTexture(c), nm = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: .85 });
    for (let i = 0; i < 18; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(160, 60), nm), a = i / 18 * Math.PI * 2 + Math.random() * .3, r = 520 + Math.random() * 200;
      m.position.set(Math.cos(a) * r, 120 + Math.random() * 90, Math.sin(a) * r); m.lookAt(0, m.position.y * .6, 0); nubes.add(m);
    }
    nubes.userData.mat = nm;
  }
  escena.add(nubes);
  const ajustarSombras = (g) => {
    sol.castShadow = g.sombras > 0;
    const lado = g.sombras > 1 ? 70 : 45, res = g.sombras > 1 ? 2048 : 1024;
    sol.shadow.camera.left = sol.shadow.camera.bottom = -lado; sol.shadow.camera.right = sol.shadow.camera.top = lado;
    sol.shadow.camera.near = 1; sol.shadow.camera.far = 400; sol.shadow.bias = -.0006; sol.shadow.normalBias = .04;
    if (sol.shadow.mapSize.x !== res) { sol.shadow.mapSize.set(res, res); sol.shadow.map?.dispose(); sol.shadow.map = null; }
    sol.shadow.camera.updateProjectionMatrix();
    nubes.visible = g.cielo > 0;
  };
  ajustarSombras(graficos);
  const dir = new T.Vector3();
  return {
    sol, hemi, ajustar: ajustarSombras,
    actualizar(t, centro, g) {
      const h = horaDe(t, g.ciclo), c = mezclar(h);
      // el sol recorre de este a oeste; de noche "el sol" es la luna (azulada y floja)
      const dia = h > 6 && h < 19.6, ang = dia ? (h - 6) / 13.6 * Math.PI : ((h + 24 - 19.6) % 24) / 10.4 * Math.PI;
      dir.set(Math.cos(ang) * .8, Math.max(.15, Math.sin(ang)), .45).normalize();
      mat.uniforms.uCenit.value.copy(c.cenit); mat.uniforms.uHorizonte.value.copy(c.horizonte);
      mat.uniforms.uSol.value.copy(dia ? dir : dir.clone().negate().setY(-.3));
      sol.color.copy(c.sol); sol.intensity = c.intensidad; hemi.intensity = c.ambiente;
      hemi.color.copy(c.cenit).lerp(new T.Color('#ffffff'), .55);
      sol.position.copy(centro).addScaledVector(dir, 150); sol.target.position.copy(centro);
      escena.fog.color.copy(c.horizonte).lerp(c.cenit, .25);
      escena.fog.far = g.distancia; escena.fog.near = g.distancia * .35;
      const noche = h >= 19.6 || h < 5 ? 1 : h < 6.5 ? 1 - (h - 5) / 1.5 : h > 18.3 ? (h - 18.3) / 1.3 : 0;
      uniformes.noche.value = noche; uniformes.colorCielo.value.copy(c.horizonte);
      nubes.userData.mat.opacity = .85 - noche * .6; nubes.userData.mat.color.copy(c.horizonte).lerp(new T.Color('#ffffff'), .6 - noche * .4);
      nubes.position.set(centro.x, 0, centro.z); nubes.rotation.y = t / 400000;
      cielo.position.copy(centro);
      return { hora: h, noche };
    },
  };
}
