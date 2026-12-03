// Calidad gráfica: presets y ajustes sueltos. Se aplican en vivo (salvo el antialias, que pide recargar).
// Por defecto arranca en un nivel que no ahoga a la compu: "bajo" si la placa es débil o por software,
// "medio" en el resto. Nunca arranca en alto ni en ultra; si los cuadros caen, baja solo.
export const PRESETS = {
  bajo: { res: .62, sombras: 0, distancia: 120, peatones: 12, transito: 5, deco: .45, aa: false, cielo: 0, luces: 0, particulas: .5 },
  medio: { res: .8, sombras: 0, distancia: 170, peatones: 20, transito: 9, deco: .8, aa: false, cielo: 1, luces: 1, particulas: .8 },
  alto: { res: 1, sombras: 1, distancia: 230, peatones: 28, transito: 14, deco: 1, aa: true, cielo: 1, luces: 1, particulas: 1 },
  ultra: { res: 1.25, sombras: 2, distancia: 320, peatones: 40, transito: 20, deco: 1, aa: true, cielo: 1, luces: 2, particulas: 1 },
};
export const NOMBRES = { bajo: 'Bajo', medio: 'Medio', alto: 'Alto', ultra: 'Ultra', propio: 'Personalizado' };
const CLAVE = 'gta3-graficos';

export function placaDebil() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const nombre = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render|mali-4|adreno \(tm\) 3|intel\(r\) hd graphics( [2-5]\d{2,3})?$|gma/i.test(nombre)) return true;
  } catch { return true; }
  return (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 8) <= 2;
}

export function cargarGraficos() {
  let guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(CLAVE)); } catch {}
  if (guardado?.preset && (PRESETS[guardado.preset] || guardado.preset === 'propio')) {
    return { preset: guardado.preset, auto: guardado.auto !== false, ...PRESETS[guardado.preset === 'propio' ? 'medio' : guardado.preset], ...(guardado.valores || {}), ciclo: guardado.ciclo !== false, fps: !!guardado.fps };
  }
  const preset = placaDebil() ? 'bajo' : 'medio';
  return { preset, auto: true, ...PRESETS[preset], ciclo: true, fps: false };
}
export function guardarGraficos(g) {
  try {
    const valores = {};
    for (const k of Object.keys(PRESETS.medio)) valores[k] = g[k];
    localStorage.setItem(CLAVE, JSON.stringify({ preset: g.preset, auto: g.auto, valores: g.preset === 'propio' ? valores : null, ciclo: g.ciclo, fps: g.fps }));
  } catch {}
}
// Un nivel más abajo (lo usa la baja automática cuando el juego va lento)
export function bajarUno(g) {
  if (g.res > .55) { g.res = Math.round((g.res - .1) * 100) / 100; return 'res'; }
  const orden = ['ultra', 'alto', 'medio', 'bajo'], i = orden.indexOf(g.preset);
  if (i >= 0 && i < orden.length - 1) { Object.assign(g, PRESETS[orden[i + 1]], { preset: orden[i + 1] }); return 'preset'; }
  if (g.sombras) { g.sombras = 0; return 'sombras'; }
  if (g.distancia > 100) { g.distancia -= 20; return 'distancia'; }
  return null;
}
