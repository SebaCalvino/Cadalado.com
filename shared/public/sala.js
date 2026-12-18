// Cliente de salas de cadalado (memes, casino, carrera). Se sirve en /comun/sala.js.
// En Vercel la sala se consulta cada ~1 s y las acciones van por POST; en Cloudflare, por WebSocket (conexion.js).
import { Conexion } from './conexion.js';
import { fetchConTiempo } from './pedir.js';
// Entrar por /<juego>/?sala=CODIGO (o ?mesa=CODIGO) es lo mismo que /<juego>/sala/CODIGO.
// La lobby manda a todos así porque esa dirección siempre la sirve el hosting; acá se acomoda la URL
// antes de que el juego la lea.
(() => {
  try {
    const q = new URLSearchParams(location.search);
    const tipo = q.has('mesa') ? 'mesa' : q.has('sala') ? 'sala' : null;
    const code = tipo && q.get(tipo);
    const m = location.pathname.match(/^\/([a-z]{3,12})\/?$/);
    if (m && code && /^[A-Za-z0-9-]{3,24}$/.test(code)) history.replaceState(history.state, '', `/${m[1]}/${tipo}/${code}${location.hash}`);
  } catch {}
})();

const guardar = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
const leer = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Identificador del dispositivo: sirve para volver a tu lugar si recargás.
export function pid() {
  let p = leer('cadalado.pid');
  if (!p || !/^[A-Za-z0-9_-]{8,64}$/.test(p)) {
    p = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('');
    guardar('cadalado.pid', p);
  }
  return p;
}

