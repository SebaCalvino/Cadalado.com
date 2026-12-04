// Stanca Dash: el motor (física, choques y niveles). No dibuja nada: lo usan el juego, el menú y los tests.
// Unidades: un bloque = 30. El piso está en y = 0 y el techo en y = TECHO; "y" crece para arriba.
// La simulación corre a paso fijo (PASO) y es determinista: la misma secuencia de toques da siempre lo mismo.

export const B = 30;
export const PASO = 1 / 240;
export const TECHO = 10 * B;
export const FILAS = 10;
export const TAM = B; // el jugador es un cuadrado de un bloque

// Todo el juego corre un 12 % más rápido que al principio (T). Escalar todas las velocidades por T y las
// aceleraciones por T² deja las trayectorias iguales (los niveles se siguen pudiendo pasar), solo que más rápido.
// El cubo además pesa un poco más (PESO): salta a la misma altura pero sube y baja más rápido.
const T = 1.12, T2 = T * T, PESO = 1.15;

// velocidades (unidades por segundo) de los portales de velocidad
export const VELOCIDADES = Object.fromEntries(Object.entries({ 1: 251, 2: 311, 3: 387, 4: 467, 5: 576 }).map(([k, v]) => [k, Math.round(v * T)]));

const SALTO = 616 * T * Math.sqrt(PESO), GRAV = 2800 * T2 * PESO, CAIDA_MAX = 960 * T * Math.sqrt(PESO);
const ROBOT_SALTO = 470 * T, ROBOT_EMPUJE = 0.24 / T;
const NAVE_SUBE = 1750 * T2, NAVE_BAJA = 1500 * T2, NAVE_MAX = 430 * T;
const OVNI_SALTO = 520 * T, OVNI_GRAV = 2150 * T2;
const BOLA_GRAV = 2600 * T2, BOLA_PATADA = 160 * T;
const PAD = { amarillo: 880 * T, rosa: 690 * T };
const ORBE = { amarillo: 640 * T, rosa: 470 * T, verde: 640 * T };
const ORBE_AZUL = 260 * T, PAD_AZUL = 420 * T;
const BUFFER = 0.09; // un toque un poquito antes de llegar a un orbe o al piso también vale

export const MODOS = {
  cubo: { nombre: 'Cubo', ayuda: 'Tocá para saltar. Si mantenés, salta solo al caer.' },
  nave: { nombre: 'Nave', ayuda: 'Mantené para subir, soltá para bajar.' },
  bola: { nombre: 'Bola', ayuda: 'Tocá para dar vuelta la gravedad.' },
  ovni: { nombre: 'OVNI', ayuda: 'Cada toque es un aletazo para arriba.' },
  onda: { nombre: 'Onda', ayuda: 'Mantené para subir en diagonal, soltá para bajar.' },
  robot: { nombre: 'Robot', ayuda: 'Mantené para que el salto sea más alto.' },
  arana: { nombre: 'Araña', ayuda: 'Tocá para pasar al otro lado al instante.' },
};
const CON_TECHO_BLANDO = new Set(['nave', 'bola', 'ovni', 'onda', 'arana']); // estos se deslizan por el techo

// ---------------------------------------------------------------- niveles
// Cada nivel es una tira de "partes" dibujadas en texto: cada carácter es un casillero de un bloque, la última
// línea es la fila que está sobre el piso y como mucho hay FILAS líneas. Lo que significa cada carácter:
//   #  bloque sólido          _  medio bloque (losa)        ^ pincho      v pincho colgado     , pinchito
//   S  sierra                 *  moneda (3 por nivel)        $ moneda escondida adentro de un bloque falso (se atraviesa)
//   |  cadena (adorno: de ella cuelgan bloques con pinchos; no choca)
//   o  orbe amarillo (salto)  p  orbe rosa (salto corto)   b orbe azul (invierte la gravedad)  g orbe verde (invierte y salta)
//   =  pad amarillo           -  pad rosa                  ~ pad azul (invierte la gravedad)
//   portales (tocarlos):  C cubo  N nave  O bola  U OVNI  W onda  R robot  A araña
//                         I gravedad al revés  n gravedad normal   1..5 velocidad (1 lenta, 2 normal … 5 rapidísima)
const PORTAL_MODO = { C: 'cubo', N: 'nave', O: 'bola', U: 'ovni', W: 'onda', R: 'robot', A: 'arana' };
const ORBES = { o: 'amarillo', p: 'amarillo', b: 'azul', g: 'verde' }; // el orbe rosa se jubiló: ahora es amarillo
const PADS = { '=': 'amarillo', '-': 'rosa', '~': 'azul' };

