// Lógica de la partida en el navegador: mi personaje, las balas y la IA de los bots (los simula el anfitrión).
import { ARMAS, VIDA, ESCUDO_MAX, LADO, danoRareza, RAREZAS, moverCirculo, choqueBala, entradaCirculo, seVen, zona, tipoEn, T, TAM, BALDOSA } from './mundo.js';
import { CASILLEROS, OBJETOS, recoger, comenzarUso, avanzarUso } from './inventario.js';
export const DUR_BRINCO = 0.55, ALTO_BRINCO = 13;

export const RADIO = 5;
export const ALTURA_SALTO = 150;
export const ALTURA_PLANEADOR = 34;
const VEL = 62; // px/s
const VEL_AGUA = 36;
export const CODIGO_ARMA = { pistola: 'p', subfusil: 's', escopeta: 'e', rifle: 'r', francotirador: 'f', rpg: 'g', catalizador: 'w' };
export const ARMA_DE_CODIGO = { p: 'pistola', s: 'subfusil', e: 'escopeta', r: 'rifle', f: 'francotirador', g: 'rpg', w: 'catalizador' };
// Volar (con El Catalizador de Wops): altura a la que se queda, tope y piso; por arriba de ALTO_PAREDES se pasa por encima de todo.
export const VUELO_CRUCERO = 42, VUELO_MAX = 95, VUELO_MIN = 10, ALTO_PAREDES = 26, PECHO = 9;

