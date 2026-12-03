// Entrar a una sala: si algo secundario falla después de agregar al jugador (el saldo, la lista de salas),
// la respuesta igual es buena. Antes eso devolvía 500 y el navegador avisaba "No se pudo enviar".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearJuego } from '../salas.js';

test('salas: entrar anda aunque falle lo extra (saldo) después de agregar al jugador', async () => {
  const juego = crearJuego({
    id: 'pruebaentrar',
    nueva: () => ({}),
    accion: () => ({}),
    vista: () => ({}),
    async extra() { throw new Error('el club no respondió'); },
  });
  const pid = 'P' + Math.random().toString(36).slice(2, 14).padEnd(12, 'x');
  const pedir = (ruta, body) => juego.handle(new Request('http://x/api/pruebaentrar' + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
  const { code } = await (await pedir('/crear', { pid, nombre: 'Ana' })).json();
  const res = await pedir('/salas/' + code, { pid, msg: { t: 'join', nombre: 'Ana' } });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.ok(d.estado.jugadores.some((j) => j.nombre === 'Ana'), 'quedó adentro');
});