export function armarNivel(def) {
  const filas = Array.from({ length: FILAS }, () => '');
  for (const parte of def.partes) {
    const lineas = parte.replace(/^\n+|\s+$/g, '').split('\n').map((l) => l.replace(/\s+$/, ''));
    if (lineas.length > FILAS) throw new Error(`${def.nombre}: una parte tiene más de ${FILAS} filas`);
    const ancho = Math.max(...lineas.map((l) => l.length));
    while (lineas.length < FILAS) lineas.unshift('');
    lineas.forEach((l, i) => (filas[i] += l.padEnd(ancho, '.')));
  }
  const columnas = filas[0].length;
  const objetos = [];
  let monedas = 0;
  for (let fila = 0; fila < FILAS; fila++) {
    const r = FILAS - 1 - fila; // r = 0 es la fila sobre el piso
    const linea = filas[fila];
    for (let c = 0; c < columnas; c++) {
      const ch = linea[c] || '.';
      if (ch === '.' || ch === ' ') continue;
      const x = c * B, y = r * B;
      if (ch === '#') {
        // los bloques seguidos en la misma fila se juntan en uno solo
        let fin = c;
        while (linea[fin + 1] === '#') fin++;
        objetos.push({ tipo: 'bloque', x, y, w: (fin - c + 1) * B, h: B });
        c = fin;
      } else if (ch === '_') objetos.push({ tipo: 'bloque', x, y, w: B, h: B / 2, losa: true });
      else if (ch === '^') objetos.push({ tipo: 'pincho', x, y, w: B, h: B, arriba: true, hit: { x: x + 11, y, w: 8, h: 17 } });
      else if (ch === 'v') objetos.push({ tipo: 'pincho', x, y, w: B, h: B, arriba: false, hit: { x: x + 11, y: y + B - 17, w: 8, h: 17 } });
      else if (ch === ',') objetos.push({ tipo: 'pincho', x, y, w: B, h: B / 2, arriba: true, chico: true, hit: { x: x + 11, y, w: 8, h: 8 } });
      else if (ch === 'S') objetos.push({ tipo: 'sierra', x, y, w: B, h: B, cx: x + B / 2, cy: y + B / 2, r: 13 });
      else if (ch === '*') { objetos.push({ tipo: 'moneda', x, y, w: B, h: B }); monedas++; }
      else if (ch === '$') { objetos.push({ tipo: 'moneda', x, y, w: B, h: B, escondida: true }, { tipo: 'falso', x, y, w: B, h: B }); monedas++; }
      else if (ch === '|') objetos.push({ tipo: 'cadena', x, y, w: B, h: B });
      else if (ORBES[ch]) objetos.push({ tipo: 'orbe', color: ORBES[ch], x: x - 3, y: y - 3, w: B + 6, h: B + 6 });
      else if (PADS[ch]) objetos.push({ tipo: 'pad', color: PADS[ch], x: x + 2, y, w: B - 4, h: 6 });
      else if (PORTAL_MODO[ch]) objetos.push({ tipo: 'portal', modo: PORTAL_MODO[ch], ...portal(x, y) });
      else if (ch === 'I' || ch === 'n') objetos.push({ tipo: 'portal', grav: ch === 'I' ? -1 : 1, ...portal(x, y) });
      else if (VELOCIDADES[ch]) objetos.push({ tipo: 'portal', vel: Number(ch), ...portal(x, y) });
      else throw new Error(`${def.nombre}: carácter desconocido "${ch}" en la columna ${c}`);
    }
  }
  objetos.sort((a, b) => a.x - b.x);
  objetos.forEach((o, i) => (o.i = i));
  let k = 0;
  for (const o of objetos) if (o.tipo === 'moneda') o.bit = 1 << k++; // las monedas, numeradas de izquierda a derecha
  return {
    ...def,
    columnas,
    largo: columnas * B,
    objetos,
    monedas,
    // para buscar rápido lo que está cerca: índice del primer objeto de cada columna
    porColumna: indexar(objetos, columnas),
  };
}
// los portales se activan al cruzar su columna a cualquier altura (se dibujan donde los puso el nivel)
const portal = (x, y) => ({ x, y: 0, w: B, h: TECHO, cy: y + B / 2 });

