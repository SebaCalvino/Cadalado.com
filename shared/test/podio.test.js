// Podio de horas: la semana cierra una sola vez, paga 100k/50k/30k/15k/15k, los tres primeros llevan el
// verificado verde (con color de nombre) y la leyenda (el que más jugó en la historia) se corona cada mes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { getStore } from '../store.js';
import { anotarSemana, recoronarLeyenda, LIMPIEZA, tablaHistorica, sacarHorasInactivas, igualarSemana, tiempoRespaldado, DESDE_TIEMPO, ESPERA_SEG, TOPE_PARTIDA, cerrarSemana, coronarLeyenda, verificarSalon, verPodio, premiosNuevos, semanaDe, inicioSemana, finSemana, PREMIOS_SEMANA } from '../podio.js';
import { saldo, quien } from '../../games/casino/lib/fichas.js';

function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(new Request('http://localhost/api/club' + ruta, { method: metodo, headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip }, body: body ? JSON.stringify(body) : undefined }));
    const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);

test('podio: semana de lunes a domingo en hora argentina', () => {
  assert.equal(semanaDe(Date.parse('2026-12-02T15:00:00-03:00')), '2026-11-30');
  assert.equal(semanaDe(Date.parse('2026-11-30T00:30:00-03:00')), '2026-11-30', 'el lunes a la madrugada ya es la semana nueva');
  assert.equal(semanaDe(Date.parse('2026-11-29T23:59:00-03:00')), '2026-11-23', 'el domingo a la noche es la anterior');
  assert.equal(finSemana('2026-11-30') - inicioSemana('2026-11-30'), 7 * 86_400_000);
});

test('podio: cierre semanal, premios, verificado verde, color de nombre y la leyenda', async () => {
  const jugadores = [];
  for (let i = 0; i < 6; i++) {
    const api = cliente(`31.0.0.${i + 1}`);
    const usuario = 'pod' + i + rnd();
    await api('POST', '/registro', { usuario, nombre: 'Pod' + i, clave: 'clave123' });
    const yo = (await api('GET', '/yo')).data.usuario;
    jugadores.push({ api, usuario, id: yo.id });
  }
  // una semana del futuro (para no chocar con otras pruebas): el lunes siguiente se cierra
  const enSemana = Date.parse('2031-03-05T12:00:00-03:00');
  const lunesSig = Date.parse('2031-03-10T10:00:00-03:00');
  for (const [i, j] of jugadores.entries()) await anotarSemana(j.id, (10 - i) * 3600, enSemana); // el 0 jugó más
  const antes = await Promise.all(jugadores.map((j) => saldo(quien(null, j.id))));

  // antes de cerrar: el podio de esa semana muestra el orden
  const vista = await verPodio(jugadores[0].id, enSemana);
  assert.equal(vista.semana.lista[0].usuario, jugadores[0].usuario);
  assert.equal(vista.semana.lista[0].yo, true);
  assert.deepEqual(vista.semana.premios, PREMIOS_SEMANA);

  const ganadores = await cerrarSemana(lunesSig);
  assert.equal(ganadores.length, 5, 'cobran los cinco primeros');
  assert.equal(await cerrarSemana(lunesSig + 60_000), null, 'se paga una sola vez');
  const despues = await Promise.all(jugadores.map((j) => saldo(quien(null, j.id))));
  assert.deepEqual(despues.map((d, i) => d - antes[i]), [100_000, 75_000, 50_000, 35_000, 35_000, 0]);

  // los tres primeros llevan el verde; el cuarto no
  const yo0 = (await jugadores[0].api('GET', '/yo')).data.usuario;
  const yo3 = (await jugadores[3].api('GET', '/yo')).data.usuario;
  assert.equal(yo0.verde, true);
  assert.equal(yo0.admin, false, 'no es el azul de los creadores');
  assert.equal(yo3.verde, false);

  // color de nombre: el verificado puede, el otro no
  let r = await jugadores[0].api('POST', '/perfil', { colorNombre: '#FF4FA3' });
  assert.equal(r.status, 200);
  assert.equal((await jugadores[0].api('GET', '/yo')).data.usuario.colorNombre, '#ff4fa3');
  r = await jugadores[3].api('POST', '/perfil', { colorNombre: '#ff4fa3' });
  assert.equal(r.status, 403);

  // el festejo llega una vez
  const p = await premiosNuevos(jugadores[1].id, lunesSig);
  assert.equal(p.length, 1);
  assert.equal(p[0].puesto, 2);
  assert.equal(p[0].fichas, 75_000);
  assert.equal(p[0].verde, true);
  assert.equal((await premiosNuevos(jugadores[1].id, lunesSig)).length, 0);

  // leyenda: el que más jugó en la historia, una vez por mes
  await getStore().hset(`tiempo:${jugadores[5].id}`, 'haxball', String(10 ** 9));
  const saldoLey = await saldo(quien(null, jugadores[5].id));
  const ley = await coronarLeyenda(Date.parse('2031-04-02T12:00:00-03:00'));
  assert.equal(ley.usuario, jugadores[5].usuario);
  assert.equal(await coronarLeyenda(Date.parse('2031-04-20T12:00:00-03:00')), null, 'una por mes');
  assert.equal((await saldo(quien(null, jugadores[5].id))) - saldoLey, 50_000);
  assert.equal((await jugadores[5].api('GET', '/yo')).data.usuario.verde, true);

  // salón de la fama: el top 3 de la historia queda verificado hasta el lunes siguiente
  await getStore().hset(`tiempo:${jugadores[4].id}`, 'royale', String(10 ** 9 - 1));
  const dentro = Date.parse('2031-04-08T12:00:00-03:00');
  const verifs = await verificarSalon(dentro);
  assert.ok(verifs.includes(jugadores[4].id));
  assert.equal(await verificarSalon(dentro + 60_000), null, 'una vez por semana');
  const u4 = JSON.parse(await getStore().get(`u:${jugadores[4].id}`));
  assert.equal(u4.verde.hasta, finSemana(semanaDe(dentro)), 'hasta el lunes que viene');

  // el que entra al top 3 en el medio de la semana lo recibe en el momento (no espera al lunes)
  await getStore().hset(`tiempo:${jugadores[3].id}`, 'truco', String(10 ** 9 + 5));
  const masTarde = dentro + 2 * 86_400_000;
  const nuevos = await verificarSalon(masTarde);
  assert.deepEqual(nuevos, [jugadores[3].id], 'solo el que entró');
  const u3 = JSON.parse(await getStore().get(`u:${jugadores[3].id}`));
  assert.equal(u3.verde.hasta, finSemana(semanaDe(masTarde)));
  assert.equal(await verificarSalon(masTarde + 120_000), null, 'una vez por cuenta y por semana');
});

