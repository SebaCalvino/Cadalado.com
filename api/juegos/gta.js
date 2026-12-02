// Función de Vercel del juego "gta" (Ciudad Cadalado). Todo el código está en games/gta/.
import { handle } from '../../games/gta/api.js';

export function GET(request) {
  return handle(request);
}

export function POST(request) {
  return handle(request);
}
