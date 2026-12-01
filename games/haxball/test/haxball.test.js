import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haxball } from '../lib/haxball.js';
import { nuevoMundo, acomodar, paso, pensarBot, codificar, decodificar, estadio, ESTADIOS, R_JUG, R_PEL } from '../public/js/fisica.js';
import { getStore } from '../../../shared/store.js';

async function req(metodo, ruta, body) {
  const res = await haxball.handle(new Request('http://x/api/haxball' + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }));
  return { status: res.status, data: await res.json() };
}
const accion = (code, pid, msg) => req('POST', `/salas/${code}`, { pid, ping: 1, msg });
const ver = async (code, pid) => (await req('GET', `/salas/${code}?pid=${pid}&ping=1`)).data.estado;
async function tocar(code, cambios) {
  const k = `sala:haxball:${code}`;
  const r = JSON.parse(await getStore().get(k));
  Object.assign(r, cambios);
  await getStore().set(k, JSON.stringify(r), 3600);
}

test('física: la pelota pateada entra al arco y es gol', () => {
  const m = nuevoMundo('classic'); m.saque = null;
  m.jug.set('a', { x: 370 - 60, y: 0, vx: 0, vy: 0, equipo: 'rojo' });
  m.pelota.x = 370 - 60 + R_JUG + R_PEL + 2;
  let gol = null;
  for (let i = 0; i < 200 && !gol; i++) gol = paso(m, new Map([['a', { x: 1, y: 0, patea: i === 0 }]]));
  assert.equal(gol, 'rojo');
});

test('física: la pelota rebota en el borde y no sale de la cancha', () => {
  const m = nuevoMundo('classic');
  m.pelota.vy = 8; m.pelota.x = 100;
  for (let i = 0; i < 300; i++) assert.equal(paso(m, new Map()), null);
  assert.ok(Math.abs(m.pelota.y) <= 170);
  // contra la red: la pelota que entra al arco no se escapa por atrás
  const n = nuevoMundo('classic'); n.pelota.x = 300; n.pelota.vx = 9;
  let g = null; for (let i = 0; i < 200; i++) g = g || paso(n, new Map());
  assert.equal(g, 'rojo'); assert.ok(n.pelota.x < 370 + 30, 'queda adentro de la red');
});

test('física: estadios de HaxBall y saque (el que no saca no entra al círculo)', () => {
  assert.equal(ESTADIOS.length, 15);
  assert.equal(estadio('huge').campoW, 700);
  const m = nuevoMundo('classic');
  m.jug.set('a', { x: 0, y: 0, vx: 0, vy: 0, equipo: 'rojo' });
  m.jug.set('b', { x: 0, y: 0, vx: 0, vy: 0, equipo: 'azul' });
  acomodar(m, 'rojo');
  for (let i = 0; i < 200; i++) paso(m, new Map([['b', { x: -1, y: 0 }]]));
  assert.ok(Math.hypot(m.jug.get('b').x, m.jug.get('b').y) >= 75, 'el azul queda afuera del círculo');
});

test('bots: un bot solo termina haciendo un gol', () => {
  const m = nuevoMundo('classic');
  m.jug.set('bot0', { x: 0, y: 0, vx: 0, vy: 0, equipo: 'azul' });
  acomodar(m, 'azul');
  m.pelota.x = -20;
  let gol = null;
  for (let i = 0; i < 60 * 40 && !gol; i++) gol = paso(m, new Map([['bot0', pensarBot(m, 'bot0', i / 60)]]));
  assert.equal(gol, 'azul');
});

test('red: codificar y decodificar el mundo', () => {
  const m = nuevoMundo();
  m.jug.set('abc', { x: 12.34, y: -5, vx: 1, vy: 0, equipo: 'azul', patea: true });
  const d = decodificar(codificar(m, '7'));
  assert.equal(d.extra, '7');
  assert.equal(d.jug.get('abc').equipo, 'azul');
  assert.equal(d.jug.get('abc').patea, true);
  assert.ok(Math.abs(d.jug.get('abc').x - 12.3) < 0.01);
});