test('horas de juego: una pestaña abierta sin nadie no suma (solo cuenta con actividad)', async () => {
  const { cuentaTiempo } = await import('../salas.js');
  const t = 1_800_000_000_000;
  assert.equal(cuentaTiempo({ ping: 1, act: 1 }, t - 4000, t), true, 'jugando: suma');
  assert.equal(cuentaTiempo({ ping: 1 }, t - 4000, t), false, 'sin tocar nada hace rato (o pestaña oculta): no suma');
  assert.equal(cuentaTiempo({ ping: 1, act: '1' }, t - 4000, t), true, 'por GET llega como texto');
  assert.equal(cuentaTiempo({ ping: 1, act: 1 }, t - 60_000, t), false, 'un hueco largo no cuenta');
  assert.equal(cuentaTiempo({ ping: 1, act: 1 }, 0, t), false, 'la primera vez que aparece no cuenta');
});

test('podio: arreglo de una vez, se saca el casino y el tiempo de pestaña abierta que no respaldan las partidas', async () => {
  const desde = DESDE_TIEMPO;
  const hist = [
    ...Array.from({ length: 24 }, () => ({ juego: 'haxball', resultado: 'victoria', fecha: desde + 3600_000 })),
    ...Array.from({ length: 4 }, () => ({ juego: 'picada', resultado: 'derrota', fecha: desde + 3600_000 })),
    { juego: 'picada', resultado: 'victoria', fecha: desde - 86400_000 },
  ];
  const n = tiempoRespaldado({ haxball: '10286', picada: '1409', casino: '252', memes: '100' }, hist, desde);
  assert.equal(n.casino, 0, 'el casino no se puede comprobar');
  assert.equal(n.haxball, ESPERA_SEG + 24 * TOPE_PARTIDA.haxball, 'se recorta a lo que respaldan las partidas');
  assert.equal(n.picada, ESPERA_SEG + 4 * TOPE_PARTIDA.picada, 'las partidas de antes de medir no cuentan');
  assert.equal(n.memes, 100, 'un rato corto esperando en una sala queda');
  const honesto = tiempoRespaldado({ haxball: '2942' }, Array.from({ length: 29 }, () => ({ juego: 'haxball', resultado: 'victoria', fecha: desde + 1 })), desde);
  assert.equal(honesto.haxball, 2942, 'el que juega de verdad no pierde nada');
  const lleno = tiempoRespaldado({ haxball: '9000', casino: '50' }, Array.from({ length: 100 }, () => ({ juego: 'truco', resultado: 'victoria', fecha: desde + 1 })), desde);
  assert.deepEqual(lleno, { haxball: 9000, casino: 0 }, 'con el historial lleno no se recorta (faltan partidas viejas)');
});

