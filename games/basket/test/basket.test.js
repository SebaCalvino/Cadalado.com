// Tests de El basket del club: el motor (tiros, medidor, rebotes, tapones), la red y la sala.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nuevoPartido, paso, PASO, HX, ARO_Y, VERDE, MEDIDOR, puntosDesde, codificar, decodificar, codificarEntrada, decodificarEntrada } from '../public/js/motor.js';
import { basket } from '../lib/basket.js';

const R = ['milei', 'trump', 'dobro', 'volcho', 'mati', 'olcho', 'teo', 'maica', 'franba', 'vicky'];
function clasico(semilla = 3) {
  const jugadores = R.map((n, i) => ({ id: i ? `j${i}` : 'yo', eq: i < 5 ? 0 : 1, npc: n }));
  return nuevoPartido({ jugadores, humanos: [{ hid: 'p1', eq: 0, id: 'yo', cambia: false }], minutos: 4, semilla });
}
const correr = (m, seg, ent = new Map()) => { for (let t = 0; t < seg; t += PASO) paso(m, ent); };
const yo = (m) => m.jug.find((j) => j.id === 'yo');
// deja la cancha vacía (todos lejos del aro de +x) y la pelota en mis manos
function soloYo(m, x, z = 0) {
  for (const j of m.jug) if (j.id !== 'yo') { j.x = -12; j.z = (m.jug.indexOf(j) - 5) * 1.2; j.mareado = 99; }
  m.fase = 'juego';
  Object.assign(yo(m), { x, z, ang: 0, vx: 0, vz: 0 });
  Object.assign(m.pel, { duenio: 'yo', estado: 'control', tiro: null, pase: null });
  m.posesion = 0;
}
// mantiene el tiro hasta que el medidor llega a `hasta` y lo suelta
function tirar(m, hasta, extra = {}) {
  const j = yo(m);
  paso(m, new Map([['p1', { x: 0, z: 0, tiro: true, ...extra }]]));
  while (j.cargando && j.carga < hasta) paso(m, new Map([['p1', { x: 0, z: 0, tiro: true, ...extra }]]));
  paso(m, new Map([['p1', { x: 0, z: 0 }]]));
}

test('la línea de tres: desde lejos y desde la esquina vale 3, adentro vale 2', () => {
  assert.equal(puntosDesde(0, HX - 8, 0).pts, 3);
  assert.equal(puntosDesde(0, HX - 5, 0).pts, 2);
  assert.equal(puntosDesde(0, HX - 1, 6.9).pts, 3);
  assert.equal(puntosDesde(1, -HX + 8, 0).pts, 3);
});

test('el salto inicial termina con alguien con la pelota', () => {
  const m = clasico();
  assert.equal(m.fase, 'salto');
  correr(m, 3);
  assert.equal(m.fase, 'juego');
  assert.ok(m.pel.duenio || m.pel.estado === 'pase' || m.pel.estado === 'suelta');
});

test('tiro en verde, solo, desde media distancia: adentro y suma 2', () => {
  const m = clasico();
  soloYo(m, HX - 5);
  tirar(m, VERDE);
  const ev = m.ev.find((e) => e.k === 'tiro');
  assert.equal(ev.timing, 'perfecto');
  assert.equal(ev.tipo, 'media');
  correr(m, 2.5);
  assert.deepEqual(m.marcador, [2, 0]);
  assert.ok(m.ev.some((e) => e.k === 'canasta' && e.id === 'yo'));
});

test('triple en verde suma 3', () => {
  const m = clasico(11);
  soloYo(m, HX - 8);
  tirar(m, VERDE);
  assert.equal(m.ev.find((e) => e.k === 'tiro').tipo, 'triple');
  correr(m, 3);
  assert.deepEqual(m.marcador, [3, 0]);
});

test('soltar muy temprano casi siempre erra y la pelota rebota de verdad en el aro', () => {
  let errados = 0, tocoAro = 0;
  for (let s = 1; s <= 12; s++) {
    const m = clasico(s);
    soloYo(m, HX - 6);
    tirar(m, 0.25);
    correr(m, 2.5);
    if (m.marcador[0] === 0) errados++;
    if (m.ev.some((e) => e.k === 'aro' || e.k === 'tablero')) tocoAro++;
  }
  assert.ok(errados >= 9, `errados ${errados}`);
  assert.ok(tocoAro >= 6, `tocó el aro ${tocoAro}`);
});

test('corriendo al aro con sprint sale bandeja o volcada', () => {
  const m = clasico();
  soloYo(m, HX - 2.6);
  yo(m).vx = 6;
  tirar(m, VERDE, { x: 1, sprint: true });
  const tipo = m.ev.find((e) => e.k === 'tiro').tipo;
  assert.ok(['volcada', 'bandeja', 'carrera'].includes(tipo), tipo);
  correr(m, 2);
  assert.equal(m.marcador[0], 2);
});

