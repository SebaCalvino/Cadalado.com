// El robo del saco: el recorrido con dos atajos y tres actos, Elidiprimio y sus trucos, los gigantes de
// hielo, las bolas de nieve y que una partida se pueda ganar y perder en cada dificultad.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  crearRecorrido, crearLadron, moverLadron, impactoNieve, moverRegalo, tocaRegalo, tocaLadron, dondeRegalo, regalosDelGolpe,
  crearEstrellas, crearMontones, estrellasDe, cualAtajo, DIFICULTADES, ATAJO,
} from '../public/js/ruta.js';
import {
  crearGigantes, moverGigante, tocaPinchos, moverRoca, tocaRoca, piesGranGigante, pisotones, sGranGigante,
  lanzarBola, moverBola, bolaPegaLadron, bolaPegaGigante, aturdirGigante, R_GOLPE, PERIODO_GRAN,
} from '../public/js/peligros.js';
import { conducir, ataqueGalleta, capturaHabilitada } from '../public/js/manejo.js';
import { crearKart, paso, DT, VMAX } from '../../picada/public/js/kart.js';

const rec = crearRecorrido();
const motor = { paso, DT, VMAX };
const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Un piloto simple: mira adelante, junta regalos hasta tener los que hacen falta y después va por Elidiprimio.
// atajos: cuáles toma (0 la laguna, 1 el puente).
function jugar({ atajos = [], pericia = 1, manejar = true, dif = DIFICULTADES.normal } = {}) {
  const k = crearKart(rec, 1);
  const L = crearLadron(rec, dif);
  const regalos = [];
  let t = 0, junto = 0, zafo = 0, res = null, polvo = 0, vuelos = 0;
  const entro = new Set(), tB = {}, juntoB = {};
  while (t < 200 && !res) {
    t += DT;
    for (const e of moverLadron(L, rec, L.s - rec.equivalente(k.s), DT, true, capturaHabilitada(rec, k.s, junto, dif))) {
      if (e.tipo === 'regalo' && !e.regalo.trampa) regalos.push(e.regalo);
      if (e.tipo === 'meta') res = { gano: false, motivo: 'escapo' };
    }
    for (const g of regalos) {
      moverRegalo(g, rec, DT);
      if (!g.tomado && tocaRegalo(g, k, rec)) { g.tomado = true; junto++; polvo = Math.min(1, polvo + .04); }
    }
    if (!manejar || t < 2.5) continue;
    const j = cualAtajo(k.s);
    if (j >= 0) entro.add(j);
    rec.atajos.forEach((a, i) => { if (tB[i] == null && j < 0 && k.s > a.sB + 5) { tB[i] = t; juntoB[i] = junto; } });
    let s = k.s + 8 + Math.abs(k.v) * 0.5, d = 0;
    let p;
    if (j < 0) {
      const a = rec.atajos.find((a) => atajos.includes(a.j) && k.s > a.sA - 40 && k.s < a.sA + 5);
      if (a) s = a.off + 12 + Math.max(0, s - a.sA);
      else {
        const g = junto <= dif.min && regalos.filter((g) => !g.tomado && g.s > k.s + 4 && g.s < k.s + 40).sort((a, b) => a.s - b.s)[0];
        if (g) { d = g.d; s = Math.max(s, g.s); } else if (junto > dif.min) { d = L.d; s = Math.max(s, L.s); }
      }
      p = junto >= dif.min && Math.abs(L.s - k.s) < 25 ? { x: L.x, z: L.z } : rec.punto(s, d);
    } else {
      const a = rec.atajos[j];
      p = s - a.off > a.c.L ? rec.ruta.punto(a.sB + (s - a.off - a.c.L)) : rec.punto(s, 0);
    }
    const giro = Math.max(-1, Math.min(1, -ang(Math.atan2(-(p.x - k.x), -(p.z - k.z)) - k.h) * 2.6));
    // El piloto reserva el vuelo ganado con regalos para la recta final.
    if (polvo >= 1 && capturaHabilitada(rec, k.s, junto, dif) && !vuelos) {
      k.turbo = 4;
      vuelos++;
      polvo = 0;
    }
    const vObj = k.turbo > 0 ? 38 : 31 * pericia * (Math.abs(giro) > 0.7 ? 0.8 : 1);
    conducir(k, { acel: k.v < vObj, freno: k.v > vObj + 3, giro }, rec, dif, motor);
    if (tocaLadron(L, k)) {
      if (capturaHabilitada(rec, k.s, junto, dif)) res = { gano: true };
      else if (zafo <= 0) { L.turbo = 0.9; zafo = 3; }
    }
    zafo -= DT;
  }
  return { ...res, t, junto, caidos: L.regalos, entro, k, tB, juntoB };
}

