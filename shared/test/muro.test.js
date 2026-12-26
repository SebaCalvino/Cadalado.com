import { aptoParaPublico } from '../nombres.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../club-api.js';
import * as mod from '../moderacion.js';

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
    const tipo = res.headers.get('content-type') || '';
    return { status: res.status, tipo, data: tipo.includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer()) };
  };
}
const rnd = () => Math.random().toString(36).slice(2, 8);
// PNG de 1x1
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('muro: publicar sin cuenta, con foto, like, comentar y borrar con la clave', async () => {
  const a = cliente('10.0.0.' + Math.floor(Math.random() * 200));
  // sin cuenta no se pueden subir fotos
  let r = await a('POST', '/muro', { nombre: 'Tito', texto: 'hola', foto: PNG });
  assert.equal(r.status, 401);
  // con cuenta y el revisor diciendo que está bien, se publica
  mod.ponerRevisor(async () => 'ok');
  await a('POST', '/registro', { usuario: 'ti' + rnd(), nombre: 'Tito', clave: 'secreta1' });
  r = await a('POST', '/muro', { nombre: '  Tito  ', texto: 'Hola club\n\n\n\nqué onda', foto: PNG });
  mod.ponerRevisor(null);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const { post, clave } = r.data;
  assert.equal(post.nombre, 'Tito');
  assert.equal(post.texto, 'Hola club\n\nqué onda');
  assert.equal(post.foto, true);
  assert.equal(post.cuenta, true);
  assert.ok(!post.revision);
  assert.ok(clave.length >= 32);

  r = await a('GET', '/muro');
  assert.ok(r.data.posts.some((p) => p.id === post.id));
  assert.ok(!('uid' in r.data.posts[0]));

  r = await a('GET', '/muro/foto?id=' + post.id);
  assert.equal(r.status, 200);
  assert.equal(r.tipo, 'image/png');
  assert.equal(r.data[1], 0x50); // "P" de PNG

  r = await a('POST', '/muro/like', { id: post.id, dispositivo: 'disp-' + rnd() + 'xyz' });
  assert.deepEqual(r.data, { likes: 1, diste: true });
  const otro = 'disp-' + rnd() + 'abc';
  await a('POST', '/muro/like', { id: post.id, dispositivo: otro });
  r = await a('POST', '/muro/like', { id: post.id, dispositivo: otro });
  assert.deepEqual(r.data, { likes: 1, diste: false });

  r = await a('POST', '/muro/responder', { id: post.id, nombre: 'Juli', texto: 'jajaja' });
  assert.equal(r.data.respuestas, 1);
  r = await a('GET', '/muro/respuestas?id=' + post.id);
  assert.equal(r.data.respuestas[0].texto, 'jajaja');
  r = await a('GET', '/muro');
  const visto = r.data.posts.find((p) => p.id === post.id);
  assert.equal(visto.likes, 1);
  assert.equal(visto.respuestas, 1);

  const b = cliente('10.0.1.' + Math.floor(Math.random() * 200)); // otro, sin cuenta: necesita la clave
  r = await b('POST', '/muro/borrar', { id: post.id, clave: 'mala' });
  assert.equal(r.status, 403);
  r = await b('POST', '/muro/borrar', { id: post.id, clave });
  assert.equal(r.status, 200);
  r = await a('GET', '/muro/foto?id=' + post.id);
  assert.equal(r.status, 404);
});

test('muro: rechaza vacíos, fotos que no son imagen y SVG', async () => {
  const a = cliente('10.1.0.' + Math.floor(Math.random() * 200));
  assert.equal((await a('POST', '/muro', { texto: '   ' })).status, 400);
  assert.equal((await a('POST', '/muro', { foto: 'data:image/svg+xml;base64,PHN2Zz4=' })).status, 400);
  assert.equal((await a('POST', '/muro', { foto: 'javascript:alert(1)' })).status, 400);
  assert.equal((await a('POST', '/muro', { foto: 'data:image/png;base64,' + 'A'.repeat(950_000) })).status, 400);
});

