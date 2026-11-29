// La tienda de skins: los personajes del elenco se compran con las mismas fichas del casino de Dobro.
// Las skins compradas quedan en tu cuenta (o en tu dispositivo, si jugás sin cuenta).
import { getStore } from './store.js';
import { usuarioPorNombre } from './cuenta.js';
import { cargaEspecial } from './premios.js';
import { quien, saldo, mover } from '../games/casino/lib/fichas.js';

export const RAREZAS = {
  comun: { nombre: 'Común', color: '#9aa4ad' },
  rara: { nombre: 'Rara', color: '#3f8cff' },
  epica: { nombre: 'Épica', color: '#a45cff' },
  legendaria: { nombre: 'Legendaria', color: '#ffb020' },
  mitica: { nombre: 'Mítica', color: '#ff3b8a' },
  secreta: { nombre: 'Secreta', color: '#c23b3b' },
};
// Por ahora todas salen 500 fichas (la rareza queda para el color y lo exclusivo).
// Cada una con su frase célebre, que sale en la portada.
export const SKINS = [
  // Míticas fijas (siempre a la venta, aparte de la rotación) y bastante caras. El Guardián además es el premio
  // del 1º puesto del torneo de truco (ver shared/ranking-truco.js).
  { id: 'guardian', rareza: 'mitica', precio: 25_000, frase: 'Yo… defenderé… el labo.', nuevo: true, fija: true },
  { id: 'pedro', rareza: 'mitica', precio: 15_000, frase: '¡La paloma es la palabra!', nuevo: true, fija: true },
  { id: 'brunorot', rareza: 'mitica', precio: 500, frase: 'Le debo un palo a Dobro. Ya se lo pago.', nuevo: true },
  { id: 'bigjeff', rareza: 'legendaria', precio: 500, frase: 'Toto dibujó el mapa del tesoro de la isla.', nuevo: true },
  { id: 'charliekirk', rareza: 'legendaria', precio: 500, frase: 'Traje un cronómetro para el debate.', nuevo: true },
  { id: 'netanyahu', rareza: 'legendaria', precio: 500, frase: 'Israel es el mejor país del mundo. Esto no es una opinión.', nuevo: true },
  { id: 'trump', rareza: 'epica', precio: 500, frase: "You're a loser. A tremendous loser. Everybody says so.", nuevo: true },
  { id: 'milei', rareza: 'epica', precio: 500, frase: '¡Viva la libertad, carajo!', nuevo: true },
  { id: 'alfred', rareza: 'epica', precio: 500, frase: '¿Y cómo me vas a transferir, pana?' },
  { id: 'teo', rareza: 'mitica', precio: 500, frase: 'T-t-todo bien, Ma-Maica?' },
  { id: 'ferchus', rareza: 'legendaria', precio: 500, frase: '¿Querés panini, medialunas, café?' },
  { id: 'vicky', rareza: 'epica', precio: 500, frase: 'Solo tarjeta o efectivo.' },
  { id: 'dorin', rareza: 'rara', precio: 500, frase: 'No me estoy quedando pelado. Es la luz.' },
  { id: 'suti', rareza: 'epica', precio: 500, frase: 'La Torá dice que hay que estar alegre. Jajajaja.' },
  { id: 'maica', rareza: 'rara', precio: 500, frase: '¿Alguien tiene el resumen de química?' },
  { id: 'trosman', rareza: 'rara', precio: 500, frase: 'YA ESTÁ, Shmitz y Jávila.' },
  { id: 'batata', rareza: 'mitica', precio: 500, frase: '¡Fe, gloria y aguante el Gasolero!' },
  { id: 'angie', rareza: 'rara', precio: 500, frase: '¿Vieron a Nacho? Qué lindo que es Nacho.' },
  { id: 'olcho', rareza: 'rara', precio: 500, frase: 'Hola, soy la rata. Jaja.' },
  { id: 'franba', rareza: 'epica', precio: 500, frase: 'No me estoy quedando pelado. Es la luz.' },
  { id: 'elidiprimio', rareza: 'epica', precio: 500, frase: '¿Qué hacen, manga de wops?' },
  { id: 'volcho', rareza: 'rara', precio: 500, frase: '¿Quién? El volcho.' },
  { id: 'dobro', rareza: 'mitica', precio: 500, frase: 'La casa siempre gana. La casa soy yo.' },
  { id: 'mati', rareza: 'legendaria', precio: 500, frase: 'Queque.' },
];