function indexar(objetos, columnas) {
  // para cada columna, el primer objeto que la ocupa (un bloque largo cuenta en todas las columnas que tapa:
  // si no, en el medio de un bloque largo el jugador no lo encontraba y se caía a través de él)
  const desde = new Int32Array(columnas + 2).fill(objetos.length);
  objetos.forEach((o, i) => {
    const c0 = Math.max(0, Math.floor(o.x / B)), c1 = Math.min(columnas + 1, Math.max(c0, Math.ceil((o.x + o.w) / B) - 1));
    for (let k = c0; k <= c1; k++) if (desde[k] > i) desde[k] = i;
  });
  for (let k = columnas; k >= 0; k--) if (desde[k + 1] < desde[k]) desde[k] = desde[k + 1];
  return desde;
}

// ---------------------------------------------------------------- jugador
export function nuevoJugador(nivel) {
  return {
    x: -6 * B, y: 0, vy: 0, modo: nivel.modo || 'cubo', grav: 1, vel: nivel.vel || 2,
    enPiso: true, muerto: false, gano: false, buffer: 0, empuje: 0, usados: new Set(),
    monedas: 0, saltos: 0, rot: 0, t: 0, ultimoPortal: null,
  };
}
export const copiar = (p) => ({ ...p, usados: new Set(p.usados) });

