// Una pila de fichas dibujada: más columnas y más altas según el pack (como las pilas de monedas de las tiendas).
export function pila(nivel) {
  const cols = [[1, 6], [3, 9], [5, 12], [7, 14]][nivel];
  const [n, alto] = cols;
  const w = 220, h = 150, r = 19, paso = 7;
  const xs = Array.from({ length: n }, (_, i) => w / 2 + (i - (n - 1) / 2) * (n > 5 ? 26 : 34));
  // las del medio más altas, las del costado más bajas y un poco más adelante
  const orden = xs.map((x, i) => ({ x, d: Math.abs(i - (n - 1) / 2) })).sort((a, b) => a.d - b.d); // las de adelante (costados) al final
  let svg = '';
  for (const { x, d } of orden) {
    const cuantas = Math.max(1, Math.round(alto - d * 2.2));
    const base = h - 16 + d * 5;
    for (let k = 0; k < cuantas; k++) {
      const y = base - k * paso;
      svg += `<g transform="translate(${x.toFixed(1)} ${y})"><ellipse rx="${r}" ry="7" cy="3.5" fill="#8a5a08"/><rect x="${-r}" y="-.5" width="${r * 2}" height="4" fill="#b37a12"/><ellipse rx="${r}" ry="7" fill="url(#fi-cara)"/><ellipse rx="${r - 6}" ry="4.2" fill="none" stroke="#8a5a08" stroke-width="1.4" stroke-dasharray="3 2.4"/></g>`;
    }
  }
  // algunas fichas sueltas tiradas adelante en los packs grandes
  const sueltas = [[], [[38, 140]], [[30, 142], [190, 138]], [[22, 140], [60, 146], [168, 144], [204, 136]]][nivel];
  for (const [x, y] of sueltas) svg += `<g transform="translate(${x} ${y}) rotate(-14)"><ellipse rx="${r}" ry="7" cy="3" fill="#8a5a08"/><ellipse rx="${r}" ry="7" fill="url(#fi-cara)"/></g>`;
  return `<svg class="fi-pila" viewBox="0 0 ${w} ${h + 6}" aria-hidden="true"><defs><linearGradient id="fi-cara" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#f6c443"/><stop offset="1" stop-color="#d1931c"/></linearGradient></defs>${svg}</svg>`;
}
