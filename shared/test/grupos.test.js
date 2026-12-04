import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { haxball } from '../../games/haxball/lib/haxball.js';

function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);

test('grupos: sin cuenta, lobby abierta, otro se une con la flechita, el líder arranca y van todos', async () => {
  const a = cliente('11.0.0.1'), b = cliente('11.0.0.2');
  const pa = 'pidgrupoA' + rnd(), pb = 'pidgrupoB' + rnd();
  let r = await a('GET', `/grupo?pid=${pa}&nombre=Ana`);
  const id = r.data.grupo.id;
  assert.equal(r.data.grupo.soyLider, true);
  await a('POST', '/grupo', { pid: pa, accion: 'abierto', valor: true });
  r = await b('GET', `/grupos?pid=${pb}`);
  assert.ok(r.data.abiertos.some((g) => g.id === id), 'se ve en las lobbys abiertas');
  r = await b('POST', '/grupo', { pid: pb, nombre: 'Beto', accion: 'unirse', id });
  assert.equal(r.data.grupo.miembros.length, 2);
  // los gestos de cada uno los ven los demás
  await b('POST', '/grupo', { pid: pb, accion: 'gesto', gesto: 'baila' });
  r = await a('GET', `/grupo?pid=${pa}&nombre=Ana`);
  assert.equal(r.data.grupo.miembros.find((m) => m.nombre === 'Beto').gesto.id, 'baila');
  assert.equal((await b('POST', '/grupo', { pid: pb, accion: 'gesto', gesto: '<script>' })).status, 400);
  assert.equal((await b('POST', '/grupo', { pid: pb, accion: 'jugar', url: '/royale/' })).status, 403);
  assert.equal((await b('POST', '/grupo', { pid: pb, accion: 'config', bots: 4 })).status, 403);
  assert.equal((await a('POST', '/grupo', { pid: pa, accion: 'jugar', url: '/haxball/sala/ABCDE' })).status, 400);
  await a('POST', '/grupo', { pid: pa, accion: 'juego', juego: 'haxball' });
  await a('POST', '/grupo', { pid: pa, accion: 'config', bots: 2, minutos: 5, goles: 7 });
  const creado = await haxball.handle(new Request('http://localhost/api/haxball/crear', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pid: pa, nombre: 'Ana', opciones: { bots: 2, minutos: 5, goles: 7 } }) }));
  const { code } = await creado.json();
  assert.equal((await a('POST', '/grupo', { pid: pa, accion: 'jugar', url: `/haxball/sala/${code}` })).status, 200);
  r = await b('GET', `/grupo?pid=${pb}&nombre=Beto`);
  assert.equal(r.data.grupo.ir.url, `/haxball/sala/${code}`);
  assert.equal(r.data.grupo.config.goles, 7);
  // el líder se va: queda Beto de líder
  await a('POST', '/grupo', { pid: pa, accion: 'salir' });
  r = await b('GET', `/grupo?pid=${pb}&nombre=Beto`);
  assert.equal(r.data.grupo.soyLider, true);
});

test('grupos: con cuenta se invita a un amigo y ve la lobby del amigo', async () => {
  const a = cliente('11.0.1.1'), b = cliente('11.0.1.2');
  const ua = 'gra' + rnd(), ub = 'grb' + rnd();
  await a('POST', '/registro', { usuario: ua, nombre: 'Ana', clave: 'secreta1' });
  await b('POST', '/registro', { usuario: ub, nombre: 'Beto', clave: 'secreta1' });
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub });
  await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  const id = (await a('GET', '/grupo')).data.grupo.id;
  assert.equal((await a('POST', '/grupo', { accion: 'invitar', usuario: ub })).status, 200);
  let r = await b('GET', '/grupo');
  assert.equal(r.data.invitaciones[0].grupo, id);
  r = await b('GET', '/grupos');
  assert.equal(r.data.amigos[0].grupo.id, id);
});

