// El robo del saco: el recorrido con atajo, Elidiprimio, los regalos y que una partida se pueda ganar y perder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearRecorrido, crearLadron, moverLadron, moverRegalo, tocaRegalo, tocaLadron, dondeRegalo, ATAJO, REGALOS_MIN } from '../public/robo/js/ruta.js';
import { crearKart, paso, DT } from '../public/js/kart.js';

const rec = crearRecorrido();
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Un piloto simple: mira adelante, junta regalos hasta tener los que hacen falta y después va por Elidiprimio.
function jugar({ atajo = false, pericia = 1, manejar = true } = {}) {
  const k = crearKart(rec, 1);
  const L = crearLadron(rec);
  const regalos = [];
  let t = 0, junto = 0, zafo = 0, res = null, entroAtajo = false, tB = null, juntoB = 0;
  while (t < 120 && !res) {
    t += DT;
    for (const e of moverLadron(L, rec, L.s - rec.equivalente(k.s), DT)) {
      if (e.tipo === 'regalo') regalos.push(e.regalo);
      if (e.tipo === 'meta') res = { gano: false, motivo: 'escapo' };
    }
    for (const g of regalos) {
      moverRegalo(g, rec, DT);
      if (!g.tomado && tocaRegalo(g, k, rec)) { g.tomado = true; junto++; }
    }
    if (!manejar || t < 2.5) continue;
    const enAt = rec.enAtajo(k.s);
    entroAtajo ||= enAt;
    if (tB == null && !enAt && k.s > rec.sB + 5) { tB = t; juntoB = junto; }
    let s = k.s + 8 + Math.abs(k.v) * 0.5, d = 0;
    if (!enAt && atajo && k.s > rec.sA - 40 && k.s < rec.sA + 5) s = ATAJO + 12 + Math.max(0, s - rec.sA);
    if (!enAt) {
      const g = junto <= REGALOS_MIN && regalos.filter((g) => !g.tomado && g.s > k.s + 4 && g.s < k.s + 40).sort((a, b) => a.s - b.s)[0];
      if (g) { d = g.d; s = Math.max(s, g.s); } else if (junto > REGALOS_MIN) { d = L.d; s = Math.max(s, L.s); }
    }
    let p = rec.punto(s, d);
    if (enAt && s - ATAJO > rec.atajo.L) p = rec.ruta.punto(rec.sB + (s - ATAJO - rec.atajo.L));
    const giro = Math.max(-1, Math.min(1, -ang(Math.atan2(-(p.x - k.x), -(p.z - k.z)) - k.h) * 2.6));
    const vObj = 31 * pericia * (Math.abs(giro) > 0.7 ? 0.8 : 1);
    paso(k, { acel: k.v < vObj, freno: k.v > vObj + 3, giro }, rec);
    if (tocaLadron(L, k)) {
      if (junto >= REGALOS_MIN) res = { gano: true };
      else if (zafo <= 0) { L.turbo = 0.9; zafo = 3; }
    }
    zafo -= DT;
  }
  return { ...res, t, junto, caidos: L.regalos, entroAtajo, k, tB, juntoB };
}

test('robo: el recorrido es corto, el atajo es más corto que la vuelta y ambos caminos se tocan en A y B', () => {
  assert.ok(rec.ruta.L > 900 && rec.ruta.L < 1300, `largo ${rec.ruta.L}`);
  const vuelta = rec.sB - rec.sA;
  assert.ok(rec.atajo.L < vuelta - 80, `atajo ${rec.atajo.L} vs vuelta ${vuelta}`);
  for (const [s, i] of [[rec.sA, 10], [rec.sB, rec.atajo.cant - 11]]) {
    const p = rec.ruta.punto(s);
    assert.ok(Math.hypot(p.x - rec.atajo.x[i], p.z - rec.atajo.z[i]) < 2, 'los caminos se juntan');
  }
  // en el medio, el atajo queda lejos de la ruta larga (es otro camino, no un costado)
  const medio = rec.atajo.punto(rec.atajo.L / 2);
  assert.ok(Math.abs(rec.ruta.proyectar(medio.x, medio.z).d) > 25);
});

test('robo: se le caen regalos adentro de la calle y se pueden agarrar', () => {
  const L = crearLadron(rec);
  const caidos = [];
  for (let t = 0; t < 30; t += DT) for (const e of moverLadron(L, rec, 50, DT)) if (e.tipo === 'regalo') caidos.push(e.regalo);
  assert.ok(caidos.length > 15, `cayeron ${caidos.length}`);
  for (let t = 0; t < 3; t += DT) caidos.forEach((g) => moverRegalo(g, rec, DT));
  for (const g of caidos) {
    assert.ok(g.suelo, 'quedó en el piso');
    assert.ok(Math.abs(g.d) < rec.ruta.punto(g.s).w - 1, `regalo afuera: d=${g.d}`);
  }
  const g = caidos[3], p = dondeRegalo(g, rec);
  assert.ok(tocaRegalo(g, { x: p.x + 1, z: p.z }, rec));
  assert.ok(!tocaRegalo(g, { x: p.x + 4, z: p.z }, rec));
});

test('robo: un buen piloto lo alcanza por la ruta larga con los regalos que hacen falta', () => {
  const r = jugar({ pericia: 0.97 });
  assert.equal(r.gano, true, JSON.stringify({ t: r.t, junto: r.junto }));
  assert.ok(r.junto >= REGALOS_MIN);
});

test('robo: el atajo existe de verdad: entra, sale en B y acorta camino, pero sin regalos de la vuelta', () => {
  const r = jugar({ atajo: true, pericia: 0.94 });
  const larga = jugar({ pericia: 0.94 });
  assert.ok(r.entroAtajo && !larga.entroAtajo, 'solo el del atajo entró');
  assert.ok(r.tB != null, 'volvió a la ruta después de B');
  assert.ok(r.tB < larga.tB - 2.5, `atajo ${r.tB} s, larga ${larga.tB} s`);
  assert.ok(r.juntoB < larga.juntoB - 5, `regalos al llegar a B: atajo ${r.juntoB}, larga ${larga.juntoB}`);
});

test('robo: si no lo perseguís, se escapa', () => {
  const r = jugar({ manejar: false });
  assert.equal(r.gano, false);
  assert.equal(r.motivo, 'escapo');
  assert.ok(r.t > 30 && r.t < 60, `tardó ${r.t}`);
});
