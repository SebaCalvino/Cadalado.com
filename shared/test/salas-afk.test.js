// AFK: con 8 minutos sin jugar te sacan de la sala (y vas a la lobby); la sala con solo bots y gente AFK se cierra,
// y una mesa pública vuelve a arrancar de cero para el que llega (nunca quedan salas de bots jugando solas).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { crearJuego, AFK_MS } from '../salas.js';

const rnd = () => 'P' + Math.random().toString(36).slice(2, 14).padEnd(12, 'x');
const juego = crearJuego({
  id: 'pruebaafk',
  nueva: (o) => ({ bots: o.bots || 0 }),
  accion: (r, msg) => { if (msg.t === 'bot') r.bots++; return {}; },
  vista: (r) => ({ bots: r.bots }),
  publicas: { 'MESA-AFK': { bots: 0 } },
});
const pedir = (ruta, body) => juego.handle(new Request('http://x/api/pruebaafk' + ruta, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}));
const consulta = (code, pid, act) => pedir(`/salas/${code}?pid=${pid}&ping=1${act ? '&act=1' : ''}`);

test('afk: 8 minutos sin jugar te saca de la sala; jugando no', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  try {
    const ana = rnd(), beto = rnd();
    const { code } = await (await pedir('/crear', { pid: ana, nombre: 'Ana' })).json();
    await pedir('/salas/' + code, { pid: ana, msg: { t: 'join', nombre: 'Ana' } });
    await pedir('/salas/' + code, { pid: beto, msg: { t: 'join', nombre: 'Beto' } });
    // Ana juega (avisa actividad cada tanto), Beto deja la pestaña abierta sin tocar nada
    for (let t = 0; t < AFK_MS + 60_000; t += 60_000) {
      mock.timers.tick(60_000);
      assert.equal((await consulta(code, ana, true)).status, 200);
      if (t < AFK_MS - 120_000) assert.equal((await consulta(code, beto, false)).status, 200, 'antes de los 8 minutos sigue adentro');
    }
    const r = await consulta(code, beto, false);
    assert.equal(r.status, 404);
    assert.equal((await r.json()).afk, true, 'el navegador sabe que es por AFK (y vuelve a la lobby)');
    const vista = await (await consulta(code, ana, true)).json();
    assert.equal(vista.estado?.jugadores?.find((j) => j.nombre === 'Beto')?.online ?? false, false, 'Beto ya no figura conectado');
    // si vuelve a entrar (eso es jugar), está de nuevo
    assert.equal((await pedir('/salas/' + code, { pid: beto, msg: { t: 'join', nombre: 'Beto' } })).status, 200);
  } finally {
    mock.timers.reset();
  }
});

test('afk: una sala con solo bots y gente AFK se cierra', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  try {
    const ana = rnd();
    const { code } = await (await pedir('/crear', { pid: ana, nombre: 'Ana' })).json();
    await pedir('/salas/' + code, { pid: ana, msg: { t: 'join', nombre: 'Ana' } });
    await pedir('/salas/' + code, { pid: ana, msg: { t: 'bot' } });
    // Ana se queda con la pestaña abierta, sin jugar: la presencia se renueva pero no hay actividad
    for (let t = 0; t <= AFK_MS; t += 30_000) { mock.timers.tick(30_000); await consulta(code, ana, false); }
    const r = await consulta(code, ana, false);
    assert.equal(r.status, 404);
    assert.equal((await juego.cargar(code)), null, 'la sala se cerró (no queda abierta con los bots)');
  } finally {
    mock.timers.reset();
  }
});

test('afk: la mesa pública abandonada vuelve a arrancar de cero, sin los bots de antes', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  try {
    const ana = rnd(), beto = rnd();
    await pedir('/salas/MESA-AFK', { pid: ana, msg: { t: 'join', nombre: 'Ana' } });
    await pedir('/salas/MESA-AFK', { pid: ana, msg: { t: 'bot' } });
    await pedir('/salas/MESA-AFK', { pid: ana, msg: { t: 'bot' } });
    mock.timers.tick(AFK_MS + 60_000);
    assert.equal((await consulta('MESA-AFK', ana, false)).status, 404, 'Ana, AFK, queda afuera');
    const d = await (await pedir('/salas/MESA-AFK', { pid: beto, msg: { t: 'join', nombre: 'Beto' } })).json();
    assert.equal(d.estado.bots, 0, 'la mesa arranca sin bots');
    assert.deepEqual(d.estado.jugadores.map((j) => j.nombre), ['Beto']);
    // otra vez, pero esta vez Ana cerró la pestaña y nadie consultó la mesa: igual arranca limpia para el que llega
    await pedir('/salas/MESA-AFK', { pid: beto, msg: { t: 'bot' } });
    mock.timers.tick(3 * 60_000);
    const e = await (await pedir('/salas/MESA-AFK', { pid: rnd(), msg: { t: 'join', nombre: 'Caro' } })).json();
    assert.equal(e.estado.bots, 0);
    assert.deepEqual(e.estado.jugadores.map((j) => j.nombre), ['Caro']);
  } finally {
    mock.timers.reset();
  }
});
