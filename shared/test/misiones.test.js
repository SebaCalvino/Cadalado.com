import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { sumar, estado, EVENTO } from '../misiones.js';
import { getStore } from '../store.js';

function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);
const EN_EVENTO = EVENTO.desde + 3600_000;

test('misiones: se cumplen en orden y al final dan la skin de La Paloma', async () => {
  const uid = 'mis-' + rnd();
  // fuera de orden no cuenta
  assert.equal(await sumar(uid, 'kart', 1, EN_EVENTO), null);
  for (let k = 0; k < 24; k++) await sumar(uid, 'bs', 1, EN_EVENTO);
  let e = await estado(uid, EN_EVENTO);
  assert.equal(e.pasos[0].progreso, 24);
  assert.equal(e.pasos[1].estado, 'bloqueado');
  await sumar(uid, 'bs', 1, EN_EVENTO);
  e = await estado(uid, EN_EVENTO);
  assert.equal(e.pasos[0].estado, 'hecho');
  assert.equal(e.pasos[1].estado, 'actual');
  for (let k = 0; k < 10; k++) await sumar(uid, 'kart', 1, EN_EVENTO);
  for (let k = 0; k < 5; k++) await sumar(uid, 'partidas', 1, EN_EVENTO);
  await sumar(uid, 'gana', 1, EN_EVENTO);
  assert.equal(JSON.parse((await getStore().get(`skins:u:${uid}`)) || '[]').includes('paloma'), false);
  const fin = await sumar(uid, 'muro', 1, EN_EVENTO);
  assert.equal(fin.hecha, true);
  assert.ok(JSON.parse(await getStore().get(`skins:u:${uid}`)).includes('paloma'));
  e = await estado(uid, EN_EVENTO);
  assert.equal(e.hecha, true);
  assert.ok(e.pasos.every((p) => p.estado === 'hecho'));
});

test('misiones: fuera de la semana del evento no suma', async () => {
  const uid = 'mis-' + rnd();
  assert.equal(await sumar(uid, 'bs', 1, EVENTO.hasta + 1000), null);
  assert.equal(await sumar(uid, 'bs', 1, EVENTO.desde - 1000), null);
  assert.equal((await estado(uid, EVENTO.desde - 1000)).evento.activo, false);
});

test('muro: avisa a los amigos cuando publicás y a vos cuando te comentan o te responden', async () => {
  const a = cliente('7.7.7.1'), b = cliente('7.7.7.2'), c = cliente('7.7.7.3');
  const ua = 'na' + rnd(), ub = 'nb' + rnd(), uc = 'nc' + rnd();
  await a('POST', '/registro', { usuario: ua, clave: 'clave123' });
  await b('POST', '/registro', { usuario: ub, clave: 'clave123' });
  await c('POST', '/registro', { usuario: uc, clave: 'clave123' });
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub });
  await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  const { post } = (await a('POST', '/muro', { texto: 'Hola gente' })).data;
  let nb = (await b('GET', '/amigos')).data.muro;
  assert.equal(nb[0].tipo, 'post');
  assert.equal(nb[0].post, post.id);
  assert.equal(nb[0].usuario, ua);
  assert.equal((await c('GET', '/amigos')).data.muro.length, 0, 'c no es amigo: no le llega');
  // b comenta: le llega a a ("te comentaron")
  await b('POST', '/muro/responder', { id: post.id, texto: 'Buenas' });
  const na = (await a('GET', '/amigos')).data.muro;
  assert.equal(na[0].tipo, 'resp');
  assert.equal(na[0].usuario, ub);
  // c comenta: a recibe "te comentaron" y b "te respondieron"
  await c('POST', '/muro/responder', { id: post.id, texto: 'Yo también' });
  assert.equal((await a('GET', '/amigos')).data.muro[0].usuario, uc);
  nb = (await b('GET', '/amigos')).data.muro;
  assert.equal(nb[0].tipo, 'hilo');
  assert.equal(nb[0].usuario, uc);
  assert.equal((await c('GET', '/amigos')).data.muro.length, 0, 'a uno no le avisan lo que hace él mismo');
});
