// Desconectados: a los 8 minutos en partida salen de la mesa (juega un bot en su silla), y una mesa a la que no
// consulta nadie hace 8 minutos queda suspendida y sale de la lista de mesas públicas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TrucoRoom, EXPULSAR_MS } from '../src/truco-room.js';
import { listarLobby } from '../src/sala.js';
import { getStore } from '../../../shared/store.js';

function sala(r, online) {
  const room = Object.create(TrucoRoom.prototype);
  room.room = r;
  room.online = () => new Set(online);
  room.botName = () => 'Bot';
  room.chats = [];
  room.addSystemChat = (t) => room.chats.push(t);
  return room;
}

test('truco: el que está desconectado más de 8 minutos en partida queda afuera y juega un bot', () => {
  const ahora = Date.now();
  const r = { status: 'playing', host: 'p1', seats: [{ pid: 'p1', name: 'Ana' }, { pid: 'p2', name: 'Beto' }, { pid: 'p3', name: 'Caro' }, { pid: 'p4', name: 'Dani' }], afkSince: { 0: ahora - EXPULSAR_MS - 1000, 1: ahora - 60_000 } };
  const room = sala(r, ['p3', 'p4']);
  assert.equal(room.expulsarAusentes(ahora), true);
  assert.equal(r.seats[0].bot, true, 'Ana (8 min) sale');
  assert.equal(r.seats[1].pid, 'p2', 'Beto (1 min) sigue');
  assert.equal(r.host, 'p3', 'el anfitrión pasa a uno conectado');
  assert.match(room.chats[0], /más de 8 minutos/);
  assert.equal(room.expulsarAusentes(ahora), false, 'una sola vez');
});

test('truco: una mesa sin nadie hace 8 minutos sale de la lista (queda suspendida)', async () => {
  const s = getStore(), ahora = Date.now();
  const viva = '9' + String(Math.floor(Math.random() * 9000) + 1000), muerta = '8' + String(Math.floor(Math.random() * 9000) + 1000);
  const fila = (code) => JSON.stringify({ code, mode: '2v2', isPublic: true, status: 'playing', players: ['a', 'b', 'c', 'd'], online: 2, updatedAt: ahora - 5 * 60_000 });
  await s.hset('lobby:truco', viva, fila(viva));
  await s.hset('lobby:truco', muerta, fila(muerta));
  await s.set(`truco:${viva}`, JSON.stringify({ st: {}, socks: { x: { seen: ahora - 30_000 } } }));
  await s.set(`truco:${muerta}`, JSON.stringify({ st: {}, socks: { x: { seen: ahora - 9 * 60_000 } } }));
  const { live } = await listarLobby();
  assert.ok(live.some((x) => x.code === viva), 'la que tiene gente sigue');
  assert.ok(!live.some((x) => x.code === muerta), 'la vacía sale de la lista');
  assert.ok(JSON.parse(await s.get(`truco:${muerta}`)).suspendida, 'queda marcada como suspendida');
});