test('saco: el recorrido tiene tres actos y dos atajos que se juntan con la ruta', () => {
  assert.ok(rec.ruta.L > 1400 && rec.ruta.L < 1800, `largo ${rec.ruta.L}`);
  assert.equal(rec.actos.length, 3);
  assert.ok(rec.actos[0] === 0 && rec.actos[1] > 500 && rec.actos[2] > rec.actos[1] + 420 && rec.actos[2] < rec.sMeta - 380, JSON.stringify(rec.actos));
  for (const a of rec.atajos) {
    const vuelta = a.sB - a.sA;
    assert.ok(a.c.L < vuelta - 80, `atajo ${a.j}: ${a.c.L} vs vuelta ${vuelta}`);
    for (const [s, i] of [[a.sA, 10], [a.sB, a.c.cant - 11]]) {
      const p = rec.ruta.punto(s);
      assert.ok(Math.hypot(p.x - a.c.x[i], p.z - a.c.z[i]) < 2, `el atajo ${a.j} se junta con la ruta`);
    }
    // en el medio, el atajo queda lejos de la ruta larga (es otro camino, no un costado)
    const medio = a.c.punto(a.c.L / 2);
    assert.ok(Math.abs(rec.ruta.proyectar(medio.x, medio.z).d) > 25, `atajo ${a.j} pegado a la ruta`);
  }
  // los dos atajos están en actos distintos
  assert.equal(rec.acto(rec.atajos[0].sA), 0);
  assert.equal(rec.acto(rec.atajos[1].sA), 1);
});

test('saco: el recorrido no se cruza consigo mismo', () => {
  // ningún punto de la ruta queda a menos de 30 m de otro tramo que esté a más de 120 m de recorrido
  for (let s = 0; s < rec.ruta.L; s += 6) {
    const p = rec.ruta.punto(s);
    for (let s2 = s + 120; s2 < rec.ruta.L; s2 += 6) {
      const q = rec.ruta.punto(s2);
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 30, `se cruza en s=${s} y s=${s2}`);
    }
  }
});

test('saco: se le caen regalos adentro de la calle, algunos trampa, y se pueden agarrar', () => {
  const L = crearLadron(rec, DIFICULTADES.dificil);
  const caidos = [];
  for (let t = 0; t < 40; t += DT) for (const e of moverLadron(L, rec, 50, DT)) if (e.tipo === 'regalo') caidos.push(e.regalo);
  assert.ok(caidos.length > 25, `cayeron ${caidos.length}`);
  assert.ok(caidos.some((g) => g.trampa) && caidos.filter((g) => g.trampa).length < caidos.length / 2, 'hay trampas, pero pocas');
  for (let t = 0; t < 3; t += DT) caidos.forEach((g) => moverRegalo(g, rec, DT));
  for (const g of caidos) {
    assert.ok(g.suelo, 'quedó en el piso');
    assert.ok(Math.abs(g.d) < rec.ruta.punto(g.s).w - 1, `regalo afuera: d=${g.d}`);
  }
  const g = caidos[3], p = dondeRegalo(g, rec);
  assert.ok(tocaRegalo(g, { x: p.x + 1, z: p.z }, rec));
  assert.ok(!tocaRegalo(g, { x: p.x + 4, z: p.z }, rec));
  // en fácil no hay trampas
  const F = crearLadron(rec, DIFICULTADES.facil);
  let trampas = 0;
  for (let t = 0; t < 40; t += DT) for (const e of moverLadron(F, rec, 50, DT)) if (e.tipo === 'regalo' && e.regalo.trampa) trampas++;
  assert.equal(trampas, 0);
});

