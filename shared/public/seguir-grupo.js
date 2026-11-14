// Tu lobby desde cualquier juego: arriba aparece la barrita de la lobby (quiénes están y dónde), el líder
// puede "Jugar con la lobby" directo desde el juego en el que está (se arma la sala y entran todos, y la
// partida arranca sola apenas llegan) o cambiar de juego, y los demás lo siguen al toque.
// Si el líder entra a una sala por su cuenta (aunque la arme desde el menú del juego), los demás van solos.
// Lo cargan todos los juegos (por el menú de pausa y la barra de arriba). La portada tiene su propio panel.
// /royale/sala/ABC → /royale/?sala=ABC: esa dirección siempre la sirve el hosting (el juego acomoda la URL solo)
import { pedirClub, clubEnVivo, alCambiarLobby } from './club-vivo.js';
import { crearSalaDeLobby, SALAS } from './juegos-lobby.js';
const aIndice = (url) => String(url).replace(/^\/([a-z]{3,12})\/(sala|mesa)\/([A-Za-z0-9-]{3,24})\/?$/, '/$1/?$2=$3');
const PID = 'cadalado.pid';
const VISTO = 'cadalado.grupo.ir';
const RE_SALA = /^\/([a-z]{3,12})\/(?:sala|mesa|game)\/([A-Za-z0-9-]{3,24})\/?$/;
// dónde estás: la sala, o el juego (con ?sala= también es la sala)
function dondeEstoy() {
  const q = new URLSearchParams(location.search);
  const juego = location.pathname.split('/')[1];
  const code = q.get('sala') || q.get('mesa');
  if (juego && code && /^[A-Za-z0-9-]{3,24}$/.test(code)) return `/${juego}/${q.get('mesa') ? 'mesa' : 'sala'}/${code.toUpperCase()}`;
  return location.pathname.replace(/\/$/, '') || '/';
}
const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
.lg-pill{display:flex;align-items:center;gap:8px;height:36px;padding:0 10px 0 6px;border-radius:999px;border:1px solid #c5f04a66;background:#c5f04a14;color:#efede4;font:700 13px Barlow,Arial,sans-serif;cursor:pointer;white-space:nowrap}
.lg-pill[hidden]{display:none}
.lg-pill:hover,.lg-pill[aria-expanded="true"]{border-color:#c5f04a;background:#c5f04a26}
.lg-pill.suelta{position:fixed;top:10px;right:64px;z-index:998;background:#141413e6;backdrop-filter:blur(8px)}
.lg-caras{display:flex}.lg-caras i{width:26px;height:26px;border-radius:50%;overflow:hidden;border:2px solid #141413;margin-left:-8px;background:#2a2e26;display:grid;place-items:center;font:800 12px Barlow,Arial,sans-serif;font-style:normal}
.lg-caras i:first-child{margin-left:0}.lg-caras i svg{width:100%;height:100%}
.lg-pill b{font:900 15px 'Barlow Condensed',Arial,sans-serif;text-transform:uppercase;letter-spacing:.02em}
.lg-pill .lg-punto{width:8px;height:8px;border-radius:50%;background:#c5f04a;box-shadow:0 0 8px #c5f04a}
.lg-panel{position:fixed;z-index:1050;top:62px;right:12px;width:min(340px,calc(100vw - 24px));max-height:calc(100vh - 80px);overflow:auto;border:1px solid #c5f04a55;border-radius:18px;background:linear-gradient(150deg,#232a1f,#131612 70%);box-shadow:0 24px 60px #000b;padding:14px;display:grid;gap:12px;color:#efede4;font-family:Barlow,Arial,sans-serif;animation:lg-a .18s ease-out}
.lg-panel h3{margin:0;font:800 11px 'JetBrains Mono',monospace;letter-spacing:1.6px;text-transform:uppercase;color:#aeb9a7;display:flex;justify-content:space-between}
.lg-panel ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.lg-panel li{display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;padding:6px;border-radius:10px;background:#ffffff08}
.lg-panel li .lg-cara{width:34px;height:34px;border-radius:50%;overflow:hidden;background:#2a2e26;display:grid;place-items:center;font-weight:800}
.lg-panel li .lg-cara svg{width:100%;height:100%}
.lg-panel li b{display:block;font-size:14px}.lg-panel li small{color:#aeb9a7;font-size:12px}
.lg-panel li small.aca{color:#c5f04a;font-weight:700}
.lg-panel li em{font-style:normal;font:800 10px 'JetBrains Mono',monospace;letter-spacing:1px;text-transform:uppercase;color:#17210d;background:#c5f04a;border-radius:6px;padding:3px 6px}
.lg-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;border-radius:12px;border:1px solid #ffffff26;background:#ffffff0d;color:#f4f1ea;font:800 16px 'Barlow Condensed',Arial,sans-serif;text-transform:uppercase;letter-spacing:.02em;cursor:pointer}
.lg-btn:hover{border-color:#c5f04a;background:#c5f04a14}
.lg-btn.lima{background:#c5f04a;color:#17210d;border-color:#c5f04a;font-size:19px;min-height:52px}
.lg-btn.lima:hover{filter:brightness(1.08)}
.lg-btn[disabled]{opacity:.55;cursor:wait}
.lg-fila{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.lg-nota{margin:0;color:#c9d3bf;font-size:13px;line-height:1.4}
.lg-error{color:#ff8b7d;font-weight:700;font-size:13px;margin:0}
.lg-aviso{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:9999;display:flex;gap:10px;align-items:center;background:#1d211b;color:#efede4;border:1px solid #c5f04a;border-radius:12px;padding:12px 16px;font:600 14px Barlow,Arial,sans-serif;box-shadow:0 12px 30px #000a;animation:lg-a .2s ease-out}
.lg-aviso b{color:#c5f04a}
@keyframes lg-a{from{opacity:0;transform:translateY(-6px)}}
.lg-aviso{animation-name:lg-b}@keyframes lg-b{from{opacity:0;transform:translate(-50%,-8px)}}
@media (prefers-reduced-motion:reduce){.lg-panel,.lg-aviso{animation:none}}
@media (max-width:560px){.lg-pill b{display:none}}
`;

let JUEGOS = null;
const nombreJuego = (id) => JUEGOS?.find((j) => j.id === id)?.nombre || id;
// "dónde está" cada uno, en palabras
function lugar(donde, aca) {
  if (!donde) return { txt: 'En línea', aca: false };
  if (donde === aca) return { txt: RE_SALA.test(aca) ? 'En esta sala con vos' : 'Acá con vos', aca: true };
  if (donde === '/') return { txt: 'En la portada', aca: false };
  const m = donde.match(RE_SALA);
  if (m) return { txt: `En una partida de ${nombreJuego(m[1])}`, aca: false };
  const j = donde.split('/')[1];
  if (JUEGOS?.some((x) => x.id === j)) return { txt: `Mirando ${nombreJuego(j)}`, aca: false };
  return { txt: 'En el club', aca: false };
}

export function seguirGrupo() {
  if (location.pathname === '/' || window.__grupoLobby || window.__siguiendoGrupo) return; // la portada ya lo hace
  window.__siguiendoGrupo = true;
  const pid = leer(PID);
  if (!pid) return;
  let look = null;
  try { look = JSON.parse(leer('cadalado.look')); } catch {}
  const nombre = leer('cadalado.nombre') || 'Invitado';
  const baseQ = { pid, nombre, ...(look ? { look: JSON.stringify(look) } : {}) };
  const base = { pid, nombre, ...(look ? { look } : {}) };
  import('/js/datos.js').then((m) => { JUEGOS = m.JUEGOS; pintar(); }).catch(() => {});
  let avatar = null;
  import('./avatar.js').then(async (a) => { const l = await import('./look.js'); avatar = (m) => a.avatarSvg(m.look ? l.lookParaDibujo(m.look) : a.lookDeNombre(m.nombre)); pintar(); }).catch(() => {});

  let grupo = null, ahoraSrv = 0, ultima = 0, consultando = false, ocupado = false;
  const enGrupo = () => !!grupo && grupo.miembros.length >= 2;

  // ---------- la barrita de la lobby
  if (!document.getElementById('lg-css')) { const st = document.createElement('style'); st.id = 'lg-css'; st.textContent = CSS; document.head.append(st); }
  const pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'lg-pill'; pill.hidden = true; pill.setAttribute('aria-expanded', 'false');
  let panel = null;
  const ubicar = () => {
    const barra = document.querySelector('.cl-barra');
    if (barra && pill.parentElement !== barra) { pill.classList.remove('suelta'); barra.insertBefore(pill, barra.querySelector('.cl-cuenta')); }
    else if (!barra && !pill.parentElement) { pill.classList.add('suelta'); document.body.append(pill); }
  };
  const cara = (m, clase = '') => `<i class="${clase}">${avatar ? avatar(m) : esc((m.nombre || '?')[0].toUpperCase())}</i>`;
  function pintar() {
    ubicar();
    pill.hidden = !enGrupo();
    if (!enGrupo()) { cerrarPanel(); return; }
    const lider = grupo.miembros.find((m) => m.lider);
    pill.title = `Tu lobby: ${grupo.miembros.map((m) => m.nombre).join(', ')}`;
    pill.innerHTML = `<span class="lg-caras">${grupo.miembros.slice(0, 4).map((m) => cara(m)).join('')}</span><b>Lobby · ${grupo.miembros.length}</b>${grupo.soyLider ? '<span class="lg-punto" title="Sos el líder"></span>' : ''}`;
    pill.setAttribute('aria-label', `Tu lobby (${grupo.miembros.length}). Líder: ${lider?.nombre || ''}`);
    if (panel) pintarPanel();
  }
  function cerrarPanel() { panel?.remove(); panel = null; pill.setAttribute('aria-expanded', 'false'); }
  function pintarPanel() {
    const aca = dondeEstoy();
    const juego = location.pathname.split('/')[1];
    const sePuede = !!SALAS[juego] && JUEGOS?.some((j) => j.id === juego && j.estado === 'disponible');
    const lider = grupo.miembros.find((m) => m.lider);
    const conmigo = grupo.miembros.filter((m) => m.yo || m.donde === aca).length;
    panel.innerHTML = `
      <h3><span>Tu lobby</span><span>${conmigo}/${grupo.miembros.length} acá</span></h3>
      <ul>${grupo.miembros.map((m) => { const l = m.yo ? { txt: 'Vos', aca: true } : lugar(m.donde, aca); return `<li><span class="lg-cara">${avatar ? avatar(m) : esc(m.nombre[0])}</span><span><b>${esc(m.nombre)}</b><small class="${l.aca ? 'aca' : ''}">${esc(l.txt)}</small></span>${m.lider ? '<em>Líder</em>' : ''}</li>`; }).join('')}</ul>
      ${grupo.soyLider ? `
        ${sePuede ? `<button class="lg-btn lima" data-lg-jugar>▶ Jugar ${esc(nombreJuego(juego))} con la lobby</button><p class="lg-nota">Se arma una sala nueva, entran todos solos y la partida arranca apenas llegan.</p>` : ''}
        <div class="lg-fila"><button class="lg-btn" data-lg-cambiar>⇄ Otro juego</button><button class="lg-btn" data-lg-traer>⤓ Traerlos acá</button></div>`
      : `<p class="lg-nota">${esc(lider?.nombre || 'El líder')} elige a qué juegan: cuando arme la partida, te llevamos solo.</p>`}
      <div class="lg-fila"><button class="lg-btn" data-lg-link>🔗 Invitar</button><button class="lg-btn" data-lg-salir>Salir</button></div>
      <p class="lg-error" data-lg-error></p>`;
    const error = (t) => { const e = panel?.querySelector('[data-lg-error]'); if (e) e.textContent = t || ''; };
    panel.querySelector('[data-lg-jugar]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Armando la sala…';
      try { await jugarConLobby(juego); } catch (err) { error(err.message); b.disabled = false; b.textContent = 'Probá de nuevo'; }
    });
    panel.querySelector('[data-lg-cambiar]')?.addEventListener('click', () => { cerrarPanel(); import('./cambiar-juego.js').then((m) => m.abrirCambiarJuego()); });
    // traer a todos a donde estoy (si estoy en una sala, a esta sala; si no, a este juego)
    panel.querySelector('[data-lg-traer]')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try { await avisar(RE_SALA.test(aca) ? aca : `/${aca.split('/')[1]}/`, true); error(''); e.currentTarget.textContent = '✓ Avisado'; } catch (err) { error(err.message); e.currentTarget.disabled = false; }
    });
    panel.querySelector('[data-lg-link]').onclick = (e) => { navigator.clipboard?.writeText(`${location.origin}/?lobby=${grupo.id}`); e.currentTarget.textContent = '✓ Link copiado'; };
    panel.querySelector('[data-lg-salir]').onclick = async () => {
      try { const r = await pedirClub('/api/club/grupo', { b: { ...base, accion: 'salir' } }); grupo = r.grupo; pintar(); } catch (err) { error(err.message); }
    };
  }
  pill.onclick = () => {
    if (panel) return cerrarPanel();
    panel = document.createElement('div'); panel.className = 'lg-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Tu lobby');
    document.body.append(panel); pill.setAttribute('aria-expanded', 'true');
    pintarPanel(); ultima = 0; mirar();
  };
  addEventListener('pointerdown', (e) => { if (panel && !panel.contains(e.target) && !pill.contains(e.target)) cerrarPanel(); }, true);
  addEventListener('keydown', (e) => { if (panel && e.key === 'Escape') { e.stopImmediatePropagation(); cerrarPanel(); } }, true);

  // ---------- el líder: armar la partida y avisarle a la lobby
  async function avisar(url, forzar = false) {
    if (!forzar && grupo?.ir?.url === url) return grupo;
    const juego = url.split('/')[1];
    if (grupo && grupo.juego !== juego && /^[a-z]{3,12}$/.test(juego)) await pedirClub('/api/club/grupo', { b: { ...base, accion: 'juego', juego } });
    const r = await pedirClub('/api/club/grupo', { b: { ...base, accion: 'jugar', url } });
    grupo = r.grupo || grupo;
    try { sessionStorage.setItem(VISTO, String(grupo?.ir?.ts || Date.now())); } catch {}
    return grupo;
  }
  async function jugarConLobby(juego) {
    if (ocupado) return; ocupado = true;
    try {
      const r = await pedirClub('/api/club/grupo', { b: { ...base, accion: 'juego', juego } });
      const g = r.grupo || grupo;
      const url = await crearSalaDeLobby(juego, g?.config || {}, { pid, nombre, lobby: g?.miembros?.length || 2 });
      await avisar(url, true);
      location.href = aIndice(url);
    } finally { ocupado = false; }
  }
  window.__jugarConLobby = jugarConLobby;

  // ---------- consultar la lobby (y seguir al líder)
  async function mirar(forzar = false) {
    if (document.hidden || consultando) return;
    if (!forzar && Date.now() - ultima < (clubEnVivo() ? 20000 : enGrupo() ? 1500 : 15000)) return;
    ultima = Date.now(); consultando = true;
    try {
      const r = await pedirClub('/api/club/grupo', { q: { ...baseQ, donde: dondeEstoy() } });
      grupo = r.grupo; ahoraSrv = r.now || Date.now();
      // para el menú de pausa (Cambiar de juego con la lobby)
      window.__lobby = grupo ? { miembros: grupo.miembros.length, soyLider: grupo.soyLider, juego: grupo.juego, config: grupo.config || {}, lider: grupo.miembros.find((m) => m.lider)?.nombre || '' } : null;
      pintar();
      if (!enGrupo()) return;
      const aca = RE_SALA.test(dondeEstoy()) ? dondeEstoy() : null;
      if (grupo.soyLider) {
        // el líder entró a una sala (por su cuenta): avisarle a la lobby
        if (aca && grupo.ir?.url !== aca) await avisar(aca);
        return;
      }
      await seguir(aca);
    } catch (e) { window.__lobbyError = String(e?.stack || e); } finally { consultando = false; }
  }
  async function seguir(aca) {
    const ir = grupo.ir;
    const visto = Number(sessionStorage.getItem(VISTO)) || 0;
    if (!ir || ir.ts <= visto || ahoraSrv - ir.ts > 60000 || ir.url === aca || ir.url.replace(/\/$/, '') === dondeEstoy()) {
      if (ir) sessionStorage.setItem(VISTO, String(Math.max(visto, ir.ts)));
      return;
    }
    const sala = ir.url.match(RE_SALA);
    if (sala) {
      let lista = false;
      for (let i = 0; i < 4 && !lista; i++) {
        try { lista = (await fetch((sala[1] === 'ajedrez' ? `/ajedrez/api/games/${sala[2]}` : sala[1] === 'truco' ? `/api/truco/rooms/${sala[2]}` : `/api/${sala[1]}/salas/${sala[2]}`) + `?pid=${encodeURIComponent(pid)}`, { cache: 'no-store' })).ok; } catch {}
        if (!lista) await new Promise((resolve) => setTimeout(resolve, 350));
      }
      if (!lista) return; // se vuelve a intentar en la próxima consulta
    }
    sessionStorage.setItem(VISTO, String(ir.ts));
    const lider = grupo.miembros.find((m) => m.lider)?.nombre || 'Tu lobby';
    const juego = ir.url.split('/')[1];
    const aviso = document.createElement('div');
    aviso.className = 'lg-aviso';
    aviso.innerHTML = `<b>${esc(lider)}</b> armó ${sala ? 'una partida de' : ''} <b>${esc(nombreJuego(juego))}</b>: te llevamos…`;
    document.body.append(aviso);
    setTimeout(() => (location.href = aIndice(ir.url)), 600);
  }

  // si el juego cambia de página sin recargar (entrar a una sala, volver al menú), se consulta enseguida
  for (const f of ['pushState', 'replaceState']) {
    const orig = history[f];
    history[f] = function (...a) { const r = orig.apply(this, a); setTimeout(() => mirar(true), 30); return r; };
  }
  addEventListener('popstate', () => setTimeout(() => mirar(true), 30));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) mirar(true); });
  mirar(true);
  setInterval(() => mirar(), 500);
  // en vivo, el club avisa cuando la lobby cambia (por ejemplo, el líder armó una partida)
  alCambiarLobby(() => mirar(true));
}
