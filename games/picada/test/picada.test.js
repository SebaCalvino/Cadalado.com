import { test } from 'node:test';
import assert from 'node:assert/strict';
import { picada, tabla } from '../lib/picada.js';
import { crearPista } from '../public/js/pista.js';
import { crearKart, paso, avance, golpear, choque, DT } from '../public/js/kart.js';
import { ITEMS, sortearItem, lanzar, avanzar, tocaA, efecto } from '../public/js/items.js';
import { manejar, estilo, usarItem } from '../public/js/bots.js';
import { getStore } from '../../../shared/store.js';

const pista = crearPista('colegio');

async function req(metodo, ruta, body) {
  const res = await picada.handle(new Request('http://x/api/picada' + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }));
  return { status: res.status, data: await res.json() };
}
const accion = (code, pid, msg) => req('POST', `/salas/${code}`, { pid, ping: 1, msg });
const ver = async (code, pid) => (await req('GET', `/salas/${code}?pid=${pid}&ping=1`)).data.estado;
async function tocar(code, cambios) {
  const k = `sala:picada:${code}`;
  const r = JSON.parse(await getStore().get(k));
  Object.assign(r, typeof cambios === 'function' ? cambios(r) : cambios);
  await getStore().set(k, JSON.stringify(r), 3600);
}

test('pista: circuito cerrado, sin tramos que se pisen, y proyectar ida y vuelta', () => {
  assert.ok(pista.L > 800 && pista.L < 1300, `largo ${pista.L}`);
  for (const s of [5, 250, 512, 900]) {
    const q = pista.punto(s, 2.5);
    const r = pista.proyectar(q.x, q.z);
    assert.ok(Math.abs(r.s - s) < 0.6, `s ${s} → ${r.s}`);
    assert.ok(Math.abs(r.d - 2.5) < 0.3, `d en ${s}: ${r.d}`);
  }
  // tramos que no son vecinos quedan lejos (no se cruza)
  let min = Infinity;
  for (let i = 0; i < pista.cant; i += 3) for (let k = i + 70; k < pista.cant; k += 3) if (pista.cant - k + i >= 70) min = Math.min(min, Math.hypot(pista.x[i] - pista.x[k], pista.z[i] - pista.z[k]));
  assert.ok(min > 30, `tramos a ${min} m`);
  // la grilla queda atrás de la línea y sin karts encimados
  const lugares = Array.from({ length: 12 }, (_, i) => pista.largada(i));
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) assert.ok(Math.hypot(lugares[i].x - lugares[j].x, lugares[i].z - lugares[j].z) > 2.4);
});

test('kart: acelera, derrapa con mini-turbo, choca contra el muro y cuenta las vueltas', () => {
  const k = crearKart(pista, 0);
  for (let i = 0; i < 120; i++) paso(k, { acel: true }, pista);
  assert.ok(k.v > 12, `velocidad ${k.v}`);
  // derrape largo en una curva: sale con turbo
  const d = crearKart(pista, 0);
  d.v = 22;
  let ev = [...paso(d, { acel: true, giro: 1, derrape: true }, pista)];
  // contravolante: el derrape abre la curva y sigue cargando
  for (let i = 0; i < 70; i++) ev.push(...paso(d, { acel: true, giro: -0.6, derrape: true }, pista));
  ev.push(...paso(d, { acel: true, giro: 0, derrape: false }, pista));
  assert.ok(ev.includes('derrape'));
  assert.ok(ev.some((x) => x.startsWith('miniturbo')), 'el derrape largo da turbo');
  // contra el muro no se sale de la pista
  const m = crearKart(pista, 0);
  for (let i = 0; i < 400; i++) paso(m, { acel: true, giro: -1 }, pista);
  assert.ok(Math.abs(m.d) < m.w0 + 4, `quedó en d=${m.d}`);
  // una vuelta sin atajos cuenta; dar marcha atrás por la línea no
  const b = crearKart(pista, 0);
  const est = estilo('volcho', 0);
  let t = 0;
  while (b.cruces < 2 && t < 90) {
    paso(b, manejar(b, pista, est, { peligros: [] }), pista);
    t += DT;
  }
  assert.equal(b.cruces, 2, `cruces ${b.cruces} en ${t.toFixed(1)} s`);
  assert.ok(t > 30 && t < 70, `vuelta en ${t.toFixed(1)} s`);
  assert.ok(avance(b, pista.L) > pista.L - 50);
});