test('saco: si lo seguís de cerca tira bolsas de carbón que caen en la calle detrás de él', () => {
  const L = crearLadron(rec);
  const bolsas = [];
  for (let t = 0; t < 30; t += DT) for (const e of moverLadron(L, rec, 30, DT)) if (e.tipo === 'carbon') bolsas.push(e.bolsa);
  assert.ok(bolsas.length >= 3, `bolsas: ${bolsas.length}`);
  for (let t = 0; t < 3; t += DT) bolsas.forEach((b) => moverRegalo(b, rec, DT));
  for (const b of bolsas) {
    assert.ok(b.suelo);
    assert.ok(Math.abs(b.d) < rec.ruta.punto(b.s).w - 1.5, 'la bolsa cae en la calle');
  }
  // lejos, no tira
  const M = crearLadron(rec);
  let n = 0;
  for (let t = 0; t < 30; t += DT) for (const e of moverLadron(M, rec, 120, DT)) if (e.tipo === 'carbon') n++;
  assert.equal(n, 0);
});

test('saco: los regalos que se caen con un golpe quedan en la calle, adelante, y se pueden volver a agarrar', () => {
  const k = crearKart(rec, 1);
  const caidos = regalosDelGolpe(k, rec, 3, () => 0.5);
  assert.equal(caidos.length, 3);
  assert.ok(!tocaRegalo(caidos[0], k, rec), 'recién caído no se agarra');
  for (let t = 0; t < 3; t += DT) caidos.forEach((g) => moverRegalo(g, rec, DT));
  for (const g of caidos) assert.ok(g.suelo && g.s > k.s + 5 && Math.abs(g.d) < rec.ruta.punto(g.s).w - 1);
});

test('saco: un buen piloto lo alcanza por las rutas largas en las tres dificultades', () => {
  for (const dif of Object.values(DIFICULTADES)) {
    const r = jugar({ pericia: 0.97, dif });
    assert.equal(r.gano, true, `${dif.id}: ${JSON.stringify({ t: r.t, junto: r.junto, min: dif.min })}`);
    assert.ok(r.junto >= dif.min);
  }
});

test('saco: los atajos existen de verdad: entran, salen y acortan camino, pero sin regalos', () => {
  // con un mínimo imposible nadie lo frena: así los dos llegan al final del segundo atajo
  const dif = { ...DIFICULTADES.normal, min: 999 };
  const r = jugar({ atajos: [0, 1], pericia: 0.94, dif });
  const larga = jugar({ pericia: 0.94, dif });
  assert.ok(r.entro.has(0) && r.entro.has(1) && larga.entro.size === 0, `solo el de los atajos entró: ${[...r.entro]} | ${[...larga.entro]}`);
  for (const j of [0, 1]) {
    assert.ok(r.tB[j] != null, `volvió a la ruta después del atajo ${j}`);
  }
  assert.ok(r.tB[1] < larga.tB[1] - 4, `atajos ${r.tB[1]} s, larga ${larga.tB[1]} s`);
  assert.ok(r.juntoB[1] < larga.juntoB[1] - 8, `regalos: atajos ${r.juntoB[1]}, larga ${larga.juntoB[1]}`);
});

test('saco: si no lo perseguís, se escapa', () => {
  const r = jugar({ manejar: false });
  assert.equal(r.gano, false);
  assert.equal(r.motivo, 'escapo');
  assert.ok(r.t > 45 && r.t < 90, `tardó ${r.t}`);
});

test('saco: estrellas y montones de nieve quedan adentro de la calle; los atajos traen más estrellas', () => {
  const est = crearEstrellas(rec);
  for (const e of est) assert.ok(Math.abs(e.d) < rec.punto(e.s).w - 1, 'estrella afuera');
  const enAtajos = est.filter((e) => cualAtajo(e.s) >= 0).length;
  const largoAtajos = rec.atajos.reduce((a, b) => a + b.c.L, 0);
  assert.ok(enAtajos / largoAtajos > (est.length - enAtajos) / rec.ruta.L * 2, 'los atajos son más ricos en estrellas');
  const mon = crearMontones(rec);
  assert.ok(mon.length >= 10);
  for (const m of mon) assert.ok(Math.abs(m.d) < rec.ruta.punto(m.s).w);
});

