import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gta, reglasCiudad, MAPA } from '../lib/gta.js';
import { AUTOS, TIENDAS, DADORES, FICHAS, NODOS, APARECER, EDIFICIOS, libre, alturaSuelo, distanciaRayo } from '../lib/mapa.js';
import { CAMINANTES } from '../lib/peatones.js';
import { ARMAS } from '../lib/armas.js';
import { MISIONES } from '../lib/misiones.js';
import { idPublico } from '../../../shared/salas.js';

const req = async (path, body) => {
  const r = await gta.handle(new Request('http://local/api/gta' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }));
  return r.json();
};
// Sala en memoria, sin servidor: para probar las reglas solas
function salaLocal(pids = ['a']) {
  const r = { ...reglasCiudad.nueva(), fase: 'jugando', jugadores: Object.fromEntries(pids.map((p) => [p, {}])) };
  let now = 1_000_000;
  const eventos = [];
  const ctx = (pid) => ({ pid, now, esHost: pid === pids[0], online: new Set(pids), evento: (e) => eventos.push(e) });
  return {
    r, eventos,
    hacer: (pid, msg) => reglasCiudad.accion(r, msg, ctx(pid)),
    tick: (ms = 250) => { now += ms; reglasCiudad.tick(r, ctx(pids[0])); },
    pasar: (ms) => { now += ms; },
    get now() { return now; },
    id: (pid) => idPublico(pid),
  };
}
let seq = 1;
const parar = (s, pid, x, z) => s.hacer(pid, { t: 'mover', seq: seq++, p: { x, y: alturaSuelo(x, z), z, yaw: 0 } });

test('sala compartida: anfitrión, un solo conductor por auto y reconexión', async () => {
  const a = 'gta_test_a', b = 'gta_test_b';
  const { code } = await req('/crear', { pid: a, nombre: 'Ana' });
  const accion = (pid, msg) => req('/salas/' + code, { pid, ping: 1, msg });
  await accion(a, { t: 'join', nombre: 'Ana', look: { npc: 'angie' } });
  let d = await accion(b, { t: 'join', nombre: 'Bruno', look: { npc: 'batata' } });
  assert.equal(d.estado.jugadores.length, 2);
  assert.equal(d.estado.mapa, MAPA);
  assert.match((await accion(b, { t: 'empezar' })).error, /anfitrión/);
  assert.equal((await accion(a, { t: 'empezar' })).estado.fase, 'jugando');
  const auto = AUTOS[0], cerca = { x: auto.x + 2, y: 0, z: auto.z, yaw: 0 };
  await accion(a, { t: 'mover', seq: 1, p: cerca }); await accion(b, { t: 'mover', seq: 1, p: cerca });
  const res = await Promise.all([accion(a, { t: 'tomar', id: auto.id }), accion(b, { t: 'tomar', id: auto.id })]);
  assert.equal(res.filter((r) => r.error).length, 1, 'solo un conductor gana el auto');
  d = await req('/salas/' + code + '?pid=' + a);
  const dueno = d.estado.vehiculos[auto.id].owner, pidDueno = dueno === idPublico(a) ? a : b, otro = pidDueno === a ? b : a;
  // el que no maneja no puede mover el auto
  await accion(otro, { t: 'mover', seq: 2, p: cerca, auto: { x: auto.x + 5, z: auto.z, yaw: 0 } });
  d = await req('/salas/' + code + '?pid=' + a);
  assert.equal(d.estado.vehiculos[auto.id].x, Math.round(auto.x * 100) / 100);
  d = await accion(pidDueno, { t: 'mover', seq: 3, p: { ...cerca, x: auto.x + 4 }, auto: { x: auto.x + 4, z: auto.z, yaw: 0, speed: 12 } });
  assert.equal(d.estado.vehiculos[auto.id].x, Math.round((auto.x + 4) * 100) / 100);
  assert.match((await accion(pidDueno, { t: 'mover', seq: 2, p: cerca })).error, /inválida/);
  await accion(pidDueno, { t: 'soltar' });
  assert.equal((await accion(otro, { t: 'tomar', id: auto.id })).estado.vehiculos[auto.id].owner, idPublico(otro));
});

test('la novena persona no entra, y un miembro sí puede reconectarse', async () => {
  const { code } = await req('/crear', { pid: 'gta_cap_0', nombre: 'Host' });
  for (let i = 1; i < 8; i++) assert.ok(!(await req('/salas/' + code, { pid: 'gta_cap_' + i, msg: { t: 'join', nombre: 'Jugador' } })).error);
  assert.match((await req('/salas/' + code, { pid: 'gta_cap_8', msg: { t: 'join', nombre: 'Extra' } })).error, /llena/);
  assert.ok(!(await req('/salas/' + code, { pid: 'gta_cap_2', msg: { t: 'join', nombre: 'Vuelve' } })).error);
});