test('muro: con cuenta sale con su nombre y la puede borrar sin clave', async () => {
  const a = cliente('10.2.0.' + Math.floor(Math.random() * 200));
  const usuario = 'mu' + rnd();
  await a('POST', '/registro', { usuario, nombre: 'Mora', clave: 'secreta1' });
  let r = await a('POST', '/muro', { nombre: 'Otro nombre', texto: 'con cuenta' });
  assert.equal(r.data.post.nombre, 'Mora');
  assert.equal(r.data.post.cuenta, true);
  assert.equal(r.data.post.tuyo, true);
  // apenas se publica ya viene con el usuario del autor (para su foto y su menú), sin esperar a recargar
  assert.equal(r.data.post.usuario, usuario);
  assert.ok('fotoPerfil' in r.data.post);
  const c = await a('POST', '/muro/responder', { id: r.data.post.id, texto: 'me respondo' });
  if (c.status === 200) assert.equal(c.data.respuesta.usuario, usuario);
  r = await a('POST', '/muro/borrar', { id: r.data.post.id });
  assert.equal(r.status, 200);
});

test('muro: frena a quien publica demasiado', async () => {
  const a = cliente('10.3.0.' + Math.floor(Math.random() * 200));
  let ultimo;
  for (let i = 0; i < 9; i++) ultimo = await a('POST', '/muro', { texto: 'spam ' + i });
  assert.equal(ultimo.status, 429);
});

