// El fondo del menú: un tramo corto que el cubo se juega solo.
import { B, TAM, armarNivel, objetosCerca } from './motor.js';

const DEMO_PARTES = [
  '.'.repeat(24) + '^' + '.'.repeat(12) + '^^' + '.'.repeat(14) + '^' + '.'.repeat(9) + '^' + '.'.repeat(16),
  `
.......##.......................
.....####.........^^............`,
  '.'.repeat(14) + '^^^' + '.'.repeat(14) + '^' + '.'.repeat(30),
];
export const nivelDemo = (paleta) => armarNivel({ id: 'demo', nombre: 'demo', sinMeta: true, paleta, partes: [...DEMO_PARTES, ...DEMO_PARTES, ...DEMO_PARTES] });
// la demo salta sola: aprieta cuando tiene un pincho o un bloque justo adelante
export function demoDecide(nivel, p) {
  for (const o of objetosCerca(nivel, p.x)) {
    if (o.tipo !== 'pincho' && o.tipo !== 'bloque') continue;
    const dist = o.x - (p.x + TAM);
    if (o.tipo === 'pincho' && dist > -8 && dist < 8 && o.y <= p.y + 2) return true;
    if (o.tipo === 'bloque' && o.y + o.h > p.y + 1 && o.y <= p.y + B && dist > -2 && dist < 8) return true;
  }
  return false;
}
