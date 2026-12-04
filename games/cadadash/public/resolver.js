// Busca una forma de pasar un nivel (para los tests: que todos los niveles se puedan ganar y que cada moneda se
// pueda agarrar). Prueba apretar o soltar cada dos pasos y se queda con los estados distintos (altura, velocidad,
// modo, gravedad…), así que no explota aunque el nivel sea largo.
import { nuevoJugador, copiar, paso } from './motor.js';

const clave = (p, mantiene) => [p.modo, p.grav, p.vel, Math.round(p.y), Math.round(p.vy / 15), mantiene, p.enPiso, p.empuje > 0, p.buffer > 0, p.usados.size].join();

// objetivo(p) dice cuándo se logró (por defecto, ganar el nivel). Devuelve { logrado, x, camino }.
export function buscar(nivel, { objetivo = (p) => p.gano, cadaN = 2, maxEstados = 600, maxPasos = 240 * 240 } = {}) {
  let estados = [{ p: nuevoJugador(nivel), antes: false, camino: null }], mejor = 0;
  for (let t = 0; t < maxPasos && estados.length; t += cadaN) {
    const vistos = new Map();
    for (const e of estados) for (const mantiene of [false, true]) {
      const p = copiar(e.p);
      for (let k = 0; k < cadaN; k++) paso(p, nivel, mantiene, mantiene && !e.antes && k === 0);
      if (p.muerto) continue;
      const camino = { t, mantiene, atras: e.camino };
      if (objetivo(p)) return { logrado: true, x: p.x, camino: desarmar(camino, cadaN) };
      if (p.gano) continue;
      mejor = Math.max(mejor, p.x);
      const k = clave(p, mantiene);
      if (!vistos.has(k)) vistos.set(k, { p, antes: mantiene, camino });
    }
    estados = [...vistos.values()];
    if (estados.length > maxEstados) {
      // nos quedamos con una muestra pareja de alturas para no perder caminos
      estados.sort((a, b) => a.p.y - b.p.y);
      const k = estados.length / maxEstados;
      estados = Array.from({ length: maxEstados }, (_, i) => estados[Math.floor(i * k)]);
    }
  }
  return { logrado: false, x: mejor, columna: Math.floor(mejor / 30) };
}

// el camino queda como un Set de los pasos en los que está apretado
function desarmar(camino, cadaN) {
  const apretado = new Set();
  for (let c = camino; c; c = c.atras) if (c.mantiene) for (let k = 0; k < cadaN; k++) apretado.add(c.t + k);
  return apretado;
}

export const hastaDonde = (nivel, op) => { const r = buscar(nivel, op); return { gano: r.logrado, x: r.x, columna: r.columna }; };
