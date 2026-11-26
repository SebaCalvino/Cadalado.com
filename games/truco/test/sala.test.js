// La sala de TRUKEADOS corriendo en las salas de cadalado (src/sala.js): por consultas, con el almacén en memoria.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as sala from '../src/sala.js';

const perfil = (id, username) => ({ id, username, equipped: {}, skin: null, cuenta: false });
const ana = perfil('g:anaana00', 'Ana');

// Adelanta el reloj: la sala corre las alarmas vencidas en cada consulta.
let reloj = Date.now();
const realNow = Date.now;
Date.now = () => reloj;
const avanzar = (ms) => (reloj += ms);

async function consultar(code, pid, cursor, msg = null, p = null) {
  return sala.consulta(code, { pid, cursor, msg }, p);
}

test('práctica 1 vs 1 contra un bot: entrar, arrancar y jugar hasta el final', { timeout: 120_000 }, async () => {
  const code = await sala.crear({ mode: '1v1', target: 15, isPublic: false, rated: false }, ana);
  assert.match(code, /^\d{5}$/);
  const info = await sala.info(code);
  assert.equal(info.exists, true);
  assert.equal(info.mode, '1v1');

  let r = await consultar(code, 'anaana00', null, { t: 'join', pid: 'anaana00' }, ana);
  let cursor = r.cursor;
  const tipos = r.msgs.map((m) => m.t);
  assert.ok(tipos.includes('state'), 'al entrar llega el estado: ' + tipos.join(','));
  const st0 = r.msgs.findLast((m) => m.t === 'state');
  assert.equal(st0.you, 0);
  assert.equal(st0.room.status, 'lobby');

  r = await consultar(code, 'anaana00', cursor, { t: 'start', fillBots: true });
  cursor = r.cursor;
  let st = r.msgs.findLast((m) => m.t === 'state');
  assert.equal(st.room.status, 'playing');
  assert.ok(st.room.seats[1].bot);

  // juega Ana: siempre la primera acción posible (tirar la primera carta, o quiero / no quiero)
  let vueltas = 0;
  while (st.room.status === 'playing' && vueltas++ < 4000) {
    avanzar(700);
    let msg = null;
    const g = st.game;
    if (g?.h && (g.waiting?.seats?.includes(0) || g.actions?.play)) {
      const a = g.actions || {};
      if (a.quiero) msg = { t: 'act', a: { t: 'quiero' } };
      else if (a.cantar && (g.h.myTanto ?? 0) >= (a.minTanto || 0)) msg = { t: 'act', a: { t: 'cantar', value: g.h.myTanto } };
      else if (a.buenas) msg = { t: 'act', a: { t: 'buenas' } };
      else if (a.play && g.h.myCards?.length) msg = { t: 'act', a: { t: 'play', card: g.h.myCards[0], mode: 'normal' } };
      else if (a.mostrar) msg = { t: 'act', a: { t: 'mostrar' } };
      else if (a.noquiero) msg = { t: 'act', a: { t: 'noquiero' } };
    }
    r = await consultar(code, 'anaana00', cursor, msg);
    cursor = r.cursor;
    st = r.msgs.findLast((m) => m.t === 'state') || st;
  }
  assert.equal(st.room.status, 'ended', `la partida terminó (${vueltas} consultas, ${st.game?.score}, espera ${JSON.stringify(st.game?.waiting)}, puede ${Object.entries(st.game?.actions || {}).filter(([, v]) => v && (!Array.isArray(v) || v.length)).map(([k]) => k)})`);
  assert.ok(Math.max(...st.game.score) >= 15);
});

test('mesas públicas y partida rápida', async () => {
  const beto = perfil('g:betobeto', 'Beto');
  const r1 = await sala.rapida({ mode: '2v2' }, beto);
  assert.equal(r1.joined, false);
  await consultar(r1.code, 'betobeto', null, { t: 'join', pid: 'betobeto' }, beto);
  const lista = await sala.listarLobby();
  assert.ok(lista.open.some((x) => x.code === r1.code), 'la mesa de partida rápida aparece abierta');
  const caro = perfil('g:carocaro', 'Caro');
  const r2 = await sala.rapida({ mode: '2v2' }, caro);
  assert.equal(r2.code, r1.code);
  assert.equal(r2.joined, true);
});

test('un navegador que deja de consultar se va de la sala de espera', async () => {
  const dani = perfil('g:danidani', 'Dani');
  const eli = perfil('g:elieli00', 'Eli');
  const code = await sala.crear({ mode: '1v1', isPublic: true }, dani);
  await consultar(code, 'danidani', null, { t: 'join', pid: 'danidani' }, dani);
  let r = await consultar(code, 'elieli00', null, { t: 'join', pid: 'elieli00' }, eli);
  let st = r.msgs.findLast((m) => m.t === 'state');
  assert.equal(st.room.seats.filter(Boolean).length, 2);
  // Eli sigue consultando; Dani no aparece más
  for (let i = 0; i < 40; i++) {
    avanzar(1000);
    r = await consultar(code, 'elieli00', r.cursor);
    st = r.msgs.findLast((m) => m.t === 'state') || st;
  }
  assert.ok(st.room.seats.filter(Boolean).length <= 2);
  assert.ok(st.room.seats.some((s) => s?.name === 'Eli'));
});

test.after(() => (Date.now = realNow));