test('las salas del mapa anterior no se rompen: avisan', () => {
  const r = { ...reglasCiudad.nueva(), mapa: 'club-v2', fase: 'jugando', jugadores: { a: {} } };
  const e = reglasCiudad.accion(r, { t: 'mover', seq: 1, p: { x: 0, z: 0 } }, { pid: 'a', now: 1, online: new Set(['a']), evento() {} });
  assert.match(e.error, /versión anterior/);
});

test('el mapa: tiendas, misiones, autos, fichas y veredas en lugares transitables', () => {
  for (const t of TIENDAS) assert.ok(libre(t.puerta.x, t.puerta.z, .4), 'puerta de ' + t.id);
  for (const d of DADORES) assert.ok(libre(d.x, d.z, .4), 'dador ' + d.id);
  for (const a of APARECER) assert.ok(libre(a.x, a.z, .4), 'aparecer');
  for (const a of AUTOS) assert.ok(libre(a.x, a.z, .9), 'auto ' + a.id);
  for (const f of FICHAS) assert.ok(libre(f.x, f.z, .3), 'ficha ' + f.id);
  assert.ok(NODOS.every((n) => libre(n.x, n.z, .3)), 'nodos de vereda');
  assert.equal(FICHAS.length, 16);
  assert.ok(EDIFICIOS.length > 60);
  // un rayo por la avenida no choca, uno contra un edificio sí
  assert.ok(distanciaRayo(-40, -200, 0, 1, 300) > 250);
  const e = EDIFICIOS.find((x) => x.h > 20);
  assert.ok(distanciaRayo(e.x - e.w / 2 - 10, e.z, 1, 0, 50) < 11);
  assert.ok(CAMINANTES.length > 20 && ['julo', 'faur', 'marti', 'angeles'].every((id) => CAMINANTES.includes(id)) && !['poppy', 'esteban', 'guardian', 'pedro', 'trump', 'milei', 'netanyahu', 'charliekirk'].some((id) => CAMINANTES.includes(id)));
});

test('piñas y tiros: el peatón reacciona, gasta balas y sube la búsqueda', () => {
  const s = salaLocal(['a']);
  const n = s.r.peatones[0], v = NODOS.find((x) => libre(x.x + 2, x.z, .5) && libre(x.x + .5, x.z, .5));
  n.x = v.x + 2; n.z = v.z; n.estado = 'pasea';
  parar(s, 'a', v.x + .5, v.z);
  s.hacer('a', { t: 'tiros', arma: 'punos', gastadas: 0, golpes: [{ npc: n.id }] });
  assert.equal(n.hp, 80 - ARMAS.punos.dano);
  assert.equal(n.estado, 'golpe');
  s.pasar(1000);
  const balas = s.r.armas[s.id('a')].pistola;
  s.hacer('a', { t: 'tiros', arma: 'pistola', gastadas: 1, golpes: [{ npc: n.id, cabeza: true }] });
  assert.equal(s.r.armas[s.id('a')].pistola, balas - 1);
  assert.equal(n.hp, 80 - ARMAS.punos.dano - ARMAS.pistola.dano * 2, 'en la cabeza hace el doble');
  s.pasar(1000);
  s.hacer('a', { t: 'tiros', arma: 'pistola', gastadas: 1, golpes: [{ npc: n.id }] });
  assert.ok(n.hp <= 0 && n.estado === 'muerto');
  assert.ok(s.r.calor[s.id('a')].nivel > 0, 'la policía empieza a buscar');
  // sin el arma no se puede
  assert.match(s.hacer('a', { t: 'tiros', arma: 'rifle', gastadas: 1, golpes: [] }).error, /No tenés/);
});

