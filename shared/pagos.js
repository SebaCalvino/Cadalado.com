// Comprar fichas con plata (Mercado Pago, Checkout Pro). Las fichas son las mismas del casino y la tienda;
// no se pueden cambiar por plata. Solo con cuenta: así lo que compraste no se pierde si cambiás de dispositivo.
//
// Cómo anda:
//  1. /api/club/pagos/crear arma la "preferencia" en Mercado Pago y devuelve el link de pago.
//  2. La persona paga en Mercado Pago y vuelve a /fichas?vuelta=1&payment_id=…
//  3. Las fichas se acreditan cuando Mercado Pago avisa (/api/club/pagos/aviso) o cuando la página de vuelta
//     pide confirmar (/api/club/pagos/confirmar), lo que llegue primero. En los dos casos el pago se vuelve
//     a consultar a Mercado Pago con nuestra clave: un aviso trucho no acredita nada. Cada pago se acredita
//     una sola vez (setNX).
// La clave es MP_ACCESS_TOKEN (secreto de Cloudflare). Sin ella, la pantalla muestra que la compra no está habilitada.
import { getStore } from './store.js';
import { quien, mover } from '../games/casino/lib/fichas.js';

// 1.000 pesos = 35.000 fichas; los packs más grandes traen bonificación (como en las tiendas de los juegos).
export const PACKS = [
  { id: 'chico', pesos: 1_000, fichas: 35_000, extra: 0 },
  { id: 'mediano', pesos: 2_500, fichas: 100_000, extra: 14 },
  { id: 'grande', pesos: 5_000, fichas: 220_000, extra: 26 },
  { id: 'cofre', pesos: 10_000, fichas: 475_000, extra: 36 },
];
const MP = 'https://api.mercadopago.com';
const DOMINIO = 'https://cadalado.com';
const err = (m, status = 400) => Object.assign(new Error(m), { status });

let pedir = (...a) => fetch(...a);
export const usarFetch = (f) => { pedir = f; }; // para los tests
const clave = () => process.env.MP_ACCESS_TOKEN || '';
export const habilitado = () => !!clave();

async function mp(ruta, opciones = {}) {
  const res = await pedir(MP + ruta, { ...opciones, headers: { authorization: `Bearer ${clave()}`, 'content-type': 'application/json', ...(opciones.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw err(`Mercado Pago no respondió bien (${res.status}).`, res.status === 404 ? 404 : 502);
  return data;
}

// En producción las vueltas van siempre al dominio; en desarrollo, a donde se esté probando.
function origen(request) {
  const url = new URL(request.url);
  return /(^|\.)cadalado\.com$/.test(url.hostname) || url.hostname.endsWith('.workers.dev') ? DOMINIO : url.origin;
}

export function packs() {
  return { habilitado: habilitado(), packs: PACKS };
}

export async function crear(request, u, packId) {
  if (!u) throw err('Para comprar fichas tenés que entrar con tu cuenta.', 401);
  if (!habilitado()) throw err('La compra de fichas todavía no está habilitada.', 503);
  const pack = PACKS.find((p) => p.id === packId);
  if (!pack) throw err('Ese pack no existe.', 404);
  const base = origen(request);
  const ref = `${u.id}.${pack.id}.${Date.now().toString(36)}`;
  const pref = {
    items: [{ id: pack.id, title: `${pack.fichas.toLocaleString('es-AR')} fichas de cadalado`, description: 'Fichas para el casino y la tienda de skins de cadalado', quantity: 1, unit_price: pack.pesos, currency_id: 'ARS' }],
    external_reference: ref,
    metadata: { uid: u.id, pack: pack.id },
    back_urls: { success: `${base}/fichas?vuelta=1`, pending: `${base}/fichas?vuelta=1`, failure: `${base}/fichas?vuelta=0` },
    auto_return: 'approved',
    statement_descriptor: 'CADALADO',
    ...(base.startsWith('https://') ? { notification_url: `${base}/api/club/pagos/aviso` } : {}),
  };
  const data = await mp('/checkout/preferences', { method: 'POST', body: JSON.stringify(pref) });
  await getStore().set(`pago-pref:${ref}`, JSON.stringify({ uid: u.id, pack: pack.id, ts: Date.now() }), 30 * 86400);
  return { url: data.init_point, ref };
}

// Consulta el pago en Mercado Pago y, si está aprobado y es de un pack nuestro, acredita las fichas (una sola vez).
export async function acreditar(pagoId) {
  const id = String(pagoId ?? '').replace(/\D/g, '');
  if (!id || id.length > 30) throw err('Pago inválido.');
  if (!habilitado()) throw err('La compra de fichas todavía no está habilitada.', 503);
  const store = getStore();
  const ya = await store.get(`pago:mp:${id}`);
  if (ya) return { ...JSON.parse(ya), ya: true };
  const p = await mp(`/v1/payments/${id}`);
  if (p.status !== 'approved') return { estado: p.status || 'desconocido' };
  const [uid, packId] = String(p.external_reference || '').split('.');
  const pack = PACKS.find((x) => x.id === packId);
  const pref = uid && JSON.parse((await store.get(`pago-pref:${p.external_reference}`)) || 'null');
  // el pago tiene que ser de una preferencia que armamos nosotros, en pesos y por lo que vale el pack
  if (!pack || !pref || pref.uid !== uid || pref.pack !== packId) throw err('Ese pago no es de una compra de fichas.', 400);
  if (p.currency_id !== 'ARS' || Number(p.transaction_amount) < pack.pesos) throw err('El monto del pago no coincide con el pack.', 400);
  const dato = { estado: 'approved', uid, pack: pack.id, fichas: pack.fichas, pesos: pack.pesos, ts: Date.now() };
  if (!(await store.setNX(`pago:mp:${id}`, JSON.stringify(dato), 10 * 365 * 86400 * 1000))) return { ...JSON.parse(await store.get(`pago:mp:${id}`)), ya: true };
  const saldo = await mover(quien(null, uid), pack.fichas);
  await store.lpush(`compras:${uid}`, JSON.stringify({ pago: id, ...dato }), 200, 10 * 365 * 86400);
  return { ...dato, saldo };
}

// Aviso de Mercado Pago (webhook). Llega como ?type=payment&data.id=… o con el cuerpo { type, data: { id } }.
export async function aviso(request, body = {}) {
  const url = new URL(request.url);
  const tipo = body.type || body.topic || url.searchParams.get('type') || url.searchParams.get('topic');
  const id = body.data?.id || url.searchParams.get('data.id') || (tipo === 'payment' ? url.searchParams.get('id') : null);
  if (tipo !== 'payment' || !id) return { ok: true, ignorado: true };
  return acreditar(id);
}

export async function compras(u) {
  if (!u) return [];
  return (await getStore().lrange(`compras:${u.id}`, 0, 19)).map((x) => JSON.parse(x)).map(({ uid, ...r }) => r);
}