export class Peleador {
  constructor(id, x, y) {
    Object.assign(this, { id, x, y, ang: 0, vida: VIDA, escudo: 0, vivo: true, mueve: false });
    this.slots = Array.from({length: CASILLEROS}, (_,i) => i ? null : {tipo:'pistola',bala:ARMAS.pistola.cargador,id:'inicio-'+id,rareza:'comun'});
    this.municion = { livianas: 48, medianas: 0, pesadas: 0, cartuchos: 0, cohetes: 0 };
    this.usando = null;
    this.actual = 0;
    this.enfriar = 0;
    this.recargando = 0;
    this.enColectivo = false;
    this.altura = 0;
    this.paracaidas = false;
    this.nivel = 0;
    this.vuelo = 0; // altura de vuelo (0 = en el piso)
    this.volando = false;
    this.vueloObj = VUELO_CRUCERO;
    this.elev = 0; // hacia dónde apunta para arriba o abajo (radianes)
    this.sala = false; // está en la habitación secreta
  }
  get tieneCatalizador() {
    return this.slots.some((s) => s?.tipo === 'catalizador');
  }
  // Volar: se prende y se apaga (con doble salto). Solo con El Catalizador de Wops.
  alternarVuelo() {
    if (!this.vivo || this.enColectivo || this.altura > 0 || !this.tieneCatalizador) return false;
    this.volando = !this.volando;
    if (this.volando) { this.vueloObj = VUELO_CRUCERO; this.agachado = false; }
    return true;
  }
  // Volando por arriba de las paredes se pasa por encima de todo (solo frena el borde del mapa).
  moverVolando(dx, dy, dt) {
    const n = Math.hypot(dx, dy);
    this.mueve = n > 0.1;
    if (!this.mueve) return;
    const v = VEL * 1.25;
    this.x = Math.max(RADIO, Math.min(LADO - RADIO, this.x + (dx / n) * v * dt));
    this.y = Math.max(RADIO, Math.min(LADO - RADIO, this.y + (dy / n) * v * dt));
  }
  get arma() {
    return this.slots[this.actual] || {tipo:'vacio',bala:0};
  }
  get datosArma() {
    return ARMAS[this.arma.tipo] || ARMAS.pistola;
  }
  cambiar(i = null) {
    let n = i;
    if (n == null) { n=(this.actual+1)%CASILLEROS;for(let k=0;k<CASILLEROS&&!this.slots[n];k++) n=(n+1)%CASILLEROS; }
    if (this.slots[n]) {
      this.actual = n;
      this.recargando = 0;
      this.usando = null;
    }
  }
  recargar() {
    const a = this.arma;
    if (!ARMAS[a.tipo] || this.usando || this.recargando > 0 || a.bala >= ARMAS[a.tipo].cargador || (ARMAS[a.tipo].municion !== 'wops' && !this.municion[ARMAS[a.tipo].municion])) return;
    this.recargando = ARMAS[a.tipo].recarga * (RAREZAS[a.rareza]?.recarga || 1);
  }
  // Agarra un arma: si tiene lugar va al slot libre, si no reemplaza la actual. Devuelve el arma que suelta (o null).
  agarrarArma(tipo) {
    const nueva = { tipo, bala: ARMAS[tipo].cargador, rareza: 'comun' };
    if (!this.slots[1]) {
      this.slots[1] = nueva;
      this.actual = 1;
      return null;
    }
    const vieja = this.slots[this.actual];
    this.slots[this.actual] = nueva;
    this.recargando = 0;
    return vieja?.tipo || null;
  }
  recoger(tipo,item=null) { return recoger(this,tipo,ARMAS,item); }
  usar() { return comenzarUso(this); }
  // Recibe daño (primero se gasta el escudo). Devuelve true si murió.
  // soloVida: la tormenta no gasta el escudo
  dano(d, soloVida = false) {
    if (!this.vivo || !Number.isFinite(d) || d <= 0) return false;
    this.usando = null;
    const contra = soloVida ? 0 : Math.min(this.escudo, d);
    this.escudo -= contra;
    this.vida -= d - contra;
    if (this.vida <= 0) {
      this.vida = 0;
      this.vivo = false;
      return true;
    }
    return false;
  }
  // Movimiento con el mapa (paredes, árboles, agua más lenta)
  mover(mundo, dx, dy, dt, factor = 1) {
    if (this.enColectivo || this.altura > 0) return;
    const n = Math.hypot(dx, dy);
    this.mueve = n > 0.1;
    if (!this.mueve) return;
    // Curarse permite avanzar; el objeto sigue visible en la mano mientras dura el uso.
    const v = (tipoEn(mundo, this.x, this.y) === T.AGUA ? VEL_AGUA : VEL) * factor * (this.agachado ? 0.5 : 1) * (this.usando ? 0.8 : 1);
    const p = moverCirculo(mundo, this.x, this.y, (dx / n) * v * dt, (dy / n) * v * dt, RADIO);
    this.x = p.x;
    this.y = p.y;
    this.nivel = (mundo.construcciones || []).some(pieza => pieza.vida > 0 && pieza.tipo === 'escalera' && Math.abs(pieza.x - this.x) < 16 && Math.abs(pieza.y - this.y) < 16) ? 1 : 0;
  }
  subirColectivo() { this.enColectivo = true; this.altura = ALTURA_SALTO; this.paracaidas = false; }
  saltar(x, y) {
    if (!this.enColectivo) return false;
    this.enColectivo = false; this.x = x; this.y = y;
    this.altura = ALTURA_SALTO; this.paracaidas = false;
    return true;
  }
  // Caída libre y después el planeador (se abre solo cerca del piso o con Espacio).
  // Al tocar el piso se cierra y devuelve true.
  caer(dt, dx = 0, dy = 0, abrir = false) {
    if (this.enColectivo || this.altura <= 0) return false;
    if ((abrir && this.altura < ALTURA_SALTO - 12) || this.altura <= ALTURA_PLANEADOR) this.paracaidas = true;
    const n = Math.hypot(dx, dy);
    const vel = this.paracaidas ? 82 : 128;
    if (n > .1) {
      this.x = Math.max(8, Math.min(LADO - 8, this.x + dx / n * vel * dt));
      this.y = Math.max(8, Math.min(LADO - 8, this.y + dy / n * vel * dt));
      this.ang = Math.atan2(dy, dx);
    }
    this.mueve = n > .1;
    this.altura = Math.max(0, this.altura - (this.paracaidas ? 7.5 : 17) * dt);
    if (this.altura === 0) { this.paracaidas = false; this.mueve = false; return true; }
    return false;
  }
  // Intenta disparar: devuelve la lista de balas nuevas (o []).
  disparar(rnd = Math.random) {
    const a = this.arma;
    const d = ARMAS[a.tipo];
    if (!d || this.usando || !this.vivo || this.enColectivo || this.altura > 0 || this.sala || this.enfriar > 0 || this.recargando > 0) return [];
    if (a.bala <= 0) {
      this.recargar();
      return [];
    }
    a.bala -= 1;
    this.enfriar = d.cadencia;
    const balas = [];
    for (let k = 0; k < d.perdigones; k++) {
      const ang = this.ang + (rnd() - 0.5) * d.dispersion * 2 * (this.agachado ? 0.6 : 1);
      const bala = nuevaBala(this.id, this.x + Math.cos(this.ang) * 8, this.y + Math.sin(this.ang) * 8, ang, a.tipo, a.rareza);
      bala.altura = this.nivel;
      // sale del pecho y sube o baja según a dónde se apunte
      const elev = Math.max(-1.2, Math.min(1.25, this.elev || 0));
      bala.z = (this.vuelo || (this.nivel ? 7 : 0)) + (this.brinco || 0) + PECHO;
      bala.vz = Math.tan(elev) * d.vel;
      balas.push(bala);
    }
    if (a.bala === 0) this.recargar();
    return balas;
  }
  // Saltito: dura medio segundo y no cambia por dónde podés pasar; se puede disparar en el aire.
  brincar() {
    if (!this.vivo || this.enColectivo || this.altura > 0 || this.brincoT > 0 || this.vuelo > 0 || this.sala) return false;
    this.brincoT = DUR_BRINCO; this.agachado = false;
    return true;
  }
  tiempo(dt) {
    if (this.brincoT > 0) { this.brincoT = Math.max(0, this.brincoT - dt); this.brinco = Math.sin((1 - this.brincoT / DUR_BRINCO) * Math.PI) * ALTO_BRINCO; } else this.brinco = 0;
    avanzarUso(this,dt);
    // vuelo: sube hasta la altura elegida; al apagarlo (o si perdés el arma) baja solo
    if (this.volando && (!this.tieneCatalizador || !this.vivo)) this.volando = false;
    if (this.volando) {
      this.vueloObj = Math.max(VUELO_MIN, Math.min(VUELO_MAX, this.vueloObj + ((this.subir ? 1 : 0) - (this.bajar ? 1 : 0)) * 46 * dt));
      this.vuelo += (this.vueloObj - this.vuelo) * Math.min(1, dt * 3.2);
    } else if (this.vuelo > 0) this.vuelo = Math.max(0, this.vuelo - 58 * dt);
    this.enfriar = Math.max(0, this.enfriar - dt);
    if (this.recargando > 0) {
      this.recargando -= dt;
      if (this.recargando <= 0) {
        this.recargando = 0;
        const arma = ARMAS[this.arma.tipo];
        if (arma) {
          const infinita = arma.municion === 'wops';
          const cantidad = infinita ? arma.cargador - this.arma.bala : Math.min(arma.cargador - this.arma.bala, this.municion[arma.municion] || 0);
          this.arma.bala += cantidad;
          if (!infinita) this.municion[arma.municion] -= cantidad;
        }
      }
    }
  }
}