test('saco: un gigante avisa, pega donde marcó, y el vuelo de los renos lo esquiva', () => {
  const dif = DIFICULTADES.normal;
  const [g] = crearGigantes(rec);
  const k = { s: g.s - 30, d: 0, v: 25, x: 0, z: 0 };
  const p = rec.ruta.punto(k.s); k.x = p.x; k.z = p.z;
  const ev = moverGigante(g, k, rec, dif, DT);
  assert.deepEqual(ev.map((e) => e.tipo), ['alza']);
  // se queda parado en el círculo marcado: le pega
  Object.assign(k, { x: g.objetivo.x, z: g.objetivo.z });
  let golpe = null;
  for (let t = 0; t < dif.aviso + 0.1 && !golpe; t += DT) golpe = moverGigante(g, k, rec, dif, DT).find((e) => e.tipo === 'golpe');
  assert.ok(golpe?.pega, 'le pegó');
  assert.ok(tocaPinchos(g, k) === false || g.t <= 0.05);
  for (let t = 0; t < 0.2; t += DT) moverGigante(g, k, rec, dif, DT);
  assert.ok(tocaPinchos(g, k), 'los pinchos quedan');
  // otro gigante, ahora volando: no le pega
  const [g2] = crearGigantes(rec);
  const k2 = { s: g2.s - 30, d: 0, v: 25, x: p.x, z: p.z };
  moverGigante(g2, k2, rec, dif, DT);
  Object.assign(k2, { x: g2.objetivo.x, z: g2.objetivo.z, vuela: true });
  let g2ev = null;
  for (let t = 0; t < dif.aviso + 0.1 && !g2ev; t += DT) g2ev = moverGigante(g2, k2, rec, dif, DT).find((e) => e.tipo === 'golpe');
  assert.equal(g2ev.pega, false);
  // lejos del círculo tampoco
  const [g3] = crearGigantes(rec);
  const k3 = { s: g3.s - 30, d: 0, v: 25, x: p.x, z: p.z };
  moverGigante(g3, k3, rec, dif, DT);
  Object.assign(k3, { x: g3.objetivo.x + R_GOLPE + 2, z: g3.objetivo.z });
  let g3ev = null;
  for (let t = 0; t < dif.aviso + 0.1 && !g3ev; t += DT) g3ev = moverGigante(g3, k3, rec, dif, DT).find((e) => e.tipo === 'golpe');
  assert.equal(g3ev.pega, false);
});

test('saco: los gigantes de roca tiran una roca que queda en la calle un rato', () => {
  const g = crearGigantes(rec).find((g) => g.tipo === 'roca' && g.cam === -1);
  const k = { s: g.s - 30, d: 0, v: 25 };
  const p = rec.ruta.punto(k.s); k.x = p.x; k.z = p.z;
  moverGigante(g, k, rec, DIFICULTADES.normal, DT);
  let roca = null;
  for (let t = 0; t < 2 && !roca; t += DT) roca = moverGigante(g, k, rec, DIFICULTADES.normal, DT).find((e) => e.tipo === 'tira')?.roca;
  assert.ok(roca);
  let cayo = false;
  for (let t = 0; t < 1.2; t += DT) cayo ||= moverRoca(roca, DT) === 'cae';
  assert.ok(cayo && roca.suelo);
  assert.ok(tocaRoca(roca, { x: roca.x + 1, z: roca.z }));
  assert.ok(!tocaRoca(roca, { x: roca.x + 1, z: roca.z, vuela: true }));
  for (let t = 0; t < 10; t += DT) moverRoca(roca, DT);
  assert.ok(!tocaRoca(roca, { x: roca.x, z: roca.z }), 'se derrite');
  // a lo largo de la ruta los gigantes quedan afuera de la calle
  assert.ok(crearGigantes(rec).length >= 8);
});