// Skins ESCONDIDAS: personajes que se sacaron del juego (ver shared/public/npcs-retirados.js). No se venden, no salen
// en el cofre ni en el casillero. Quien las compró las sigue teniendo guardadas. Para volver a ponerlas: pasar la fila a SKINS.
export const ESCONDIDAS = [
  { id: 'marti', rareza: 'epica', precio: 500, frase: 'Una vez Asman entró a mi clase. Le enseñé quién manda.' },
  { id: 'sandra', rareza: 'rara', precio: 500, frase: 'Desde el caso Bernstein no volví a ser la misma.' },
  { id: 'julo', rareza: 'epica', precio: 500, frase: 'Hice un deploy en la heladera. Anda.' },
  { id: 'faur', rareza: 'epica', precio: 500, frase: 'Uno más y me voy. Mentira, me quedo.' },
  { id: 'glinsky', rareza: 'epica', precio: 500, frase: 'Esto es una tecnología exponencial, ¿se dan cuenta?' },
  { id: 'angeles', rareza: 'legendaria', precio: 500, frase: 'Mi stack: HTML, CSS y danza contemporánea.' },
];

// Skins que ya no se venden (las comunes de antes): el que la tenía la sigue teniendo, nadie más la consigue.
export const RETIRADAS = [
  { id: 'capitan', rareza: 'comun', precio: 500, frase: '¡Ningún pibe se queda sin mate!' },
  { id: 'chapa', rareza: 'comun', precio: 500, frase: 'Mi batería está al 3%. Igual corro.' },
  { id: 'claude', rareza: 'comun', precio: 500, frase: 'Si encuentran un bug, era una función.' },
];

// La skin de todos: Chapa Max (la que tenés si no elegiste otra).
export const GRATIS = 'chapa';

