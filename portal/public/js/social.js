// Lo social (amigos, notificaciones, lobbys y el menú de cada persona) en cualquier página del portal.
import { yo } from './comun.js';
import { montarGrupo } from './grupo.js';

export async function montarSocial(opciones = {}) {
  const usuario = await yo().catch(() => null);
  return montarGrupo({ usuario, ...opciones });
}