test('saco: el gran gigante cruza toda la calle y apoya los pies de a uno', () => {
  const w = rec.ruta.punto(sGranGigante(rec)).w;
  let min = Infinity, max = -Infinity;
  for (let t = 0; t < PERIODO_GRAN; t += 0.05) {
    const { centro, pies } = piesGranGigante(t, w);
    min = Math.min(min, centro); max = Math.max(max, centro);
    assert.ok(pies.filter((p) => p.apoyado).length >= 1, 'siempre tiene un pie apoyado');
  }
  assert.ok(min < -w && max > w, 'cruza de lado a lado');
  const pis = pisotones(0, 3.7);
  assert.ok(pis.length >= 4 && pis.every((p, i) => i === 0 || p !== pis[i - 1]), 'alterna los pies');
});

test('saco: una bola de nieve sigue a Elidiprimio y le pega', () => {
  const L = crearLadron(rec);
  for (let t = 0; t < 5; t += DT) moverLadron(L, rec, 40, DT);
  const k = { s: L.s - 30, d: -5, v: 25 };
  const b = lanzarBola(k, rec);
  let pego = false;
  for (let t = 0; t < 1.6 && !pego; t += DT) {
    moverLadron(L, rec, 30, DT);
    moverBola(b, rec, L, DT);
    pego = bolaPegaLadron(b, L);
  }
  assert.ok(pego, 'le pegó');
});

test('saco: una bola de nieve corta el ataque de un gigante que está avisando', () => {
  const g = crearGigantes(rec).find((x) => x.cam === -1 && x.tipo === 'golpe');
  const k = { s: g.s - 40, d: 0, v: 20, x: 0, z: 0 };
  const p = rec.ruta.punto(k.s);
  Object.assign(k, { x: p.x, z: p.z });
  moverGigante(g, k, rec, DIFICULTADES.normal, DT);
  assert.equal(g.estado, 'alza');
  const b = lanzarBola(k, rec);
  let pego = false;
  for (let t = 0; t < 1.5 && !pego; t += DT) { moverBola(b, rec, null, DT); pego = bolaPegaGigante(b, g, rec); }
  assert.ok(pego, 'la bola le pegó al gigante');
  aturdirGigante(g);
  assert.equal(g.estado, 'descansa');
  // ya no golpea: el aviso se cortó
  const ev = [];
  for (let t = 0; t < 2; t += DT) ev.push(...moverGigante(g, k, rec, DIFICULTADES.normal, DT));
  assert.ok(!ev.some((e) => e.tipo === 'golpe'));
  assert.equal(bolaPegaGigante(b, g, rec), false, 'tambaleándose no recibe otra');
});

test('saco: las estrellas de la nota', () => {
  const dif = DIFICULTADES.normal;
  assert.equal(estrellasDe({ gano: false, t: 50, regalos: 99 }, dif), 0);
  assert.equal(estrellasDe({ gano: true, t: dif.par + 30, regalos: dif.min }, dif), 1);
  assert.equal(estrellasDe({ gano: true, t: dif.par - 1, regalos: dif.min }, dif), 2);
  assert.equal(estrellasDe({ gano: true, t: dif.par - 1, regalos: dif.min + 10 }, dif), 3);
});

test('saco: las distancias de los atajos no se confunden con la ruta', () => {
  assert.equal(cualAtajo(10), -1);
  assert.equal(cualAtajo(ATAJO + 5), 0);
  assert.equal(cualAtajo(2 * ATAJO + 5), 1);
});

test('saco: el freno detiene el trineo sin invertir la marcha, incluso con el volante girado', () => {
  for (const dif of Object.values(DIFICULTADES)) {
    const k = crearKart(rec, 1);
    const inicio = k.s;
    for (let i = 0; i < 300; i++) conducir(k, { freno: true, giro: -1 }, rec, dif, motor);
    assert.equal(k.v, 0);
    assert.equal(k.s, inicio);
    for (let i = 0; i < 250; i++) conducir(k, { acel: true }, rec, dif, motor);
    assert.equal(k.v, dif.crucero);
    for (let i = 0; i < 360; i++) {
      const s = k.s;
      conducir(k, { freno: true, giro: 1 }, rec, dif, motor);
      assert.ok(k.s >= s && k.v >= 0);
      assert.ok(Math.abs(ang(k.h - rec.punto(k.s).rumbo)) < Math.PI/2);
    }
    assert.equal(k.v, 0);
  }
});