// A qué altura apuntar. Si hay un enemigo cerca de la línea de tiro, va a su cuerpo (aunque esté volando,
// o aunque el que vuela seas vos). Si no: `libre` (lo que marca la cámara) o, volando, al piso donde apunta la mira.
export function elevacion(p, blancos, { alcance = 600, libre = 0, distMira = null } = {}) {
  const z0 = (p.vuelo || 0) + (p.brinco || 0);
  let mejor = null, md = 1;
  for (const o of blancos) {
    if (!o.vivo || o.id === p.id || o.sala || o.enColectivo || o.altura > 0) continue;
    const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
    if (d < 8 || d > alcance) continue;
    const a = Math.atan2(dy, dx) - p.ang;
    const dif = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (dif < Math.max(0.05, Math.min(0.2, 16 / d)) && dif < md) { md = dif; mejor = { d, z: (o.vuelo || 0) + (o.brinco || 0) }; }
  }
  if (mejor) return Math.atan2(mejor.z - z0, mejor.d);
  if (z0 > 6 && distMira) return Math.atan2(-(z0 + PECHO), Math.max(20, distMira));
  return libre;
}

export function nuevaBala(de, x, y, ang, tipo, rareza = 'comun') {
  const d = ARMAS[tipo];
  return { de, x, y, z: PECHO, vz: 0, vx: Math.cos(ang) * d.vel, vy: Math.sin(ang) * d.vel, recorrido: 0, alcance: d.alcance, dano: danoRareza(d.dano, rareza), tipo, rareza, viva: true };
}

