// API de El basket del club: /api/basket/… (ver shared/salas.js y lib/basket.js)
import { basket } from './lib/basket.js';

export const handle = (request) => basket.handle(request);
