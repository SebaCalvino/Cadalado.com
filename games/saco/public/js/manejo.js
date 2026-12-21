// Reglas del trineo. El kart compartido por La Picada sí puede dar marcha atrás.
import { cualAtajo } from './ruta.js';
import { sGranGigante } from './peligros.js';

export function capturaHabilitada(rec, s, regalos, dif) {
  return regalos >= dif.min && rec.equivalente(s) >= sGranGigante(rec) - 50;
}

const angulo = a => Math.atan2(Math.sin(a), Math.cos(a));
export function conducir(k, entrada, rec, dif, { paso, DT, VMAX }) {
  const s = k.s;
  const rumbo = rec.punto(s).rumbo;
  const desvio = angulo(k.h - rumbo);
  // El tiro se alinea con la calle cuando se suelta el volante. Al rozar una
  // pared lo guía hacia adentro, así se puede salir sin tener que retroceder.
  const borde = Math.max(0, Math.abs(k.d) - k.w0 + .45);
  const retorno = -Math.sign(k.d) * Math.min(.5, borde * .38);
  k.h += (retorno - desvio) * Math.min(1, DT * (borde > 0 ? 6 : entrada.giro ? .85 : 2.8));
  k.potencia = dif.crucero / VMAX;
  const eventos = paso(k, { ...entrada, acel: entrada.acel && !entrada.freno, freno: entrada.freno && k.v > 0, giro: (entrada.giro || 0) * .82 }, rec);
  k.v = Math.min(36, Math.max(0, k.v));
  // Cada ramal tiene su propia escala. Nunca comparar s entre dos ramales.
  if ((cualAtajo(s) === cualAtajo(k.s) && k.s <= s) || (cualAtajo(k.s) < 0 && k.s >= rec.sMeta)) {
    k.s = k.s >= rec.sMeta && cualAtajo(k.s) < 0 ? rec.sMeta : s;
    const p = rec.punto(k.s, k.d);
    k.x = p.x; k.z = p.z;
    if (k.s === rec.sMeta) k.v = 0;
  }
  const h = rec.punto(k.s).rumbo;
  k.h = h + Math.max(-.93, Math.min(.93, angulo(k.h - h)));
  return eventos;
}

// Apunta una vez a la posición lateral del trineo, nunca corrige hacia el jugador.
// La distancia longitudinal se interpola en la ruta para que no atraviese esquinas.
export function ataqueGalleta(est, rec, dt) {
  const { k, L } = est;
  const ventaja = L.s - k.s;
  if (!est.galleta) {
    est.esperaGalleta -= dt;
    if (est.esperaGalleta > 0 || cualAtajo(k.s) >= 0 || k.vuela || k.invencible > 0 ||
        L.aturdido > 0 || L.tira > 0 || ventaja < 9 || ventaja > 86 || rec.sMeta - L.s < 85) return;
    est.galleta = { fase: 'aire', t: 0, desde: L.s, carril: k.d, origen: L.d, lado: k.d > 0 ? 1 : -1,
      duracion: L.dif.aviso + .3 };
    L.tira = .6;
    est.esperaGalleta = L.dif.galleta;
    return 'lanza';
  }
  const g = est.galleta;
  g.t += dt;
  if (g.fase === 'aire' && g.t >= g.duracion) {
    g.t = 0;
    if (k.vuela || k.invencible > 0 || cualAtajo(k.s) >= 0 || Math.abs(k.d - g.carril) > 1.7) {
      est.galleta = null;
      return 'esquiva';
    }
    g.fase = 'abordo';
    return 'muerde';
  }
  if (g.fase === 'abordo' && g.t >= 2) {
    g.fase = 'sale';
    g.t = 0;
    return 'fuera';
  }
  if (g.fase === 'sale' && g.t > .78) est.galleta = null;
}