// Avanza una bala; si toca a alguien de `blancos` (lista de {id,x,y,vivo}) devuelve ese blanco.
export function avanzarBala(mundo, b, dt, blancos) {
  const paso = Math.hypot(b.vx, b.vy) * dt;
  const fraccion = paso > 0 ? Math.max(0, Math.min(1, (b.alcance - b.recorrido) / paso)) : 1;
  const vx = b.vx * dt * fraccion, vy = b.vy * dt * fraccion;
  const x1 = b.x + vx, y1 = b.y + vy;
  let mejor = null;
  let fMejor = Infinity;
  const z0 = b.z ?? PECHO, dz = (b.vz || 0) * dt * fraccion;
  for (const o of blancos) {
    if (!o.vivo || o.id === b.de || o.sala || o.enColectivo || o.altura > 0) continue;
    const f = entradaCirculo(b.x, b.y, vx, vy, o.x, o.y, RADIO + 3);
    if (f === null || f >= fMejor) continue;
    const cuerpo = (o.vuelo || 0) + (o.brinco || 0) + (o.nivel ? 7 : 0) + PECHO;
    if (Math.abs(z0 + dz * f - cuerpo) > 13) continue;
    mejor = o;
    fMejor = f;
  }
  // Una bala descendente solo empieza a chocar al bajar a la altura de las paredes.
  let pared = z0 > ALTO_PAREDES && z0 + dz > ALTO_PAREDES
    ? null : choqueBala(mundo, b.x, b.y, x1, y1, b.altura || 0, z0, dz, ALTO_PAREDES);
  if (z0 + dz < 0) { const fp = z0 / -dz; if (pared === null || fp < pared) pared = Math.max(0, Math.min(1, fp)); }
  if (pared !== null && pared <= fMejor) {
    b.x += (x1 - b.x) * pared;
    b.y += (y1 - b.y) * pared;
    b.z = z0 + dz * pared;
    b.viva = false;
    return null;
  }
  if (mejor) {
    b.x += (x1 - b.x) * fMejor;
    b.y += (y1 - b.y) * fMejor;
    b.z = z0 + dz * fMejor;
    b.viva = false;
    return b.tipo === 'rpg' ? null : mejor;
  }
  b.recorrido += Math.hypot(x1 - b.x, y1 - b.y);
  b.x = x1;
  b.y = y1;
  b.z = z0 + dz;
  if (fraccion < 1 || b.recorrido >= b.alcance) b.viva = false;
  return null;
}

// Daño de la zona por segundo si estás afuera
export function danoZona(semilla, t, x, y) {
  const z = zona(semilla, t);
  return Math.hypot(x - z.x, y - z.y) > z.r ? z.dano : 0;
}

