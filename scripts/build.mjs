// Arma la carpeta dist/ que publica Vercel:
//   portal/public          → dist/          (cadalado.com)
//   games/<juego>/public   → dist/<ruta>/   (cadalado.com/<ruta>)
//   shared/public          → dist/comun/    (lo común de los juegos nuevos)
// Para sumar un juego, agregalo a JUEGOS.
import { cp, rm, mkdir } from 'node:fs/promises';
import { basename, extname, sep } from 'node:path';
import { OCULTOS } from '../shared/public/npcs-retirados.js';

// El paquete que se muestra al jurado no distribuye los retratos/modelos retirados.
const concurso = (src) => {
  const ext = extname(src);
  if (OCULTOS.has(basename(src, ext)) && /^(?:\.glb|\.webp|\.png|\.jpe?g)$/i.test(ext)) return false;
  return !src.endsWith(['cadadash', 'public', 'caras.webp'].join(sep));
};

await import('./build-gta.mjs');

export const JUEGOS = [
  { carpeta: 'games/gta', ruta: 'gta' },
  { carpeta: 'games/chessort', ruta: 'ajedrez' },
  { carpeta: 'games/truco', ruta: 'truco' },
  { carpeta: 'games/memes', ruta: 'memes' },
  { carpeta: 'games/haxball', ruta: 'haxball' },
  { carpeta: 'games/pelea', ruta: 'pelea' },
  { carpeta: 'games/futbol', ruta: 'futbol' },
  { carpeta: 'games/basket', ruta: 'basket' },
  { carpeta: 'games/picada', ruta: 'picada' },
  { carpeta: 'games/casino', ruta: 'casino' },
  { carpeta: 'games/carrera', ruta: 'carrera' },
  { carpeta: 'games/royale', ruta: 'royale' },
  { carpeta: 'games/despacho', ruta: 'despacho' },
  { carpeta: 'games/cadadash', ruta: 'cadadash' },
];

await rm('dist', { recursive: true, force: true });
await mkdir('dist');
await cp('portal/public', 'dist', { recursive: true, filter: concurso });
await cp('shared/public', 'dist/comun', { recursive: true, filter: concurso }); // logo, estilos y cliente de salas comunes
for (const j of JUEGOS) {
  await cp(`${j.carpeta}/public`, `dist/${j.ruta}`, { recursive: true, filter: concurso });
}
console.log('dist/ listo:', ['portal', ...JUEGOS.map((j) => j.ruta)].join(', '));
