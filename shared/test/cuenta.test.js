import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import { registrarPartida } from '../cuenta.js';

// Cliente de prueba que guarda la cookie de sesión como un navegador.
function cliente(ip) {
  let cookie = '';
  return async (metodo, ruta, body) => {
    const res = await handle(
      new Request('http://localhost/api/club' + ruta, {
        method: metodo,
        headers: { 'content-type': 'application/json', cookie, 'x-forwarded-for': ip },
        body: body ? JSON.stringify(body) : undefined,
      })
    );
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  };
}

const rnd = () => Math.random().toString(36).slice(2, 8);

test('registro, sesión, salir y entrar', async () => {
  const api = cliente('1.1.1.1');
  const usuario = 'ana' + rnd();
  let r = await api('POST', '/registro', { usuario, nombre: 'Ana', clave: 'secreta1' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.usuario.nombre, 'Ana');
  assert.equal(JSON.stringify(r.data).includes('secreta1'), false);
  assert.equal((await api('GET', '/yo')).data.usuario.usuario, usuario);

  assert.equal((await cliente('1.1.1.2')('POST', '/registro', { usuario: usuario.toUpperCase(), clave: 'otra123' })).status, 409);
  assert.equal((await cliente('1.1.1.3')('POST', '/registro', { usuario: 'a', clave: 'otra123' })).status, 400);

  await api('POST', '/salir');
  assert.equal((await api('GET', '/yo')).data.usuario, null);
  assert.equal((await api('POST', '/entrar', { usuario, clave: 'mal' })).status, 401);
  assert.equal((await api('POST', '/entrar', { usuario, clave: 'secreta1' })).status, 200);
  assert.equal((await api('GET', '/yo')).data.usuario.usuario, usuario);
});

test('amigos y chat privado', async () => {
  const a = cliente('2.2.2.1');
  const b = cliente('2.2.2.2');
  const ua = 'a' + rnd();
  const ub = 'b' + rnd();
  await a('POST', '/registro', { usuario: ua, clave: 'clave123' });
  await b('POST', '/registro', { usuario: ub, clave: 'clave123' });

  assert.equal((await a('POST', '/chat', { con: ub, texto: 'hola' })).status, 403); // todavía no son amigos
  assert.equal((await a('POST', '/amigos', { accion: 'pedir', usuario: ub })).data.estado, 'enviada');
  assert.equal((await b('GET', '/amigos')).data.recibidas[0].usuario, ua);
  assert.equal((await b('POST', '/amigos', { accion: 'aceptar', usuario: ua })).data.estado, 'amigo');

  assert.equal((await a('POST', '/chat', { con: ub, texto: '¿Sale una?' })).status, 200);
  const amigosB = (await b('GET', '/amigos')).data.amigos;
  assert.equal(amigosB[0].sinLeer, true);
  const chat = (await b('GET', '/chat?con=' + ua)).data.mensajes;
  assert.equal(chat.at(-1).texto, '¿Sale una?');
  assert.equal(chat.at(-1).mio, false);
  assert.equal((await b('GET', '/amigos')).data.amigos[0].sinLeer, false);

  await a('POST', '/chat', { con: 'general', texto: 'Buenas a todos' });
  const general = (await cliente('9.9.9.9')('GET', '/chat?con=general')).data.mensajes;
  assert.ok(general.some((m) => m.texto === 'Buenas a todos'));

  await b('POST', '/amigos', { accion: 'eliminar', usuario: ua });
  assert.equal((await a('GET', '/amigos')).data.amigos.length, 0);
});

test('historial y perfil', async () => {
  const a = cliente('3.3.3.1');
  const ua = 'h' + rnd();
  const { data } = await a('POST', '/registro', { usuario: ua, clave: 'clave123' });
  await registrarPartida(data.usuario.id, { juego: 'ajedrez', resultado: 'victoria', rivales: ['Beto'] });
  await registrarPartida(data.usuario.id, { juego: 'truco', resultado: 'derrota', rivales: ['Tito'] });
  const h = (await a('GET', '/historial')).data;
  assert.equal(h.historial[0].juego, 'truco');
  assert.deepEqual([h.resumen.jugadas, h.resumen.victorias, h.resumen.derrotas], [2, 1, 1]);
  const p = (await cliente('3.3.3.2')('GET', '/perfil?usuario=' + ua)).data;
  assert.equal(p.resumen.jugadas, 2);
  assert.equal(p.usuario.id !== undefined, true);
});

test('sin sesión no hay datos privados', async () => {
  const x = cliente('4.4.4.4');
  assert.equal((await x('GET', '/historial')).status, 401);
  assert.equal((await x('GET', '/amigos')).status, 401);
  assert.equal((await x('POST', '/chat', { con: 'general', texto: 'hola' })).status, 401);
});

test('personaje: se limpia lo que llega y se guarda en la cuenta', async () => {
  const { limpiarLook, lookParaDibujo, aplicarVestimenta, VESTIMENTAS } = await import('../public/look.js');
  const l = limpiarLook({ piel: '#ABCDEF', pelo: { estilo: 'hackeo', color: 'red' }, prenda: 'buzo', capucha: '#1f2a4d', script: '<x>', ropa: { remera: 'javascript:' } });
  assert.equal(l.piel, '#abcdef');
  assert.equal(l.pelo.estilo, 'corto');
  assert.equal(l.pelo.color, '#2b1d14');
  assert.equal(l.ropa.remera, '#7aa2ff');
  assert.equal(l.script, undefined);
  assert.equal(lookParaDibujo(l).robot, true, 'sin skin elegida sos Chapa Max');
  const { lookArmado } = await import('../public/look.js');
  const d = lookArmado(l);
  assert.equal(d.mangasLargas, true);
  assert.equal(d.capucha, '#1f2a4d');
  for (const v of VESTIMENTAS) assert.ok(limpiarLook(aplicarVestimenta(l, v.id)), v.id);
  assert.equal(aplicarVestimenta(l, 'fotografo').camara, true);
});

test('casillero: el estilo navideño conserva la skin base de Ferchus y Elidiprimio', async () => {
  const { limpiarLook, lookParaDibujo } = await import('../public/look.js');
  const { modeloVisual } = await import('../public/estilos-npc.js');
  const api = cliente('12.1.0.12');
  await api('POST', '/registro', { usuario: 'estilo' + rnd(), nombre: 'Estilo', clave: 'secreta1' });
  for (const npc of ['ferchus', 'elidiprimio']) {
    const r = await api('POST', '/look', { look: { npc, estiloNpc: 'navidad' } });
    assert.equal(r.status, 200);
    const { usuario } = (await api('GET', '/yo')).data;
    assert.equal(usuario.look.npc, npc);
    assert.equal(usuario.look.estiloNpc, 'navidad');
    const dibujo = lookParaDibujo(usuario.look);
    assert.equal(modeloVisual(dibujo.modelo, dibujo.estiloNpc), `${npc}-navidad`);
    assert.equal(modeloVisual(dibujo.modelo, 'original'), npc);
  }
  assert.equal(limpiarLook({ npc: 'vicky', estiloNpc: 'navidad' }).estiloNpc, undefined);
  assert.equal(limpiarLook({ npc: 'ferchus', estiloNpc: 'otro' }).estiloNpc, undefined);
});

test('perfil: datos personalizables, foto y portada, y vista pública', async () => {
  const api = cliente('12.0.0.' + Math.floor(Math.random() * 200));
  const usuario = 'pf' + rnd();
  await api('POST', '/registro', { usuario, nombre: 'Pía', clave: 'secreta1' });
  let r = await api('POST', '/perfil', { bio: 'Hola\n\n\n\nsoy Pía', estado: 'jugando haxball', color: '#FF0000', fondo: 'casino', favorito: 'haxball', foto: 999, nombre: 'Pía M' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.usuario.perfil.bio, 'Hola\n\nsoy Pía');
  assert.equal(r.data.usuario.perfil.color, '#ff0000');
  assert.equal(r.data.usuario.perfil.foto, 0, 'la versión de la foto no se toca a mano');
  assert.equal(r.data.usuario.nombre, 'Pía M');
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  r = await api('POST', '/perfil/imagen', { tipo: 'foto', dato: PNG });
  assert.ok(r.data.usuario.perfil.foto > 0);
  assert.equal((await api('POST', '/perfil/imagen', { tipo: 'foto', dato: 'data:image/svg+xml;base64,PHN2Zz4=' })).status, 400);
  const res = await handle(new Request(`http://localhost/api/club/perfil/imagen?usuario=${usuario}&tipo=foto`));
  assert.equal(res.headers.get('content-type'), 'image/png');
  r = await cliente('12.9.9.9')('GET', '/perfil?usuario=' + usuario);
  assert.equal(r.data.usuario.perfil.estado, 'jugando haxball');
  assert.equal(r.data.relacion, '');
});

test('recuperar con el código anterior conserva la cuenta y revoca las sesiones', async (t) => {
  const { getStore } = await import('../store.js');
  const yo = cliente('13.0.0.1'), otro = cliente('13.0.0.2');
  const usuario = 'olvido' + rnd();
  const alta = await yo('POST', '/registro', { usuario, nombre: 'Olvidadizo', clave: 'vieja123' });
  const id = alta.data.usuario.id;
  const codigo = 'ABCD-2345';
  await getStore().set(`recup:${id}`, codigo);
  await getStore().set('ses:' + 'a'.repeat(32), id, 60); // antes se guardaba solo el id
  const anterior = () => handle(new Request('http://localhost/api/club/yo', { headers: { cookie: 'cl_ses=' + 'a'.repeat(32) } }));
  assert.equal((await (await anterior()).json()).usuario.id, id);
  assert.equal((await otro('GET', '/recuperacion')).status, 401);
  assert.equal((await yo('GET', '/recuperacion')).data.codigo, codigo);
  const admin = process.env.ADMIN_CLAVE;
  process.env.ADMIN_CLAVE = 'clave-admin-de-prueba';
  t.after(() => admin === undefined ? delete process.env.ADMIN_CLAVE : (process.env.ADMIN_CLAVE = admin));
  const invalido = await otro('POST', '/recuperar', { usuario, codigo: 'clave-admin-de-prueba', clave: 'nueva123' });
  assert.equal(invalido.status, 401);
  assert.deepEqual(await otro('POST', '/recuperar', { usuario: 'nadie' + rnd(), codigo: 'AAAA-BBBB', clave: 'nueva123' }), invalido);

  const resultados = await Promise.all([otro, cliente('13.0.0.3')].map((api) =>
    api('POST', '/recuperar', { usuario, codigo: 'abcd 2345', clave: 'nueva123' })));
  assert.deepEqual(resultados.map((r) => r.status).sort(), [200, 401], 'el código se consume una sola vez');
  const ganador = resultados[0].status === 200 ? otro : cliente('13.0.0.5');
  assert.equal(resultados.find((r) => r.status === 200).data.usuario.id, id);
  assert.equal((await yo('GET', '/yo')).data.usuario, null, 'se cierra la sesión que estaba en caché');
  assert.equal((await (await anterior()).json()).usuario, null, 'se revocan las sesiones anteriores al cambio');
  assert.equal((await ganador('POST', '/entrar', { usuario, clave: 'vieja123' })).status, 401);
  assert.equal((await ganador('POST', '/entrar', { usuario, clave: 'nueva123' })).status, 200);
  const nuevo = (await ganador('GET', '/recuperacion')).data.codigo;
  assert.match(nuevo, /^(?:[A-Z0-9]{4}-){3}[A-Z0-9]{4}$/);
  assert.equal((await ganador('GET', '/recuperacion')).data.codigo, nuevo);
  assert.notEqual((await ganador('POST', '/recuperacion', { nuevo: true })).data.codigo, nuevo);
});

test('mail: sirve para entrar y se guarda sin mostrarlo en el perfil público', async () => {
  const yo = cliente('14.0.0.1');
  const usuario = 'conmail' + rnd();
  const mail = `${usuario}@ejemplo.com`;
  await yo('POST', '/registro', { usuario, nombre: 'Con Mail', clave: 'clave123', email: mail.toUpperCase() });
  const actual = (await yo('GET', '/yo')).data.usuario;
  assert.equal(actual.email, mail);
  assert.equal(actual.emailVerificado, false);
  assert.equal((await cliente('14.0.0.2')('POST', '/entrar', { usuario: ' ' + mail + ' ', clave: 'clave123' })).status, 200);
  assert.equal((await cliente('14.0.0.2')('POST', '/entrar', { usuario: '@' + usuario.toUpperCase(), clave: 'clave123' })).status, 200);
  assert.equal((await cliente('14.0.0.3')('POST', '/registro', { usuario: usuario + 'b', clave: 'clave123', email: mail })).status, 200);

  const otro = 'otro' + rnd() + '@ejemplo.com';
  assert.equal((await yo('POST', '/yo', { email: otro })).data.usuario.email, otro);
  assert.equal((await cliente('14.0.0.7')('POST', '/entrar', { usuario: mail, clave: 'clave123' })).status, 401);
  assert.equal((await yo('POST', '/yo', { email: 'no-es-un-mail' })).status, 400);
  const perfil = await cliente('14.0.0.8')('GET', '/perfil?usuario=' + usuario);
  assert.ok(!JSON.stringify(perfil.data).includes('@ejemplo.com'));
  assert.equal((await yo('POST', '/yo', { email: '' })).data.usuario.email, '');
});

test('recuperación por correo verificado: solicitud privada, expiración y uso único', async (t) => {
  const { getStore } = await import('../store.js');
  for (const [k, v] of Object.entries({ RECOVERY_MAIL_FROM: 'Cadalado <cuentas@cadalado.com>', RESEND_API_KEY: 'api-de-pruebas' })) {
    const original = process.env[k];
    t.after(() => original === undefined ? delete process.env[k] : (process.env[k] = original));
    process.env[k] = v;
  }
  const envios = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, 'https://api.resend.com/emails');
    envios.push(JSON.parse(opts.body));
    return Response.json({ id: 'envio' });
  });
  const yo = cliente('15.0.0.1'), otro = cliente('15.0.0.2');
  const usuario = 'correo' + rnd(), email = `${usuario}@ejemplo.com`;
  const alta = await yo('POST', '/registro', { usuario, clave: 'clave123', email });
  const uid = alta.data.usuario.id;
  const solicitar = '/recuperacion/enlace', verificar = '/recuperacion/verificar';
  const desconocido = await otro('POST', solicitar, { usuario: 'nadie' + rnd() });
  assert.equal(desconocido.status, 200);
  assert.deepEqual(await otro('POST', solicitar, { usuario }), desconocido);
  assert.equal(envios.length, 0, 'un correo guardado todavía no es uno verificado');
  assert.equal((await otro('POST', verificar, {})).status, 401);

  assert.equal((await yo('POST', verificar, {})).status, 200);
  assert.deepEqual(envios[0].to, [email]);
  const verificacion = envios[0].text.match(/https:\/\/cadalado\.com\/entrar#verificar=(\S+)/)[1];
  assert.equal((await otro('POST', verificar, { enlace: verificacion })).status, 401);
  assert.equal((await yo('POST', verificar, { enlace: verificacion })).status, 200);
  assert.equal((await yo('GET', '/yo')).data.usuario.emailVerificado, true);
  assert.equal((await yo('POST', verificar, { enlace: verificacion })).status, 401);

  assert.deepEqual(await otro('POST', solicitar, { usuario: email }), desconocido);
  assert.deepEqual(await otro('POST', solicitar, { usuario }), desconocido);
  assert.equal(envios.length, 2, 'un solo correo aunque se repita el pedido');
  const enlace = envios[1].text.match(/https:\/\/cadalado\.com\/entrar#restablecer=(\S+)/)[1];
  const store = getStore(), key = `recup:enlace:restablecer:${uid}`;
  const guardado = await store.get(key);
  assert.ok(!guardado.includes(enlace.split('.')[1]), 'solo se almacena el hash del token');
  await store.set(key, JSON.stringify({ ...JSON.parse(guardado), expira: Date.now() - 1 }));
  assert.equal((await otro('POST', '/recuperar', { enlace, clave: 'nueva123' })).status, 401);
  await store.set(key, guardado);
  assert.equal((await otro('POST', '/recuperar', { enlace, clave: '123' })).status, 400, 'un error de formulario no consume el enlace');
  assert.equal((await otro('POST', '/recuperar', { enlace, clave: 'nueva123' })).status, 200);
  assert.equal((await otro('POST', '/recuperar', { enlace, clave: 'otra123' })).status, 401);
  assert.equal((await otro('GET', '/yo')).data.usuario.id, uid);
  assert.equal((await yo('GET', '/yo')).data.usuario, null);

  await otro('POST', '/yo', { email: 'nuevo@ejemplo.com' });
  const devuelto = await otro('POST', '/yo', { email });
  assert.equal(devuelto.data.usuario.emailVerificado, false, 'cambiar el correo invalida la verificación previa');
});

test('perfil: el banner se valida (catálogo o la portada) y queda vacío si no existe', async () => {
  const { limpiarPerfil } = await import('../cuenta.js');
  assert.equal(limpiarPerfil({ banner: 'galaxia' }).banner, 'galaxia');
  assert.equal(limpiarPerfil({ banner: 'portada' }).banner, 'portada');
  assert.equal(limpiarPerfil({ banner: '<script>' }).banner, '');
  const { estiloBanner, fondoBanner } = await import('../public/banners.js');
  assert.ok(fondoBanner({ banner: 'oro' }).includes('gradient'));
  assert.equal(estiloBanner({}), '', 'sin banner no hay estilo');
  assert.ok(fondoBanner({ banner: 'portada', usuario: 'ana', portada: 3 }).includes('tipo=portada&v=3'));
});

test('fotos grandes (GIF de hasta 4 MB): se guardan en trozos y se leen enteras', async () => {
  const { guardarEnTrozos, leerDeTrozos } = await import('../cuenta.js');
  const { getStore } = await import('../store.js');
  const s = getStore(), k = 'foto:trozos' + Math.random();
  const grande = 'data:image/gif;base64,' + 'A'.repeat(5_000_000);
  await guardarEnTrozos(s, k, grande);
  assert.match(await s.get(k), /^trozos:\d+$/);
  assert.equal(await leerDeTrozos(s, k), grande);
  await guardarEnTrozos(s, k, 'data:image/png;base64,AAAA'); // una chica en el lugar: borra los trozos viejos
  assert.equal(await leerDeTrozos(s, k), 'data:image/png;base64,AAAA');
  assert.equal(await s.get(k + ':1'), null);
});
