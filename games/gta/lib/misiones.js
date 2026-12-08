// Misiones: el servidor las arranca, guarda el paso de cada jugador y paga; el cliente dibuja los marcadores.
import { NODOS, CALLES, DADORES, TIENDAS, azar } from './mapa.js';

export const MISIONES = {
  delivery: { nombre: 'Pizzas calientes', dador: 'Batata', pago: 1600, tiempo: 80, requiere: 'auto', resumen: 'Llevá tres pizzas antes de que se enfríen.' },
  taxi: { nombre: 'Taxi trucho', dador: 'Milei', pago: 0, requiere: 'taxi', viajes: 4, resumen: 'Subite a un taxi y llevá pasajeros. Cada viaje paga según la distancia.' },
  carrera: { nombre: 'La picada', dador: 'Ferchus', pago: 2400, tiempo: 150, requiere: 'auto', resumen: 'Pasá por todos los controles antes de que se acabe el tiempo.' },
  ajuste: { nombre: 'Ajuste de cuentas', dador: 'Glinsky', pago: 2800, tiempo: 240, resumen: 'Bajá al buchón de la costanera. Tiene custodia.' },
  robado: { nombre: 'Auto de colección', dador: 'Volcho', pago: 2000, tiempo: 240, resumen: 'Robá el auto marcado y dejalo en el taller sin romperlo.' },
  escape: { nombre: 'Que no te agarren', dador: 'Netanyahu', pago: 2200, tiempo: 180, resumen: 'La policía te busca: perdela antes de que se acabe el tiempo.' },
  caos: { nombre: 'Caos en la plaza', dador: 'Mati', pago: 1500, tiempo: 60, meta: 10, resumen: 'Tirá al piso a diez personas en un minuto.' },
  pelea: { nombre: 'Pelea clandestina', dador: 'Olcho', pago: 3000, rondas: 3, resumen: 'Tres rivales en la cancha, a las piñas. Sin armas.' },
};

export const ZONA_PELEA = { x: 80, z: -160 };
export const ZONA_AJUSTE = { x: -60, z: 224 };
export const TALLER = () => TIENDAS.find((t) => t.id === 'taller').puerta;

// Recorrido de la picada: por las avenidas, esquina por esquina.
export const CARRERA = [[40, -40], [40, -120], [120, -120], [120, 40], [200, 40], [200, 200], [40, 200], [-40, 200], [-120, 120], [-200, 120], [-200, -40], [-120, -120], [-40, -120], [-40, 40], [40, 40]].map(([x, z]) => ({ x, z }));

const lejos = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function puntosDelivery(semilla, desde) {
  const r = azar(semilla), out = [];
  let prev = desde;
  for (let k = 0; k < 3; k++) {
    const candidatos = NODOS.filter((n) => {
      const distancia = lejos(n, prev);
      return distancia > 90 && distancia < 230 && !out.some((o) => lejos(o, n) < 60);
    });
    const origen = candidatos.length ? candidatos : NODOS.filter((n) => n !== prev && !out.some((o) => lejos(o, n) < 40));
    const n = origen[Math.floor(r() * origen.length)];
    out.push({ x: n.x, z: n.z });
    prev = n;
  }
  return out;
}
export function puntoTaxi(semilla, desde, min = 80, max = 260) {
  const r = azar(semilla);
  for (let i = 0; i < 300; i++) {
    const n = NODOS[Math.floor(r() * NODOS.length)];
    const d = lejos(n, desde);
    if (d > min && d < max) return { x: n.x, z: n.z };
  }
  return { x: NODOS[0].x, z: NODOS[0].z };
}
export const dador = (id) => DADORES.find((d) => d.id === id);
export { CALLES };
