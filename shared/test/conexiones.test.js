import test from 'node:test';
import assert from 'node:assert/strict';
import { Conexion } from '../public/conexion.js';
import { Red } from '../public/red.js';

class Socket {
  static creados = [];
  constructor(url) { this.url = url; this.readyState = 0; this.enviados = []; Socket.creados.push(this); }
  send(data) {
    if (this.fallar || this.readyState !== 1) throw new Error('No se puede enviar');
    this.enviados.push(JSON.parse(data));
  }
  abrir() { this.readyState = 1; this.onopen?.(); }
  close() { this.readyState = 2; }
  terminar() { this.readyState = 3; this.onclose?.(); }
  recibir(data) { this.onmessage?.({ data: JSON.stringify(data) }); }
}

class Par extends EventTarget {
  constructor() {
    super(); this.iceGatheringState = 'gathering'; this.signalingState = 'stable';
    this.canal = { readyState: 'open', enviados: [], send(m) { this.enviados.push(m); }, close() { this.readyState = 'closed'; } };
  }
  createDataChannel() { return this.canal; }
  async createOffer() { return { type: 'offer', sdp: 'oferta' }; }
  async createAnswer() { return { type: 'answer', sdp: 'respuesta' }; }
  async setLocalDescription(sdp) { this.localDescription = sdp; }
  async setRemoteDescription(sdp) { this.remoteDescription = sdp; }
  close() { this.signalingState = 'closed'; }
  completar() { this.iceGatheringState = 'complete'; this.dispatchEvent(new Event('icegatheringstatechange')); }
}

function entorno(t, hidden = false) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 100_000 });
  const doc = Object.assign(new EventTarget(), { hidden, baseURI: 'https://cadalado.test/' });
  const valores = { document: doc, location: { protocol: 'https:' }, WebSocket: Socket, RTCPeerConnection: Par };
  const anteriores = new Map(Object.keys(valores).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(valores)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  Socket.creados = [];
  const recursos = [];
  t.after(() => {
    for (const recurso of recursos) recurso.cerrar();
    for (const [k, descriptor] of anteriores) {
      if (descriptor) Object.defineProperty(globalThis, k, descriptor);
      else delete globalThis[k];
    }
  });
  return {
    doc,
    conexion(opciones) { const c = new Conexion('/api/royale/ws', opciones); recursos.push(c); return c; },
    red(opciones = {}) {
      const sala = { enviar: t.mock.fn(), ...opciones.sala };
      const r = new Red({ sala, code: 'ABCDE', miId: 'ana', ruta: '/api/royale', alRecibir: t.mock.fn(), ...opciones });
      recursos.push(r); return r;
    },
    ver(hidden) { doc.hidden = hidden; doc.dispatchEvent(new Event('visibilitychange')); }
  };
}

// Avanza las promesas de WebRTC sin adelantar los temporizadores que controla cada prueba.
const avanzar = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

test('conexión: hola, respuestas, avisos y posiciones mantienen el protocolo', async t => {
  const e = entorno(t), cambios = [];
  const c = e.conexion({ hola: () => ({ pid: 'jugador' }), alCambiar: v => cambios.push(v) });
  const ws = c.ws;
  assert.match(String(ws.url), /^wss:.*pid=jugador/);
  ws.abrir();
  const aviso = t.mock.fn(), pos = t.mock.fn(), club = t.mock.fn();
  c.alAviso = aviso; c.alPos = pos; c.alAvisoClub = club;
  const pedido = c.pedir('POST', { b: { t: 'saltar' } });
  ws.recibir({ id: 1, s: 200, r: { listo: true } });
  assert.deepEqual(await pedido, { s: 200, r: { listo: true } });
  ws.recibir({ p: { ronda: 2 }, s: 200 }); ws.recibir({ pos: { otro: '1,2' } }); ws.recibir({ aviso: 'lobby' });
  assert.equal(aviso.mock.callCount(), 1); assert.equal(pos.mock.callCount(), 1); assert.equal(club.mock.callCount(), 1);
  assert.deepEqual(cambios, [true]);
});

test('conexión: un cierre viejo no rechaza los pedidos de la reconexión', async t => {
  const e = entorno(t), c = e.conexion(), viejo = c.ws;
  viejo.abrir(); viejo.terminar(); t.mock.timers.tick(500);
  const actual = c.ws; actual.abrir();
  const pedido = c.pedir('GET');
  viejo.recibir({ id: 1, s: 200, r: 'viejo' }); viejo.onclose();
  actual.recibir({ id: 1, s: 200, r: 'actual' });
  assert.equal((await pedido).r, 'actual');
  assert.equal(c.abierta, true);
});

test('conexión: abrir dos veces mantiene un solo socket', t => {
  const c = entorno(t).conexion(); c.abrir();
  assert.equal(Socket.creados.length, 1);
});

test('conexión: cerrar rechaza de inmediato los pedidos y bloquea eventos tardíos', async t => {
  const e = entorno(t), cambios = [], c = e.conexion({ alCambiar: v => cambios.push(v) }), ws = c.ws;
  ws.abrir();
  const fallo = assert.rejects(c.pedir('GET'), /cerró/);
  c.cerrar(); c.cerrar();
  await fallo;
  ws.abrir(); ws.terminar(); t.mock.timers.tick(60_000);
  assert.deepEqual(cambios, [true, false]);
  assert.equal(Socket.creados.length, 1);
});