test('podio: el arreglo corre una sola vez y baja la semana lo que se sacó', async () => {
  const api = cliente('31.9.9.9');
  const usuario = 'inact' + rnd();
  await api('POST', '/registro', { usuario, nombre: 'Inact', clave: 'clave123' });
  const id = (await api('GET', '/yo')).data.usuario.id;
  const s = getStore();
  await s.hset(`tiempo:${id}`, 'casino', '30000');
  await s.hset(`tiempo:${id}`, 'haxball', '121');
  await anotarSemana(id, 30121);
  const marca = 'arreglo:prueba:' + rnd();
  await sacarHorasInactivas(marca);
  const t = await s.hgetall(`tiempo:${id}`);
  assert.equal(Number(t.casino), 0);
  assert.equal(Number(t.haxball), 121, 'lo corto queda');
  assert.equal(Number((await s.hgetall(`tsem:${semanaDe()}`))[id]), 121, 'la semana baja lo mismo');
  await s.hset(`tiempo:${id}`, 'casino', '50');
  await sacarHorasInactivas(marca);
  assert.equal(Number((await s.hgetall(`tiempo:${id}`)).casino), 50, 'corre una sola vez');
});

test('podio: la leyenda coronada con horas infladas pasa al que de verdad es primero', async () => {
  const s = getStore();
  const crear = async (ip) => { const api = cliente(ip); const usuario = 'ley' + rnd(); await api('POST', '/registro', { usuario, nombre: usuario, clave: 'clave123' }); return (await api('GET', '/yo')).data.usuario; };
  const viejo = await crear('31.8.8.1'), nuevo = await crear('31.8.8.2');
  await s.hset(`tiempo:${nuevo.id}`, 'haxball', String(9e8)); // el primero de la historia
  const ahora = Date.now() + 120_000; // sin el caché de la tabla
  const u = JSON.parse(await s.get(`u:${viejo.id}`)); u.verde = { hasta: ahora + 30 * 86400_000, motivo: 'leyenda', desde: LIMPIEZA - 5000 };
  await s.set(`u:${viejo.id}`, JSON.stringify(u));
  const { mesDe } = await import('../podio.js');
  await s.set('podio:leyenda', JSON.stringify({ uid: viejo.id, nombre: viejo.nombre, usuario: viejo.usuario, seg: 100, mes: mesDe(ahora), hasta: ahora + 30 * 86400_000, t: LIMPIEZA - 5000 }));
  const r = await recoronarLeyenda('arreglo:prueba:' + rnd(), ahora);
  assert.equal(r?.uid, (await tablaHistorica(ahora))[0].uid);
  assert.equal(r.uid, nuevo.id);
  assert.equal(JSON.parse(await s.get('podio:leyenda')).uid, nuevo.id);
  assert.equal(JSON.parse(await s.get(`u:${nuevo.id}`)).verde.motivo, 'leyenda');
  const v = JSON.parse(await s.get(`u:${viejo.id}`)).verde;
  assert.equal(v.motivo, 'salon'); assert.ok(v.hasta <= ahora + 7 * 86400_000, 'el verde de leyenda del anterior baja');
  await s.hset(`tiempo:${nuevo.id}`, 'haxball', '0');
});

test('podio: la semana del arreglo queda al menos en el histórico (todo el tiempo medido es de esta semana)', async () => {
  const api = cliente('31.9.9.10');
  const ids = [];
  for (const n of ['igA', 'igB']) {
    await api('POST', '/registro', { usuario: n + rnd(), nombre: n, clave: 'clave123' });
    ids.push((await api('GET', '/yo')).data.usuario.id);
    await api('POST', '/salir');
  }
  const [a, b] = ids, s = getStore(), ahora = inicioSemana('2026-11-30') + 3 * 86400_000, ks = 'tsem:2026-11-30';
  await s.hset(`tiempo:${a}`, 'haxball', '600');
  await s.hset(ks, a, '100');
  await s.hset(`tiempo:${b}`, 'haxball', '50');
  await s.hset(ks, b, '80');
  await igualarSemana('arreglo:prueba-otra:' + rnd(), inicioSemana('2026-12-07') + 1000);
  assert.equal(Number((await s.hgetall(ks))[a]), 100, 'en otra semana no toca nada');
  const marca = 'arreglo:prueba:' + rnd();
  await igualarSemana(marca, ahora);
  const sem = await s.hgetall(ks);
  assert.equal(Number(sem[a]), 600, 'sube al histórico');
  assert.equal(Number(sem[b]), 80, 'si la semana ya era más, queda');
  await s.hset(`tiempo:${a}`, 'haxball', '900');
  await igualarSemana(marca, ahora);
  assert.equal(Number((await s.hgetall(ks))[a]), 600, 'corre una sola vez');
});