test('tienda: se compra una skin en venta con las fichas del casino y no se puede pagar dos veces', async () => {
  const a = cliente('11.0.0.9');
  const pid = 'pidtienda' + rnd();
  let r = await a('GET', `/tienda?pid=${pid}`);
  assert.equal(r.data.saldo, 8_000);
  const { PRECIO_RAREZA } = await import('../tienda.js');
  assert.ok(r.data.skins.filter((s) => !s.mision && !s.fija && s.precio).every((s) => s.precio === PRECIO_RAREZA[s.rareza]), 'precio según la rareza');
  assert.ok(!r.data.skins.some((s) => s.id === 'esteban' || s.id === 'poppy'), 'Steve (su misión se borró) solo lo ve quien lo tiene, y Poppy se borró');
  assert.equal(r.data.destacadas.length, 7);
  assert.deepEqual(r.data.fijas, ['guardian', 'pedro'], 'Warden y Peter Griffin, siempre a la venta en su fila');
  assert.equal(r.data.skins.find((s) => s.id === 'guardian')?.precio, 10_000, 'el Warden sale 10.000');
  assert.ok(r.data.skins.filter((s) => s.fija && s.id !== 'guardian').every((s) => s.precio >= 15_000), 'las otras fijas son caras');
  assert.equal(r.data.skins.find((s) => s.id === 'guardian')?.rareza, 'epica', 'el Warden es épico');
  assert.ok(['glinsky', 'julo', 'faur', 'marti', 'sandra', 'angeles'].every((id) => r.data.skins.find((s) => s.id === id)?.rareza === 'legendaria'), 'los que volvieron son legendarios');
  assert.equal(r.data.diarias.length, 5);
  const rarezas = [...r.data.destacadas, ...r.data.diarias].filter((id) => !r.data.fijas.includes(id)).map((id) => r.data.skins.find((x) => x.id === id).rareza);
  assert.equal(rarezas.filter((x) => x === 'mitica').length, 1);
  assert.equal(rarezas.filter((x) => x === 'legendaria').length, 2);
  assert.ok(r.data.skins.every((s) => s.frase), 'todas tienen su frase');
  const venta = [...r.data.destacadas, ...r.data.diarias];
  const barata = r.data.skins.filter((s) => r.data.diarias.includes(s.id)).sort((x, y) => x.precio - y.precio)[0];
  r = await a('POST', '/tienda/comprar', { pid, skin: barata.id });
  assert.equal(r.data.saldo, 8_000 - barata.precio);
  assert.deepEqual(r.data.mias, ['chapa', barata.id]); // Chapa Max la tiene todo el mundo
  r = await a('POST', '/tienda/comprar', { pid, skin: barata.id });
  assert.equal(r.data.saldo, 8_000 - barata.precio, 'comprarla otra vez no cobra');
  const { SKINS } = await import('../tienda.js');
  const fuera = SKINS.map((x) => x.id).find((id) => !venta.includes(id));
  r = await a('POST', '/tienda/comprar', { pid, skin: fuera });
  assert.equal(r.status, 400, 'lo que no está en venta hoy no se compra');
  assert.equal((await a('GET', `/tienda?pid=${pid}`)).data.saldo, 8_000 - barata.precio);
});

test('tienda: la rotación es fija por día, cambia entre días y vende solo una selección', async () => {
  const { rotacion, enVenta, SKINS } = await import('../tienda.js');
  const cantidad = 12;
  assert.deepEqual(rotacion(20800), rotacion(20800));
  const distintas = new Set(Array.from({ length: 10 }, (_, i) => enVenta(20800 + i).join()));
  assert.ok(distintas.size >= 8);
  for (let d = 20800; d < 20900; d++) {
    const v = enVenta(d);
    assert.equal(new Set(v).size, cantidad);
    assert.ok(v.length < SKINS.length); // nunca se vende todo el catálogo
  }
  // cambia de verdad de un día al otro: la mítica no se repite dos días seguidos, siempre entran al menos 4
  // skins que ayer no estaban y en promedio se renueva la mitad
  let nuevas = 0;
  for (let d = 20800; d < 20900; d++) {
    const hoy = rotacion(d), man = rotacion(d + 1);
    assert.notEqual(hoy.destacadas[0], man.destacadas[0], `la mítica se repitió el día ${d}`);
    const ayer = new Set(enVenta(d)), n = enVenta(d + 1).filter((id) => !ayer.has(id)).length;
    assert.ok(n >= 4, `el día ${d + 1} casi no cambió`);
    nuevas += n;
  }
  assert.ok(nuevas / 100 >= 6);
});

