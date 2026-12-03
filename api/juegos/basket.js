// Función de Vercel del juego "basket" (El basket del club). Todo el código está en games/basket/.
import { handle } from '../../games/basket/api.js';

export function GET(request) {
  return handle(request);
}

export function POST(request) {
  return handle(request);
}
