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
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('misiones: se cumplen en orden y al final dan la skin de La Paloma', async () => {
  const uid = 'mis-' + rnd();
  // fuera de orden no cuenta: primero publicar, después cazar palomas
  assert.equal(await sumar(uid, 'bs', 1, EN_EVENTO), null);
  let e = await estado(uid, EN_EVENTO);
  assert.equal(e.pasos.length, 3);
  assert.equal(e.pasos[0].texto.includes('publicación'), true);
  assert.equal(e.pasos[1].estado, 'bloqueado');
  await sumar(uid, 'foto', 1, EN_EVENTO);
  for (let k = 0; k < 6; k++) await sumar(uid, 'bs', 1, EN_EVENTO);
  e = await estado(uid, EN_EVENTO);
  assert.equal(e.pasos[0].estado, 'hecho');
  assert.equal(e.pasos[1].progreso, 6);
  await sumar(uid, 'bs', 1, EN_EVENTO);
  for (let k = 0; k < 4; k++) await sumar(uid, 'amigos', 1, EN_EVENTO);
  assert.equal(JSON.parse((await getStore().get(`skins:u:${uid}`)) || '[]').includes('paloma'), false);
  const fin = await sumar(uid, 'amigos', 1, EN_EVENTO);
  assert.equal(fin.hecha, true);
  assert.ok(JSON.parse(await getStore().get(`skins:u:${uid}`)).includes('paloma'));
  e = await estado(uid, EN_EVENTO);
  assert.equal(e.hecha, true);
  assert.ok(e.pasos.every((p) => p.estado === 'hecho'));
});

test('misiones: publicar con foto y texto, y partidas que cuentan solo si son con un amigo', async () => {
  const a = cliente('7.7.8.1'), b = cliente('7.7.8.2');
  const ua = 'ma' + rnd(), ub = 'mb' + rnd();
  const ra = (await a('POST', '/registro', { usuario: ua, clave: 'clave123', nombre: 'Ana' + rnd() })).data;
  const rb = (await b('POST', '/registro', { usuario: ub, clave: 'clave123', nombre: 'Beto' + rnd() })).data;
  const ida = ra.usuario.id, idb = rb.usuario.id;
  await getStore().set(`mision:paloma:${ida}`, JSON.stringify({ paso: 1, progreso: 0, hecha: false }));
  if (Date.now() < EVENTO.desde || Date.now() >= EVENTO.hasta) return; // fuera de la semana del evento no hay nada que probar acá
  // solo texto no alcanza; con foto y texto, sí
  await a('POST', '/muro', { texto: 'sin foto' });
  assert.equal((await estado(ida)).pasos[0].estado, 'actual');
  await a('POST', '/muro', { texto: 'con foto', foto: PNG });
  assert.equal((await estado(ida)).pasos[0].estado, 'hecho');
  assert.equal((await estado(ida)).pasos[1].estado, 'hecho', 'las palomas que ya había cazado no se repiten');
  const { registrarPartida, anotarJuntos } = await import('../cuenta.js');
  // una partida sin amigos no cuenta
  await registrarPartida(ida, { juego: 'royale', resultado: 'derrota', rivales: ['Bot'] });
  assert.equal((await estado(ida)).pasos[2].progreso, 0);
  // con un amigo en la misma sala, sí
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub });
  await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  await anotarJuntos([ida, idb]);
  await registrarPartida(ida, { juego: 'royale', resultado: 'derrota', rivales: [rb.usuario.nombre, 'Bot'] });
  assert.equal((await estado(ida)).pasos[2].progreso, 1);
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

test('misiones: quien venía del orden viejo no pierde lo hecho', async () => {
  // estaba cazando palomas (3 de 7): ahora primero publica y después recupera esas 3
  const a = 'mig-' + rnd();
  await getStore().set(`mision:paloma:${a}`, JSON.stringify({ paso: 0, progreso: 3, hecha: false }));
  let e = await estado(a, EN_EVENTO);
  assert.equal(e.pasos[0].estado, 'actual');
  await sumar(a, 'foto', 1, EN_EVENTO);
  e = await estado(a, EN_EVENTO);
  assert.equal(e.pasos[1].estado, 'actual');
  assert.equal(e.pasos[1].progreso, 3);
  // ya había cazado y publicado: sigue donde estaba
  const b = 'mig-' + rnd();
  await getStore().set(`mision:paloma:${b}`, JSON.stringify({ paso: 2, progreso: 1, hecha: false }));
  const eb = await estado(b, EN_EVENTO);
  assert.equal(eb.pasos[2].estado, 'actual');
  assert.equal(eb.pasos[2].progreso, 1);
});

test('misiones: el podio lista a los que completaron, en orden', async () => {
  const { podio } = await import('../misiones.js');
  const antes = (await podio()).total;
  const completar = async (uid, t) => {
    await sumar(uid, 'foto', 1, t);
    for (let k = 0; k < 7; k++) await sumar(uid, 'bs', 1, t);
    for (let k = 0; k < 5; k++) await sumar(uid, 'amigos', 1, t);
  };
  const a = 'pod-a-' + rnd(), b = 'pod-b-' + rnd();
  await completar(b, EN_EVENTO + 2000);
  await completar(a, EN_EVENTO + 1000);
  const p = await podio();
  assert.equal(p.total, antes + 2);
  const t = p.lista.map((x) => x.cuando);
  assert.deepEqual(t, [...t].sort((x, y) => x - y), 'ordenado por cuándo lo terminó');
  const e = await estado(a, EN_EVENTO);
  assert.equal(e.hecha, true);
  assert.equal(e.podio.total, antes + 2);
});