test('después de un doble saca el otro equipo', () => {
  const m = clasico();
  soloYo(m, HX - 5);
  tirar(m, VERDE);
  correr(m, 4.5);
  assert.equal(m.posesion, 1);
});

test('el reloj de 24 segundos se termina y la pelota cambia de equipo', () => {
  const m = clasico();
  soloYo(m, 0);
  correr(m, 25, new Map([['p1', { x: 0, z: 0 }]]));
  assert.ok(m.ev.some((e) => e.k === 'reloj24'));
  assert.equal(m.posesion, 1);
});

test('nadie toca la pelota arriba del aro (interferencia)', () => {
  const m = clasico(4);
  soloYo(m, HX - 6);
  const d = m.jug.find((j) => j.eq === 1); d.mareado = 0; d.x = HX - 0.3; d.z = 0;
  tirar(m, VERDE);
  // mientras baja sobre el aro no la puede agarrar el defensor que está abajo
  for (let i = 0; i < 200 && m.pel.estado === 'tiro'; i++) { paso(m); if (m.pel.y > ARO_Y && Math.hypot(m.pel.x - HX, m.pel.z) < 0.5) assert.notEqual(m.pel.duenio, d.id); }
});

test('no queda nada del modo de Poppy: son siempre cinco contra cinco de personas del club', () => {
  const m = clasico();
  assert.equal(m.jug.filter((j) => j.eq === 0).length, 5);
  assert.equal(m.jug.filter((j) => j.eq === 1).length, 5);
  for (const j of m.jug) assert.ok(j.alto > 1.6 && j.alto < 2.2, `${j.npc} mide ${j.alto}`);
});

test('el partido termina con ganador y no queda nada roto', () => {
  const m = clasico(9);
  correr(m, 60 * 7);
  assert.equal(m.fase, 'fin');
  assert.ok(m.ganador === 0 || m.ganador === 1);
  for (const j of m.jug) assert.ok(Number.isFinite(j.x + j.z + j.y));
});

test('la red: el estado y las teclas van y vuelven', () => {
  const m = clasico();
  correr(m, 5);
  const v = decodificar(codificar(m), m);
  assert.equal(v.jug.length, 10);
  assert.ok(Math.abs(v.jug[3].x - m.jug[3].x) < 0.01);
  assert.deepEqual(v.marcador, m.marcador);
  assert.ok(codificar(m).length < 2400, 'entra en el plan B');
  const e = decodificarEntrada(codificarEntrada({ x: 0.5, z: -1, tiro: true, sprint: true, alto: true }));
  assert.deepEqual([e.x, e.z, e.tiro, e.sprint, e.alto, e.pase], [0.5, -1, true, true, true, false]);
  assert.ok(MEDIDOR.triple > MEDIDOR.bandeja, 'los tiros largos cargan más lento');
});

// ---------------------------------------------------------------- la sala del servidor
async function req(metodo, ruta, body) {
  const r = await basket.handle(new Request('http://x/api/basket' + ruta, { method: metodo, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }));
  return r.json();
}
async function sala(opciones) {
  const A = 'pidBasketHost0001', B = 'pidBasketInv00002';
  const { code } = await req('POST', '/crear', { pid: A, nombre: 'Ana', opciones });
  const accion = (pid, msg) => req('POST', `/salas/${code}`, { pid, ping: 1, msg });
  const ver = async (pid) => (await req('GET', `/salas/${code}?pid=${pid}&ping=1`)).estado;
  await accion(A, { t: 'join', nombre: 'Ana' });
  await accion(B, { t: 'join', nombre: 'Beto' });
  return { A, B, accion, ver };
}

test('sala: aunque alguien pida el inframundo, la sala es 5 contra 5 normal', async () => {
  const { A, B, accion, ver } = await sala({ modo: 'inframundo', nivel: 3 });
  assert.ok(!(await accion(B, { t: 'equipo', e: 'azul' })).error);
  await accion(A, { t: 'config', modo: 'inframundo', sustos: 'siempre' });
  await accion(A, { t: 'empezar' });
  const e = await ver(A);
  assert.equal(e.modo, undefined);
  assert.equal(e.nivel, undefined);
  assert.equal(e.fase, 'partido');
  for (const eq of ['rojo', 'azul']) assert.equal(e.participantes.filter((p) => e.equipos[p] === eq).length + e.bots[eq].length, 5);
});

test('sala: clásico arma dos equipos de cinco y guarda el resultado', async () => {
  const { A, B, accion, ver } = await sala({});
  await accion(B, { t: 'equipo', e: 'azul' });
  await accion(A, { t: 'empezar' });
  let e = await ver(A);
  for (const eq of ['rojo', 'azul']) assert.equal(e.participantes.filter((p) => e.equipos[p] === eq).length + e.bots[eq].length, 5);
  await accion(A, { t: 'resultado', n: e.partidoN, marcador: [21, 18], puntos: { [e.yo]: 12 } });
  e = await ver(A);
  assert.equal(e.fase, 'fin');
  assert.equal(e.ganador, 0);
  assert.deepEqual(e.marcador, [21, 18]);
});