test('bots: ocho NPC dan tres vueltas parejas sin quedarse trabados', () => {
  const npcs = ['volcho', 'marti', 'dobro', 'glinsky', 'teo', 'maica', 'faur', 'julo'];
  const ks = npcs.map((n, i) => ({ k: crearKart(pista, i), e: estilo(n, i), fin: null }));
  let t = 0;
  while (t < 260 && ks.some((b) => b.fin == null)) {
    for (const b of ks) {
      if (b.fin != null) continue;
      paso(b.k, manejar(b.k, pista, b.e, { peligros: [] }), pista);
      if (b.k.cruces > 3) b.fin = t;
    }
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) choque(ks[i].k, ks[j].k);
    t += DT;
  }
  const tiempos = ks.map((b) => b.fin);
  assert.ok(tiempos.every((x) => x != null), `no llegaron todos: ${tiempos}`);
  assert.ok(Math.max(...tiempos) - Math.min(...tiempos) < 25, `muy dispares: ${tiempos.map((x) => x.toFixed(1))}`);
});

test('ítems: adelante salen defensivos, atrás los que ayudan; el WOOOP solo para los de atrás', () => {
  const contar = (puesto) => {
    const c = {};
    let n = 0;
    const r = () => ((n = (n * 1103515245 + 12345) >>> 0) % 100000) / 100000;
    for (let i = 0; i < 4000; i++) {
      const it = sortearItem(puesto, 8, r);
      c[it] = (c[it] || 0) + 1;
    }
    return c;
  };
  const primero = contar(1), ultimo = contar(8);
  assert.equal(primero.wooop || 0, 0);
  assert.ok((ultimo.wooop || 0) > 100);
  assert.ok((primero.medialuna || 0) > (ultimo.medialuna || 0));
  assert.ok((ultimo.mate || 0) + (ultimo.fichas || 0) > (primero.mate || 0) + (primero.fichas || 0));
  for (const k of Object.keys(ITEMS)) assert.ok(ITEMS[k].nombre && ITEMS[k].ayuda);
});

test('ítems: la tiza viaja por la pista y le pega al de adelante; el dueño no se la come', () => {
  const tirador = crearKart(pista, 0);
  const victima = crearKart(pista, 0);
  tirador.s = 100; tirador.d = 0;
  victima.s = 130; victima.d = 0.5; victima.v = 10;
  const p = lanzar('tiza', { s: tirador.s, d: tirador.d, v: 20, dueno: 'yo', id: 't1', L: pista.L });
  const karts = new Map([['yo', tirador], ['otro', victima]]);
  let pego = false;
  for (let i = 0; i < 120 && !pego; i++) {
    avanzar(p, DT, pista, karts);
    assert.equal(tocaA(p, 'yo', tirador, pista), false);
    if (tocaA(p, 'otro', victima, pista)) pego = efecto('tiza', victima);
  }
  assert.ok(pego, 'la tiza le pegó');
  assert.ok(victima.trompo > 0 && victima.v < 10);
  // con el WOOOP no le pasa nada
  const w = crearKart(pista, 0);
  w.wooop = 3;
  assert.equal(golpear(w), false);
  // la medialuna queda atrás del que la tira
  const m = lanzar('medialuna', { s: 50, d: 1, dueno: 'yo', id: 'm1', L: pista.L });
  assert.ok(m.s < 50);
  // el bot tira la tiza si tiene a alguien adelante y alineado
  const bot = crearKart(pista, 0);
  bot.s = 200; bot.d = 0;
  assert.equal(usarItem('tiza', 2, bot, estilo('marti', 0), { L: pista.L, adelante: { s: 220, d: 0.5 }, atras: null, cerca: 0, curva: 0 }), true);
});

