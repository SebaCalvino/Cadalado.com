// API de La Carrera de Elidiprimio: /api/picada/… (ver shared/salas.js y lib/picada.js)
import { picada } from './lib/picada.js';

export const handle = (request) => picada.handle(request);
