import test from 'node:test';
import assert from 'node:assert/strict';
import { B, TECHO, armarNivel, nuevoJugador, paso, porcentaje, tiempoEn } from '../public/motor.js';
import { NIVELES } from '../public/niveles.js';
import { nivelDemo, demoDecide } from '../public/demo.js';
import { partitura, eventos } from '../public/musica.js';

const plano = (partes, extra = {}) => armarNivel({ id: 't', nombre: 't', paleta: [['#000000', '#000000', '#000000']], partes, ...extra });

test('el cubo salta un poco más de dos bloques y vuelve al piso', () => {
  const n = plano(['.'.repeat(60)]);
  const p = nuevoJugador(n);
  let alto = 0, pasos = 0;
  paso(p, n, true, true);
  while (!p.enPiso && pasos++ < 2000) { paso(p, n, false, false); alto = Math.max(alto, p.y); }
  assert.ok(alto > 2 * B && alto < 2.5 * B, `alto ${alto}`);
  assert.equal(p.y, 0);
  assert.equal(p.saltos, 1);
});

test('un pincho mata si no saltás y se pasa si saltás a tiempo', () => {
  const n = plano(['.'.repeat(10) + '^' + '.'.repeat(20)]);
  const quieto = nuevoJugador(n);
  while (!quieto.muerto && !quieto.gano) paso(quieto, n, false, false);
  assert.ok(quieto.muerto);
  const salta = nuevoJugador(n);
  while (!salta.muerto && !salta.gano) { const cerca = salta.x > 8.6 * B && salta.x < 8.8 * B; paso(salta, n, cerca, cerca); }
  assert.ok(salta.gano);
  assert.equal(porcentaje(salta, n), 100);
});

test('la nave sube mientras se mantiene y no se muere en el techo', () => {
  const n = plano(['N' + '.'.repeat(80)]);
  const p = nuevoJugador(n);
  for (let i = 0; i < 240 * 3 && !p.gano; i++) paso(p, n, true, i === 0);
  assert.equal(p.modo, 'nave');
  assert.ok(!p.muerto);
  assert.equal(p.y, TECHO - B);
});

test('el portal de velocidad cambia la velocidad y la música lo tiene en cuenta', () => {
  const n = plano(['.'.repeat(10) + '4' + '.'.repeat(30)]);
  const p = nuevoJugador(n);
  while (p.x < 15 * B) paso(p, n, false, false);
  assert.equal(p.vel, 4);
  assert.ok(tiempoEn(n, 30 * B) < tiempoEn(plano(['.'.repeat(41)]), 30 * B));
});

test('cada nivel tiene 3 monedas, nombre, paleta y canción', () => {
  assert.equal(NIVELES.length, 5);
  assert.equal(new Set(NIVELES.map((n) => n.id)).size, 5);
  for (const n of NIVELES) {
    assert.equal(n.monedas, 3, n.nombre);
    assert.ok(n.paleta.length >= 2 && n.bpm > 0 && n.cancion, n.nombre);
    assert.ok(n.objetos.some((o) => o.tipo === 'portal' && o.modo), `${n.nombre} usa portales`);
  }
});

test('la demo del menú se juega sola hasta el final', () => {
  const n = nivelDemo([['#000000', '#000000', '#000000']]);
  const p = nuevoJugador(n);
  for (let i = 0; i < 240 * 90 && !p.muerto && !p.gano; i++) paso(p, n, false, demoDecide(n, p));
  assert.ok(p.gano);
});

test('la música es siempre la misma para cada nivel', () => {
  for (const n of NIVELES) {
    const a = partitura(n.cancion, n.bpm), b = partitura(n.cancion, n.bpm);
    const ev = (par) => JSON.stringify(Array.from({ length: 64 }, (_, i) => eventos(par, i)));
    assert.equal(ev(a), ev(b));
    assert.ok(eventos(a, 16 * 4).some((e) => e[0] === 'bombo'));
  }
});