test('servidor: arma la grilla, larga, ordena llegadas y bots, y vuelve al lobby', async () => {
  const { data } = await req('POST', '/crear', { pid: 'host00001', nombre: 'Seba', opciones: { bots: 3, vueltas: 2 } });
  const code = data.code;
  await accion(code, 'host00001', { t: 'join', nombre: 'Seba' });
  await accion(code, 'amiga0001', { t: 'join', nombre: 'Ana' });
  let e = await ver(code, 'host00001');
  assert.equal(e.fase, 'lobby');
  assert.equal(e.vueltas, 2);
  assert.equal(e.botNpc.length, 3);
  // solo el anfitrión cambia las vueltas y larga
  await accion(code, 'amiga0001', { t: 'vueltas', n: 5 });
  assert.equal((await ver(code, 'host00001')).vueltas, 2);
  const r1 = await accion(code, 'amiga0001', { t: 'empezar' });
  assert.match(r1.data.error, /Larga/);
  await accion(code, 'host00001', { t: 'empezar' });
  e = await ver(code, 'host00001');
  assert.equal(e.fase, 'cuenta');
  assert.equal(e.grilla.length, 5);
  assert.equal(e.coordinador, e.host);
  // ya en carrera
  // una llegada imposible (dos vueltas en 30 s) se rechaza: el tiempo lo pone el reloj del servidor
  await tocar(code, () => ({ inicio: Date.now() - 30_000, fase: 'carrera' }));
  const mal = await accion(code, 'amiga0001', { t: 'meta', tiempo: 1000 });
  assert.ok(mal.data.error);
  await tocar(code, () => ({ inicio: Date.now() - 100_000 }));
  // los bots los informa solo el coordinador (el anfitrión)
  await accion(code, 'amiga0001', { t: 'bots', llegadas: { 0: 60_000 } });
  assert.equal((await ver(code, 'host00001')).llegadas.bot0, undefined);
  await accion(code, 'host00001', { t: 'bots', llegadas: { 0: 95_000, 1: 97_000 }, avances: { bot2: 1500 } });
  await accion(code, 'amiga0001', { t: 'meta', tiempo: 96_000 });
  await accion(code, 'host00001', { t: 'meta', tiempo: 99_000 });
  // terminan las personas: la carrera cierra al rato (o cuando llegan los bots)
  await accion(code, 'host00001', { t: 'bots', llegadas: { 2: 99_500 } });
  await tocar(code, { ultimaLlegada: Date.now() - 20_000 });
  e = await ver(code, 'host00001');
  assert.equal(e.fase, 'podio');
  // bot0 95 s, bot1 97 s, Seba 99 s, bot2 99,5 s; Ana dijo 96 s pero el servidor la recibió a los ~100 s:
  // vale el reloj del servidor
  assert.deepEqual(e.resultados.map((x) => (x.bot ? x.id : x.nombre)), ['bot0', 'bot1', 'Seba', 'bot2', 'Ana']);
  assert.equal(e.resultados.length, 5);
  assert.deepEqual(e.resultados.map((x) => x.puesto), [1, 2, 3, 4, 5]);
  // pasa el podio y vuelve al lobby
  await tocar(code, { fin: Date.now() - 1 });
  e = await ver(code, 'host00001');
  assert.equal(e.fase, 'lobby', JSON.stringify({ fase: e.fase, fin: e.fin, ahora: Date.now() }));
});

test('tabla: los que no llegaron van atrás, ordenados por cuánto avanzaron', () => {
  const r = { participantes: [], jugadores: {}, botsCorren: 3, botNpc: ['volcho', 'marti', 'dobro'], llegadas: { bot1: 90_000 }, avances: { bot0: 1500, bot2: 1800 } };
  assert.deepEqual(tabla(r).map((x) => x.id), ['bot1', 'bot2', 'bot0']);
});

// ---------------------------------------------------------------- Estadio del Club (v2)
const estadio = crearPista('estadio');

