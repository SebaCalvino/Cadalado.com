import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';

function cliente(ip) {
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    return { status: res.status, data: await res.json() };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);

test('voz: los de la misma lobby se ven en la voz y se pasan la oferta y la respuesta', async () => {
  const a = cliente('12.0.0.1'), b = cliente('12.0.0.2'), c = cliente('12.0.0.3');
  const pa = 'pidvozA' + rnd(), pb = 'pidvozB' + rnd(), pc = 'pidvozC' + rnd();
  const id = (await a('GET', `/grupo?pid=${pa}&nombre=Ana`)).data.grupo.id;
  await b('POST', '/grupo', { pid: pb, nombre: 'Beto', accion: 'unirse', id });
  await c('GET', `/grupo?pid=${pc}&nombre=Caro`); // otra lobby

  // Ana se suma a la voz; Beto todavía no
  let ra = (await a('POST', '/voz', { pid: pa, nombre: 'Ana', on: true, sesion: 'sesionana1' })).data;
  assert.equal(ra.miembros, 2);
  assert.deepEqual(ra.participantes.map((p) => p.nombre), ['Ana']);
  let rb = (await b('POST', '/voz', { pid: pb, nombre: 'Beto', on: false })).data;
  assert.equal(rb.participantes.length, 1, 'Beto ve que Ana está en la voz');

  rb = (await b('POST', '/voz', { pid: pb, nombre: 'Beto', on: true, sesion: 'sesionbeto1', mute: true })).data;
  assert.equal(rb.participantes.length, 2);
  assert.equal(rb.participantes.find((p) => p.nombre === 'Beto').mute, true);

  // señal de Ana a Beto: le llega una sola vez, con la sesión de Ana
  ra = (await a('POST', '/voz', { pid: pa, nombre: 'Ana', on: true, sesion: 'sesionana1', senales: [{ para: rb.miId, sesionPara: 'sesionbeto1', tipo: 'offer', sdp: 'v=0 oferta' }] })).data;
  rb = (await b('POST', '/voz', { pid: pb, nombre: 'Beto', on: true, sesion: 'sesionbeto1' })).data;
  assert.equal(rb.senales.length, 1);
  assert.equal(rb.senales[0].de, ra.miId);
  assert.equal(rb.senales[0].sesion, 'sesionana1');
  assert.equal(rb.senales[0].sdp, 'v=0 oferta');
  rb = (await b('POST', '/voz', { pid: pb, nombre: 'Beto', on: true, sesion: 'sesionbeto1' })).data;
  assert.equal(rb.senales.length, 0);

  // alguien de otra lobby no puede mandarle señales ni ver quién habla
  const rc = (await c('POST', '/voz', { pid: pc, nombre: 'Caro', on: true, sesion: 'sesioncaro1', senales: [{ para: rb.miId, sesionPara: 'sesionbeto1', tipo: 'offer', sdp: 'intruso' }] })).data;
  assert.deepEqual(rc.participantes.map((p) => p.nombre), ['Caro']);
  rb = (await b('POST', '/voz', { pid: pb, nombre: 'Beto', on: true, sesion: 'sesionbeto1' })).data;
  assert.equal(rb.senales.length, 0);

  // Beto sale de la voz
  await b('POST', '/voz', { pid: pb, nombre: 'Beto', on: false });
  ra = (await a('POST', '/voz', { pid: pa, nombre: 'Ana', on: true, sesion: 'sesionana1' })).data;
  assert.deepEqual(ra.participantes.map((p) => p.nombre), ['Ana']);
});
