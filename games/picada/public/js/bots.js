// La Carrera de Elidiprimio: cómo manejan los NPC. Puro (sin navegador). Miran la pista un poco adelante, frenan antes de
// las curvas, derrapan en las largas, esquivan medialunas y usan los ítems cuando les conviene.
import { VMAX } from './kart.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angulo = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Cada NPC maneja distinto (sale del id, siempre igual).
export function estilo(npc, i) {
  let h = 7 + i * 131;
  for (const c of String(npc)) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const r = (n) => ((h = (h * 1103515245 + 12345) >>> 0) % 1000) / 1000 * n;
  return {
    pericia: 0.9 + r(0.08), // qué tan cerca de la velocidad máxima va
    linea: r(2.4) - 1.2, // de qué lado prefiere ir
    derrapa: r(1) < 0.75, // si se anima a derrapar
    nervios: 0.6 + r(0.8), // qué tan rápido usa los ítems
  };
}

// Decide los controles de un bot.
// k: su kart; pista; est: su estilo; ctx: { lider (avance del humano que va primero), miAvance,
//   adelante: kart más cercano adelante (o null), atras, peligros: [{ s, d }] (medialunas), t }
export function manejar(k, pista, est, ctx) {
  const L = pista.L;
  // mira adelante: más lejos cuanto más rápido va
  const mira = 7 + Math.abs(k.v) * 0.55;
  const sObj = (k.s + mira) % L;
  // en las curvas, la línea ideal va por adentro
  let curvaAdelante = 0;
  for (let m = 10; m <= 40; m += 10) curvaAdelante += pista.curva[Math.floor(((k.s + m) % L) / pista.paso) % pista.cant];
  curvaAdelante /= 4;
  const ancho = pista.punto(sObj).w - 2;
  // curva > 0 dobla a la derecha; la derecha es d negativo
  let dObj = clamp(est.linea - curvaAdelante * 200, -ancho, ancho);
  // esquivar medialunas y no meterse arriba del de adelante
  for (const p of ctx.peligros || []) {
    let ds = (p.s - k.s + L) % L;
    if (ds < 30 && Math.abs(p.d - dObj) < 2.4) dObj = clamp(p.d + (p.d > dObj ? -3 : 3), -ancho, ancho);
  }
  if (ctx.adelante) {
    const ds = (ctx.adelante.s - k.s + L) % L;
    if (ds < 6 && Math.abs(ctx.adelante.d - dObj) < 2) dObj = clamp(dObj + (ctx.adelante.d > k.d ? -2.5 : 2.5), -ancho, ancho);
  }
  const p = pista.punto(sObj, dObj);
  const quiero = Math.atan2(-(p.x - k.x), -(p.z - k.z));
  const dif = angulo(quiero - k.h);
  // dif > 0: el objetivo está a la izquierda → girar a la izquierda (giro negativo)
  let giro = clamp(-dif * 2.6, -1, 1);

  // velocidad: frena antes de las curvas cerradas
  const curvaFuerte = Math.abs(curvaAdelante);
  let vObj = (pista.bajada ? 36 : VMAX) * est.pericia * (curvaFuerte > 0.012 ? clamp(1 - (curvaFuerte - 0.012) * 9, 0.62, 1) : 1);
  // el "elástico": si el humano que va primero quedó muy atrás o muy adelante, se acomodan
  if (ctx.lider != null) {
    const dif = ctx.miAvance - ctx.lider;
    if (dif > 60) vObj *= 0.93;
    else if (dif < -90) vObj *= 1.07;
  }
  const acel = k.v < vObj;
  const freno = k.v > vObj + 4;
  // derrapa en las curvas largas: al entrar calcula dónde termina la curva y suelta ahí (y sale con turbo)
  let derrape = false;
  if (est.derrapa && k.v > 14) {
    if (k.derrape && k.finDerrape != null) {
      const falta = (k.finDerrape - k.s + L) % L;
      derrape = falta > 4 && falta < 200;
    } else if (!k.derrape && curvaFuerte > 0.016 && Math.sign(giro) === Math.sign(curvaAdelante) && Math.abs(giro) > 0.3) {
      const lado = Math.sign(curvaAdelante);
      let m = 0;
      while (m < 160) {
        const c = pista.curva[Math.floor(((k.s + m) % L) / pista.paso) % pista.cant];
        if (Math.sign(c) !== lado || Math.abs(c) < 0.005) break;
        m += 2;
      }
      if (m > 26) {
        derrape = true;
        k.finDerrape = (k.s + m) % L;
      }
    }
  }
  if (!derrape) k.finDerrape = null;
  return { acel, freno, giro, derrape };
}

// ¿Usa el ítem ahora? item: el que tiene; espera: segundos desde que lo agarró.
export function usarItem(item, espera, k, est, ctx) {
  if (!item || espera < 0.8 / est.nervios) return false;
  const L = ctx.L;
  const adelante = ctx.adelante ? (ctx.adelante.s - k.s + L) % L : Infinity;
  const atras = ctx.atras ? (k.s - ctx.atras.s + L) % L : Infinity;
  switch (item) {
    case 'mate':
    case 'fichas':
    case 'wooop':
      return Math.abs(ctx.curva) < 0.01 || espera > 4;
    case 'tiza':
      return (adelante < 35 && Math.abs(ctx.adelante.d - k.d) < 2.5) || espera > 9;
    case 'resumen':
      return adelante < 160 || espera > 6;
    case 'medialuna':
      return atras < 18 || espera > 7;
    case 'shofar':
      return ctx.cerca >= 1 || espera > 10;
    default:
      return espera > 3;
  }
}