test('tienda: regalar una skin de hoy a un amigo y le avisa', async () => {
  const a = cliente('11.0.0.21'), b = cliente('11.0.0.22');
  const ua = 'rega' + rnd(), ub = 'regb' + rnd();
  await a('POST', '/registro', { usuario: ua, nombre: 'Ana', clave: 'clave123' });
  await b('POST', '/registro', { usuario: ub, nombre: 'Beto', clave: 'clave123' });
  const pa = 'pidregaloA' + rnd(), pb = 'pidregaloB' + rnd();
  let r = await a('GET', `/tienda?pid=${pa}`);
  const id = r.data.diarias.map((x) => r.data.skins.find((s) => s.id === x)).sort((x, y) => x.precio - y.precio)[0].id;
  assert.equal((await a('POST', '/tienda/regalar', { pid: pa, skin: id, para: ub })).status, 403, 'solo a amigos');
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub });
  await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  r = await a('POST', '/tienda/regalar', { pid: pa, skin: id, para: ub });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.para, 'Beto');
  r = await b('GET', `/tienda?pid=${pb}`);
  assert.ok(r.data.mias.includes(id), 'le llegó');
  assert.equal(r.data.regalos[0].de, 'Ana');
  assert.equal((await b('GET', `/tienda?pid=${pb}`)).data.regalos.length, 0, 'el aviso sale una sola vez');
  assert.equal((await a('POST', '/tienda/regalar', { pid: pa, skin: id, para: ub })).status, 400, 'ya la tiene');
});

test('premios: cada partida deja fichas, más si ganás, con tope diario', async () => {
  const { premiar, PREMIOS, TOPE_DIARIO } = await import('../premios.js');
  const { saldo, quien } = await import('../../games/casino/lib/fichas.js');
  const pid = 'pidpremio' + rnd();
  assert.equal(await premiar(pid, null, 'victoria', 100), PREMIOS.victoria + 100);
  assert.equal(await premiar(pid, null, 'derrota'), PREMIOS.derrota);
  assert.equal(await premiar(pid, null, 'abortada'), 0);
  assert.equal(await saldo(quien(pid)), 8_000 + PREMIOS.victoria + 100 + PREMIOS.derrota);
  for (let i = 2; i < TOPE_DIARIO; i++) await premiar(pid, null, 'derrota');
  assert.equal(await premiar(pid, null, 'victoria'), 0, 'pasado el tope no paga');
});

test('tienda: los códigos de creador ya no existen; el creador carga fichas por la API', async () => {
  const a = cliente('11.0.0.31');
  const pid = 'pidcodigo' + rnd();
  await a('POST', '/registro', { usuario: 'cod' + rnd(), nombre: 'Coco', clave: 'clave123' });
  for (const codigo of ['Opusreligioso', 'Ad1min', 'QuienesChapaMax', 'quierolaskin']) assert.equal((await a('POST', '/tienda/codigo', { pid, codigo })).status, 404, codigo);
  assert.equal((await a('POST', '/fichas/cargar', { pid, monto: 1000 })).status, 403, 'una cuenta común no se carga fichas');
  assert.equal((await a('GET', `/tienda?pid=${pid}`)).data.creador, false);
});