test('saco: acelerar y girar contra un borde no permite un giro en U ni salir de la calle', () => {
  for (const giro of [-1, 1]) {
    const k = crearKart(rec, 1);
    for (let i = 0; i < 900; i++) {
      const s = k.s;
      conducir(k, { acel: true, giro, derrape: true }, rec, DIFICULTADES.normal, motor);
      assert.ok(cualAtajo(s) !== cualAtajo(k.s) || k.s >= s);
      assert.ok(Math.abs(ang(k.h - rec.punto(k.s).rumbo)) < Math.PI/2);
      assert.ok(Math.abs(k.d) < k.w0 + 3);
    }
  }
});

test('saco: las bolas de nieve frenan menos de medio segundo y no encadenan impactos', () => {
  const L = crearLadron(rec);
  L.v = 27;
  assert.ok(impactoNieve(L));
  for (let i = 0; i < 30; i++) {
    moverLadron(L, rec, 36, DT);
    assert.ok(L.v > 19);
    assert.equal(impactoNieve(L), false);
  }
  assert.equal(L.aturdido, 0);
  for (let i = 0; i < 85; i++) moverLadron(L, rec, 36, DT);
  assert.ok(impactoNieve(L));
});

test('saco: la galletita apunta una vez, se esquiva al girar o volar y Ferchus la echa a los 2 s', () => {
  for (const dif of Object.values(DIFICULTADES)) {
    for (const respuesta of ['giro', 'vuelo', 'recibir']) {
      const est = { k: crearKart(rec, 1), L: crearLadron(rec, dif, 61), esperaGalleta: .5 };
      assert.equal(ataqueGalleta(est, rec, .3), undefined);
      assert.equal(ataqueGalleta(est, rec, .3), 'lanza');
      const carril = est.galleta.carril;
      if (respuesta === 'giro') est.k.d += 2.5;
      if (respuesta === 'vuelo') est.k.vuela = true;
      assert.equal(ataqueGalleta(est, rec, .5), undefined);
      assert.equal(est.galleta.carril, carril);
      const evento = ataqueGalleta(est, rec, est.galleta.duracion - .49);
      if (respuesta === 'recibir') {
        assert.equal(evento, 'muerde');
        assert.equal(ataqueGalleta(est, rec, 1.99), undefined);
        assert.equal(ataqueGalleta(est, rec, .01), 'fuera');
        assert.equal(est.galleta.fase, 'sale');
        ataqueGalleta(est, rec, .8);
      } else assert.equal(evento, 'esquiva');
      assert.equal(est.galleta, null);
      assert.equal(est.esperaGalleta, dif.galleta);
    }
  }
});

test('saco: la captura exige llegar al tramo del gigante y conservar los regalos del modo', () => {
  const limite = sGranGigante(rec) - 50;
  for (const dif of Object.values(DIFICULTADES)) {
    assert.equal(capturaHabilitada(rec, limite - 1, dif.min + 12, dif), false);
    assert.equal(capturaHabilitada(rec, limite, dif.min, dif), true);
    assert.equal(capturaHabilitada(rec, limite + 1, dif.min - 1, dif), false);
  }
});

test('saco: con los dos pedales apretados manda el freno y no se avanza más allá del portón', () => {
  const k = crearKart(rec, 1);
  const inicio = k.s;
  for (let i = 0; i < 60; i++) conducir(k, { acel: true, freno: true }, rec, DIFICULTADES.normal, motor);
  assert.equal(k.s, inicio);
  const p = rec.punto(rec.sMeta - .05);
  Object.assign(k, { s: rec.sMeta - .05, h: p.rumbo, x: p.x, z: p.z, v: 30, i: null });
  for (let i = 0; i < 60; i++) conducir(k, { acel: true }, rec, DIFICULTADES.normal, motor);
  assert.equal(k.s, rec.sMeta);
  assert.equal(k.v, 0);
});