export const nombreGuardado = () => leer('cadalado.nombre') || leer('chessort.name') || '';
export const guardarNombre = (n) => n && guardar('cadalado.nombre', n.trim().slice(0, 20));
// El personaje armado en /personaje (si no tenés cuenta queda en este navegador)
// El personaje con el que jugás: la skin que tenés puesta en el casillero (no se elige en cada juego).
// lista: los personajes que ese juego puede mostrar; si tu skin no está, te toca uno fijo según tu identificador.
export function miSkin(cuenta, lista = null) {
  const id = cuenta?.look?.npc || lookGuardado()?.npc || '';
  if (!lista) return id;
  if (lista.includes(id)) return id;
  let h = 0; for (const c of pid()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}
export const lookGuardado = () => {
  try {
    return JSON.parse(leer('cadalado.look') || 'null');
  } catch {
    return null;
  }
};

let cuentaP = null;
export function cuenta() {
  cuentaP ??= fetchConTiempo('/api/club/yo', { cache: 'no-store' })
    .then((r) => r.json())
    .then((d) => d.usuario || null)
    .catch(() => { cuentaP = null; return null; });
  return cuentaP;
}

export async function api(ruta, body) {
  const res = await fetchConTiempo(ruta, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Error ${res.status}`), { status: res.status, data });
  return data;
}

// Horas de juego: solo cuentan si la persona está jugando de verdad (tocó una tecla, el mouse o la pantalla
// hace poco, la pestaña está a la vista y la ventana es la que está usando). Una pestaña abierta sin nadie no suma horas.
// Mover el mouse solo no cuenta (un programa que lo mueve solo no es jugar): hay que tocar una tecla, un botón o la pantalla.
// Con 8 minutos sin jugar, el servidor te saca de la sala y volvés a la lobby (ver AFK_MS en shared/salas.js).
const ACTIVO_MS = 2 * 60_000;
let ultimaActividad = Date.now();
if (typeof window !== 'undefined') {
  const marcar = () => { ultimaActividad = Date.now(); };
  for (const ev of ['keydown', 'pointerdown', 'touchstart', 'wheel']) window.addEventListener(ev, marcar, { passive: true, capture: true });
}
export const activo = () => typeof document !== 'undefined' && !document.hidden && document.hasFocus() && Date.now() - ultimaActividad < ACTIVO_MS;

export class Sala {
  // base: '/api/memes'  ·  opts: { onEstado, onEvento, onError, onNoExiste, onConexion, intervalo(estado) }
  constructor(base, code, opts = {}) {
    this.url = `${base}/salas/${code}`;
    this.code = code;
    this.o = opts;
    this.cursor = null;
    this.h = null;
    this.estado = null;
    this.offset = 0;
    this.pendientes = 0;
    this.fallas = 0;
    this.cerrada = false;
    this.alVolver = () => !document.hidden && this.programar(0);
    document.addEventListener('visibilitychange', this.alVolver);
    this.unirse();
  }

  ahora() {
    return Date.now() + this.offset;
  }

  // Entrar: si el primer intento falla (la sala tardó en despertarse), se reintenta callado; el aviso de error
  // sale solo si no se pudo entrar después de varios intentos.
  async unirse() {
    const u = await cuenta();
    const msg = { t: 'join', nombre: u?.nombre || nombreGuardado() || 'Invitado', look: u?.look || lookGuardado() };
    for (let i = 0; i < 4 && !this.cerrada; i++) {
      if (await this.enviar(msg, { callado: i < 3 })) break;
      await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
    }
    this.programar(this.intervalo());
  }

  intervalo() {
    if (this.vivo?.abierta) return 15000; // en vivo, solo una consulta de control cada tanto
    if (document.hidden) return 4000;
    return this.o.intervalo?.(this.estado) ?? 1000;
  }

  programar(ms) {
    clearTimeout(this.timer);
    if (!this.cerrada) this.timer = setTimeout(() => this.consultar(), ms);
  }

  aplicar(data, n) {
    // una respuesta que salió antes que otra ya aplicada (y llegó tarde) se descarta
    if (n != null) {
      if (n < (this.aplicada || 0)) return;
      this.aplicada = n;
    }
    if (data.now) this.offset = data.now - Date.now();
    if (data.cursor != null) this.cursor = data.cursor;
    if (data.h) this.h = data.h;
    // un error del juego al dibujar algo no puede cortar la conexión con la sala (antes contaba como
    // "servidor caído", se esperaba cada vez más entre consultas y la partida parecía congelada)
    const seguro = (fn, ...a) => {
      try {
        fn?.(...a);
      } catch (e) {
        console.error(e);
      }
    };
    if (data.estado) {
      this.estado = data.estado;
      // para las @menciones del chat: quiénes están en la sala y quién soy
      const js = data.estado.jugadores || [];
      window.__mencionables = () => js.filter((j) => j.id !== data.estado.yo).map((j) => ({ nombre: j.nombre, usuario: j.usuario || '' }));
      window.__mencionYo = () => { const me = js.find((j) => j.id === data.estado.yo); return me ? { nombre: me.nombre, usuario: me.usuario || '' } : null; };
      seguro(this.o.onEstado, data.estado, this);
    }
    for (const e of data.eventos || []) {
      // una consulta y una acción a la vez traen los mismos eventos: cada uno se procesa una sola vez
      if (e.id != null) { if (e.id <= (this.ultimoEv || 0)) continue; this.ultimoEv = e.id; }
      seguro(this.o.onEvento, e, this);
    }
    if (data.error) seguro(this.o.onError, data.error);
    seguro(this.o.onExtra, data, this);
  }

  async pedir(body) {
    const n = (this.numero = (this.numero || 0) + 1);
    const ping = Date.now() - (this.ultimoPing || 0) > 4000;
    if (ping) this.ultimoPing = Date.now();
    const q = { pid: pid(), cursor: this.cursor ?? '', h: this.h || '', ...(ping ? { ping: 1, ...(activo() ? { act: 1 } : {}) } : {}) };
    // con conexión en vivo, todo va por el WebSocket (si falla, se sigue por HTTP)
    if (this.vivo?.abierta) {
      try {
        const { s, r } = await this.vivo.pedir(body ? 'POST' : 'GET', body ? { b: { ...q, ...body } } : { q });
        return this.resultado(s, r || {}, n);
      } catch {}
    }
    // con tiempo límite: un pedido colgado no puede frenar la partida (se corta y se vuelve a pedir)
    const res = await fetchConTiempo(body ? this.url : `${this.url}?${new URLSearchParams(q)}`, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify({ ...q, ...body }) : undefined,
    }, { ms: 8000, reintentos: 0 }); // el ciclo de consultas ya reintenta solo
    if (res.headers.get('x-cadalado-ws') && !this.vivo && !this.cerrada) this.enVivo();
    return this.resultado(res.status, await res.json().catch(() => ({})), n);
  }

  resultado(status, data, n) {
    if (status === 404 && data.afk) {
      // 8 minutos sin jugar: afuera de la sala, de vuelta a la lobby (con el aviso de por qué)
      this.cerrar();
      try { sessionStorage.setItem('cadalado.afk', String(Date.now())); } catch {}
      location.href = '/';
      return null;
    }
    if (status === 404 && data.noExiste) {
      this.cerrar();
      this.o.onNoExiste?.(data); // data.cerrada: la sala se cerró sola (abandonada o sin actividad)
      return null;
    }
    if (status >= 500) throw new Error(data.error || 'Error del servidor');
    return Object.defineProperty(data, '_n', { value: n });
  }

  // En Cloudflare: la sala avisa sola cuando algo cambia (no hace falta preguntar cada segundo).
  enVivo() {
    this.vivo = new Conexion(`${this.url}/ws`, {
      hola: () => ({ pid: pid(), cursor: this.cursor ?? '', h: this.h || '' }),
      alCambiar: () => this.programar(this.intervalo()),
    });
    this.vivo.alAviso = (data, status) => {
      if (this.resultado(status, data || {}) === null) return;
      this.aplicar(data);
      if (this.fallas) this.o.onConexion?.(true);
      this.fallas = 0;
    };
    this.vivo.alPos = (pos) => this.alPos?.(pos);
  }

  async consultar() {
    if (this.cerrada) return;
    try {
      const data = await this.pedir();
      if (data && !this.pendientes) this.aplicar(data, data._n);
      if (this.fallas) this.o.onConexion?.(true);
      this.fallas = 0;
    } catch {
      if (++this.fallas === 2) this.o.onConexion?.(false);
    }
    // con el servidor caído se espera cada vez más (2, 4, 8… hasta 30 s): insistir cada segundo lo empeora
    this.programar(this.fallas ? Math.min(30000, this.intervalo() * 2 ** Math.min(this.fallas, 5)) : this.intervalo());
  }

  // Manda una acción. Devuelve la respuesta (con el estado nuevo ya aplicado).
  async enviar(msg, { callado = false } = {}) {
    if (this.cerrada) return null;
    this.pendientes++;
    try {
      const data = await this.pedir({ msg });
      if (data) this.aplicar(data, data._n);
      return data;
    } catch (e) {
      if (!callado && !this.cerrada) this.o.onError?.('No se pudo enviar. Probá de nuevo.');
      return null;
    } finally {
      this.pendientes--;
      this.programar(this.intervalo());
    }
  }

  cerrar() {
    this.cerrada = true;
    this.vivo?.cerrar();
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.alVolver);
  }
}

// "Volvé a jugar" del portal.
export function recordar(juego, url, titulo) {
  try {
    const lista = JSON.parse(leer('cadalado.recientes') || '[]').filter((x) => x.url !== url);
    lista.unshift({ juego, url, titulo, fecha: Date.now() });
    guardar('cadalado.recientes', JSON.stringify(lista.slice(0, 8)));
  } catch {}
}

// ---------------------------------------------------------------- avisos y sonidos
let toastT;
export function toast(texto, mal = false) {
  let el = document.querySelector('.cl-toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'cl-toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = texto;
  el.classList.toggle('mal', mal);
  el.classList.add('ver');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('ver'), mal ? 5000 : 2600);
}

let actx;
export function sonar(tipo = 'clic') {
  try {
    if (localStorage.getItem('cadalado.audio') === 'silencio') return;
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime;
    const tono = (f, d, v = 0.12, forma = 'sine', at = 0) => {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = forma;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(v, t + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
      o.connect(g).connect(actx.destination);
      o.start(t + at);
      o.stop(t + at + d + 0.05);
    };
    const ruido = (d, v = 0.2, f = 2000) => {
      const len = Math.floor(actx.sampleRate * d);
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      const s = actx.createBufferSource();
      s.buffer = buf;
      const bp = actx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      const g = actx.createGain();
      g.gain.value = v;
      s.connect(bp).connect(g).connect(actx.destination);
      s.start(t);
    };
    ({
      clic: () => ruido(0.04, 0.25, 3000),
      ficha: () => { ruido(0.05, 0.35, 2500); tono(1800, 0.05, 0.04, 'triangle'); },
      carta: () => ruido(0.09, 0.3, 1400),
      bola: () => ruido(0.03, 0.15, 4000),
      gana: () => { tono(660, 0.12); tono(880, 0.12, 0.12, 'sine', 0.1); tono(1320, 0.25, 0.12, 'sine', 0.2); },
      jackpot: () => { for (let i = 0; i < 8; i++) tono(600 + i * 120, 0.12, 0.1, 'square', i * 0.07); },
      pierde: () => { tono(330, 0.18, 0.08, 'triangle'); tono(247, 0.3, 0.08, 'triangle', 0.15); },
      aviso: () => tono(990, 0.12, 0.08),
      salto: () => tono(520, 0.1, 0.06, 'triangle'),
      tick: () => tono(1400, 0.03, 0.04, 'square'),
      pina: () => { ruido(0.12, 0.5, 600); tono(120, 0.15, 0.12, 'square'); },
      turbo: () => { ruido(0.35, 0.35, 1800); for (let i = 0; i < 5; i++) tono(420 + i * 160, 0.09, 0.05, 'sawtooth', i * 0.04); },
      rebote: () => { tono(240, 0.08, 0.1, 'sine'); tono(480, 0.1, 0.1, 'sine', 0.05); tono(820, 0.16, 0.08, 'sine', 0.11); },
      agua: () => { ruido(0.45, 0.5, 900); tono(180, 0.2, 0.06, 'sine'); },
    })[tipo]?.();
  } catch {}
}

// ---------------------------------------------------------------- barra superior común
// Juegos con guía estática en /<juego>/como-jugar/ (la barra muestra el enlace).
const CON_GUIA = new Set(['truco', 'ajedrez', 'futbol', 'basket', 'haxball', 'pelea', 'picada', 'carrera', 'royale', 'gta', 'cadadash', 'memes', 'casino', 'despacho', 'saco']);
export async function marco({ juego, color = '#c5f04a', volver = null }) {
  import('./menu-esc.js').then((m) => m.menuEsc({ juego, volver: volver || '/' }));
  import('./menciones.js').then((m) => m.instalarMenciones()).catch(() => {}); // @menciones en el chat de la sala
  import('./seguir-grupo.js').then((m) => m.seguirGrupo()).catch(() => {});
  const barra = document.createElement('header');
  barra.className = 'cl-barra';
  barra.style.setProperty('--juego', color);
  const raiz = location.pathname.split('/')[1] || '';
  barra.innerHTML = `
    <a class="cl-logo" href="/" title="Volver a cadalado"><img src="/comun/marca.svg" alt=""><span>cadalado</span></a>
    <span class="cl-sep"></span>
    <a class="cl-juego" href="${volver || location.pathname.split('/').slice(0, 2).join('/') + '/'}">${esc(juego)}</a>
    <span class="cl-espacio"></span>
    ${CON_GUIA.has(raiz) ? `<a class="cl-guia" href="/${raiz}/como-jugar/">Cómo se juega</a>` : ''}
    <span class="cl-cuenta"></span>`;
  document.body.prepend(barra);
  const u = await cuenta();
  barra.querySelector('.cl-cuenta').innerHTML = u
    ? `<a href="/perfil" class="cl-chip">${(await import('./foto.js')).fotoDe({ usuario: u.usuario, foto: u.perfil?.foto ?? u.foto ?? 0, nombre: u.nombre, look: u.look }, { clase: 'cl-chip-foto' })}${esc(u.nombre)}</a>`
    : `<a href="/entrar?volver=${encodeURIComponent(location.pathname)}" class="cl-chip">Entrar</a>`;
  return u;
}