// Skins secretas: no se venden, no salen en el cofre ni en ningún listado. Se desbloquean siguiendo pistas
// escondidas en los juegos, y al final escribiendo una frase en el canje de códigos.
export const SECRETAS = [{ id: 'asman', rareza: 'secreta', precio: 0, frase: 'Fuera de mi despacho.', ciudad: 'El despacho de Asman' }, { id: 'cyborg', rareza: 'secreta', precio: 0, frase: 'Sistema en línea.' }];
// Skins de una sola cuenta: nadie más las puede tener, ni comprar, ni recibir de regalo.
export const EXCLUSIVAS = { cyborg: ['elcreador'] };
// Skins que no se venden: se ganan en un evento (y quedan para siempre). Se muestran solo si son tuyas.
// Las que tienen `siempre` se ven en el casillero aunque no sean tuyas (con lo que hay que hacer en `mision`).
export const DE_EVENTO = [
  { id: 'paloma', rareza: 'mitica', precio: 0, frase: 'Currucucú.', evento: 'Operativo Paloma Grinfeld' },
  { id: 'esteban', rareza: 'rara', precio: 0, frase: '¿Por qué todo es cuadrado?', evento: 'Misión Steve', mision: 'Misión Steve: ganale a Poppy en Normal o más, meté 15 triples en El basket de Poppy, ganá 5 partidas online y contalo en el muro.', siempre: true },
  { id: 'poppy', rareza: 'mitica', precio: 0, frase: '¿Querés jugar?', evento: 'La leyenda del inframundo', mision: 'Ganale a Poppy en Imposible, en El basket de Poppy.' },
];
// Skins que alguna cuenta tiene de regalo (las demás las compran)
const REGALADAS = { paloma: ['elcreador'] };
export const esDeLaCuenta = (id, u) => !EXCLUSIVAS[id] || EXCLUSIVAS[id].includes(String(u?.usuario || '').toLowerCase());
const exclusivasDe = (u) => [...Object.keys(EXCLUSIVAS).filter((id) => esDeLaCuenta(id, u)), ...Object.keys(REGALADAS).filter((id) => REGALADAS[id].includes(String(u?.usuario || '').toLowerCase()))];
// La frase se guarda como huella (SHA-256 de la frase en minúsculas, sin tildes ni signos, con un espacio entre palabras)
const HUELLAS = { asman: 'd20f159a9427b8843a1c54e999995094909c70a282c7eb16af406223630417e5' };
const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
async function huella(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizar(t)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// La tienda rota todos los días a la medianoche de Argentina: 12 skins por día.
// Destacadas (7): la mítica del día, 2 legendarias, 3 épicas y 1 rara. Diarias (5): 2 épicas y 3 raras.
// Lo nuevo tiene prioridad: si hay una mítica nueva, es la del día; de las legendarias y épicas nuevas entra una.
const DIA_MS = 86_400_000, ARG_MS = 3 * 3_600_000;
export const diaDeHoy = (ahora = Date.now()) => Math.floor((ahora - ARG_MS) / DIA_MS);
function mezclar(lista, semilla) {
  let x = semilla >>> 0; // mulberry32
  const r = () => { x = (x + 0x6d2b79f5) >>> 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const CUPOS = { mitica: 1, legendaria: 2, epica: 5, rara: 4 };
export const FIJAS = SKINS.filter((x) => x.fija).map((x) => x.id);
export function rotacion(dia = diaDeHoy()) {
  const elegir = (rareza, n, k) => {
    const nuevas = mezclar(SKINS.filter((x) => x.rareza === rareza && x.nuevo && !x.fija), dia * 17 + k);
    const viejas = mezclar(SKINS.filter((x) => x.rareza === rareza && !x.nuevo && !x.fija), dia * 31 + k);
    const primero = rareza === 'mitica' ? nuevas : nuevas.slice(0, 1); // una nueva por rareza (la mítica nueva siempre)
    return [...primero, ...viejas, ...nuevas.slice(primero.length)].slice(0, n);
  };
  const [mitica] = elegir('mitica', 1, 1), leg = elegir('legendaria', 2, 2), ep = elegir('epica', 5, 3), ra = elegir('rara', 4, 4);
  const destacadas = [mitica, ...leg, ...ep.slice(0, 3), ra[0]].filter(Boolean);
  const diarias = [...ep.slice(3), ...ra.slice(1)].filter(Boolean);
  return { destacadas: destacadas.map((x) => x.id), diarias: diarias.map((x) => x.id) };
}
export const enVenta = (dia = diaDeHoy()) => { const r = rotacion(dia); return [...r.destacadas, ...r.diarias]; };
const clave = (q) => `skins:${q}`;

export async function mias(q) {
  const store = getStore();
  const todas = q.startsWith('u:') && await store.get(`codigo:quieneschapamax:${q.slice(2)}`);
  const conseguibles = q.startsWith('u:') && await store.get(`codigo:quierolaskin:${q.slice(2)}`);
  const propias = JSON.parse((await store.get(clave(q))) || '[]');
  // Chapa Max la tiene todo el mundo (es la skin con la que arrancás)
  return [...new Set([GRATIS, ...propias, ...(todas ? TODAS_DEL_CODIGO() : []), ...(conseguibles ? TODAS_CONSEGUIBLES() : [])])];
}
export async function tienda(pid, u) {
  const q = quien(pid, u?.id);
  const dia = diaDeHoy(), rot = rotacion(dia);
  await cargaEspecial(u).catch(() => 0);
  const tengo = [...new Set([GRATIS, ...(await mias(q)).filter((id) => esDeLaCuenta(id, u)), ...exclusivasDe(u)])];
  return {
    cofre: await estadoCofre(q),
    saldo: await saldo(q), mias: tengo, rarezas: RAREZAS, cuenta: !!u, regalos: u ? await regalosNuevos(u) : [],
    skins: [...SKINS, ...DE_EVENTO.filter((x) => x.siempre || tengo.includes(x.id)), ...RETIRADAS.filter((x) => tengo.includes(x.id)), ...SECRETAS.filter((x) => tengo.includes(x.id))],
    deEvento: DE_EVENTO.map((x) => x.id), // las de evento: solo si te la ganaste
    retiradas: RETIRADAS.map((x) => x.id), // las que ya no se venden: solo si ya eran tuyas
    ...rot,
    fijas: FIJAS,
    renueva: (dia + 1) * DIA_MS + ARG_MS,
  };
}
export async function comprar(pid, u, id) {
  const skin = SKINS.find((s) => s.id === id);
  if (!skin) throw Object.assign(new Error('Esa skin no existe'), { status: 404 });
  const q = quien(pid, u?.id);
  const tengo = await mias(q);
  if (tengo.includes(id)) return { saldo: await saldo(q), mias: tengo };
  if (!enVenta().includes(id) && !FIJAS.includes(id)) throw Object.assign(new Error('Hoy no está en la tienda. Volvé mañana.'), { status: 400 });
  const restan = await mover(q, -skin.precio); // si no alcanza, tira error y no descuenta
  const nuevas = [...tengo, id];
  await getStore().set(clave(q), JSON.stringify(nuevas));
  return { saldo: restan, mias: nuevas };
}

// ---------- regalos: comprás una skin de la tienda de hoy y le llega a un amigo ----------
const err = (m, status = 400) => Object.assign(new Error(m), { status });
export async function regalar(pid, u, id, para) {
  if (!u) throw err('Para regalar tenés que entrar con tu cuenta.', 401);
  const skin = SKINS.find((s) => s.id === id);
  if (!skin) throw err('Esa skin no existe', 404);
  if (!enVenta().includes(id) && !FIJAS.includes(id)) throw err('Hoy no está en la tienda. Volvé mañana.');
  const otro = await usuarioPorNombre(String(para || ''));
  if (!otro || otro.id === u.id) throw err('Elegí a un amigo.', 404);
  if ((await getStore().hget(`amigos:${u.id}`, otro.id)) !== 'amigo') throw err('Solo se le regala a tus amigos.', 403);
  const qOtro = quien(null, otro.id);
  const suyas = await mias(qOtro);
  if (suyas.includes(id)) throw err(`${otro.nombre} ya la tiene.`);
  const q = quien(pid, u.id);
  const restan = await mover(q, -skin.precio);
  await getStore().set(clave(qOtro), JSON.stringify([...suyas, id]));
  await getStore().lpush(`regalos:${otro.id}`, JSON.stringify({ de: u.nombre, usuario: u.usuario, skin: id, ts: Date.now() }), 50, 365 * 86400);
  return { saldo: restan, mias: await mias(q), para: otro.nombre };
}
// Regalar fichas a un amigo: sale de tu saldo y entra al suyo. Con tope por regalo y por día (así nadie
// vacía cuentas ajenas por error ni se arma una fábrica de fichas con cuentas truchas).
export const REGALO_FICHAS = { min: 100, max: 50_000, porDia: 100_000 };
export async function regalarFichas(pid, u, para, monto) {
  if (!u) throw err('Para regalar tenés que entrar con tu cuenta.', 401);
  const n = Math.floor(Number(monto));
  if (!Number.isFinite(n) || n < REGALO_FICHAS.min) throw err(`El mínimo es ${REGALO_FICHAS.min} fichas.`);
  if (n > REGALO_FICHAS.max) throw err(`El máximo por regalo es ${REGALO_FICHAS.max.toLocaleString('es-AR')} fichas.`);
  const otro = await usuarioPorNombre(String(para || ''));
  if (!otro || otro.id === u.id) throw err('Elegí a un amigo.', 404);
  const store = getStore();
  if ((await store.hget(`amigos:${u.id}`, otro.id)) !== 'amigo') throw err('Solo se le regala a tus amigos.', 403);
  const kDia = `regalo-fichas:${u.id}:${diaDeHoy()}`;
  const ya = Number(await store.get(kDia)) || 0;
  if (ya + n > REGALO_FICHAS.porDia) throw err(`Hoy ya regalaste ${ya.toLocaleString('es-AR')}. El tope es ${REGALO_FICHAS.porDia.toLocaleString('es-AR')} por día.`);
  const restan = await mover(quien(pid, u.id), -n); // si no te alcanza, corta acá
  await store.set(kDia, String(ya + n), 2 * 86400);
  await mover(quien(null, otro.id), n);
  await store.lpush(`regalos:${otro.id}`, JSON.stringify({ de: u.nombre, usuario: u.usuario, fichas: n, ts: Date.now() }), 50, 365 * 86400);
  const { notificar } = await import('./muro.js');
  const p = (await import('./cuenta.js')).publico(u);
  await notificar([otro.id], { tipo: 'fichas', de: p.nombre, usuario: p.usuario, foto: p.foto || 0, look: p.look || null, admin: false, monto: n, texto: `${n.toLocaleString('es-AR')} fichas`, ts: Date.now() });
  return { saldo: restan, para: otro.nombre, monto: n };
}

async function regalosNuevos(u) {
  const store = getStore();
  const visto = Number(await store.get(`regalos-visto:${u.id}`)) || 0;
  const lista = (await store.lrange(`regalos:${u.id}`, 0, 9)).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter((x) => x && x.ts > visto);
  if (lista.length) await store.set(`regalos-visto:${u.id}`, String(lista[0].ts), 365 * 86400);
  return lista;
}

// ---------- códigos de creador: cada código se canjea una sola vez por cuenta ----------
const CODIGOS = { opusreligioso: 40_000, ad1min: 100_000, quieneschapamax: 'todas-las-skins', quierolaskin: 'todas-conseguibles' };
// quierolaskin: todas las que se pueden conseguir jugando (tienda, míticas fijas, Steve y también la paloma del
// evento); nunca las secretas ni las de una sola cuenta. Como el de arriba, le llegan solas las que se sumen después.
// (Poppy no: solo se gana ganándole en Imposible)
function TODAS_CONSEGUIBLES() { const no = new Set([...SECRETAS.map((x) => x.id), ...Object.keys(EXCLUSIVAS), 'poppy']); return [...SKINS, ...DE_EVENTO].map((s) => s.id).filter((id) => !no.has(id)); }
// quieneschapamax: todas las de la tienda (también las míticas fijas, Peter Griffin y Warden) y Steve; nunca la paloma
// (se gana con las misiones) ni las secretas
function TODAS_DEL_CODIGO() { const no = new Set([...DE_EVENTO.filter((x) => !x.siempre), ...SECRETAS].map((x) => x.id)); return [...SKINS.map((s) => s.id), ...DE_EVENTO.filter((x) => x.siempre).map((x) => x.id)].filter((id) => !no.has(id)); }
export async function canjear(pid, u, codigo) {
  // ¿es la frase de una skin secreta?
  const h = await huella(codigo);
  const secreta = Object.keys(HUELLAS).find((id) => HUELLAS[id] === h);
  if (secreta) {
    if (!u) throw err('Para esto tenés que entrar con tu cuenta.', 401);
    const q = quien(pid, u.id), store = getStore();
    const tengo = JSON.parse((await store.get(clave(q))) || '[]');
    if (tengo.includes(secreta)) throw err('Ya lo tenés. No molestes.');
    const nuevas = [...tengo, secreta];
    await store.set(clave(q), JSON.stringify(nuevas));
    return { saldo: await saldo(q), mias: await mias(q), secreta, skin: SECRETAS.find((x) => x.id === secreta) };
  }
  const c = String(codigo || '').trim().toLowerCase();
  const premio = Object.hasOwn(CODIGOS, c) ? CODIGOS[c] : null;
  if (!premio) throw err('Ese código no existe.', 404);
  if (!u) throw err('Para canjear códigos tenés que entrar con tu cuenta.', 401);
  const store = getStore(), marca = `codigo:${c}:${u.id}`;
  if (!(await store.setNX(marca, '1', 3650 * 86400 * 1000))) throw err('Ya canjeaste ese código.');
  const q = quien(pid, u.id);
  try {
    if (premio === 'todas-las-skins' || premio === 'todas-conseguibles') {
      const tengo = JSON.parse((await store.get(clave(q))) || '[]');
      const miasNuevas = [...new Set([...tengo, ...(premio === 'todas-conseguibles' ? TODAS_CONSEGUIBLES() : TODAS_DEL_CODIGO())])];
      await store.set(clave(q), JSON.stringify(miasNuevas));
      return { saldo: await saldo(q), mias: await mias(q), skins: miasNuevas.length - tengo.length };
    }
    return { saldo: await mover(q, premio), monto: premio };
  } catch (e) {
    await store.del(marca).catch(() => {});
    throw e;
  }
}

// ---------- cofre diario: una vez por día, una skin de un pool secreto de 12 que cambia cada día ----------
// 1 mítica, 2 legendarias, 3 épicas, 3 raras y 3 comunes. La mítica sale muy de vez en cuando, pero hay
// garantía: después de GARANTIA aperturas seguidas sin legendaria ni mítica, la próxima es legendaria o mejor.
export const PROB_COFRE = { mitica: 0.025, legendaria: 0.09, epica: 0.2, rara: 0.3, comun: 0.385 };
export const GARANTIA = 7;
export const FICHAS_REPETIDA = 250;
const ORDEN_RAREZAS = ['mitica', 'legendaria', 'epica', 'rara', 'comun'];
const rarezaDe = (id) => [...SKINS, ...RETIRADAS].find((x) => x.id === id)?.rareza;
export function poolCofre(dia = diaDeHoy()) {
  // cambia todos los días (y no se le cuenta a nadie qué hay adentro hasta que lo abre)
  const de = (rareza, n, k) => mezclar(SKINS.filter((x) => x.rareza === rareza), dia * 53 + k).slice(0, n);
  const comunes = de('comun', 3, 5);
  return [...de('mitica', 1, 1), ...de('legendaria', 2, 2), ...de('epica', 3, 3), ...de('rara', 6 - comunes.length, 4), ...comunes].map((x) => x.id);
}
export function sortearCofre(pool, r = Math.random, garantizada = false) {
  const por = {};
  for (const id of pool) (por[rarezaDe(id)] ??= []).push(id);
  let rareza = null;
  if (garantizada) rareza = por.mitica && r() < 0.2 ? 'mitica' : por.legendaria ? 'legendaria' : 'mitica';
  else {
    const hay = ORDEN_RAREZAS.filter((k) => por[k]);
    const total = hay.reduce((n, k) => n + PROB_COFRE[k], 0);
    let x = r() * total;
    for (const k of hay) { x -= PROB_COFRE[k]; if (x < 0) { rareza = k; break; } }
    rareza ??= hay[hay.length - 1];
  }
  const lista = por[rareza];
  return lista[Math.floor(r() * lista.length)];
}
const azarSeguro = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
const claveCofre = (q, dia) => `cofre-diario:${q}:${dia}`;
export async function estadoCofre(q) {
  const store = getStore(), dia = diaDeHoy();
  const hecho = await store.get(claveCofre(q, dia));
  const seguidas = Number(await store.get(`cofre-pity:${q}`)) || 0;
  return {
    probabilidades: PROB_COFRE, disponible: !hecho, proximo: (dia + 1) * DIA_MS + ARG_MS,
    garantiaEn: Math.max(1, GARANTIA + 1 - seguidas), ultimo: hecho ? JSON.parse(hecho) : null, repetida: FICHAS_REPETIDA,
  };
}
export async function abrirCofreDiario(pid, u) {
  const q = quien(pid, u?.id), store = getStore(), dia = diaDeHoy();
  if (!(await store.setNX(claveCofre(q, dia), '{}', 2 * DIA_MS))) throw err('Ya abriste el cofre de hoy. Volvé mañana.', 409);
  const seguidas = Number(await store.get(`cofre-pity:${q}`)) || 0;
  const garantizada = seguidas >= GARANTIA;
  const skin = sortearCofre(poolCofre(dia), azarSeguro, garantizada);
  const rareza = rarezaDe(skin), buena = rareza === 'mitica' || rareza === 'legendaria';
  await store.set(`cofre-pity:${q}`, String(buena ? 0 : seguidas + 1), 365 * 86400);
  const tengo = await mias(q);
  const repetida = tengo.includes(skin);
  let saldoFinal;
  if (repetida) saldoFinal = await mover(q, FICHAS_REPETIDA);
  else { await store.set(clave(q), JSON.stringify([...tengo, skin]), 365 * 86400); saldoFinal = await saldo(q); }
  const resultado = { skin, rareza, repetida, fichas: repetida ? FICHAS_REPETIDA : 0, garantizada, ts: Date.now() };
  await store.set(claveCofre(q, dia), JSON.stringify(resultado), 2 * 86400);
  // recién ahora se ve qué había adentro (para la ruleta)
  return { ...resultado, pool: poolCofre(dia), saldo: saldoFinal, mias: await mias(q), cofre: await estadoCofre(q) };
}

// ¿Puede usar esta skin? (las del elenco hay que comprarlas)
export async function puedeUsar(pid, u, id) {
  if (!id || id === GRATIS) return true;
  if (EXCLUSIVAS[id]) return esDeLaCuenta(id, u);
  return (await mias(quien(pid, u?.id))).includes(id);
}