test('estadio: es la pista de entrada, tiene peralte, viaducto alto y la rampa corta el piso', async () => {
  const { PISTA_INICIAL } = await import('../public/js/pista.js');
  assert.equal(PISTA_INICIAL, 'estadio');
  assert.ok(estadio.L > 1100 && estadio.L < 1400, `largo ${estadio.L}`);
  assert.ok(estadio.viaducto && estadio.planeo);
  // la curva alta está peraltada: el borde de afuera queda más alto que el de adentro
  assert.ok(Math.max(...Array.from(estadio.pe, Math.abs)) > 0.2);
  // antes de la rampa se va alto; después, de vuelta al piso
  const arriba = estadio.punto(estadio.sRampa - 5), abajo = estadio.punto(estadio.sRampa + 5);
  assert.ok(arriba.y > 10 && abajo.y < 0.5, `${arriba.y} → ${abajo.y}`);
  assert.equal(estadio.fichas.length, 35);
  for (const s of [5, 300, 700, 1000]) {
    const q = estadio.punto(s, 3);
    const r = estadio.proyectar(q.x, q.z);
    assert.ok(Math.abs(r.d - 3) < 0.4 && Math.abs(r.s - s) < 0.8, `s ${s}`);
  }
});

test('estadio: se sale de la rampa planeando con el barrilete y se aterriza lejos', () => {
  const k = crearKart(estadio, 0);
  const q = estadio.punto(estadio.sRampa - 20);
  Object.assign(k, { x: q.x, z: q.z, y: q.y, s: estadio.sRampa - 20, d: 0, h: q.rumbo, v: 30, i: null });
  const ev = [];
  let aire = 0;
  for (let i = 0; i < 600 && !ev.includes('aterriza'); i++) {
    ev.push(...paso(k, { acel: true }, estadio));
    if (k.aire) aire += DT;
  }
  assert.ok(ev.includes('planea') && ev.includes('aterriza'));
  assert.ok(aire > 1.5, `planeó ${aire.toFixed(2)} s`);
  assert.equal(k.planea, false);
});

test('fichas: suben un poco la velocidad máxima (hasta 10) y se pierden al chocar', async () => {
  const { VMAX, MAX_FICHAS } = await import('../public/js/kart.js');
  const sin = crearKart(estadio, 0), con = crearKart(estadio, 1);
  con.fichas = 99;
  const q = estadio.punto(5);
  const max = new Map();
  for (const k of [sin, con]) {
    Object.assign(k, { x: q.x, z: q.z, y: q.y, s: 5, d: 0, h: q.rumbo, v: 26, i: null });
    let m = 0;
    for (let i = 0; i < 240; i++) { paso(k, { acel: true }, estadio); m = Math.max(m, k.v); }
    max.set(k, m);
  }
  sin.v = max.get(sin); con.v = max.get(con);
  assert.ok(con.v > sin.v + 2, `${sin.v.toFixed(1)} vs ${con.v.toFixed(1)}`);
  assert.ok(con.v <= VMAX * (1 + 0.015 * MAX_FICHAS) + 0.01);
  const g = crearKart(estadio, 0);
  g.fichas = 5;
  golpear(g);
  assert.equal(g.fichas, 2);
});

test('estadio: ocho NPC dan dos vueltas sin trabarse (rampa y barrilete incluidos)', () => {
  const npcs = ['volcho', 'marti', 'dobro', 'glinsky', 'teo', 'maica', 'faur', 'julo'];
  const ks = npcs.map((n, i) => ({ k: crearKart(estadio, i), e: estilo(n, i), fin: null, planeos: 0 }));
  let t = 0;
  while (t < 200 && ks.some((b) => b.fin == null)) {
    for (const b of ks) {
      if (b.fin != null) continue;
      for (const x of paso(b.k, manejar(b.k, estadio, b.e, { peligros: [] }), estadio)) if (x === 'planea') b.planeos++;
      if (b.k.cruces > 2) b.fin = t;
    }
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) choque(ks[i].k, ks[j].k);
    t += DT;
  }
  assert.ok(ks.every((b) => b.fin != null), `no llegaron: ${ks.map((b) => b.fin)}`);
  assert.ok(ks.every((b) => b.planeos >= 2), 'todos pasan por el barrilete');
  const tiempos = ks.map((b) => b.fin);
  assert.ok(Math.max(...tiempos) - Math.min(...tiempos) < 20);
});