test('lobby: consultas simultáneas no pierden gestos ni cambios de look', async () => {
  const a = cliente('12.0.0.1'), b = cliente('12.0.0.2');
  const pa = 'syncA' + rnd(), pb = 'syncB' + rnd();
  const id = (await a('GET', `/grupo?pid=${pa}&nombre=Ana`)).data.grupo.id;
  await b('POST', '/grupo', { pid: pb, nombre: 'Beto', accion: 'unirse', id });
  await Promise.all([
    a('GET', `/grupo?pid=${pa}&nombre=Ana`),
    b('POST', '/grupo', { pid: pb, nombre: 'Beto', accion: 'gesto', gesto: 'baila' }),
    b('GET', `/grupo?pid=${pb}&nombre=Beto&look=${encodeURIComponent(JSON.stringify({npc:'batata'}))}`),
  ]);
  const grupo = (await a('GET', `/grupo?pid=${pa}&nombre=Ana`)).data.grupo;
  const amigo = grupo.miembros.find(m => !m.yo);
  assert.equal(amigo.look.npc, 'batata');
  assert.equal(amigo.gesto.id, 'baila');
  assert.ok(amigo.gesto.ts > Date.now(), 'el inicio se agenda para que lo reciban ambos');
});

test('lobby: descarta una sala borrada en lugar de redirigir de nuevo', async () => {
  const { getStore } = await import('../store.js');
  const a = cliente('12.0.0.3'), pid = 'missing' + rnd();
  const id = (await a('GET', `/grupo?pid=${pid}`)).data.grupo.id;
  const g = JSON.parse(await getStore().get(`grupo:${id}`));
  g.ir = { url: '/royale/sala/NOEXISTE', ts: Date.now() };
  await getStore().set(`grupo:${id}`, JSON.stringify(g));
  assert.equal((await a('GET', `/grupo?pid=${pid}`)).data.grupo.ir, null);
});

test('amigos sugeridos: los que jugaron juntos y los amigos de tus amigos', async () => {
  const a = cliente('11.0.0.41'), b = cliente('11.0.0.42'), c = cliente('11.0.0.43');
  const ua = 'suga' + rnd(), ub = 'sugb' + rnd(), uc = 'sugc' + rnd();
  await a('POST', '/registro', { usuario: ua, nombre: 'Ana', clave: 'clave123' });
  await b('POST', '/registro', { usuario: ub, nombre: 'Beto', clave: 'clave123' });
  await c('POST', '/registro', { usuario: uc, nombre: 'Caro', clave: 'clave123' });
  assert.equal((await cliente('11.0.0.44')('GET', '/sugeridos')).status, 401, 'pide cuenta');
  // Ana y Beto comparten lobby
  const id = (await a('GET', `/grupo?pid=pidsugA${rnd()}`)).data.grupo.id;
  await b('POST', '/grupo', { pid: 'pidsugB' + rnd(), accion: 'unirse', id });
  let r = await a('GET', '/sugeridos');
  assert.ok(r.data.recientes.some((x) => x.usuario === ub), 'Beto: jugaron juntos');
  // Beto se hace amigo de Caro: Caro aparece como "quizás la conozcas" para Ana... si Ana es amiga de Beto
  await b('POST', '/amigos', { accion: 'pedir', usuario: uc }); await c('POST', '/amigos', { accion: 'aceptar', usuario: ub });
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub }); await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  r = await a('GET', '/sugeridos');
  assert.ok(!r.data.recientes.some((x) => x.usuario === ub), 'los amigos ya no se sugieren');
  const caro = r.data.conocidos.find((x) => x.usuario === uc);
  assert.ok(caro && caro.comunes === 1, 'Caro: amiga de un amigo');
});

