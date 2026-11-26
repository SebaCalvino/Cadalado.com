// Menú del truco en cadalado: partida rápida, contra bots, mesa con amigos, código, mesas públicas y la skin
// con la que te sentás (una de las tuyas de cadalado). La cuenta es la de cadalado (sin cuenta, como invitado).
import { ROUTES, CODE_RE, MODES, ELO_START, ELO, modeLabel } from './config.js';
import { $, esc, store, KEYS, api, avatarHtml } from './dom.js';
import { esSkin, nombreDe } from './skins.js';

const LOBBY_REFRESH_MS = 7000;
const PUBLIC_MAX = 8;
let lobbyTimer = null;
let me = null; // { profile, skins, cuenta }

// Un id de este navegador (las salas te reconocen por él; con cuenta, además, por tu cuenta de cadalado).
export function myPid() {
  let p = store.get('truco-pid');
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(p || '')) {
    p = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 20);
    store.set('truco-pid', p);
  }
  return p;
}
export const currentMe = () => me;
// la skin elegida (si es tuya y tiene modelo 3D); sin elegir, ninguna (el personaje dibujado de siempre)
export function mySkin() {
  const s = store.get('truco-skin', '');
  return s && me?.skins?.includes(s) && esSkin(s) ? s : null;
}

export async function loadMe() {
  try {
    me = await api(`/api/truco/me?pid=${encodeURIComponent(myPid())}`);
    if (me?.profile?.username) store.set(KEYS.name, me.profile.username);
  } catch {
    me ||= null;
  }
  return me;
}

// go(code): entra a la sala (lo resuelve main.js).
export function initMenu(go) {
  const tryGo = (fn) => async (e) => {
    try {
      await fn(e);
    } catch (err) {
      alert(err.message);
    }
  };
  const lastMode = () => store.get(KEYS.lastMode) || '1v1';
  const base = () => ({ pid: myPid(), skin: mySkin() });
  const create = (mode, practice) =>
    api(ROUTES.api.rooms, { ...base(), mode, isPublic: false, rated: false, options: {} }).then((r) => {
      sessionStorage.setItem(KEYS.entered, r.code);
      if (practice) sessionStorage.setItem(KEYS.autostart, r.code);
      go(r.code);
    });

  const dialog = $('#create-dialog');
  $('#create').addEventListener('click', () => {
    dialog.querySelector(`[name=mode][value="${lastMode()}"]`).checked = true;
    dialog.showModal();
  });
  dialog.addEventListener('close', tryGo(async () => {
    if (dialog.returnValue !== 'ok') return;
    const f = new FormData($('#create-form'));
    store.set(KEYS.lastMode, f.get('mode'));
    const r = await api(ROUTES.api.rooms, { ...base(), mode: f.get('mode'), target: Number(f.get('target')), rated: f.get('rated') === '1', isPublic: f.get('isPublic') === '1', options: {} });
    sessionStorage.setItem(KEYS.entered, r.code);
    go(r.code);
  }));

  const onMode = (el, fn) =>
    el.addEventListener('click', tryGo(async (e) => {
      const mode = e.target.closest('button[data-mode]')?.dataset.mode;
      if (!mode) return;
      store.set(KEYS.lastMode, mode);
      await fn(mode);
    }));
  onMode($('#practice'), (mode) => create(mode, true));
  onMode($('#quick'), async (mode) => go((await api(ROUTES.api.quick, { ...base(), mode })).code));

  const code = $('#join-code');
  code.addEventListener('input', () => (code.value = code.value.replace(/\D/g, '').slice(0, 5)));
  $('#join-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const c = code.value.trim();
    if (!CODE_RE.test(c)) return code.focus();
    const info = await api(ROUTES.api.room(c)).catch(() => ({ exists: false }));
    if (!info.exists) return alert('No hay ninguna mesa con ese código');
    go(c);
  });

  $('#public-list').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-code]');
    if (!b) return;
    if (b.dataset.spectate) sessionStorage.setItem(KEYS.spectate, b.dataset.code);
    go(b.dataset.code);
  });

  $('#skins').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-skin]');
    if (!b) return;
    store.set('truco-skin', b.dataset.skin);
    paintSkins();
  });
  $('#torneo-btn').addEventListener('click', () => import('/js/novedades.js').then((m) => m.abrirRankingTruco()).catch(() => (location.href = '/')));
  $('#credits-btn').addEventListener('click', () => $('#credits-dialog').showModal());
}

