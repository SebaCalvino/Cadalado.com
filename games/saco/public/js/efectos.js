// El robo del saco: partículas (chispas doradas, nieve, astillas de hielo, carbón, humo violeta, fuegos
// artificiales y la estela del vuelo de los renos). Una sola malla de puntos con un shader chico: cada
// partícula tiene color, tamaño y vida propios.
import * as THREE from '/comun/vendor/three.module.min.js';
import { texBrillo } from './mundo.js';

const MAX = 2400;

export function crearEfectos(escena) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), tam = new Float32Array(MAX), alfa = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3), vida = new Float32Array(MAX), dura = new Float32Array(MAX), grav = new Float32Array(MAX), tam0 = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('tam', new THREE.BufferAttribute(tam, 1));
  geo.setAttribute('alfa', new THREE.BufferAttribute(alfa, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { mapa: { value: texBrillo() }, escala: { value: 600 } },
    vertexShader: `attribute float tam; attribute float alfa; attribute vec3 color; varying vec3 vC; varying float vA; uniform float escala;
      void main(){ vC = color; vA = alfa; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = tam * escala / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D mapa; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(mapa, gl_PointCoord); gl_FragColor = vec4(vC * t.a * vA, t.a * vA); }`,
  });
  const puntos = new THREE.Points(geo, mat);
  puntos.frustumCulled = false;
  escena.scene.add(puntos);
  let proxima = 0;
  const c = new THREE.Color();

  function una(x, y, z, vx, vy, vz, color, t, d, g = 9) {
    const i = proxima;
    proxima = (proxima + 1) % MAX;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    c.set(color);
    col.set([c.r, c.g, c.b], i * 3);
    tam0[i] = t;
    tam[i] = t;
    vida[i] = d;
    dura[i] = d;
    grav[i] = g;
    alfa[i] = 1;
  }
  const al = () => Math.random() * 2 - 1;

  return {
    // explosión de chispas: n partículas en todas direcciones
    estallido(x, y, z, { n = 30, colores = ['#ffe07a'], fuerza = 7, tam = 0.6, dura = 0.9, grav = 9, arriba = 3 } = {}) {
      for (let k = 0; k < n; k++) una(x, y, z, al() * fuerza, Math.random() * fuerza + arriba, al() * fuerza, colores[k % colores.length], tam * (0.6 + Math.random() * 0.8), dura * (0.6 + Math.random() * 0.6), grav);
    },
    regalo(x, z) { this.estallido(x, 1, z, { n: 26, colores: ['#ffe07a', '#ffffff', '#ff6b5e'], fuerza: 5, tam: 0.55 }); },
    estrella(x, z) { this.estallido(x, 1.4, z, { n: 12, colores: ['#ffd84a', '#fff4b0'], fuerza: 3.5, tam: 0.45, dura: 0.6 }); },
    nieve(x, z, n = 40) { this.estallido(x, 0.6, z, { n, colores: ['#ffffff', '#d8f0ff'], fuerza: 6, tam: 0.8, dura: 1.1, grav: 7 }); },
    hielo(x, z) { this.estallido(x, 0.4, z, { n: 50, colores: ['#bff0ff', '#ffffff', '#6ec8ff'], fuerza: 9, tam: 0.7, dura: 1, grav: 14, arriba: 6 }); },
    carbon(x, z) { this.estallido(x, 0.8, z, { n: 30, colores: ['#3a3a3a', '#ff7a2a', '#1a1a1a'], fuerza: 6, tam: 0.7, dura: 0.9 }); },
    trampa(x, z) { this.estallido(x, 1, z, { n: 60, colores: ['#b04aff', '#ff4fd8', '#ffffff'], fuerza: 8, tam: 0.9, dura: 1.2, grav: 3 }); },
    // un golpe al trineo: regalos (papel y moño) que saltan para todos lados, un anillo de nieve al ras
    // del piso y lo propio de cada golpe (chispas violetas de la trampa, humo del carbón, astillas de hielo)
    choque(x, y, z, motivo) {
      this.estallido(x, y + 0.4, z, { n: 26, colores: ['#e8474f', '#2fa860', '#ffd36e', '#ffffff'], fuerza: 6.5, tam: 0.95, dura: 1.1, grav: 13, arriba: 7 });
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2, f = 7 + Math.random() * 3;
        una(x + Math.cos(a) * 0.8, 0.25, z + Math.sin(a) * 0.8, Math.cos(a) * f, 0.8 + Math.random(), Math.sin(a) * f, k % 3 ? '#ffffff' : '#cfeaff', 0.9, 0.7 + Math.random() * 0.3, 3);
      }
      if (motivo === 'trampa') {
        this.estallido(x, y + 0.6, z, { n: 70, colores: ['#c04aff', '#ff4fd8', '#ffffff', '#7a5cff'], fuerza: 9, tam: 0.65, dura: 0.9, grav: 2, arriba: 2 });
      } else if (motivo === 'carbon') {
        this.estallido(x, y + 0.3, z, { n: 40, colores: ['#2a2a2a', '#444444', '#ff7a2a'], fuerza: 4, tam: 1.3, dura: 1.3, grav: -1.5, arriba: 1 });
      } else {
        this.estallido(x, y + 0.2, z, { n: 44, colores: ['#bff0ff', '#ffffff', '#6ec8ff'], fuerza: 8, tam: 0.6, dura: 0.9, grav: 16, arriba: 5 });
      }
    },
    fuegos(x, y, z) {
      const colores = [['#ff4d5e', '#ffd36e'], ['#6ec8ff', '#ffffff'], ['#8affc8', '#ffe07a'], ['#c070ff', '#ffb0f0']][Math.floor(Math.random() * 4)];
      for (let k = 0; k < 70; k++) {
        const a = Math.random() * Math.PI * 2, b = Math.acos(al()), f = 11 + Math.random() * 3;
        una(x, y, z, Math.sin(b) * Math.cos(a) * f, Math.cos(b) * f, Math.sin(b) * Math.sin(a) * f, colores[k % 2], 1.1, 1.5 + Math.random() * 0.5, 4);
      }
    },
    // la estela de polvo de estrellas del vuelo (se llama cada cuadro)
    estela(x, y, z) {
      for (let k = 0; k < 3; k++) una(x + al() * 0.8, y + al() * 0.4, z + al() * 0.8, al() * 1.2, al() * 1.2, al() * 1.2, ['#ffe07a', '#ffffff', '#ffb84a'][k], 0.55, 0.7, -0.5);
    },
    // la estela de una roca de hielo que vuela (se llama cada cuadro)
    estelaRoca(x, y, z) {
      for (let k = 0; k < 2; k++) una(x + al() * 0.5, y + al() * 0.5, z + al() * 0.5, al() * 0.6, al() * 0.6, al() * 0.6, k ? '#bff0ff' : '#ffffff', 0.9, 0.5, 0);
    },
    bola(x, y, z) { una(x, y, z, al() * 0.5, al() * 0.5, al() * 0.5, '#e8f8ff', 0.35, 0.3, 0); },
    animar(dt) {
      for (let i = 0; i < MAX; i++) {
        if (vida[i] <= 0) { if (alfa[i] !== 0) { alfa[i] = 0; } continue; }
        vida[i] -= dt;
        const j = i * 3;
        vel[j + 1] -= grav[i] * dt;
        vel[j] *= 1 - dt * 0.8; vel[j + 2] *= 1 - dt * 0.8;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        if (pos[j + 1] < 0.05 && grav[i] > 0) { pos[j + 1] = 0.05; vel[j + 1] *= -0.3; }
        const u = vida[i] / dura[i];
        alfa[i] = Math.min(1, u * 2);
        tam[i] = tam0[i] * (0.5 + u * 0.5);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.alfa.needsUpdate = true;
      geo.attributes.tam.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      mat.uniforms.escala.value = escena.renderer.domElement.height * 0.9;
    },
    limpiar() { vida.fill(0); },
  };
}

// Sacudida de cámara: se suma a la posición de la cámara después de seguir al trineo.
export function crearSacudida() {
  let fuerza = 0;
  return {
    golpe(f) { fuerza = Math.max(fuerza, f); },
    aplicar(camara, dt) {
      if (fuerza <= 0.001) return;
      camara.position.x += (Math.random() * 2 - 1) * fuerza;
      camara.position.y += (Math.random() * 2 - 1) * fuerza;
      camara.position.z += (Math.random() * 2 - 1) * fuerza;
      fuerza *= Math.pow(0.02, dt);
    },
  };
}