test('tienda: quien ya había canjeado quieneschapamax conserva las skins (sin la paloma ni las secretas)', async () => {
  const c = cliente('13.0.0.' + Math.floor(Math.random() * 200));
  const usuario = 'qc' + rnd();
  await c('POST', '/registro', { usuario, nombre: 'Q', clave: 'clave123' });
  const uid = await getStore().get(`uname:${usuario}`);
  await getStore().set(`codigo:quieneschapamax:${uid}`, '1');
  const pid = 'pid-' + rnd() + rnd();
  const r = await c('GET', `/tienda?pid=${pid}`);
  assert.equal(r.status, 200);
  assert.ok(!r.data.mias.includes('paloma'));
  assert.ok(!r.data.mias.includes('asman') && !r.data.mias.includes('cyborg'));
  assert.ok(r.data.mias.length > 10);
});

test('misiones: quien estaba en las misiones que se sacaron queda con el operativo completo', async () => {
  const uid = 'mis-viejo-' + rnd();
  await getStore().set(`mision:${EVENTO.id}:${uid}`, JSON.stringify({ paso: 4, progreso: 2, hecha: false, v: 2 }));
  const e = await estado(uid, EN_EVENTO);
  assert.equal(e.hecha, true);
  assert.ok(JSON.parse(await getStore().get(`skins:u:${uid}`)).includes('paloma'));
  const { podio } = await import('../misiones.js');
  assert.ok((await podio()).total >= 1);
});

test('podio: las cuentas de muestra salen en el podio y no se puede entrar con ellas', async () => {
  const { podio } = await import('../misiones.js');
  const p = await podio();
  const nombres = p.lista.map((x) => x.nombre);
  for (const n of ['el que duerme', 'tomi', 'teclado roto']) assert.ok(nombres.includes(n), n);
  const a = cliente('7.7.9.' + Math.floor(Math.random() * 200));
  for (const clave of ['', 'x', 'clave123', 'undefined']) assert.equal((await a('POST', '/entrar', { usuario: 'zzzzzzzz', clave })).status, 401);
  const e = await a('GET', '/perfil?usuario=zzzzzzzz');
  assert.equal(e.status, 200);
});

// ---------------------------------------------------------------- Misión Steve y la leyenda del inframundo
test('Misión Steve: tres pasos en orden (triples, victorias y el muro) y da la skin; ganarle a Poppy ya no es parte', async () => {
  const { sumarSteve, partidoContraPoppy, estado } = await import('../misiones.js');
  const uid = 'steve' + Math.random().toString(36).slice(2);
  assert.equal(await sumarSteve(uid, 'muro'), false, 'el muro no cuenta antes de tiempo');
  let e = (await estado(uid)).esteban;
  assert.equal(e.pasos.length, 3);
  assert.ok(!e.pasos.some((p) => /Poppy en el inframundo/.test(p.texto)));
  await partidoContraPoppy({ nivel: 1, gano: true, marcador: [30, 10], jugadores: [{ uid, nombre: 'X', pts: 9, triples: 3 }] });
  e = (await estado(uid)).esteban;
  assert.equal(e.pasos[0].progreso, 3, 'los triples cuentan');
  await sumarSteve(uid, 'triples', 12);
  for (let i = 0; i < 5; i++) await sumarSteve(uid, 'victorias');
  assert.equal(await sumarSteve(uid, 'muro'), true);
  e = (await estado(uid)).esteban;
  assert.ok(e.hecha);
});

test('Misión Steve: el avance guardado con el paso de Poppy se corre un lugar', async () => {
  const { estado } = await import('../misiones.js');
  const { getStore } = await import('../store.js');
  const uid = 'stevev' + Math.random().toString(36).slice(2);
  await getStore().set(`mision:steve:${uid}`, JSON.stringify({ paso: 2, progreso: 2, hecha: false })); // iba por las victorias
  const e = (await estado(uid)).esteban;
  assert.equal(e.pasos[1].estado, 'actual');
  assert.equal(e.pasos[1].progreso, 2);
});

test('La leyenda: ganarle a Poppy en Imposible da 50.000 fichas y la skin una sola vez, y entra al altar y los rankings', async () => {
  const { partidoContraPoppy, leyenda } = await import('../misiones.js');
  const { saldo, quien } = await import('../../games/casino/lib/fichas.js');
  const uid = 'ley' + Math.random().toString(36).slice(2);
  const antes = await saldo(quien(null, uid));
  assert.equal((await partidoContraPoppy({ nivel: 4, gano: true, marcador: [40, 39], jugadores: [{ uid, nombre: 'Leyenda', pts: 20 }] })).premio, false, 'El 23 no alcanza');
  const r = await partidoContraPoppy({ nivel: 5, gano: true, marcador: [41, 40], jugadores: [{ uid, nombre: 'Leyenda', pts: 25 }, { nombre: 'Milei' }] });
  assert.ok(r.premio);
  assert.equal((await saldo(quien(null, uid))) - antes, 50_000);
  assert.equal((await partidoContraPoppy({ nivel: 5, gano: true, marcador: [41, 40], jugadores: [{ uid, nombre: 'Leyenda', pts: 25 }] })).premio, false, 'una sola vez');
  const l = await leyenda();
  assert.ok(l.campeones.some((c) => c.pts === 25));
  assert.ok(l.equipos.some((e) => e.nombres.includes('Milei') && e.gano));
});
