// Moderación de imágenes y restricciones.
// 1) Cada foto que se sube (muro, foto de perfil y portada) pasa por un revisor automático: un modelo de IA de
//    Cloudflare (Workers AI) que mira la imagen y dice si es apta. Si no lo es, no se publica y la cuenta suma
//    una falta. Si el revisor no está disponible, la foto del muro queda "en revisión" hasta que un admin la apruebe.
// 2) Faltas: 1 = aviso; 2 en 30 días = 3 días sin subir fotos; 3 o más = 7 días sin publicar nada.
//    Los admins también pueden restringir a alguien a mano (sin fotos o sin publicar).
import { getStore } from './store.js';

const DIA = 86400_000;
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

// ---------------------------------------------------------------- revisor automático
let revisor = null; // (dataUrl) => Promise<'ok' | 'mal' | null>  (null = no se pudo decidir)
export function ponerRevisor(fn) { revisor = fn; }
export const hayRevisor = () => !!revisor;

const PREGUNTA = 'You are the image moderator of a website used by teenagers. Look at the image and answer with exactly one word.\n'
  + 'Answer UNSAFE if it shows any of: nudity or partial nudity with exposed genitals, buttocks or female nipples; pornography or sexual acts; '
  + 'sexually suggestive poses focused on the body or underwear; real gore, mutilation or dead bodies; nazi symbols or other hate symbols.\n'
  + 'Answer SAFE for anything else (memes, people with clothes, games, screenshots, jokes, food, places, animals, cartoons).\n'
  + 'Answer only SAFE or UNSAFE.';
const leerRespuesta = (r) => {
  const t = String(r?.response ?? r?.description ?? r?.result?.response ?? r ?? '').toUpperCase();
  if (/UNSAFE|NOT SAFE|INSEGUR/.test(t)) return 'mal';
  if (/\bSAFE\b/.test(t)) return 'ok';
  return null;
};
// Workers AI: se prueban varios modelos de visión en orden (si uno no está o falla, el siguiente).
export function revisorWorkersAI(ai) {
  let aceptado = false;
  const bytes = (dataUrl) => Array.from(Uint8Array.from(atob(dataUrl.split(',')[1] || ''), (c) => c.charCodeAt(0)));
  const modelos = [
    async (img) => ai.run('@cf/meta/llama-4-scout-17b-16e-instruct', { messages: [{ role: 'user', content: [{ type: 'text', text: PREGUNTA }, { type: 'image_url', image_url: { url: img } }] }], max_tokens: 8, temperature: 0 }),
    async (img) => {
      const m = '@cf/meta/llama-3.2-11b-vision-instruct';
      if (!aceptado) { await ai.run(m, { prompt: 'agree' }).catch(() => null); aceptado = true; }
      return ai.run(m, { messages: [{ role: 'user', content: PREGUNTA }], image: bytes(img), max_tokens: 8, temperature: 0 });
    },
    async (img) => ai.run('@cf/llava-hf/llava-1.5-7b-hf', { image: bytes(img), prompt: PREGUNTA, max_tokens: 8 }),
  ];
  return async (img) => {
    for (const [i, correr] of modelos.entries()) {
      try {
        const v = leerRespuesta(await correr(img));
        ultimo = { t: Date.now(), modelo: i, veredicto: v };
        if (v) return v;
      } catch (e) {
        ultimo = { t: Date.now(), modelo: i, error: String(e?.message || e).slice(0, 160) };
      }
    }
    return null;
  };
}
let ultimo = null;
export const ultimoRevisor = () => ultimo;

// 'ok' | 'mal' | null (sin revisor o no pudo decidir)
export async function revisarImagen(dataUrl) {
  if (!revisor) return null;
  try {
    return await Promise.race([revisor(dataUrl), new Promise((ok) => setTimeout(() => ok(null), 20_000))]);
  } catch {
    return null;
  }
}

// Prueba del revisor con una imagen inofensiva (un cuadrado gris), para ver que anda después de un deploy.
const GRIS = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFElEQVR4nGNoIBEwjGoY1TB8NQAAJYSAEGy7FvQAAAAASUVORK5CYII=';
export async function probarRevisor() {
  const s = getStore();
  const guardada = parse(await s.get('mod:prueba'));
  if (guardada && Date.now() - guardada.t < 60_000) return guardada;
  const r = { t: Date.now(), hay: hayRevisor(), veredicto: await revisarImagen(GRIS), detalle: ultimo };
  await s.set('mod:prueba', JSON.stringify(r), 120);
  return r;
}

// ---------------------------------------------------------------- faltas y restricciones
export async function restriccion(uid) {
  if (!uid) return {};
  const r = parse(await getStore().get(`mod:restr:${uid}`)) || {};
  const ahora = Date.now(), out = {};
  for (const k of ['fotos', 'publicar']) if (r[k] > ahora) out[k] = r[k];
  if (r.motivo) out.motivo = r.motivo;
  return out;
}
const cuando = (ts) => {
  const h = Math.ceil((ts - Date.now()) / 3600_000);
  return h <= 24 ? `${h} h` : `${Math.ceil(h / 24)} días`;
};
// Tira el error si la cuenta no puede hacer eso ahora ('fotos' o 'publicar').
export async function chequear(uid, que, Err) {
  const r = await restriccion(uid);
  if (r.publicar) throw new Err(`Tenés prohibido publicar por ${cuando(r.publicar)} por subir contenido inadecuado.`, 403);
  if (que === 'fotos' && r.fotos) throw new Err(`No podés subir fotos por ${cuando(r.fotos)} por subir contenido inadecuado.`, 403);
}
export async function restringir(uid, { fotos = null, publicar = null, motivo = '' } = {}) {
  const s = getStore();
  const r = parse(await s.get(`mod:restr:${uid}`)) || {};
  if (fotos !== null) r.fotos = fotos;
  if (publicar !== null) r.publicar = publicar;
  r.motivo = motivo || r.motivo || '';
  await s.set(`mod:restr:${uid}`, JSON.stringify(r));
  return restriccion(uid);
}
// Suma una falta y aplica la sanción que corresponda. Devuelve el texto para mostrarle a la persona.
export async function sumarFalta(uid, motivo = 'contenido inadecuado') {
  if (!uid) return 'Esa imagen no está permitida.';
  const s = getStore(), ahora = Date.now();
  const faltas = (parse(await s.get(`mod:faltas:${uid}`)) || []).filter((t) => ahora - t < 30 * DIA);
  faltas.push(ahora);
  await s.set(`mod:faltas:${uid}`, JSON.stringify(faltas.slice(-20)));
  const n = faltas.length;
  if (n >= 3) {
    await restringir(uid, { publicar: ahora + 7 * DIA, fotos: ahora + 30 * DIA, motivo });
    return 'Esa imagen no está permitida. Es tu tercera falta: no podés publicar nada por 7 días.';
  }
  if (n === 2) {
    await restringir(uid, { fotos: ahora + 3 * DIA, motivo });
    return 'Esa imagen no está permitida. Es tu segunda falta: no podés subir fotos por 3 días.';
  }
  return 'Esa imagen no está permitida en cadalado. Si volvés a subir algo así, te quedás sin subir fotos.';
}
export async function faltasDe(uid) {
  return ((parse(await getStore().get(`mod:faltas:${uid}`)) || []).filter((t) => Date.now() - t < 30 * DIA)).length;
}
