// Posiciones en tiempo real entre jugadores de Fall Pibes. Usa la red común de los juegos (/comun/red.js):
// 1) directo navegador a navegador (WebRTC), unas 15 veces por segundo;
// 2) si dos navegadores no se pueden conectar directo, plan B por el servidor: por el WebSocket de la sala
//    (también ~15 por segundo) o, si no hay, por HTTP unas 3 veces por segundo.
// Antes la carrera tenía una copia vieja de esta red: sin WebRTC se rompía la sala, el plan B iba a 4 por
// segundo (los demás se veían a los saltos) y un pedido colgado lo dejaba trabado para siempre.
import { Red as RedComun } from '/comun/red.js';

export const codificar = (e, t) => `${e.x.toFixed(2)},${e.y.toFixed(2)},${e.z.toFixed(2)},${e.ry.toFixed(2)},${e.a},${t.toFixed(3)}`;
export function decodificar(s) {
  const [x, y, z, ry, a, t] = String(s).split(',');
  return { x: +x, y: +y, z: +z, ry: +ry, a, t: +t };
}

export class Red extends RedComun {
  constructor({ sala, code, miId, alRecibir, alMensaje }) {
    super({
      sala, code, miId, alMensaje,
      alRecibir: (id, s) => {
        const e = decodificar(s);
        if (Number.isFinite(e.x) && Number.isFinite(e.z)) alRecibir(id, e);
      },
      ruta: '/api/carrera', accionPlanB: 'golpe', cadaHttp: 300, cadaVivo: 66,
    });
  }

  // Manda mi estado a todos (directo o, a quien no tenga conexión directa, por el servidor).
  enviar(estado, t) {
    super.enviar(codificar(estado, t));
  }

  // Piña a otro jugador: directo si hay conexión (se manda dos veces por si se pierde una),
  // si no, por el servidor (que se la pasa solo a esa persona).
  golpe(id, dx, dz) {
    const p = this.pares.get(id);
    const msg = JSON.stringify({ k: 'golpe', dx: +dx.toFixed(2), dz: +dz.toFixed(2), n: Math.random() });
    if (p?.ok && p.dc?.readyState === 'open') {
      try {
        p.dc.send(msg);
        setTimeout(() => p.dc?.readyState === 'open' && p.dc.send(msg), 60);
        return;
      } catch {}
    }
    this.sala.enviar({ t: 'golpe', para: id, dx, dz });
  }
}
