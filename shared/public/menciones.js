// @menciones: en el muro, en los chats del club y en los chats de las salas de los juegos.
// - conMenciones(html): sobre un texto YA escapado, convierte @usuario en un link a su perfil.
// - instalarMenciones(): al escribir "@" en un chat o en el muro aparece la lista para elegir a quién;
//   en los chats de los juegos resalta las menciones que llegan y, si te nombran a vos, te avisa.
// Se puede mencionar por usuario (@seba) o, en una sala, por el nombre que tiene cada uno (@Seba).

const PATRON = /(^|[\s(¡¿"'“])@([A-Za-zÀ-ÿ0-9._-]{2,24})/g;
const normal = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function conMenciones(html) {
  return String(html).replace(PATRON, (_, antes, nombre) => `${antes}<a class="mencion" href="/perfil?u=${encodeURIComponent(nombre.toLowerCase())}">@${nombre}</a>`);
}
// ¿El texto me nombra? (por usuario o por nombre)
export function meNombra(texto, yo) {
  if (!yo) return false;
  const quienes = [yo.usuario, yo.nombre].filter(Boolean).map(normal);
  for (const m of String(texto).matchAll(PATRON)) if (quienes.includes(normal(m[2]))) return true;
  return false;
}

// ---------------------------------------------------------------- de dónde salen las sugerencias
// En los juegos: los que están en la sala (los pone sala.js). En el club: tus amigos y la búsqueda del servidor.
let amigos = null, yoCache;
async function misAmigos() {
  if (amigos) return amigos;
  try {
    const r = await fetch('/api/club/amigos', { cache: 'no-store' });
    const d = r.ok ? await r.json() : {};
    amigos = (d.amigos || []).map((a) => ({ usuario: a.usuario, nombre: a.nombre }));
  } catch { amigos = []; }
  return amigos;
}
async function yo() {
  if (yoCache !== undefined) return yoCache;
  try { const r = await fetch('/api/club/yo', { cache: 'no-store' }); const d = r.ok ? await r.json() : null; yoCache = d?.usuario || null; } catch { yoCache = null; }
  return yoCache;
}
async function sugerencias(prefijo) {
  const p = normal(prefijo);
  const enSala = (window.__mencionables?.() || []).map((n) => (typeof n === 'string' ? { nombre: n, usuario: '' } : n));
  let lista = [...enSala, ...(await misAmigos())];
  if (!enSala.length && p.length >= 1) {
    try { const r = await fetch(`/api/club/menciones?q=${encodeURIComponent(p)}`, { cache: 'no-store' }); if (r.ok) lista = [...lista, ...((await r.json()).usuarios || [])]; } catch {}
  }
  const vistos = new Set(), out = [];
  for (const x of lista) {
    const clave = normal(x.usuario || x.nombre);
    if (!clave || vistos.has(clave)) continue;
    if (!normal(x.usuario).startsWith(p) && !normal(x.nombre).startsWith(p) && !normal(x.nombre).includes(' ' + p)) continue;
    vistos.add(clave); out.push(x);
    if (out.length >= 6) break;
  }
  return out;
}

// ---------------------------------------------------------------- la lista al escribir "@"
const CSS = `
.mencion{color:#c5f04a;font-weight:700;text-decoration:none}
.mencion:hover{text-decoration:underline}
.mencion-yo{background:rgba(197,240,74,.16)!important;box-shadow:inset 3px 0 0 #c5f04a;border-radius:6px}
.mn-lista{position:fixed;z-index:100000;min-width:200px;max-width:280px;padding:5px;border-radius:12px;background:#16181a;border:1px solid #3a4034;box-shadow:0 14px 34px rgba(0,0,0,.5);font:600 14px/1.2 Barlow,Arial,sans-serif;color:#efede4}
.mn-lista button{display:flex;width:100%;gap:8px;align-items:baseline;padding:7px 9px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.mn-lista button small{color:#9aa08f;font-weight:500}
.mn-lista button.on,.mn-lista button:hover{background:#2b3126}
`;
function estilos() {
  if (document.getElementById('mn-estilos')) return;
  const st = document.createElement('style'); st.id = 'mn-estilos'; st.textContent = CSS; document.head.append(st);
}
// a qué campos se les ofrece la lista: los chats de los juegos, el muro, el chat del club y los que pidan data-menciones
const ES_CAMPO = 'form[data-chat] input, .mu-input[name="texto"], textarea.mu-input, [data-chat-texto], [data-menciones]';
let lista = null, opciones = [], elegida = 0, campo = null, desde = -1;
function cerrar() { lista?.remove(); lista = null; opciones = []; campo = null; }
function tokenActual(el) {
  const pos = el.selectionStart ?? el.value.length;
  const antes = el.value.slice(0, pos);
  const m = /(^|[\s(¡¿"'“])@([A-Za-zÀ-ÿ0-9._-]{0,24})$/.exec(antes);
  return m ? { prefijo: m[2], desde: pos - m[2].length - 1, pos } : null;
}
function pintar() {
  if (!lista) { lista = document.createElement('div'); lista.className = 'mn-lista'; lista.setAttribute('role', 'listbox'); document.body.append(lista); }
  lista.innerHTML = opciones.map((o, i) => `<button type="button" class="${i === elegida ? 'on' : ''}" data-i="${i}"><span>${escHtml(o.nombre || o.usuario)}</span>${o.usuario ? `<small>@${escHtml(o.usuario)}</small>` : ''}</button>`).join('');
  const r = campo.getBoundingClientRect();
  const alto = Math.min(260, opciones.length * 36 + 12);
  const arriba = r.bottom + alto > innerHeight - 8;
  lista.style.left = Math.max(8, Math.min(innerWidth - 290, r.left)) + 'px';
  lista.style.top = (arriba ? r.top - alto - 6 : r.bottom + 6) + 'px';
  lista.querySelectorAll('button').forEach((b) => b.addEventListener('mousedown', (e) => { e.preventDefault(); elegir(Number(b.dataset.i)); }));
}
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function elegir(i) {
  const o = opciones[i]; if (!o || !campo) return cerrar();
  const t = tokenActual(campo); if (!t) return cerrar();
  // con usuario se menciona por usuario; en una sala sin cuenta, por el nombre (sin espacios)
  const texto = '@' + (o.usuario || String(o.nombre).replace(/\s+/g, '')) + ' ';
  campo.value = campo.value.slice(0, t.desde) + texto + campo.value.slice(t.pos);
  const pos = t.desde + texto.length;
  campo.setSelectionRange?.(pos, pos);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
  cerrar();
}
let pedido = 0;
async function alEscribir(e) {
  const el = e.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.matches(ES_CAMPO)) return;
  const t = tokenActual(el);
  if (!t) return cerrar();
  const n = ++pedido;
  const ops = await sugerencias(t.prefijo);
  if (n !== pedido) return;
  if (!ops.length) return cerrar();
  campo = el; opciones = ops; elegida = 0; desde = t.desde; estilos(); pintar();
}
function alTecla(e) {
  if (!lista || e.target !== campo) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); elegida = (elegida + (e.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length; pintar(); }
  else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); elegir(elegida); }
  else if (e.key === 'Escape') { e.stopPropagation(); cerrar(); }
}

// ---------------------------------------------------------------- los chats de los juegos
// Resalta las menciones en las líneas nuevas de cualquier chat de sala (.log / [data-log]) y avisa si te nombran.
function ping() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)();
    for (const [f, t] of [[880, 0], [1320, 0.09]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, a.currentTime + t); g.gain.exponentialRampToValueAtTime(0.15, a.currentTime + t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t + 0.18); o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.2); }
    setTimeout(() => a.close(), 600);
  } catch {}
}
async function procesarLinea(d) {
  if (!(d instanceof HTMLElement) || d.dataset.mn || d.classList.contains('sis')) return;
  d.dataset.mn = '1';
  const texto = d.textContent || '';
  if (!texto.includes('@')) return;
  // reemplaza solo en los nodos de texto (el nombre en <b> queda igual)
  for (const n of [...d.childNodes]) {
    if (n.nodeType !== 3 || !n.textContent.includes('@')) continue;
    const span = document.createElement('span');
    span.innerHTML = conMenciones(escHtml(n.textContent));
    n.replaceWith(...span.childNodes);
  }
  const quien = window.__mencionYo?.() || (await yo());
  const cuerpo = texto.includes(':') ? texto.slice(texto.indexOf(':') + 1) : texto;
  if (meNombra(cuerpo, quien)) { d.classList.add('mencion-yo'); ping(); }
}
let observador = null;
function observarChats() {
  observador = new MutationObserver((cambios) => {
    for (const c of cambios) for (const n of c.addedNodes) {
      if (!(n instanceof HTMLElement)) continue;
      if (n.parentElement?.matches?.('.log, [data-log]')) procesarLinea(n);
      else n.querySelectorAll?.('.log > *, [data-log] > *').forEach(procesarLinea);
    }
  });
  observador.observe(document.body, { childList: true, subtree: true });
}

let instalado = false;
export function instalarMenciones() {
  if (instalado || typeof document === 'undefined') return;
  instalado = true;
  estilos();
  document.addEventListener('input', alEscribir, true);
  document.addEventListener('keydown', alTecla, true);
  document.addEventListener('focusout', (e) => { if (e.target === campo) setTimeout(cerrar, 120); }, true);
  addEventListener('resize', cerrar);
  observarChats();
}