const foto = (id) => `/img/personajes/${id}.webp`;

function paintSkins() {
  const mias = (me?.skins || []).filter(esSkin);
  const elegida = mySkin();
  $('#skins').innerHTML = [
    `<button type="button" data-skin="" class="${elegida ? '' : 'on'}" title="Tu personaje dibujado"><span class="ct-sin">✎</span><small>Dibujado</small></button>`,
    ...mias.map((id) => `<button type="button" data-skin="${esc(id)}" class="${id === elegida ? 'on' : ''}" title="${esc(nombreDe(id))}"><img src="${foto(id)}" alt="" loading="lazy"><small>${esc(nombreDe(id))}</small></button>`),
  ].join('');
  $('#skin-foto').src = elegida ? foto(elegida) : '/truco/img/avatar.svg';
  $('#skin-nombre').textContent = elegida ? nombreDe(elegida) : 'Tu personaje dibujado';
  $('#skin-nota').innerHTML = me?.cuenta
    ? mias.length > 1 ? 'Te sentás a la mesa con la skin que elijas. Las demás las conseguís en la <a href="/tienda">tienda</a>.' : 'Comprá skins en la <a href="/tienda">tienda de cadalado</a> y sentate con ellas.'
    : '<a href="/">Entrá con tu cuenta de cadalado</a> para jugar con tus skins, sumar fichas y entrar al torneo.';
}

// Tu usuario arriba y el ELO de cada modo.
function paintMe() {
  const p = me?.profile;
  if (!p) return;
  $('#me-av').innerHTML = avatarHtml(p);
  $('#me-name').textContent = p.username;
  const eloText = (m) => `${p[`elo_${m}`] ?? ELO_START}${(p[`games_${m}`] || 0) < ELO.provisional ? '?' : ''}`;
  $('#me-sub').textContent = me.cuenta ? `ELO 1v1 ${eloText('1v1')}` : 'Invitado';
  for (const m of Object.keys(MODES)) $(`#quick-elo-${m}`).textContent = `ELO ${eloText(m)}`;
  paintSkins();
}

const tableHtml = ([r, isLive]) => {
  const state = isLive ? (r.score ? `van ${r.score[0]} a ${r.score[1]}` : 'jugando') : `${r.free === 1 ? 'falta 1' : `faltan ${r.free}`}`;
  return `<div class="m-table">
    <span class="m-tmode">${esc(modeLabel(r.mode))}</span>
    <span class="m-tinfo"><b>${esc(r.players.filter(Boolean).join(', ') || '—')}</b><small>a ${r.target} · ${r.rated === false ? 'sin puntuar' : 'por ELO'} · ${esc(state)}${r.options ? ' · ' + esc(r.options) : ''}</small></span>
    <button class="btn small ${isLive ? '' : 'primary'}" data-code="${esc(r.code)}" ${isLive ? 'data-spectate="1"' : ''}>${isLive ? 'Mirar' : 'Sentarme'}</button>
  </div>`;
};

async function loadPublic() {
  try {
    const { open, live } = await api(ROUTES.api.lobby);
    const all = [...open.map((r) => [r, false]), ...live.map((r) => [r, true])];
    const list = $('#public-list');
    list.innerHTML = all.slice(0, PUBLIC_MAX).map(tableHtml).join('');
    $('#public-none').classList.toggle('hidden', all.length > 0);
    $('#public-count').textContent = all.length > PUBLIC_MAX ? `${PUBLIC_MAX} de ${all.length}` : '';
  } catch {}
}

export function showMenu() {
  $('#game').classList.add('hidden');
  $('#menu').classList.remove('hidden');
  document.title = 'Truco · cadalado';
  paintMe();
  loadMe().then(() => paintMe());
  loadPublic();
  clearInterval(lobbyTimer);
  lobbyTimer = setInterval(loadPublic, LOBBY_REFRESH_MS);
}

export function hideMenu() {
  clearInterval(lobbyTimer);
  $('#menu').classList.add('hidden');
  $('#game').classList.remove('hidden');
}