test('servidor: el anfitrión elige la pista en la grilla (y nadie más)', async () => {
  const { data } = await req('POST', '/crear', { pid: 'pistahost1', nombre: 'Seba', opciones: { bots: 0 } });
  const code = data.code;
  await accion(code, 'pistahost1', { t: 'join', nombre: 'Seba' });
  await accion(code, 'pistaotra1', { t: 'join', nombre: 'Ana' });
  assert.equal((await ver(code, 'pistahost1')).pista, 'estadio');
  await accion(code, 'pistaotra1', { t: 'pista', id: 'colegio' });
  assert.equal((await ver(code, 'pistahost1')).pista, 'estadio');
  await accion(code, 'pistahost1', { t: 'pista', id: 'inventada' });
  assert.equal((await ver(code, 'pistahost1')).pista, 'estadio');
  await accion(code, 'pistahost1', { t: 'pista', id: 'colegio' });
  assert.equal((await ver(code, 'pistahost1')).pista, 'colegio');
});

for (const [id, archivo] of [['autodromo', 'mapa-estadio'], ['neon', 'mapa-neon']]) test(`${id} (mapa de modelo): sin rampa, y los NPC dan dos vueltas`, () => {
  const p = crearPista(id);
  assert.ok(p.modelo && p.modelo.archivo === archivo);
  assert.ok(p.sRampa < 0, 'no tiene rampa');
  const ks = ['volcho', 'marti', 'dobro', 'teo'].map((n, i) => ({ k: crearKart(p, i), e: estilo(n, i), fin: null, saltos: 0 }));
  let t = 0;
  while (t < 120 && ks.some((b) => b.fin == null)) {
    for (const b of ks) { if (b.fin != null) continue; for (const x of paso(b.k, manejar(b.k, p, b.e, { peligros: [] }), p)) if (x === 'salto') b.saltos++; if (b.k.cruces > 2) b.fin = t; }
    t += DT;
  }
  assert.ok(ks.every((b) => b.fin != null), `no llegaron: ${ks.map((b) => b.fin)}`);
  assert.ok(ks.every((b) => b.saltos === 0), 'en un autódromo plano no se salta');
});

test('vehículos: el anfitrión y los demás eligen con qué corren (y solo valen los que existen)', async () => {
  const { VEHICULOS, vehiculoBot } = await import('../public/js/vehiculos.js');
  assert.ok(VEHICULOS.length >= 10);
  for (let i = 0; i < 12; i++) assert.ok(VEHICULOS.some((v) => v.id === vehiculoBot(i, 123)));
  const { data } = await req('POST', '/crear', { pid: 'vehhost01', nombre: 'Seba', opciones: { bots: 0 } });
  await accion(data.code, 'vehhost01', { t: 'join', nombre: 'Seba' });
  await accion(data.code, 'vehhost01', { t: 'vehiculo', id: 'banana' });
  await accion(data.code, 'vehhost01', { t: 'vehiculo', id: 'nave-espacial' });
  const e = await ver(data.code, 'vehhost01');
  assert.equal(e.vehiculos[e.yo], 'banana');
});

test('La Bajada: se baja una sola vez (la meta está abajo), siempre baja y los NPC llegan', () => {
  const p = crearPista('nieve');
  assert.ok(p.bajada && p.sMeta > 1000 && p.sMeta < p.L, `meta ${p.sMeta}`);
  assert.ok(p.punto(5).y - p.punto(p.sMeta).y > 100, 'arriba y abajo hay más de 100 m');
  const ks = ['volcho', 'marti', 'dobro', 'teo', 'maica', 'faur'].map((n, i) => ({ k: crearKart(p, i), e: estilo(n, i), fin: null, vueltas: 0 }));
  let t = 0;
  while (t < 120 && ks.some((b) => b.fin == null)) {
    for (const b of ks) {
      if (b.fin != null) continue;
      for (const x of paso(b.k, manejar(b.k, p, b.e, { peligros: [] }), p)) if (x === 'vuelta') b.vueltas++;
      if (b.k.cruces > 1) b.fin = t;
    }
    t += DT;
  }
  assert.ok(ks.every((b) => b.fin != null), `no llegaron: ${ks.map((b) => b.fin)}`);
  assert.ok(ks.every((b) => b.vueltas === 1 && b.fin > 30 && b.fin < 90), `tiempos: ${ks.map((b) => b.fin.toFixed(1))}`);
  // pasada la meta se frena y no sigue de largo por afuera del mapa
  const k = ks[0].k;
  k.llego = true;
  for (let i = 0; i < 600; i++) paso(k, { acel: true }, p);
  assert.ok(k.v === 0 && k.s < p.sMeta + 20, `quedó en ${k.s.toFixed(1)} a ${k.v.toFixed(1)}`);
});