test('amigos sugeridos: también todos los que están en línea ahora (menos vos y tus amigos)', async () => {
  const a = cliente('11.0.0.51'), b = cliente('11.0.0.52');
  const ua = 'onla' + rnd(), ub = 'onlb' + rnd();
  await a('POST', '/registro', { usuario: ua, nombre: 'Ana', clave: 'clave123' });
  await b('POST', '/registro', { usuario: ub, nombre: 'Beto', clave: 'clave123' });
  await b('GET', '/yo'); // Beto anda por el club
  let r = await a('GET', '/sugeridos');
  assert.ok(r.data.enLinea.some((x) => x.usuario === ub), 'Beto aparece en línea');
  assert.ok(!r.data.enLinea.some((x) => x.usuario === ua), 'vos no');
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub }); await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  r = await a('GET', '/sugeridos');
  assert.ok(!r.data.enLinea.some((x) => x.usuario === ub), 'los amigos no se repiten');
});

test('cofre diario: una vez por día, sale del pool de 12 y la garantía da legendaria o mejor', async () => {
  const { poolCofre, sortearCofre, GARANTIA, SKINS } = await import('../tienda.js');
  const pool = poolCofre();
  assert.equal(pool.length, 12);
  const rar = (id) => SKINS.find((s) => s.id === id).rareza;
  assert.equal(pool.filter((id) => rar(id) === 'mitica').length, 1);
  assert.equal(pool.filter((id) => rar(id) === 'legendaria').length, 2);
  for (let i = 0; i < 50; i++) assert.ok(['mitica', 'legendaria'].includes(rar(sortearCofre(pool, Math.random, true))), 'garantizada');
  const a = cliente('11.0.0.61');
  const pid = 'pidcofre' + rnd();
  let r = await a('GET', `/tienda?pid=${pid}`);
  assert.equal(r.data.cofre.disponible, true);
  assert.equal(r.data.cofre.pool, undefined, 'lo de adentro no se ve antes de abrir');
  assert.equal(r.data.cofre.garantiaEn, GARANTIA + 1);
  r = await a('POST', '/tienda/cofre', { pid });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(pool.includes(r.data.skin));
  assert.equal(r.data.pool.length, 12, 'al abrir se ve lo que había');
  assert.notDeepEqual(poolCofre(20900), poolCofre(20901), 'cambia cada día');
  assert.ok(r.data.mias.includes(r.data.skin), 'la skin queda tuya');
  assert.equal(r.data.cofre.disponible, false);
  assert.equal((await a('POST', '/tienda/cofre', { pid })).status, 409, 'una vez por día');
  assert.equal((await a('GET', `/tienda?pid=${pid}`)).data.cofre.ultimo.skin, r.data.skin);
});

test('tienda: la skin de Asman se borró: no existe ni para quien la tenía', async () => {
  const { SKINS, SECRETAS, poolCofre, enVenta } = await import('../tienda.js');
  const { NPCS, POR_ID } = await import('../public/npcs.js');
  assert.ok(!SKINS.some((s) => s.id === 'asman') && !SECRETAS.some((s) => s.id === 'asman') && !NPCS.some((n) => n.id === 'asman') && !POR_ID.asman);
  for (let d = 0; d < 60; d++) assert.ok(!poolCofre(20000 + d).includes('asman') && !enVenta(20000 + d).includes('asman'));
  const a = cliente('11.0.9.1');
  const ua = 'sec' + rnd(), pid = 'pidsecr' + rnd();
  await a('POST', '/registro', { usuario: ua, nombre: 'Ana', clave: 'secreta1' });
  const { getStore } = await import('../store.js');
  const uid = await getStore().get(`uname:${ua}`);
  await getStore().set(`skins:u:${uid}`, JSON.stringify(['asman', 'dobro'])); // la tenía de antes
  const r = await a('GET', `/tienda?pid=${pid}`);
  assert.ok(!r.data.mias.includes('asman') && r.data.mias.includes('dobro'));
  assert.ok(!r.data.skins.some((s) => s.id === 'asman'));
  assert.equal((await a('POST', '/tienda/codigo', { pid, codigo: 'fuera de mi despacho' })).status, 404, 'ya no hay canje');
});