test('atropellar: el peatón sale volando, cae y queda tirado', () => {
  const s = salaLocal(['a']);
  const auto = AUTOS[0];
  parar(s, 'a', auto.x + 2, auto.z);
  assert.ok(!s.hacer('a', { t: 'tomar', id: auto.id }).error);
  const n = s.r.peatones[0];
  n.x = auto.x + 4; n.z = auto.z; n.estado = 'pasea'; n.y = alturaSuelo(n.x, n.z);
  s.hacer('a', { t: 'atropellar', id: n.id, vx: 20, vz: 0 });
  assert.equal(n.estado, 'vuela');
  assert.ok(n.vy > 3);
  for (let i = 0; i < 40 && n.estado === 'vuela'; i++) s.tick(100);
  assert.ok(['tirado', 'muerto', 'levanta', 'huye', 'enojado'].includes(n.estado), 'aterrizó: ' + n.estado);
  // muy despacio no cuenta
  const m = s.r.peatones[1]; m.x = auto.x + 3; m.z = auto.z; m.estado = 'pasea';
  s.hacer('a', { t: 'atropellar', id: m.id, vx: 2, vz: 0 });
  assert.equal(m.estado, 'pasea');
});

test('tiendas: se cobra, se entrega y no se fía', () => {
  const s = salaLocal(['a']), yo = s.id('a');
  const arm = TIENDAS.find((t) => t.id === 'armeria'), far = TIENDAS.find((t) => t.id === 'farmacia');
  parar(s, 'a', 0, 20);
  s.hacer('a', { t: 'personaje', id: 'vicky' });
  assert.match(s.hacer('a', { t: 'comprar', tienda: 'armeria', item: 'bate' }).error, /local/);
  // caminar hasta la armería en pasos cortos
  s.r.poses[yo] = { x: arm.puerta.x, y: 0, z: arm.puerta.z, yaw: 0, ts: s.now };
  const antes = s.r.plata[yo];
  assert.ok(!s.hacer('a', { t: 'comprar', tienda: 'armeria', item: 'bate' }).error);
  assert.equal(s.r.plata[yo], antes - ARMAS.bate.precio);
  assert.equal(s.r.armas[yo].bate, 1);
  assert.match(s.hacer('a', { t: 'comprar', tienda: 'armeria', item: 'rifle' }).error, /alcanza/);
  assert.ok(!s.hacer('a', { t: 'comprar', tienda: 'armeria', item: 'balas:pistola' }).error);
  s.r.poses[yo] = { x: far.puerta.x, y: 0, z: far.puerta.z, yaw: 0, ts: s.now };
  s.r.vida[yo] = 20;
  assert.ok(!s.hacer('a', { t: 'comprar', tienda: 'farmacia', item: 'vida' }).error);
  assert.equal(s.r.vida[yo], 100);
});

test('misiones: hay que ir a buscarlas, algunas piden auto, y pagan', () => {
  const s = salaLocal(['a']), yo = s.id('a');
  const caos = DADORES.find((d) => d.id === 'caos'), delivery = DADORES.find((d) => d.id === 'delivery');
  parar(s, 'a', 0, 20);
  assert.match(s.hacer('a', { t: 'misionEmpezar', id: 'caos' }).error, /Acercate/);
  s.r.poses[yo] = { x: delivery.x, y: 0, z: delivery.z, yaw: 0, ts: s.now };
  assert.match(s.hacer('a', { t: 'misionEmpezar', id: 'delivery' }).error, /auto/);
  s.r.poses[yo] = { x: caos.x, y: 0, z: caos.z, yaw: 0, ts: s.now };
  assert.ok(!s.hacer('a', { t: 'misionEmpezar', id: 'caos' }).error);
  assert.equal(s.r.mision[yo].id, 'caos');
  assert.equal(s.r.armas[yo].bate, 1, 'Mati presta el bate');
  // tirar al piso a diez personas
  const plata = s.r.plata[yo];
  for (const n of s.r.peatones.filter((x) => x.tipo === 'civil').slice(0, 10)) {
    n.x = caos.x + 1; n.z = caos.z; n.hp = 10; n.estado = 'pasea';
    s.pasar(800);
    s.hacer('a', { t: 'tiros', arma: 'bate', gastadas: 0, golpes: [{ npc: n.id }] });
  }
  s.tick(100);
  assert.equal(s.r.mision[yo], undefined);
  assert.ok(s.r.plata[yo] >= plata + MISIONES.caos.pago);
  assert.ok(s.eventos.some((e) => e.k === 'mision' && e.fin === 'ok'));
});

test('morir: se pierde un poco de plata y se reaparece', () => {
  const s = salaLocal(['a']), yo = s.id('a');
  parar(s, 'a', 0, 20);
  s.r.vida[yo] = 1; s.r.plata[yo] = 1000;
  const n = s.r.peatones[0]; n.x = 0.5; n.z = 20; n.tipo = 'poli'; n.estado = 'pelea'; n.objetivo = yo; n.arma = 'punos'; n.cd = 0;
  for (let i = 0; i < 20 && s.r.vida[yo] > 0; i++) s.tick(300);
  assert.equal(s.r.vida[yo], 0);
  assert.ok(s.r.plata[yo] < 1000);
  assert.match(s.hacer('a', { t: 'tiros', arma: 'punos', gastadas: 0, golpes: [] }).error, /combate/);
  assert.ok(!s.hacer('a', { t: 'reaparecer' }).error);
  assert.equal(s.r.vida[yo], 100);
});