test('sala: equipos, partido con bots, goles del anfitrión y fin al llegar a los goles', async () => {
  const { data } = await req('POST', '/crear', { pid: 'hostHAX0001', nombre: 'Ana', opciones: { bots: 1, goles: 3, minutos: 3 } });
  const code = data.code;
  await accion(code, 'hostHAX0001', { t: 'join', nombre: 'Ana' });
  await accion(code, 'pibeHAX0002', { t: 'join', nombre: 'Beto' });
  let e = await ver(code, 'hostHAX0001');
  const eqs = Object.values(e.equipos);
  assert.ok(eqs.includes('rojo') && eqs.includes('azul'), 'se reparten en los dos equipos');
  assert.equal((await accion(code, 'pibeHAX0002', { t: 'empezar' })).data.error, 'Arranca quien armó la sala');
  await accion(code, 'hostHAX0001', { t: 'empezar' });
  await tocar(code, { inicio: Date.now() - 10 });
  e = await ver(code, 'hostHAX0001');
  assert.equal(e.fase, 'partida');
  assert.equal(e.botEquipo.length, 1);
  for (let n = 0; n < 3; n++) await accion(code, 'hostHAX0001', { t: 'gol', e: 'rojo', autor: e.yo, n });
  await accion(code, 'hostHAX0001', { t: 'gol', e: 'rojo', autor: e.yo, n: 1 }); // repetido: no cuenta
  e = await ver(code, 'hostHAX0001');
  assert.equal(e.marcador.rojo, 3);
  assert.equal(e.fase, 'fin');
  assert.equal(e.ganador, 'rojo');
});

test('haxball: salida con posiciones (arquero, defensa, ataque) en todos los estadios y tamaños de equipo', async () => {
  const { formacion } = await import('../public/js/fisica.js');
  for (const e of ESTADIOS) {
    const est = estadio(e.id);
    for (let n = 1; n <= 10; n++) {
      const m = nuevoMundo(e.id);
      for (let i = 0; i < n; i++) { m.jug.set('r' + i, { x: 0, y: 0, vx: 0, vy: 0, equipo: 'rojo' }); m.jug.set('a' + i, { x: 0, y: 0, vx: 0, vy: 0, equipo: 'azul' }); }
      acomodar(m, 'rojo');
      const js = [...m.jug.values()];
      for (const j of js) {
        assert.ok(Math.abs(j.x) <= est.campoW - R_JUG + 0.01 && Math.abs(j.y) <= est.campoH - R_JUG + 0.01, `${e.id} n=${n}: adentro (${j.x},${j.y})`);
        assert.ok(Math.hypot(j.x, j.y) >= est.saque + R_JUG, `${e.id} n=${n}: afuera del círculo`);
        assert.ok(j.equipo === 'rojo' ? j.x < 0 : j.x > 0, `${e.id} n=${n}: en su mitad`);
        for (const q of est.postes) assert.ok(Math.hypot(j.x - q.x, j.y - q.y) >= R_JUG + q.r, `${e.id} n=${n}: no arriba de un obstáculo`);
      }
      for (let a = 0; a < js.length; a++) for (let b = a + 1; b < js.length; b++) assert.ok(Math.hypot(js[a].x - js[b].x, js[a].y - js[b].y) >= 2 * R_JUG, `${e.id} n=${n}: no se pisan`);
      if (n >= 2) assert.equal(formacion(n, est)[0][0], est.campoW - R_JUG - 12, 'el primero es el arquero');
    }
  }
});

test('haxball: comba (la pelota dobla si pateás moviéndote de costado) y reglas de la sala', async () => {
  const { limpiarReglas, reglasDe } = await import('../public/js/fisica.js');
  assert.deepEqual(limpiarReglas({ pelota: 'grande', comba: 'trucho', velocidad: 'rapida' }), { pelota: 'grande', comba: 'normal', velocidad: 'rapida', patada: 'normal' });
  const tiro = (comba, deCostado) => {
    const m = nuevoMundo('big', { comba });
    m.saque = null;
    m.jug.set('a', { x: -40, y: 0, vx: 0, vy: deCostado ? 2.4 : 0, equipo: 'rojo' });
    m.pelota.x = -40 + R_JUG + R_PEL + 2;
    const ent = new Map([['a', { x: 0, y: 0, patea: true }]]);
    paso(m, ent);
    ent.set('a', { x: 0, y: 0, patea: false });
    m.jug.get('a').x = -400; // que no la vuelva a tocar
    for (let i = 0; i < 60; i++) paso(m, ent);
    return { y: m.pelota.y, angulo: Math.atan2(m.pelota.vy, m.pelota.vx) };
  };
  const recto = tiro('no', true), conComba = tiro('normal', true), mucha = tiro('mucha', true), quieto = tiro('normal', false);
  assert.ok(Math.abs(recto.angulo) < 0.01, 'sin comba sale derecha');
  assert.ok(Math.abs(quieto.angulo) < 0.01, 'pateando quieto sale derecha');
  // moviéndose hacia abajo (y+) y pateando a la derecha, la pelota cierra hacia arriba (hacia adentro)
  assert.ok(conComba.angulo < -0.2, 'con comba dobla para adentro: ' + conComba.angulo);
  assert.ok(mucha.angulo < conComba.angulo * 1.5, 'con mucha comba dobla más');
  // la comba viaja en la foto
  const m = nuevoMundo('big'); m.pelota.efecto = 0.0123;
  assert.ok(Math.abs(decodificar(codificar(m)).pelota.efecto - 0.0123) < 1e-5);
  // pelota grande: choca antes; patada fuerte: sale más rápida; velocidad rápida: el jugador acelera más
  assert.equal(reglasDe({ pelota: 'grande' }).rPel, 14);
  const vel = (r) => { const w = nuevoMundo('big', r); w.saque = null; w.jug.set('a', { x: 0, y: 100, vx: 0, vy: 0, equipo: 'rojo' }); for (let i = 0; i < 30; i++) paso(w, new Map([['a', { x: 1, y: 0, patea: false }]])); return w.jug.get('a').vx; };
  assert.ok(vel({ velocidad: 'rapida' }) > vel({}) && vel({}) > vel({ velocidad: 'lenta' }));
});