test('tienda: las comunes de antes ya no se venden y Bruno Roth es mítico', async () => {
  const { SKINS, RETIRADAS, poolCofre } = await import('../tienda.js');
  for (const id of ['capitan', 'chapa', 'claude']) {
    assert.ok(!SKINS.some((x) => x.id === id), id + ' no está en venta');
    assert.ok(RETIRADAS.some((x) => x.id === id));
  }
  assert.equal(SKINS.find((x) => x.id === 'brunorot').rareza, 'mitica');
  assert.equal(SKINS.find((x) => x.id === 'mati').rareza, 'legendaria');
  assert.equal(poolCofre(20800).length, 12);
});

test('fichas: se regalan solo a amigos, con mínimo, máximo y tope por día', async () => {
  const a = cliente('11.0.0.31'), b = cliente('11.0.0.32');
  const ua = 'fica' + rnd(), ub = 'ficb' + rnd();
  await a('POST', '/registro', { usuario: ua, nombre: 'Ana', clave: 'clave123' });
  await b('POST', '/registro', { usuario: ub, nombre: 'Beto', clave: 'clave123' });
  const pa = 'pidfichasA' + rnd(), pb = 'pidfichasB' + rnd();
  assert.equal((await a('POST', '/fichas/regalar', { pid: pa, para: ub, monto: 1000 })).status, 403, 'solo a amigos');
  await a('POST', '/amigos', { accion: 'pedir', usuario: ub });
  await b('POST', '/amigos', { accion: 'aceptar', usuario: ua });
  assert.equal((await a('POST', '/fichas/regalar', { pid: pa, para: ub, monto: 50 })).status, 400, 'mínimo');
  assert.equal((await a('POST', '/fichas/regalar', { pid: pa, para: ub, monto: 60_000 })).status, 400, 'máximo');
  assert.equal((await a('POST', '/fichas/regalar', { pid: pa, para: ub, monto: 9_000 })).status, 400, 'no le alcanza');
  let r = await a('POST', '/fichas/regalar', { pid: pa, para: ub, monto: 3_000 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.saldo, 5_000);
  r = await b('GET', `/fichas?pid=${pb}`);
  assert.equal(r.data.saldo, 11_000);
  r = await b('GET', '/amigos');
  assert.ok(r.data.muro.some((n) => n.tipo === 'fichas' && n.monto === 3_000));
});

test('tienda: ya no hay códigos de creador; el creador se carga fichas y regala sin tope', async () => {
  const { cargarFichas, regalarFichas, CARGA_MAX } = await import('../tienda.js');
  const u = { id: 'qls' + rnd(), usuario: 'qls' };
  await assert.rejects(cargarFichas('pidqls' + rnd(), u, 1000), /solo para la cuenta del creador/);
  const yo = { id: 'creador' + rnd(), usuario: 'elcreador', nombre: 'El creador' };
  const pid = 'pidcreador' + rnd();
  let r = await cargarFichas(pid, yo, 500_000);
  assert.equal(r.saldo, 508_000);
  await assert.rejects(cargarFichas(pid, yo, CARGA_MAX + 1), /Como mucho/);
  await assert.rejects(cargarFichas(pid, yo, 0), /Poné cuántas/);
  // regala más que el tope común (50.000 por vez, 100.000 por día) a un amigo
  const amigo = { id: 'amigocre' + rnd(), usuario: 'amigocre' + rnd(), nombre: 'Amigo' };
  const { getStore } = await import('../store.js');
  const s = getStore();
  await s.set(`u:${amigo.id}`, JSON.stringify(amigo));
  await s.set(`uname:${amigo.usuario}`, amigo.id);
  await s.hset(`amigos:${yo.id}`, amigo.id, 'amigo');
  r = await regalarFichas(pid, yo, amigo.usuario, 300_000);
  assert.equal(r.monto, 300_000);
  r = await regalarFichas(pid, yo, amigo.usuario, 150_000);
  assert.equal(r.saldo, 58_000);
});