const solapa = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// Un paso de simulación. `toco` = se apretó en este paso; `mantiene` = está apretado.
export function paso(p, nivel, mantiene, toco) {
  if (p.muerto || p.gano) return;
  const dt = PASO, g = p.grav;
  p.t += dt;
  if (toco) p.buffer = BUFFER;
  const yAntes = p.y;
  const caja = () => ({ x: p.x, y: p.y, w: TAM, h: TAM });
  const cerca = objetosCerca(nivel, p.x);

  // orbes: con un toque (o uno que se hizo justo antes) mientras se los toca
  if (p.buffer > 0) {
    for (const o of cerca) {
      if (o.tipo !== 'orbe' || p.usados.has(o.i) || !solapa(caja(), o)) continue;
      p.usados.add(o.i);
      p.buffer = 0;
      if (o.color === 'azul') { p.grav = -p.grav; p.vy = -p.grav * ORBE_AZUL; }
      else if (o.color === 'verde') { p.grav = -p.grav; p.vy = p.grav * ORBE.verde; }
      else p.vy = g * (p.modo === 'nave' || p.modo === 'onda' ? ORBE[o.color] * 0.7 : ORBE[o.color]);
      if (p.modo === 'robot') p.empuje = 0;
      p.enPiso = false;
      break;
    }
  }
  const gg = p.grav;
  const velX = VELOCIDADES[p.vel];

  switch (p.modo) {
    case 'cubo':
      if (p.enPiso && (mantiene || p.buffer > 0)) { p.vy = gg * SALTO; p.enPiso = false; p.buffer = 0; p.saltos++; }
      p.vy = limitar(p.vy - gg * GRAV * dt, CAIDA_MAX);
      break;
    case 'robot':
      if (p.enPiso && (mantiene || p.buffer > 0)) { p.vy = gg * ROBOT_SALTO; p.empuje = ROBOT_EMPUJE; p.enPiso = false; p.buffer = 0; p.saltos++; }
      if (!mantiene) p.empuje = 0;
      if (p.empuje > 0) { p.empuje -= dt; p.vy = gg * ROBOT_SALTO; }
      else p.vy = limitar(p.vy - gg * GRAV * dt, CAIDA_MAX);
      break;
    case 'nave':
      p.vy = limitar(p.vy + gg * (mantiene ? NAVE_SUBE : -NAVE_BAJA) * dt, NAVE_MAX);
      break;
    case 'ovni':
      if (p.buffer > 0) { p.vy = gg * OVNI_SALTO; p.buffer = 0; p.saltos++; }
      p.vy = limitar(p.vy - gg * OVNI_GRAV * dt, CAIDA_MAX * 0.8);
      break;
    case 'bola':
      if (p.enPiso && p.buffer > 0) { p.grav = -p.grav; p.vy = -p.grav * BOLA_PATADA; p.enPiso = false; p.buffer = 0; p.saltos++; }
      p.vy = limitar(p.vy - p.grav * BOLA_GRAV * dt, CAIDA_MAX);
      break;
    case 'onda':
      p.vy = (mantiene ? 1 : -1) * gg * velX;
      break;
    case 'arana':
      if (p.enPiso && p.buffer > 0) { teletransportar(p, cerca); p.buffer = 0; p.saltos++; }
      p.vy = limitar(p.vy - p.grav * BOLA_GRAV * dt, CAIDA_MAX);
      break;
  }

  p.x += velX * dt;
  p.y += p.vy * dt;
  p.enPiso = false;

  // piso y techo del mundo
  const blando = CON_TECHO_BLANDO.has(p.modo);
  if (p.y < 0) {
    p.y = 0;
    if (p.grav === 1 || p.modo === 'onda') { if (p.vy <= 0) { p.vy = 0; p.enPiso = p.grav === 1; } }
    else if (blando) p.vy = 0;
    else return morir(p);
  }
  if (p.y + TAM > TECHO) {
    p.y = TECHO - TAM;
    if (p.grav === -1 || p.modo === 'onda') { if (p.vy >= 0) { p.vy = 0; p.enPiso = p.grav === -1; } }
    else if (blando) p.vy = 0;
    else return morir(p);
  }

  // bloques: primero se apoya o se desliza; si el centro se mete en un bloque, se choca
  for (const o of cerca) {
    if (o.tipo !== 'bloque' || !solapa(caja(), o)) continue;
    const arriba = o.y + o.h, abajo = o.y;
    if (p.grav === 1 && yAntes >= arriba - 7 && p.vy <= 0) { p.y = arriba; p.vy = 0; p.enPiso = true; }
    else if (p.grav === -1 && yAntes + TAM <= abajo + 7 && p.vy >= 0) { p.y = abajo - TAM; p.vy = 0; p.enPiso = true; }
    else if (p.grav === 1 && yAntes + TAM <= abajo + 7 && p.vy > 0) {
      if (!blando) return morir(p);
      p.y = abajo - TAM; p.vy = 0;
    } else if (p.grav === -1 && yAntes >= arriba - 7 && p.vy < 0) {
      if (!blando) return morir(p);
      p.y = arriba; p.vy = 0;
    } else if (p.modo === 'onda' && (yAntes >= arriba - 7 || yAntes + TAM <= abajo + 7)) {
      p.y = yAntes >= arriba - 7 ? arriba : abajo - TAM; p.vy = 0;
    }
  }
  // choque de costado: el centro del jugador (un cuadrado chico) adentro de un bloque
  const centro = { x: p.x + 9, y: p.y + 9, w: TAM - 18, h: TAM - 18 };
  for (const o of cerca) if (o.tipo === 'bloque' && solapa(centro, o)) return morir(p);

  // peligros
  const cuerpo = { x: p.x + 2, y: p.y + 2, w: TAM - 4, h: TAM - 4 };
  for (const o of cerca) {
    if (o.tipo === 'pincho' && solapa(cuerpo, o.hit)) return morir(p);
    if (o.tipo === 'sierra') {
      const dx = Math.max(cuerpo.x - o.cx, 0, o.cx - (cuerpo.x + cuerpo.w)), dy = Math.max(cuerpo.y - o.cy, 0, o.cy - (cuerpo.y + cuerpo.h));
      if (dx * dx + dy * dy < o.r * o.r) return morir(p);
    }
  }

  // pads, portales y monedas
  for (const o of cerca) {
    if (o.tipo === 'pad' && !p.usados.has(o.i) && solapa(caja(), o)) {
      p.usados.add(o.i);
      if (o.color === 'azul') { p.grav = -p.grav; p.vy = -p.grav * PAD_AZUL; }
      else p.vy = p.grav * (p.modo === 'nave' || p.modo === 'onda' ? PAD[o.color] * 0.6 : PAD[o.color]);
      p.enPiso = false; p.empuje = 0;
    } else if (o.tipo === 'portal' && !p.usados.has(o.i) && solapa(caja(), o)) {
      p.usados.add(o.i);
      p.ultimoPortal = o.i;
      // cada portal de vehículo te deja con la gravedad normal (si no, se podía seguir pegado al techo
      // esquivando todo lo que el nivel pone abajo)
      if (o.modo) {
        if (o.modo !== p.modo) { p.modo = o.modo; p.vy *= 0.4; p.empuje = 0; }
        if (p.grav !== 1) { p.grav = 1; p.vy = 0; p.enPiso = false; }
      }
      if (o.grav && o.grav !== p.grav) { p.grav = o.grav; p.vy *= 0.5; p.enPiso = false; }
      if (o.vel) p.vel = o.vel;
    } else if (o.tipo === 'moneda' && !(p.monedas & o.bit) && solapa(caja(), o)) p.monedas |= o.bit;
  }

  p.buffer = Math.max(0, p.buffer - dt);
  girar(p, dt, velX);
  if (p.x >= nivel.largo) p.gano = true;
}