// ---------------------------------------------------------------- IA de los bots
// No son perfectos: tardan en reaccionar, apuntan con error y a veces se distraen con el botín.
// Camino por la grilla (las paredes no se atraviesan): de (x, y) hasta la baldosa más cercana que esté
// adentro del círculo. Devuelve puntos para seguir (centros de baldosa, salteando los que se ven en línea recta).
// Baldosas que no se pueden pisar: paredes y las ocupadas por árboles, rocas, autos, etc. (se arma una vez por mapa)
export function bloqueadas(mundo) {
  if (mundo._bloq) return mundo._bloq;
  const b = new Uint8Array(TAM * TAM);
  for (let i = 0; i < b.length; i++) b[i] = mundo.t[i] === T.PARED ? 1 : 0;
  for (const o of mundo.obstaculos || []) {
    if (o.roto) continue;
    const r = (o.r || 8) + 5;
    for (let ty = Math.floor((o.y - r) / BALDOSA); ty <= Math.floor((o.y + r) / BALDOSA); ty++) for (let tx = Math.floor((o.x - r) / BALDOSA); tx <= Math.floor((o.x + r) / BALDOSA); tx++) {
      if (tx < 0 || ty < 0 || tx >= TAM || ty >= TAM) continue;
      if (Math.hypot((tx + 0.5) * BALDOSA - o.x, (ty + 0.5) * BALDOSA - o.y) < r) b[ty * TAM + tx] = 1;
    }
  }
  for (const p of mundo.construcciones || []) {
    if (p.tipo !== 'pared' || p.vida <= 0) continue;
    const dx = p.rotacion % 2 ? 3 : 16, dy = p.rotacion % 2 ? 16 : 3;
    for (let y = Math.floor((p.y - dy) / BALDOSA); y <= Math.floor((p.y + dy) / BALDOSA); y++) {
      for (let x = Math.floor((p.x - dx) / BALDOSA); x <= Math.floor((p.x + dx) / BALDOSA); x++) {
        if (x >= 0 && x < TAM && y >= 0 && y < TAM) b[y * TAM + x] = 1;
      }
    }
  }
  Object.defineProperty(mundo, '_bloq', { value: b, configurable: true });
  return b;
}
export function libre(mundo, x, y) {
  const tx = Math.floor(x / BALDOSA), ty = Math.floor(y / BALDOSA);
  return tx >= 0 && ty >= 0 && tx < TAM && ty < TAM && !bloqueadas(mundo)[ty * TAM + tx];
}
export function rutaHacia(mundo, x, y, circulo) {
  const t = bloqueadas(mundo), N = TAM * TAM, PARED = 1;
  const inicio = Math.floor(y / BALDOSA) * TAM + Math.floor(x / BALDOSA);
  if (inicio < 0 || inicio >= N) return null;
  const adentro = (i) => Math.hypot((i % TAM + 0.5) * BALDOSA - circulo.x, (Math.floor(i / TAM) + 0.5) * BALDOSA - circulo.y) < circulo.r;
  const previo = new Int32Array(N).fill(-1);
  const cola = new Int32Array(N);
  let a = 0, b = 0, fin = -1;
  cola[b++] = inicio; previo[inicio] = inicio;
  while (a < b) {
    const i = cola[a++];
    if (adentro(i)) { fin = i; break; }
    const cx = i % TAM, cy = (i - cx) / TAM;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= TAM || ny >= TAM) continue;
      const k = ny * TAM + nx;
      if (previo[k] !== -1 || t[k] === PARED) continue;
      // en diagonal no se corta una esquina de pared
      if (dx && dy && (t[cy * TAM + nx] === PARED || t[ny * TAM + cx] === PARED)) continue;
      previo[k] = i; cola[b++] = k;
    }
  }
  if (fin < 0) return null;
  const celdas = [];
  for (let i = fin; i !== inicio; i = previo[i]) celdas.push(i);
  celdas.reverse();
  // cada 3 baldosas alcanza (y siempre la última)
  return celdas.filter((_, k) => k % 3 === 2 || k === celdas.length - 1).map((i) => ({ x: (i % TAM + 0.5) * BALDOSA, y: (Math.floor(i / TAM) + 0.5) * BALDOSA }));
}

