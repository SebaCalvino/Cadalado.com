// Cuenta regresiva de "Llegan 10 personajes nuevos" (portal/public/js/cuenta-regresiva.js): partir el
// tiempo, los estados antes y después de la llegada, el panel que se oculta a los 3 días y la novedad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LLEGADA_PERSONAJES, ID_NOVEDAD, OCULTAR_DESPUES_MS, partirTiempo, relojTexto, estadoCuenta, fechaLarga, novedadCuenta, SILUETAS, COLOR_RAREZA } from '../../portal/public/js/cuenta-regresiva.js';
import { RAREZAS } from '../tienda.js';

const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;
const LLEGA = Date.parse(LLEGADA_PERSONAJES);

test('cuenta regresiva: la fecha por defecto es el viernes 11/12/2026 a las 21:00 de Argentina', () => {
  assert.equal(LLEGADA_PERSONAJES, '2026-12-11T21:00:00-03:00');
  assert.equal(new Date(LLEGA).toISOString(), '2026-12-12T00:00:00.000Z');
  assert.equal(fechaLarga(), 'viernes 11 de diciembre a las 21:00');
});

test('cuenta regresiva: parte los ms en días, horas, minutos y segundos', () => {
  assert.deepEqual(partirTiempo(5 * D), { dias: 5, horas: 0, min: 0, seg: 0 });
  assert.deepEqual(partirTiempo(2 * D + 3 * H + 4 * M + 5 * S), { dias: 2, horas: 3, min: 4, seg: 5 });
  assert.deepEqual(partirTiempo(D - S), { dias: 0, horas: 23, min: 59, seg: 59 });
  assert.deepEqual(partirTiempo(12 * D + 59 * M), { dias: 12, horas: 0, min: 59, seg: 0 });
  // los segundos se redondean para arriba: con medio segundo restante todavía no marca cero
  assert.deepEqual(partirTiempo(500), { dias: 0, horas: 0, min: 0, seg: 1 });
  assert.deepEqual(partirTiempo(0), { dias: 0, horas: 0, min: 0, seg: 0 });
  assert.deepEqual(partirTiempo(-5 * S), { dias: 0, horas: 0, min: 0, seg: 0 }, 'pasada la fecha no da negativo');
  assert.deepEqual(partirTiempo(NaN), { dias: 0, horas: 0, min: 0, seg: 0 });
  assert.equal(relojTexto(partirTiempo(2 * D + 3 * H + 4 * M + 5 * S)), '02:03:04:05');
  assert.equal(relojTexto(partirTiempo(0)), '00:00:00:00');
});

test('cuenta regresiva: antes de la llegada corre el reloj y el panel se muestra', () => {
  const e = estadoCuenta(LLEGA - 5 * D);
  assert.equal(e.estado, 'antes');
  assert.equal(relojTexto(e.partes), '05:00:00:00');
  assert.equal(e.mostrarPanel, true);
  assert.equal(e.urgente, false);
  const casi = estadoCuenta(LLEGA - S);
  assert.equal(casi.estado, 'antes');
  assert.equal(relojTexto(casi.partes), '00:00:00:01');
});

test('cuenta regresiva: en las últimas 24 horas se pone urgente', () => {
  assert.equal(estadoCuenta(LLEGA - D - S).urgente, false);
  assert.equal(estadoCuenta(LLEGA - D).urgente, true);
  assert.equal(estadoCuenta(LLEGA - H).urgente, true);
  assert.equal(estadoCuenta(LLEGA).urgente, false, 'cuando llegó ya no es urgente');
});

test('cuenta regresiva: al llegar queda en cero y dice que llegaron', () => {
  const e = estadoCuenta(LLEGA);
  assert.equal(e.estado, 'llego');
  assert.equal(relojTexto(e.partes), '00:00:00:00');
  assert.equal(e.mostrarPanel, true);
  const despues = estadoCuenta(LLEGA + 2 * D);
  assert.equal(despues.estado, 'llego');
  assert.equal(relojTexto(despues.partes), '00:00:00:00');
});

test('cuenta regresiva: el panel de la lobby se oculta solo 3 días después', () => {
  assert.equal(OCULTAR_DESPUES_MS, 3 * D);
  assert.equal(estadoCuenta(LLEGA + 3 * D - S).mostrarPanel, true);
  const fin = estadoCuenta(LLEGA + 3 * D);
  assert.equal(fin.estado, 'terminado');
  assert.equal(fin.mostrarPanel, false);
  assert.equal(estadoCuenta(LLEGA + 30 * D).mostrarPanel, false);
});

test('cuenta regresiva: la fecha se cambia en un solo lugar', () => {
  const otra = '2027-01-15T20:00:00-03:00';
  assert.equal(estadoCuenta(Date.parse(otra) - H, otra).estado, 'antes');
  assert.equal(estadoCuenta(Date.parse(otra), otra).estado, 'llego');
  assert.equal(fechaLarga(otra), 'viernes 15 de enero a las 20:00');
});

test('cuenta regresiva: la novedad cambia de "Llegan" a "¡Ya llegaron!" con botón a la tienda', () => {
  const antes = novedadCuenta(LLEGA - 2 * D);
  assert.equal(antes.id, ID_NOVEDAD);
  assert.equal(antes.titulo, 'Llegan 10 personajes nuevos');
  assert.equal(antes.cuenta, true);
  assert.equal(antes.accion, null);
  assert.ok(antes.puntos.some((p) => p.includes('viernes 11 de diciembre')));
  const llego = novedadCuenta(LLEGA + H);
  assert.equal(llego.id, ID_NOVEDAD);
  assert.equal(llego.titulo, '¡Ya llegaron!');
  assert.deepEqual(llego.accion, { texto: 'Ir a la tienda', href: '/tienda' });
});

test('cuenta regresiva: diez siluetas con los colores de rareza de la tienda', () => {
  assert.equal(SILUETAS.length, 10);
  for (const r of SILUETAS) assert.ok(RAREZAS[r], `rareza ${r}`);
  for (const [r, color] of Object.entries(COLOR_RAREZA)) assert.equal(color, RAREZAS[r].color, r);
});

test('cuenta regresiva: la lobby carga su estilo y la novedad va primera en Novedades', async () => {
  const { readFileSync } = await import('node:fs');
  const leer = (ruta) => readFileSync(new URL('../../' + ruta, import.meta.url), 'utf8');
  assert.match(leer('portal/public/index.html'), /href="\/css\/cuenta-regresiva\.css\?v=\d+"/);
  const nov = leer('portal/public/js/novedades.js');
  // la de Navidad solo existe en temporada y puede ir arriba de todo; el resto del orden no cambia
  const conTemporada = nov.slice(nov.indexOf('let NOVEDADES = ['));
  const lista = conTemporada.replace(/\.\.\.\(navidadActiva\(\) \? \[[\s\S]*?\] : \[\]\),/, '');
  assert.notEqual(lista, conTemporada, 'la novedad de Navidad depende de la temporada');
  assert.ok(lista.indexOf('novedadCuenta()') > 0, 'la novedad de la cuenta regresiva está en la lista');
  assert.ok(lista.indexOf('novedadCuenta()') < lista.indexOf("id: '"), 'y va antes que las demás');
});
