import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, SIZE, STEP, ROOF, spawn, tick } from '../public/pista.js';

for (const level of levels) {
  test(level.name + ' se completa con un solo botón', () => {
    const p = spawn(level);
    let previous = false;
    for (let i = 0; i < 24000 && p.status === 'running'; i++) {
      const upcoming = level.objects.slice(p.cursor).find(o =>
        o.x + (o.w || 0) > p.x + 4 && !['pad', 'portal', 'coin'].includes(o.kind));
      const gap = upcoming?.x - (p.x + SIZE);
      const speed = level.speed * p.rate;
      let held = false;
      if (['wave', 'ship', 'ufo', 'swing'].includes(p.mode)) {
        const target = upcoming?.kind === 'gate' ? (upcoming.low + upcoming.high - SIZE) / 2 : 120;
        const lift = p.y + p.vy * (p.mode === 'wave' ? 0 : .14) < target;
        if (p.mode === 'swing') held = lift !== p.inverted && !previous;
        else if (p.mode === 'ufo') held = p.y < target - 16 && p.vy < 0 && !previous;
        else held = lift !== p.inverted;
      } else if (['ball', 'spider'].includes(p.mode)) {
        held = upcoming?.inverted === p.inverted && gap < speed * .35 && gap > 0 && p.grounded && !previous;
      } else if (upcoming) {
        if (upcoming.kind === 'orb' && gap < -8 && gap > -42) held = p.orb !== level.objects.indexOf(upcoming) && !previous;
        else held = gap > 0 && gap < speed * .12;
      }
      tick(p, level, held, held && !previous);
      previous = held;
    }
    const near = level.objects.filter(o => Math.abs(o.x - p.x) < 150);
    assert.equal(p.status, 'won', JSON.stringify({ x: p.x, y: p.y, mode: p.mode, near }));
  });
}

test('salto corto, caída rápida y salto encadenado al sostener', () => {
  const p = spawn(), flat = { ...levels[0], objects: [] };
  let peak = 0, ticks = 0;
  do {
    tick(p, flat, true, ticks === 0);
    peak = Math.max(peak, p.y);
    ticks++;
  } while (!p.grounded && ticks < 120);
  assert.ok(peak > 63 && peak < 71);
  assert.ok(ticks * STEP > .34 && ticks * STEP < .40);
  tick(p, flat, true, false);
  assert.ok(p.vy > 0);
});

test('el orbe necesita un toque en el aire y se consume una sola vez', () => {
  const p = { ...spawn(), y: 48, grounded: false };
  const track = { ...levels[0], objects: [{ kind: 'orb', x: 16, w: 38, h: 70 }] };
  tick(p, track, true, false);
  assert.equal(p.orb, -1);
  tick(p, track, true, true);
  assert.equal(p.vy, 815);
  tick(p, track, true, true);
  assert.ok(p.vy < 815);
});

test('chocar contra el techo en onda mata y un cubo invertido puede saltar desde allí', () => {
  const track = { ...levels[0], objects: [] };
  const p = { ...spawn(), y: ROOF - SIZE, mode: 'wave' };
  tick(p, track, true, true);
  assert.equal(p.status, 'dead');
  const cube = { ...spawn(), inverted: true, y: ROOF - SIZE };
  tick(cube, track, true, true);
  assert.ok(cube.vy < 0);
});

test('sin tocar el primer pincho elimina', () => {
  const p = spawn();
  for (let i = 0; i < 600 && p.status === 'running'; i++) tick(p, levels[0], false, false);
  assert.equal(p.status, 'dead');
});

test('hay tres monedas distintas por pista y tocar una dos veces suma solo una', () => {
  for (const level of levels) assert.deepEqual(level.objects.filter(o=>o.kind==='coin').map(o=>o.bit), [1,2,4]);
  const track = { ...levels[0], objects: [{ kind: 'coin', x: 18, w: 28, h: 16, bit: 2 }] };
  const p = spawn();
  tick(p, track, false, false);
  tick(p, track, false, false);
  assert.equal(p.coins, 2);
});
