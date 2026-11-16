// Función de Vercel del juego "picada" (La Picada). Todo el código está en games/picada/.
import { handle } from '../../games/picada/api.js';

export function GET(request) {
  return handle(request);
}

export function POST(request) {
  return handle(request);
}
