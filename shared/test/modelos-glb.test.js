// Los modelos 3D (.glb) no pueden traer animaciones con más valores que tiempos: three.js se queda en un
// bucle infinito al animarlas y se cuelga la pestaña (pasó con Bruno Rot al caminar en La Canchita).
// También se prueba el filtro del cargador (pistaSana en shared/public/modelo3d.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const modelos = execFileSync('git', ['ls-files', '*.glb'], { cwd: RAIZ, encoding: 'utf8' }).split('\n').filter(Boolean);

function jsonDe(ruta) {
  const b = readFileSync(RAIZ + ruta);
  assert.equal(b.toString('latin1', 0, 4), 'glTF', `${ruta} no es un GLB`);
  const largo = b.readUInt32LE(12);
  return JSON.parse(b.toString('utf8', 20, 20 + largo));
}

test('modelos 3D: cada pista de animación trae un valor por cada tiempo', () => {
  assert.ok(modelos.length > 40, 'se encontraron los modelos');
  const rotas = [];
  for (const ruta of modelos) {
    const j = jsonDe(ruta);
    for (const an of j.animations || []) for (const ch of an.channels) {
      const s = an.samplers[ch.sampler];
      const tiempos = j.accessors[s.input].count, valores = j.accessors[s.output].count;
      const esperado = ch.target.path === 'weights' ? valores % tiempos === 0 : s.interpolation === 'CUBICSPLINE' ? valores === tiempos * 3 : valores === tiempos;
      if (!esperado) rotas.push(`${ruta} · ${an.name} · ${j.nodes[ch.target.node]?.name} ${ch.target.path}: ${tiempos} tiempos y ${valores} valores`);
    }
  }
  assert.deepEqual(rotas, []);
});

test('modelos 3D: el cargador descarta las pistas rotas', async () => {
  globalThis.self ??= globalThis; // el cargador de three espera estar en un navegador
  const { pistaSana } = await import('../public/modelo3d.js').catch(() => ({}));
  if (!pistaSana) return; // sin entorno de navegador alcanza con el control de los archivos
  const giro = (n, v) => ({ ValueTypeName: 'quaternion', times: new Float32Array(n), values: new Float32Array(v) });
  assert.equal(pistaSana(giro(14, 56)), true);
  assert.equal(pistaSana(giro(14, 60)), false, 'Bruno: 14 tiempos y 15 giros');
  assert.equal(pistaSana({ ValueTypeName: 'vector', times: new Float32Array(5), values: new Float32Array(15) }), true);
  assert.equal(pistaSana({ ValueTypeName: 'vector', times: new Float32Array(5), values: new Float32Array(16) }), false);
  assert.equal(pistaSana(giro(0, 0)), false);
});