test('sugerencias: proponer, votar, ordenar y borrar', async () => {
  const a = cliente('10.4.0.' + Math.floor(Math.random() * 200));
  let r = await a('POST', '/sugerencias', { tipo: 'juego', texto: 'Un pictionary', nombre: 'Lu' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const s1 = r.data.sugerencia;
  assert.equal(s1.tipo, 'juego');
  r = await a('POST', '/sugerencias', { tipo: 'raro', texto: 'Modo oscuro más oscuro' });
  const s2 = r.data.sugerencia;
  assert.equal(s2.tipo, 'otro');
  assert.equal(s2.nombre, 'Anónimo');
  assert.equal((await a('POST', '/sugerencias', { texto: 'no' })).status, 400);

  await a('POST', '/sugerencias/votar', { id: s2.id, dispositivo: 'disp-' + rnd() + 'aaa' });
  await a('POST', '/sugerencias/votar', { id: s2.id, dispositivo: 'disp-' + rnd() + 'bbb' });
  r = await a('GET', '/sugerencias');
  const i1 = r.data.sugerencias.findIndex((x) => x.id === s1.id);
  const i2 = r.data.sugerencias.findIndex((x) => x.id === s2.id);
  assert.ok(i2 < i1, 'la más votada va primero');
  assert.equal(r.data.sugerencias[i2].votos, 2);

  assert.equal((await a('POST', '/sugerencias/estado', { id: s1.id, estado: 'hecho' })).status, 403);
  assert.equal((await a('POST', '/sugerencias/borrar', { id: s1.id })).status, 403);
});

test('muro: 2 comentarios a la vista, el verificado primero, tope por minuto y un solo aviso por persona', async () => {
  process.env.CLUB_ADMINS = [process.env.CLUB_ADMINS, 'verif' + 'x'].filter(Boolean).join(',');
  const ip = () => '10.9.' + Math.floor(Math.random() * 200) + '.' + Math.floor(Math.random() * 200);
  const autor = cliente(ip()), otro = cliente(ip()), admin = cliente(ip());
  const ua = 'au' + rnd(), uo = 'ot' + rnd();
  assert.equal((await autor('POST', '/registro', { usuario: ua, nombre: 'Autor', clave: 'clave12345' })).status, 200);
  assert.equal((await otro('POST', '/registro', { usuario: uo, nombre: 'Otro', clave: 'clave12345' })).status, 200);
  let r = await admin('POST', '/registro', { usuario: 'verifx', nombre: 'Verif', clave: 'clave12345' });
  if (r.status !== 200) r = await admin('POST', '/entrar', { usuario: 'verifx', clave: 'clave12345' });
  const { post } = (await autor('POST', '/muro', { nombre: 'Autor', texto: 'Publicación de prueba' })).data;
  const codigos = [];
  for (let i = 0; i < 7; i++) codigos.push((await otro('POST', '/muro/responder', { id: post.id, nombre: 'Otro', texto: 'hola ' + i })).status);
  assert.deepEqual(codigos, [200, 200, 200, 200, 200, 429, 429]);
  assert.equal((await admin('POST', '/muro/responder', { id: post.id, nombre: 'Verif', texto: 'llegué último' })).status, 200);
  r = await autor('GET', '/muro');
  const p = r.data.posts.find((x) => x.id === post.id);
  assert.equal(p.respuestas, 6);
  assert.equal(p.primeras.length, 2);
  assert.equal(p.primeras[0].texto, 'llegué último');
  assert.equal(r.data.mas, false);
  r = await autor('GET', '/muro/respuestas?id=' + post.id);
  assert.equal(r.data.respuestas[0].texto, 'llegué último');
  r = await autor('GET', '/amigos');
  const deOtro = r.data.muro.filter((n) => n.usuario === uo);
  assert.equal(deOtro.length, 1);
  assert.equal(deOtro[0].veces, 5);
});

test('moderación: avisos por fotos que no pasan el filtro, revisión, denuncias y sector oculto', async () => {
  const admin = 'ad' + rnd();
  process.env.CLUB_ADMINS = [process.env.CLUB_ADMINS, admin].filter(Boolean).join(',');
  const ad = cliente('10.7.0.' + Math.floor(Math.random() * 200));
  await ad('POST', '/registro', { usuario: admin, nombre: 'Admin', clave: 'secreta1' });
  const malo = 'ma' + rnd();
  const a = cliente('10.7.1.' + Math.floor(Math.random() * 200));
  await a('POST', '/registro', { usuario: malo, nombre: 'Malo', clave: 'secreta1' });

  // el revisor la rechaza: no se sube; aviso 1, 2 y 3 (perfil también cuenta); al tercero, sin publicar hasta mañana
  mod.ponerRevisor(async () => 'mal');
  let r = await a('POST', '/muro', { texto: 'mirá', foto: PNG });
  assert.equal(r.status, 422);
  assert.match(r.data.error, /aviso 1 de 3/);
  r = await a('POST', '/perfil/imagen', { tipo: 'foto', dato: PNG });
  assert.equal(r.status, 422);
  assert.match(r.data.error, /aviso 2 de 3/);
  r = await a('POST', '/perfil/imagen', { tipo: 'portada', dato: PNG });
  assert.match(r.data.error, /aviso 3 de 3/);
  r = await a('POST', '/muro', { texto: 'hola' });
  assert.equal(r.status, 403);
  assert.match(r.data.error, /No podés publicar/);
  r = await a('GET', '/muro');
  assert.ok(r.data.restriccion.publicar > Date.now());
  // en el sector oculto no hay bloqueos (el filtro de fotos sí) y no sale en el muro normal
  r = await a('POST', '/muro', { texto: 'acá sí', zona: 'x' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const idX = r.data.post.id;
  r = await a('POST', '/muro', { texto: 'foto', foto: PNG, zona: 'x' });
  assert.equal(r.status, 422);
  assert.doesNotMatch(r.data.error, /aviso/);
  const anon = cliente('10.7.2.' + Math.floor(Math.random() * 200));
  assert.ok(!(await anon('GET', '/muro')).data.posts.some((p) => p.id === idX));
  // la sección oculta es solo para cuentas: sin entrar no se lee ni se escribe
  assert.equal((await anon('GET', '/muro?zona=x')).status, 401);
  assert.equal((await anon('GET', '/muro/respuestas?zona=x&id=' + idX)).status, 401);
  assert.ok((await a('GET', '/muro?zona=x')).data.posts.some((p) => p.id === idX));
  assert.ok(!(await a('GET', '/muro?zona=x')).data.posts.some((p) => !p.id.length || p.texto === 'mirá'));
  assert.equal((await anon('POST', '/muro/responder', { id: idX, texto: 'jaja' })).status, 404);
  assert.equal((await anon('POST', '/muro/responder', { id: idX, texto: 'jaja', zona: 'x' })).status, 401);
  assert.equal((await a('POST', '/muro/responder', { id: idX, texto: 'jaja', zona: 'x' })).status, 200);

  // el admin le levanta la restricción; sin revisor, la foto queda en revisión
  r = await ad('POST', '/muro/restringir', { usuario: malo, tipo: 'nada' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  mod.ponerRevisor(null);
  r = await a('POST', '/muro', { texto: 'esta sí', foto: PNG });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const id = r.data.post.id;
  assert.equal(r.data.post.revision, true);
  assert.equal((await anon('GET', '/muro/foto?id=' + id)).status, 404);
  const otra = cliente('10.7.9.' + Math.floor(Math.random() * 200));
  await otra('POST', '/registro', { usuario: 'ot' + rnd(), nombre: 'Otra', clave: 'secreta1' });
  assert.equal((await otra('GET', '/muro/foto?id=' + id)).status, 404);
  const visto = (await otra('GET', '/muro')).data.posts.find((p) => p.id === id);
  assert.equal(visto.foto, false);
  assert.equal(visto.fotoEnRevision, true);
  assert.equal((await a('GET', '/muro/foto?id=' + id)).status, 200);
  assert.equal((await ad('GET', '/muro/foto?id=' + id)).status, 200);
  assert.equal((await anon('POST', '/muro/moderar', { id, accion: 'aprobar' })).status, 403);
  assert.equal((await ad('POST', '/muro/moderar', { id, accion: 'aprobar' })).status, 200);
  assert.equal((await otra('GET', '/muro/foto?id=' + id)).status, 200);

  // tres denuncias la ocultan (para todos menos el autor y los admins)
  assert.equal((await anon('POST', '/muro/denunciar', { id })).status, 401);
  assert.equal((await a('POST', '/muro/denunciar', { id })).status, 400);
  for (let i = 0; i < 3; i++) {
    const d = cliente(`10.7.${3 + i}.` + Math.floor(Math.random() * 200));
    await d('POST', '/registro', { usuario: 'de' + i + rnd(), nombre: 'D', clave: 'secreta1' });
    r = await d('POST', '/muro/denunciar', { id });
    assert.equal(r.status, 200);
    if (i === 0) assert.equal((await d('POST', '/muro/denunciar', { id })).data.ya, true);
  }
  assert.equal(r.data.oculta, true);
  assert.ok(!(await otra('GET', '/muro')).data.posts.some((p) => p.id === id));
  assert.equal((await otra('GET', '/muro/foto?id=' + id)).status, 404);
  assert.ok((await a('GET', '/muro')).data.posts.some((p) => p.id === id));
  assert.equal((await ad('POST', '/muro/moderar', { id, accion: 'borrar' })).status, 200);
  assert.ok(!(await a('GET', '/muro')).data.posts.some((p) => p.id === id));
});

test('muro: responder un comentario queda colgado de ese comentario y le avisa a quien lo escribió', async () => {
  const a = cliente('10.9.1.' + Math.floor(Math.random() * 200)), b = cliente('10.9.2.' + Math.floor(Math.random() * 200));
  const ub = 'rb' + rnd();
  await a('POST', '/registro', { usuario: 'ra' + rnd(), nombre: 'Ana', clave: 'secreta1' });
  await b('POST', '/registro', { usuario: ub, nombre: 'Beto', clave: 'secreta1' });
  const { post } = (await a('POST', '/muro', { texto: 'una publicación' })).data;
  const c1 = (await b('POST', '/muro/responder', { id: post.id, texto: 'comentario de Beto' })).data.respuesta;
  let r = await a('POST', '/muro/responder', { id: post.id, texto: 'te respondo, Beto', aId: c1.id });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.respuesta.raiz, c1.id);
  assert.equal(r.data.respuesta.a.nombre, 'Beto');
  // una respuesta a la respuesta queda colgada del comentario de arriba de todo
  const r2 = (await b('POST', '/muro/responder', { id: post.id, texto: 'gracias', aId: r.data.respuesta.id })).data.respuesta;
  assert.equal(r2.raiz, c1.id);
  assert.equal(r2.a.nombre, 'Ana');
  assert.equal((await a('POST', '/muro/responder', { id: post.id, texto: 'x', aId: 'noexiste123' })).status, 404);
  // a Beto le llegó "te respondieron tu comentario"
  const notis = (await b('GET', '/amigos')).data.muro;
  assert.ok(notis.some((n) => n.tipo === 'respcom' && n.post === post.id));
  // la vista previa del muro muestra solo comentarios de arriba (no respuestas)
  const visto = (await a('GET', '/muro')).data.posts.find((p) => p.id === post.id);
  assert.ok(visto.primeras.every((x) => !x.raiz));
  assert.equal(visto.respuestas, 3);
});

test('muro: sin cuenta se ve solo lo del equipo y lo propio; con cuenta, todo', async () => {
  const ip = '10.9.' + Math.floor(Math.random() * 200) + '.', antes = process.env.CLUB_ADMINS, jefe = 'jefe' + rnd();
  process.env.CLUB_ADMINS = jefe;
  mod.ponerRevisor(async () => 'ok');
  try {
    const eq = cliente(ip + '1'), u = cliente(ip + '2'), visita = cliente(ip + '3');
    assert.equal((await eq('POST', '/registro', { usuario: jefe, nombre: 'Jefe', clave: 'clave123' })).status, 200);
    assert.equal((await u('POST', '/registro', { usuario: 'vis' + rnd(), nombre: 'Lola', clave: 'clave123' })).status, 200);
    const equipo = (await eq('POST', '/muro', { texto: 'Canchas nuevas en Haxball', foto: PNG })).data.post.id;
    const feo = (await eq('POST', '/muro', { texto: 'son una mierda' })).data.post.id;
    const gente = (await u('POST', '/muro', { texto: 'Qué buenas quedaron', foto: PNG })).data.post.id;
    const { post: propia, clave } = (await visita('POST', '/muro', { nombre: 'Nadie', texto: 'hola a todos' })).data;
    await u('POST', '/muro/responder', { id: equipo, texto: 'de una' });
    await eq('POST', '/muro/responder', { id: equipo, texto: 'gracias' });
    const ids = (d) => d.data.posts.map((p) => p.id);

    const afuera = await visita('GET', '/muro');
    assert.equal(afuera.data.soloEquipo, true);
    assert.ok(ids(afuera).includes(equipo));
    for (const id of [feo, gente, propia.id]) assert.ok(!ids(afuera).includes(id));
    const visto = afuera.data.posts.find((p) => p.id === equipo);
    assert.equal(visto.respuestas, 1);
    assert.deepEqual(visto.primeras.map((r) => r.texto), ['gracias']);
    assert.deepEqual((await visita('GET', '/muro/respuestas?id=' + equipo)).data.respuestas.map((r) => r.texto), ['gracias']);
    // las fotos de la gente tampoco se abren con el enlace directo
    assert.equal((await visita('GET', '/muro/foto?id=' + equipo)).status, 200);
    assert.equal((await visita('GET', '/muro/foto?id=' + gente)).status, 404);
    assert.equal((await u('GET', '/muro/foto?id=' + gente)).status, 200);
    // quien publicó sin cuenta ve lo suyo, y con esos ids no se abre lo que publicó una cuenta
    const mias = ids(await visita('GET', `/muro?mias=${propia.id},${gente}`));
    assert.ok(mias.includes(propia.id) && !mias.includes(gente));
    assert.equal((await visita('POST', '/muro/borrar', { id: propia.id, clave })).status, 200);

    const adentro = await u('GET', '/muro');
    assert.equal(adentro.data.soloEquipo, false);
    for (const id of [equipo, feo, gente]) assert.ok(ids(adentro).includes(id));
    assert.equal((await u('GET', '/muro/respuestas?id=' + equipo)).data.respuestas.length, 2);
  } finally {
    mod.ponerRevisor(null);
    if (antes === undefined) delete process.env.CLUB_ADMINS; else process.env.CLUB_ADMINS = antes;
  }
});

test('aptoParaPublico: amenazas, insultos y enlaces ajenos quedan afuera; lo demás pasa', () => {
  for (const t of ['LOS VOY A VIOLAR A TODOS', 'te voy a matar', 'lptm', 'matense todos', 'mirá https://www.google.com/imgres?q=algo', 'https://cadalado.com.otro.sitio/x']) assert.equal(aptoParaPublico(t), false, t);
  for (const t of ['¿Alguien para un truco?', 'Tráiler: https://youtu.be/abc123', 'https://cadalado.com/saco/', 'vamos a jugar', 'La violeta', '', undefined]) assert.equal(aptoParaPublico(t), true, String(t));
});