export class CerebroBot {
  constructor(p, rnd) {
    this.p = p;
    this.rnd = rnd;
    this.destino = null;
    this.objetivo = null;
    this.pensar = rnd() * 0.5;
    this.reaccion = 0;
    this.errorPunteria = 0.22 + rnd() * 0.12;
    this.lado = rnd() < 0.5 ? 1 : -1;
    this.atascado = 0;
    this.ultimo = { x: p.x, y: p.y };
  }
  // Hacia dónde caminar para llegar a `destino` sin chocar paredes: si se ve derecho, derecho; si no, por el
  // camino de la grilla (se recalcula cuando cambia el destino o cada tanto).
  paso1(mundo, t, destino) {
    const p = this.p;
    if (destino.desvio) return destino;
    const clave = Math.round(destino.x / 8) + ',' + Math.round(destino.y / 8);
    if (this.caminoClave !== clave || t > (this.caminoHasta || 0)) {
      this.caminoClave = clave;
      this.caminoHasta = t + 3;
      const directo = Math.hypot(destino.x - p.x, destino.y - p.y) < 24 || seVen(mundo, p, destino);
      this.camino = directo ? [] : rutaHacia(mundo, p.x, p.y, { x: destino.x, y: destino.y, r: 14 }) || [];
    }
    while (this.camino.length && Math.hypot(this.camino[0].x - p.x, this.camino[0].y - p.y) < 12) this.camino.shift();
    return this.camino[0] || destino;
  }
  // enemigos: [{id,x,y,vivo}], botin: [{id,x,y,tipo}] (libres). Devuelve { balas, agarra }
  paso(dt, mundo, semilla, t, enemigos, botin) {
    const p = this.p;
    const r = this.rnd;
    const salida = { balas: [], agarra: null };
    if (!p.vivo) return salida;
    p.tiempo(dt);
    if (p.usando) {
      const zu = zona(semilla, t);
      const afuera = Math.hypot(p.x - zu.x, p.y - zu.y) > zu.r - 20 || Math.hypot(p.x - zu.siguiente.x, p.y - zu.siguiente.y) > zu.siguiente.r - 30;
      const objetivo = afuera ? zu.siguiente : this.destino || zu.siguiente;
      p.mover(mundo, objetivo.x - p.x, objetivo.y - p.y, dt, 0.65);
      return salida;
    }
    if (!ARMAS[p.arma.tipo]) { const arma = p.slots.findIndex(s => ARMAS[s?.tipo]); if (arma >= 0) p.cambiar(arma); }
    this.pensar -= dt;
    const z = zona(semilla, t);
    // La tormenta: no alcanza con estar adentro ahora; hay que llegar al próximo círculo antes de que cierre.
    const sig = z.siguiente;
    const faltaSig = Math.hypot(p.x - sig.x, p.y - sig.y) - (sig.r - 30); // cuánto me falta para estar adentro del próximo
    const tLlegar = faltaSig > 0 ? faltaSig / 50 + 6 : 0;
    const adentroAhora = Math.hypot(p.x - z.x, p.y - z.y) < z.r - 20;
    const enZona = adentroAhora && !(faltaSig > 0 && (z.cerrando || z.falta < tLlegar + 12)); // "tranquilo": no hace falta moverse todavía
    const apuro = !adentroAhora || (faltaSig > 0 && z.cerrando && z.falta < tLlegar + 4); // ni la pelea lo frena
    if (this.pensar <= 0) {
      this.pensar = 0.3 + r() * 0.2;
      // ¿veo a alguien cerca?
      let cerca = null;
      let dMin = 230;
      for (const e of enemigos) {
        if (!e.vivo || e.id === p.id || e.enColectivo || e.altura > 0 || e.sala) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < dMin && seVen(mundo, p, e)) {
          dMin = d;
          cerca = e;
        }
      }
      if (cerca && cerca.id !== this.objetivo?.id) this.reaccion = 0.55 + r() * 0.45;
      this.objetivo = cerca;
      if (!this.objetivo) {
        const cura = p.slots.findIndex(s => s && ((s.tipo === 'botiquin' && p.vida < 55) || (s.tipo === 'venda' && p.vida < 65) || (s.tipo === 'mini' && p.escudo < 25) || (s.tipo === 'escudo' && p.escudo < 50)));
        if (cura >= 0) { p.cambiar(cura); p.usar(); p.mueve = false; return salida; }
        // sin pelea: a la zona si estoy afuera, si no al botín más cercano o a pasear
        if (this.destino?.desvio && t < (this.desvioHasta || 0) && Math.hypot(this.destino.x - p.x, this.destino.y - p.y) > 10) { /* sigue bordeando */ }
        else if (this.destino?.desvio && this.antesDelDesvio) { this.destino = this.antesDelDesvio; this.antesDelDesvio = null; }
        else if (!enZona) { if (!this.destino?.zona || Math.hypot(this.destino.x - sig.x, this.destino.y - sig.y) > sig.r - 20) this.destino = { x: sig.x + (r() - 0.5) * sig.r * 0.6, y: sig.y + (r() - 0.5) * sig.r * 0.6, zona: true }; }
        else if (!this.destino || Math.hypot(this.destino.x - p.x, this.destino.y - p.y) < 10) {
          const valor = { comun: 0, poco_comun: 35, rara: 70, epica: 110, legendaria: 160 };
          const quiero = botin.filter(b => Math.hypot(b.x - sig.x, b.y - sig.y) < sig.r - 10).filter(b => ARMAS[b.tipo] || b.tipo === 'botiquin' && p.vida < 80 || b.tipo === 'escudo' && p.escudo < ESCUDO_MAX || b.tipo === 'mini' && p.escudo < 50 || b.tipo === 'venda' && p.vida < 75).sort((a, b) => (Math.hypot(a.x-p.x,a.y-p.y) - (valor[a.rareza]||0)) - (Math.hypot(b.x-p.x,b.y-p.y) - (valor[b.rareza]||0)))[0];
          if (quiero && Math.hypot(quiero.x - p.x, quiero.y - p.y) < 320) this.destino = { x: quiero.x, y: quiero.y, botin: quiero.id };
          else {
            const a = r() * Math.PI * 2;
            const d = r() * sig.r * 0.7; // pasea por adentro del próximo círculo
            this.destino = { x: sig.x + Math.cos(a) * d, y: sig.y + Math.sin(a) * d };
          }
        }
      }
      // ¿me quedé trabado?
      const avance = Math.hypot(p.x - this.ultimo.x, p.y - this.ultimo.y);
      if (avance < 3 && p.mueve) this.atascado += 1;
      else this.atascado = 0;
      this.ultimo = { x: p.x, y: p.y };
      if (this.atascado > 1) {
        // trabado contra algo: bordea para un costado (cada vez un poco más lejos) y mantiene ese rumbo un rato
        const ax = (this.destino?.x ?? sig.x) - p.x, ay = (this.destino?.y ?? sig.y) - p.y, an = Math.max(1, Math.hypot(ax, ay));
        this.trabas = (this.trabas || 0) + 1;
        // a un costado, pero solo a un lugar libre (si no, para atrás): primero cerca, y si sigue trabado, más lejos
        const largo = 36 + Math.min(4, this.trabas) * 24;
        const opciones = [this.lado, -this.lado].map((l) => ({ x: p.x + (-ay / an) * l * largo + (ax / an) * 16, y: p.y + (ax / an) * l * largo + (ay / an) * 16 }));
        opciones.push({ x: p.x - (ax / an) * 40, y: p.y - (ay / an) * 40 });
        const ir = opciones.find((o) => libre(mundo, o.x, o.y) && seVen(mundo, p, o)) || opciones.find((o) => libre(mundo, o.x, o.y)) || opciones[2];
        if (!this.destino?.desvio) this.antesDelDesvio = this.destino;
        this.destino = { ...ir, desvio: true };
        this.desvioHasta = t + 0.8 + Math.min(4, this.trabas) * 0.35;
        this.caminoClave = null;
        this.caminoHasta = 0; // después del desvío, camino nuevo desde donde quedó
        if (this.trabas % 2 === 0) this.lado *= -1;
        this.atascado = 0;
      } else if (!p.mueve || avance > 12) this.trabas = Math.max(0, (this.trabas || 0) - 0.25);
    }
    if (this.objetivo?.vivo && ARMAS[p.arma.tipo]) {
      const e = this.objetivo;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      // Si dos NPC quedaron en la misma coordenada, cada uno sale en una dirección estable.
      const anguloSeparacion = String(p.id).split('').reduce((n, c) => n + c.charCodeAt(0), 0) * 2.39996;
      const ux = Math.hypot(dx, dy) < 1 ? Math.cos(anguloSeparacion) : dx / d;
      const uy = Math.hypot(dx, dy) < 1 ? Math.sin(anguloSeparacion) : dy / d;
      const armas = p.slots.map((s,i)=>({s,i})).filter(x=>ARMAS[x.s?.tipo]);
      const elegida = armas.sort((a,b) => {
        const puntaje = x => (x.s.tipo === 'francotirador' ? d > 250 ? 4 : 0 : x.s.tipo === 'escopeta' ? d < 100 ? 4 : 0 : x.s.tipo === 'rifle' ? 3 : 1) + (RAREZAS[x.s.rareza]?.dano || 1);
        return puntaje(b) - puntaje(a);
      })[0];
      if (elegida && elegida.i !== p.actual) p.cambiar(elegida.i);
      const ideal = p.arma.tipo === 'escopeta' ? 60 : p.arma.tipo === 'rifle' ? 190 : 120;
      // se mueve de costado y regula la distancia
      const adelante = d > ideal + 20 ? 1 : d < ideal - 30 ? -1 : 0;
      let mx = ux * adelante - uy * this.lado * 0.8;
      let my = uy * adelante + ux * this.lado * 0.8;
      // la tormenta manda: si estoy afuera, corro hacia la zona (y disparo mientras tanto)
      if (apuro) { const ir = this.paso1(mundo, t, this.destino?.zona ? this.destino : { x: sig.x, y: sig.y, zona: true }); const zx = ir.x - p.x, zy = ir.y - p.y, zd = Math.max(1, Math.hypot(zx, zy)); mx = zx / zd + mx * 0.2; my = zy / zd + my * 0.2; }
      p.mover(mundo, mx, my, dt, apuro ? 1 : 0.85);
      if (r() < dt * 0.4) this.lado *= -1;
      if (r() < dt * 0.22) p.brincar(); // cada tanto pega un salto en la pelea
      p.ang = Math.atan2(dy, dx) + (r() - 0.5) * this.errorPunteria * 2;
      p.elev = elevacion(p, enemigos, { alcance: ARMAS[p.arma.tipo].alcance }); // si el otro vuela, le apunta para arriba
      this.reaccion -= dt;
      if (this.reaccion <= 0 && d < ARMAS[p.arma.tipo].alcance * 0.95) salida.balas = p.disparar(r);
    } else {
      this.objetivo = null;
      if (this.destino) {
        const ir = this.paso1(mundo, t, this.destino); // el próximo punto del camino (esquivando paredes)
        const dx = ir.x - p.x;
        const dy = ir.y - p.y;
        if (Math.hypot(this.destino.x - p.x, this.destino.y - p.y) > 6) {
          p.mover(mundo, dx, dy, dt, apuro ? 1 : 0.9);
          p.ang = Math.atan2(dy, dx);
        } else p.mueve = false;
      }
      if (p.arma.bala < ARMAS[p.arma.tipo].cargador * 0.5) p.recargar();
    }
    // Separación física suave: los NPC siguen peleando, pero no ocupan el mismo punto.
    for (const e of enemigos) {
      if (!e.vivo || e.id === p.id) continue;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d >= 16) continue;
      const a = String(p.id).split('').reduce((n, c) => n + c.charCodeAt(0), 0) * 2.39996;
      p.mover(mundo, d < 0.1 ? Math.cos(a) : dx / d, d < 0.1 ? Math.sin(a) : dy / d, dt, 0.8);
    }
    // botín al pasar por arriba
    for (const b of botin) if (Math.hypot(b.x - p.x, b.y - p.y) < 12) {
      salida.agarra = b;
      break;
    }
    return salida;
  }
}