test('salas: se cierran solas si nadie hace nada en 25 min o si quedan solo bots', async () => {
  const { haxball } = await import('../lib/haxball.js');
  const { getStore } = await import('../../../shared/store.js');
  const pedir = async (code, pid, msg) => {
    const res = await haxball.handle(new Request(`http://localhost/api/haxball/salas/${code}${msg ? '' : `?pid=${pid}&ping=1`}`, msg ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pid, msg }) } : {}));
    return { status: res.status, data: await res.json() };
  };
  // 1) inactiva: hace 26 minutos que nadie hace nada
  let r = await haxball.crear({ pid: 'pidinactivo12345', nombre: 'Uri', opciones: { bots: 2 } });
  await pedir(r.code, 'pidinactivo12345', { t: 'join', nombre: 'Uri' });
  assert.equal((await pedir(r.code, 'pidinactivo12345')).status, 200);
  const k = `sala:haxball:${r.code}`, s = getStore();
  const guardada = JSON.parse(await s.get(k));
  guardada.act = Date.now() - 26 * 60_000; guardada.creada = guardada.act;
  await s.set(k, JSON.stringify(guardada), 3600);
  let x = await pedir(r.code, 'pidinactivo12345');
  assert.equal(x.status, 404); assert.equal(x.data.cerrada, true);
  assert.equal(await s.get(k), null, 'la sala se borró');
  // 2) solo bots: la persona se fue hace más de 2 minutos
  r = await haxball.crear({ pid: 'pidsefue12345678', nombre: 'Ana', opciones: { bots: 3 } });
  await pedir(r.code, 'pidsefue12345678', { t: 'join', nombre: 'Ana' });
  const k2 = `sala:haxball:${r.code}`;
  const g2 = JSON.parse(await s.get(k2)); g2.creada = Date.now() - 10 * 60_000; await s.set(k2, JSON.stringify(g2), 3600);
  await s.hset(`pres:haxball:${r.code}`, 'pidsefue12345678', String(Date.now() - 5 * 60_000), 3600);
  x = await pedir(r.code, 'pidotromirando12');
  assert.equal(x.status, 404, 'sin personas conectadas se cierra');
});

test('haxball: con comba la pelota se va poniendo roja mientras dobla (no de golpe al patear)', async () => {
  const { COMBA } = await import('../public/js/fisica.js');
  const m = nuevoMundo('big', { comba: 'mucha' }); m.saque = null;
  m.jug.set('a', { x: -40, y: 0, vx: 0, vy: 2.4, equipo: 'rojo' });
  m.pelota.x = -40 + R_JUG + R_PEL + 2;
  paso(m, new Map([['a', { x: 0, y: 0, patea: true }]]));
  m.jug.get('a').x = -400;
  const rojo = () => Math.min(1, (m.pelota.giro || 0) / COMBA.rojo);
  assert.ok(rojo() < 0.05, 'recién pateada, todavía blanca');
  const cargas = [];
  for (let i = 0; i < 90; i++) { paso(m, new Map([['a', { x: 0, y: 0, patea: false }]])); if (i % 15 === 14) cargas.push(rojo()); }
  for (let i = 1; i < cargas.length; i++) assert.ok(cargas[i] >= cargas[i - 1], 'se va poniendo más roja: ' + cargas.join(','));
  assert.ok(cargas.at(-1) > 0.8, 'al final de la curva está roja');
  // viaja en la foto
  assert.ok(Math.abs(decodificar(codificar(m)).pelota.giro - m.pelota.giro) < 0.002);
});