test('conexión: un fallo de envío libera la espera y un fallo de posición no rompe el juego', async t => {
  const c = entorno(t).conexion(); c.ws.abrir(); c.ws.fallar = true;
  await assert.rejects(c.pedir('POST', { b: {} }), /No se puede enviar/);
  assert.equal(c.esperando.size, 0);
  assert.doesNotThrow(() => c.enviarPos('1,2'));
});

test('conexión: un cierre real rechaza pendientes y reconecta', async t => {
  const c = entorno(t).conexion(), ws = c.ws; ws.abrir();
  const fallo = assert.rejects(c.pedir('GET'), /cortó/);
  ws.terminar(); await fallo;
  t.mock.timers.tick(499); assert.equal(Socket.creados.length, 1);
  t.mock.timers.tick(1); assert.equal(Socket.creados.length, 2);
});

test('conexión: una pestaña creada oculta se suspende y vuelve a conectar al verla', t => {
  const e = entorno(t, true), c = e.conexion(), ws = c.ws; ws.abrir();
  t.mock.timers.tick(60_000); ws.terminar(); t.mock.timers.tick(30_000);
  assert.equal(Socket.creados.length, 1); assert.equal(c.abierta, false);
  e.ver(false); assert.equal(Socket.creados.length, 2);
  c.ws.abrir(); assert.equal(c.abierta, true);
});

test('conexión: mensajes inválidos y tiempo de espera no dejan pedidos colgados', async t => {
  const c = entorno(t).conexion(); c.ws.abrir();
  for (const data of ['null', '4', '{']) assert.doesNotThrow(() => c.ws.onmessage({ data }));
  const fallo = assert.rejects(c.pedir('GET', {}, 120), /no respondió/);
  t.mock.timers.tick(120); await fallo; assert.equal(c.esperando.size, 0);
});

test('red: salir durante la oferta evita enviar señalización a la sala abandonada', async t => {
  const r = entorno(t).red();
  r.crear('bea', true); await avanzar(); r.cerrar(); await avanzar();
  assert.equal(r.sala.enviar.mock.callCount(), 0);
  assert.equal(r.esperasIce.size, 0);
});

test('red: completar ICE y el vencimiento envían una oferta una sola vez', async t => {
  const r = entorno(t).red(), par = r.crear('bea', true); await avanzar();
  par.pc.completar(); await avanzar(); t.mock.timers.tick(2500); await avanzar();
  assert.equal(r.sala.enviar.mock.callCount(), 1);
  assert.equal(r.sala.enviar.mock.calls[0].arguments[0].data.tipo, 'oferta');
  assert.equal(r.esperasIce.size, 0);
});

test('red: cerrar un par mientras junta ICE termina la espera y no manda una oferta vieja', async t => {
  const r = entorno(t).red(); r.crear('bea', true); await avanzar();
  r.cerrarPar('bea'); await avanzar();
  assert.equal(r.esperasIce.size, 0); assert.equal(r.sala.enviar.mock.callCount(), 0);
});

test('red: reemplazar una oferta en curso solo responde al par actual', async t => {
  const r = entorno(t).red();
  const vieja = r.senal('bea', { tipo: 'oferta', sdp: { type: 'offer', sdp: 'vieja' } });
  await avanzar();
  const nueva = r.senal('bea', { tipo: 'oferta', sdp: { type: 'offer', sdp: 'nueva' } });
  await avanzar(); r.pares.get('bea').pc.completar(); await Promise.all([vieja, nueva]);
  assert.equal(r.sala.enviar.mock.callCount(), 1);
});

test('red: retirar un par cierra el canal y cancela el reenvío de golpes', t => {
  const r = entorno(t).red(), par = r.crear('bea', false);
  par.pc.ondatachannel({ channel: par.pc.canal }); par.dc.onopen();
  const canal = par.dc;
  r.a('bea', { t: 'golpe' }); r.cerrarPar('bea'); t.mock.timers.tick(50);
  assert.equal(canal.readyState, 'closed'); assert.equal(canal.enviados.length, 1);
  canal.onmessage({ data: 'posición tardía' }); assert.equal(r.alRecibir.mock.callCount(), 0);
});

test('red: una red cerrada no se reactiva por señales o sincronizaciones tardías', async t => {
  const r = entorno(t).red(); r.cerrar();
  r.sincronizar(['ana','bea']); await r.senal('bea', { tipo: 'oferta', sdp: {} });
  r.enviar('estado'); r.a('bea', { t: 'golpe' }); r.todos({ t: 'disparo' }); await r.relevo();
  assert.equal(r.pares.size, 0); assert.equal(r.sala.enviar.mock.callCount(), 0);
});

test('red: salir durante el POST de posiciones evita el GET posterior', async t => {
  const r = entorno(t).red(); r.crear('bea', false); r.ultimo = '1,2';
  let responder;
  const peticiones = t.mock.method(globalThis, 'fetch', () => new Promise(ok => { responder = ok; }));
  const relevo = r.relevo(); r.cerrar(); responder(Response.json({})); await relevo;
  assert.equal(peticiones.mock.callCount(), 1); assert.equal(r.alRecibir.mock.callCount(), 0);
});

test('red: al salir libera su receptor de posiciones y conserva el de una red nueva', t => {
  const e = entorno(t), sala = { enviar: t.mock.fn() }, r = e.red({ sala });
  r.escucharVivo(); assert.equal(typeof sala.alPos, 'function'); r.cerrar(); assert.equal(sala.alPos, null);
  const otra = e.red({ sala }); otra.escucharVivo(); const receptor = sala.alPos;
  const tercera = e.red({ sala }); tercera.escucharVivo(); otra.cerrar(); assert.notEqual(sala.alPos, receptor);
});
