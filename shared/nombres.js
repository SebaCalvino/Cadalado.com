// Nombres y usuarios sin malas palabras: insultos, contenido sexual y odio no pueden ser el nombre de una cuenta
// (se ven en el podio, el muro y los chats, que son públicos). Se normaliza el texto (acentos, letras repetidas y
// números que imitan letras: p0rn0, puuuta) y se busca:
//  - CONTIENE: raíces largas que no aparecen dentro de palabras normales (porn, hitler…), en cualquier parte;
//  - PALABRA: palabras que sí pueden estar dentro de otras (culo en cálculo, puta en computadora), solo enteras.
const CONTIENE = ['porn', 'nopor', 'xxx', 'hentai', 'onlyfan', 'hitler', 'nazi', 'pedofil', 'violador', 'pajer', 'putit',
  'putaso', 'hijodeput', 'chupapij', 'chupaverg', 'chupapit', 'pijud', 'vergud', 'garcha', 'poronga', 'cogeme', 'sexual',
  'mogolic', 'maricon', 'fuck', 'pussy', 'nigg', 'faggot', 'whore', 'tetona', 'culon', 'pajit'];
const PALABRA = new Set(['puta', 'puto', 'putas', 'putos', 'pija', 'pijas', 'pene', 'penes', 'verga', 'vergas', 'culo', 'culos',
  'concha', 'conchas', 'teta', 'tetas', 'sexo', 'sex', 'sexy', 'coger', 'cojer', 'cogida', 'garchar', 'pete', 'petera', 'petero',
  'trolo', 'trola', 'puton', 'mierda', 'forro', 'forra', 'paja', 'orto', 'chota', 'choto', 'sorete', 'mogolico', 'retrasado',
  'nazi', 'cum', 'dick', 'cock', 'shit', 'bitch', 'slut', 'anal', 'semen', 'vagina']);
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };

const base = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const sinLeet = (t) => t.replace(/[0134578@$!]/g, (c) => LEET[c]);
const sinRepetir = (t) => t.replace(/(.)\1+/g, '$1');

export function nombreFeo(texto) {
  const b = base(texto);
  if (!b.trim()) return false;
  // con los números como números y como letras (p0rno → porno, pero sala1 no se vuelve salai para las palabras)
  for (const t of new Set([b, sinLeet(b)])) {
    const pegado = t.replace(/[^a-z]/g, '');
    if (CONTIENE.some((r) => pegado.includes(r) || sinRepetir(pegado).includes(r))) return true;
    for (const p of t.split(/[^a-z]+/)) if (p && (PALABRA.has(p) || PALABRA.has(sinRepetir(p)))) return true;
  }
  return false;
}

// Textos de la gente (muro, comentarios y chat general) que se muestran a quien entra SIN cuenta. Las páginas
// públicas son responsabilidad del sitio, así que ahí no salen insultos, contenido sexual, odio ni incitaciones a
// lastimar. Adentro del club no cambia nada: con cuenta se ve todo y siguen las denuncias y los admins.
const FRASE_FEA = /\b(matense|matate|suicidate|colgate|pegate un tiro|(voy|vamos) a (matar|cagar)\w*|violar(te|l[aeo]s?|nos)?|cagon(es)?|ek orto|nepe|lpt?m|hdp|hijos? de puta)\b/;
// Enlaces que puso la gente: a quien no tiene cuenta solo se le muestran los del club, YouTube y GitHub.
const ENLACE = /https?:\/\/([^\s/?#]+)/gi, SITIOS = /(^|\.)(cadalado\.com|youtube\.com|youtu\.be|github\.com)$/i;
const enlaceAjeno = (t) => [...String(t ?? '').matchAll(ENLACE)].some((m) => !SITIOS.test(m[1]));
export function aptoParaPublico(...textos) {
  return textos.every((t) => !nombreFeo(t) && !FRASE_FEA.test(base(t)) && !enlaceAjeno(t));
}