const limitar = (v, max) => Math.max(-max, Math.min(max, v));
function morir(p) { p.muerto = true; }

// la araña pasa al otro lado: busca la superficie más cercana del lado contrario
function teletransportar(p, cerca) {
  const haciaArriba = p.grav === 1;
  let destino = haciaArriba ? TECHO - TAM : 0;
  for (const o of cerca) {
    if (o.tipo !== 'bloque' || o.x >= p.x + TAM - 2 || o.x + o.w <= p.x + 2) continue;
    if (haciaArriba && o.y >= p.y + TAM - 1) destino = Math.min(destino, o.y - TAM);
    if (!haciaArriba && o.y + o.h <= p.y + 1) destino = Math.max(destino, o.y + o.h);
  }
  p.y = destino;
  p.grav = -p.grav;
  p.vy = 0;
  p.enPiso = true;
  p.salto = { desde: p.y, t: p.t }; // para dibujar el rayo
}

function girar(p, dt, velX) {
  const PI = Math.PI;
  if (p.modo === 'cubo' || p.modo === 'robot') {
    if (p.enPiso || p.modo === 'robot') {
      const meta = Math.round(p.rot / (PI / 2)) * (PI / 2);
      p.rot += (meta - p.rot) * Math.min(1, dt * 30);
    } else p.rot += p.grav * dt * (PI / (0.44 / T / Math.sqrt(PESO)));
  } else if (p.modo === 'nave' || p.modo === 'onda' || p.modo === 'ovni') {
    const meta = p.modo === 'ovni' ? p.vy / velX * 0.15 : Math.atan2(p.vy, velX);
    p.rot += (meta - p.rot) * Math.min(1, dt * (p.modo === 'onda' ? 60 : 14));
  } else if (p.modo === 'bola') p.rot += p.grav * dt * velX / 15;
  else p.rot = 0;
}

// los objetos que pueden tocar al jugador (un par de columnas para cada lado)
export function objetosCerca(nivel, x) {
  const c = Math.max(0, Math.floor(x / B) - 2);
  if (c >= nivel.porColumna.length) return [];
  const desde = nivel.porColumna[c], hasta = x + TAM + 2 * B, lista = [];
  for (let i = desde; i < nivel.objetos.length; i++) {
    const o = nivel.objetos[i];
    if (o.x > hasta) break;
    if (o.x + o.w >= x - B) lista.push(o);
  }
  return lista;
}

// Porcentaje del nivel recorrido (0 a 100).
export const porcentaje = (p, nivel) => (p.gano ? 100 : Math.max(0, Math.min(99, Math.floor((100 * p.x) / nivel.largo))));

// El tiempo de la canción que corresponde a una posición (para arrancar la música desde un punto de práctica).
export function tiempoEn(nivel, x) {
  // se recorre el nivel con las velocidades de los portales que hay antes de x
  let t = 0, pos = -6 * B, vel = nivel.vel || 2;
  for (const o of nivel.objetos) {
    if (o.tipo !== 'portal' || !o.vel || o.x > x) continue;
    t += (o.x - pos) / VELOCIDADES[vel];
    pos = o.x; vel = o.vel;
  }
  return t + (x - pos) / VELOCIDADES[vel];
}