test('La Bajada: sin empujar, la pendiente lleva; con la cuña se frena', () => {
  const p = crearPista('nieve');
  const a = crearKart(p, 0), b = crearKart(p, 1), ea = estilo('volcho', 0), eb = estilo('volcho', 1);
  // a no empuja nunca (solo dobla), b empuja con los bastones
  for (let i = 0; i < 60 * 25; i++) { paso(a, { ...manejar(a, p, ea, {}), acel: false, freno: false }, p); paso(b, { ...manejar(b, p, eb, {}), acel: true, freno: false }, p); }
  assert.ok(a.s > 250 && a.s < p.sMeta, `sin empujar llegó a ${a.s}`);
  assert.ok(b.s > a.s, `empujando (${b.s.toFixed(0)}) va más lejos que sin empujar (${a.s.toFixed(0)})`);
  const c = { ...b };
  for (let i = 0; i < 60 * 2; i++) paso(c, { freno: true }, p);
  assert.ok(c.v < b.v * 0.5, `frenando: ${c.v.toFixed(1)} vs ${b.v.toFixed(1)}`);
});

test('servidor: La Bajada arma su sala de ski (pista fija y una sola bajada)', async () => {
  const { data } = await req('POST', '/crear', { pid: 'skihost001', nombre: 'Seba', opciones: { bots: 2, modo: 'ski', vueltas: 3 } });
  await accion(data.code, 'skihost001', { t: 'join', nombre: 'Seba' });
  await accion(data.code, 'skihost001', { t: 'pista', id: 'estadio' });
  await accion(data.code, 'skihost001', { t: 'vueltas', n: 5 });
  const e = await ver(data.code, 'skihost001');
  assert.equal(e.modo, 'ski');
  assert.equal(e.pista, 'nieve');
  assert.equal(e.vueltas, 1);
  // y en una carrera de karts no se puede elegir la pista de ski
  const k = (await req('POST', '/crear', { pid: 'skihost002', nombre: 'Ana', opciones: { bots: 0, pista: 'nieve' } })).data;
  await accion(k.code, 'skihost002', { t: 'join', nombre: 'Ana' });
  await accion(k.code, 'skihost002', { t: 'pista', id: 'nieve' });
  const e2 = await ver(k.code, 'skihost002');
  assert.equal(e2.modo, 'kart');
  assert.notEqual(e2.pista, 'nieve');
});

test('palomas: la caza uno solo, paga fichas y vuelve con otra generación', async () => {
  const { data } = await req('POST', '/crear', { pid: 'palomahost1', nombre: 'Seba', opciones: { bots: 0 } });
  await accion(data.code, 'palomahost1', { t: 'join', nombre: 'Seba' });
  await accion(data.code, 'palomaotra1', { t: 'join', nombre: 'Ana' });
  await accion(data.code, 'palomahost1', { t: 'paloma', i: 2, g: 0 });
  await accion(data.code, 'palomaotra1', { t: 'paloma', i: 2, g: 0 }); // llegó tarde: ya no está
  await accion(data.code, 'palomahost1', { t: 'paloma', i: 9, g: 0 }); // no existe
  const e = await ver(data.code, 'palomahost1');
  assert.deepEqual(e.palomas.muertas, { 2: 1 });
  const todo = JSON.stringify((await req('GET', `/salas/${data.code}?pid=palomahost1&ping=1&desde=0`)).data);
  assert.ok(todo.includes('Seba cazó una paloma'), 'avisa en el chat');
  assert.ok(!todo.includes('Ana cazó una paloma'));
  // recién muerta no se puede volver a cazar hasta que vuelva
  await accion(data.code, 'palomaotra1', { t: 'paloma', i: 2, g: 1 });
  assert.deepEqual((await ver(data.code, 'palomahost1')).palomas.muertas, { 2: 1 });
});