test('la vista es liviana y solo manda los autos que cambiaron', () => {
  const s = salaLocal(['a']);
  parar(s, 'a', 0, 20);
  s.tick(300);
  const v = reglasCiudad.vista(s.r);
  assert.equal(Object.keys(v.vehiculos).length, 0);
  assert.ok(JSON.stringify(v).length < 9000, 'vista chica: ' + JSON.stringify(v).length);
  assert.ok(v.peatones.length >= 10);
});

test('en la armería se compran balas aunque el arma esté vacía', () => {
  const s = salaLocal(['a']), yo = s.id('a');
  const { puerta } = TIENDAS.find((t) => t.id === 'armeria');
  parar(s, 'a', puerta.x, puerta.z);
  s.r.armas[yo].pistola = 0;
  const compra = (item) => s.hacer('a', { t: 'comprar', tienda: 'armeria', item });
  assert.match(compra('pistola').error, /tenés/);
  assert.match(compra('balas:rifle').error, /comprá/);
  assert.equal(compra('balas:pistola').ok, true);
  assert.equal(s.r.armas[yo].pistola, ARMAS.pistola.municion);
  assert.equal(s.r.plata[yo], 1500 - ARMAS.pistola.precioBalas);
});

test('el reparto exige que el conductor esté en el auto y no entrega fuera de tiempo', () => {
  const s = salaLocal(['a']), yo = s.id('a');
  const dador = DADORES.find((d) => d.id === 'delivery'), vehiculo = s.r.vehiculos[AUTOS[0].id];
  parar(s, 'a', dador.x, dador.z);
  Object.assign(vehiculo, { x: dador.x, z: dador.z, owner: yo });
  assert.ok(!s.hacer('a', { t: 'misionEmpezar', id: 'delivery' }).error);
  const m = s.r.mision[yo];
  assert.equal(m.puntos.length, 3);
  Object.assign(s.r.poses[yo], m.puntos[0]);
  s.hacer('a', { t: 'soltar' });
  assert.match(s.hacer('a', { t: 'misionPaso' }).error, /auto/);
  assert.equal(m.paso, 0);
  vehiculo.owner = yo;
  s.hacer('a', { t: 'misionPaso' });
  assert.equal(m.paso, 1);
  m.paso = 2;
  s.pasar(m.hasta - s.now);
  Object.assign(s.r.poses[yo], m.puntos[2]);
  s.hacer('a', { t: 'misionPaso' });
  assert.equal(s.r.mision[yo], undefined);
  assert.equal(s.r.plata[yo], 1500);
  assert.ok(s.eventos.some(e => e.k === 'mision' && e.fin === 'mal'));
});

test('al completar una misión se retira la custodia de esa partida', () => {
  const s = salaLocal(['a']), yo = s.id('a'), dador = DADORES.find(d => d.id === 'ajuste');
  parar(s, 'a', dador.x, dador.z);
  assert.ok(!s.hacer('a', { t: 'misionEmpezar', id: 'ajuste' }).error);
  const blanco = s.r.mision[yo].blanco;
  const n = s.r.peatones.find(p => p.id === blanco);
  n.hp = 0;
  s.tick();
  assert.equal(s.r.mision[yo], undefined);
  assert.ok(!s.r.peatones.some(p => p.duenio === yo && !p.borrar));
  assert.equal(s.r.plata[yo], 1500 + MISIONES.ajuste.pago);
});

test('los minijuegos devuelven el premio acreditado y no cobran dos veces', () => {
  const s = salaLocal(['a']), yo = s.id('a'), { puerta } = TIENDAS.find(t => t.id === 'bar');
  parar(s, 'a', puerta.x, puerta.z);
  const resultado = s.hacer('a', { t: 'minijuego', tipo: 'baile', puntos: 1350 });
  assert.equal(resultado.premio, 1000);
  assert.equal(s.r.plata[yo], 2500);
  assert.match(s.hacer('a', { t: 'minijuego', tipo: 'baile', puntos: 500 }).error, /Esperá/);
  assert.equal(s.r.plata[yo], 2500);
});
