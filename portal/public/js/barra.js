// La barra de arriba de todo el portal (lobby, casillero, tienda, perfil…): pestañas, fichas, lo social y tu foto.
import { yo, esc, api, pidDe } from './comun.js';
import { fotoDe, nombreCon } from '/comun/foto.js';

const CSS = `
.nb{position:relative;z-index:40;display:flex;align-items:stretch;gap:14px;height:64px;padding:0 22px;background:linear-gradient(180deg,rgba(13,15,12,.96),rgba(22,25,20,.9));border-bottom:1px solid #ffffff14;box-shadow:0 1px 0 rgba(197,240,74,.18),0 12px 30px rgba(0,0,0,.35);backdrop-filter:blur(10px);font-family:Barlow,system-ui,sans-serif;color:#f4f1ea}
.nb.fija{position:sticky;top:0}
.nb a{color:inherit;text-decoration:none}
.nb-marca{display:flex;align-items:center;gap:10px;font:800 27px/1 'Barlow Condensed',sans-serif;letter-spacing:-.5px;padding-right:6px}
.nb-marca img{width:34px;height:34px;transition:transform .5s cubic-bezier(.2,1.6,.4,1)}
.nb-marca:hover img{transform:rotate(-8deg)}
.nb-tabs{display:flex;align-items:stretch;gap:3px}
.nb-tabs a{position:relative;display:flex;align-items:center;padding:0 17px;margin:9px 0;border-radius:6px;transform:skewX(-11deg);font:800 16px/1 'Barlow Condensed',sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#a9b09d;transition:background .15s,color .15s}
.nb-tabs a>span{transform:skewX(11deg)}
.nb-tabs a:hover{color:#fff;background:#ffffff12}
.nb-tabs a.on{background:#c5f04a;color:#141413;box-shadow:0 0 22px rgba(197,240,74,.35)}
.nb-tabs a[href="/podio"]:not(.on)>span{background:linear-gradient(90deg,#ffd75e,#fff6c9,#ffb020,#ffd75e);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nb-oro 3s linear infinite}
.nb-tabs a[href="/podio"].on{background:linear-gradient(90deg,#ffd75e,#ffb020);box-shadow:0 0 22px rgba(255,190,40,.5)}
@keyframes nb-oro{to{background-position:-250% 0}}
.nb-tabs a[href="/fichas"]>span{display:inline-flex;align-items:center;gap:7px}
.nb-tabs a[href="/fichas"]>span::before{content:'';width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#f2c94c 45%,#b8860b);box-shadow:inset 0 0 0 2px #fff6c955,0 0 10px #f2c94c88}
.nb-tabs a[href="/fichas"]:not(.on){color:#7fe0a0}
.nb-tabs a[href="/fichas"].on{background:linear-gradient(90deg,#5fe08a,#c5f04a);box-shadow:0 0 22px rgba(95,224,138,.45)}
.nb-der{margin-left:auto;display:flex;align-items:center;gap:10px}
.nb-salas{display:flex;align-items:center;gap:8px;font:600 12px/1 'JetBrains Mono',monospace;color:#b9bfae;margin-right:4px;padding:8px 10px;border-radius:10px;border:1px solid transparent;background:none;cursor:pointer}
.nb-salas:hover{border-color:#c5f04a66;color:#c5f04a}
.nb-salas[hidden]{display:none}
.nb-salas i{width:8px;height:8px;border-radius:50%;background:#c5f04a;box-shadow:0 0 0 4px rgba(197,240,74,.18);animation:nb-late 1.6s infinite}
@keyframes nb-late{50%{box-shadow:0 0 0 7px rgba(197,240,74,0)}}
.nb-chip{position:relative;display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 13px;border-radius:12px;border:1px solid #3a4234;background:#20241d;color:#f4f1ea;font:700 15px/1 'JetBrains Mono',monospace;cursor:pointer;transition:border-color .15s,transform .15s}
.nb-chip:hover{border-color:#c5f04a;transform:translateY(-1px)}
.nb-chip svg{width:20px;height:20px;flex:none}
.nb-chip.fichas{color:#f2c94c}
.nb-menu-esc{width:42px;padding:0;justify-content:center}
.nb-menu-esc svg{width:22px;height:22px}
@media (max-width:720px){.nb-menu-esc{display:none}} /* en el celu ya está el botón de amigos, que abre el mismo panel */
.nb-chip.social.con-gente{border-color:#c5f04a;background:#263018}
.nb-badge{position:absolute;top:-7px;right:-7px;min-width:21px;height:21px;padding:0 6px;border-radius:11px;display:grid;place-items:center;background:#ff3b5c;color:#fff;font:800 12px/1 'JetBrains Mono',monospace;box-shadow:0 0 0 3px #161914;animation:nb-pulso 1.1s infinite}
.nb-badge[hidden]{display:none}
@keyframes nb-pulso{50%{transform:scale(1.18);box-shadow:0 0 0 3px #161914,0 0 16px #ff3b5c}}
.nb-yo{position:relative;display:flex;align-items:center;background:none;border:0;padding:0;cursor:pointer}
.nb-yo .foto{width:44px;box-shadow:0 0 0 2px #c5f04a}
.nb-entrar{display:inline-flex;align-items:center;height:42px;padding:0 18px;border-radius:12px;background:#c5f04a;color:#141413!important;font:800 16px/1 'Barlow Condensed',sans-serif;letter-spacing:.08em;text-transform:uppercase}
.nb-menu{position:absolute;top:58px;right:14px;z-index:60;width:250px;padding:8px;border-radius:16px;background:#191c17;border:1px solid #3a4234;box-shadow:0 24px 60px rgba(0,0,0,.6);animation:nb-baja .18s ease-out}
.nb-menu[hidden]{display:none}
@keyframes nb-baja{from{opacity:0;transform:translateY(-8px)}}
.nb-menu header{display:flex;align-items:center;gap:10px;padding:10px 10px 12px;border-bottom:1px solid #2f352b;margin-bottom:6px}
.nb-menu header .foto{width:46px}
.nb-menu header b{display:block;font:800 19px/1.1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.nb-menu header small{color:#9aa18d;font:600 12px 'JetBrains Mono',monospace}
.nb-menu a,.nb-menu button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:10px;background:none;color:#f4f1ea;font:600 15px Barlow,sans-serif;text-align:left;cursor:pointer}
.nb-menu a:hover,.nb-menu button:hover{background:#262b22;color:#c5f04a}
.nb-menu svg{width:18px;height:18px;flex:none;opacity:.85}
.nb-ham{display:none;align-items:center;background:none;border:0;color:#f4f1ea;padding:8px;cursor:pointer}
@media (max-width:1240px) and (min-width:981px){.nb{gap:8px;padding:0 14px}.nb-tabs a{padding:0 10px;letter-spacing:.05em;font-size:15px}.nb-marca span{display:none}.nb-salas span{display:none}}
@media (max-width:980px){
  .nb{padding:0 12px;gap:8px;height:58px}
  .nb-ham{display:flex}
  .nb-tabs{display:none;position:absolute;top:58px;left:0;right:0;flex-direction:column;gap:2px;padding:10px;background:#141713;border-bottom:1px solid #3a4234}
  .nb-tabs.abierta{display:flex}
  .nb-tabs a{margin:0;padding:14px 16px;transform:none;border-radius:10px}
  .nb-tabs a>span{transform:none}
  .nb-marca span,.nb-salas{display:none}
  .nb-chip{height:38px;padding:0 10px;font-size:13px}
  .nb-yo .foto{width:38px}
}
@media (prefers-reduced-motion:reduce){.nb-badge,.nb-salas i{animation:none}}
`;

const ICONO = {
  fichas: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2c94c"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#8a6410" stroke-width="1.6"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="#8a6410" stroke-width="2"/></svg>',
  social: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c.6-3.6 3.200-5.600 6.500-5.600s5.900 2 6.500 5.600"/><circle cx="17.500" cy="9" r="2.600"/><path d="M17 14.500c2.500.2 4.100 1.700 4.600 4.500"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.200 2 8 6"/></svg>',
  casillero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3l4 2 4-2 5 4-3 3v11H6V10L3 7z"/></svg>',
  chats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  cuenta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  salir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/></svg>',
  menu: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

const TABS = [
  ['lobby', '/', 'Lobby'],
  ['juegos', '/#juegos', 'Juegos'],
  ['casillero', '/personaje', 'Casillero'],
  ['tienda', '/tienda', 'Tienda'],
  ['podio', '/podio', 'Podio'],
  ['fichas', '/fichas', 'Fichas'],
];

// Arma la barra en el lugar marcado con [data-barra] (o #cabecera). `activo`: la pestaña de esta página.
export function montarBarra({ activo = null, fija = true } = {}) {
  if (!document.getElementById('nb-estilos')) {
    const st = document.createElement('style');
    st.id = 'nb-estilos';
    st.textContent = CSS;
    document.head.append(st);
  }
  const ruta = location.pathname.replace(/\/$/, '') || '/';
  activo ??= ruta === '/' ? 'lobby' : ruta === '/personaje' ? 'casillero' : ruta === '/tienda' ? 'tienda' : ruta === '/podio' ? 'podio' : ruta === '/fichas' ? 'fichas' : '';
  const lugar = document.querySelector('[data-barra]') || document.querySelector('#cabecera');
  if (!lugar) return null;
  const nb = document.createElement('header');
  nb.className = 'nb' + (fija ? ' fija' : '');
  nb.innerHTML = `
    <a class="nb-marca" href="/" data-logo aria-label="cadalado, inicio"><img src="/marca.svg" alt=""><span>cadalado</span></a>
    <button class="nb-ham" aria-label="Menú" aria-expanded="false">${ICONO.menu}</button>
    <nav class="nb-tabs" aria-label="Principal">${TABS.map(([id, href, txt]) => `<a href="${href}" class="${id === activo ? 'on' : ''}"${id === activo ? ' aria-current="page"' : ''}><span>${txt}</span></a>`).join('')}</nav>
    <div class="nb-der">
      <button class="nb-salas" hidden data-salas-todas title="Ver todas las salas abiertas"><i></i><span data-salas>…</span></button>
      <a class="nb-chip fichas" href="/fichas" title="Tus fichas (comprar más)" hidden data-nb-fichas>${ICONO.fichas}<span>…</span></a>
      <button class="nb-chip social" data-social-abrir data-lobbys title="Amigos, lobbys y notificaciones">${ICONO.social}<b data-social-n>0</b><i class="nb-badge" data-social-badge hidden></i></button>
      <button class="nb-chip nb-menu-esc" data-social-abrir data-menu-esc title="Menú (Esc)" aria-label="Abrir el menú (Esc)">${ICONO.menu}</button>
      <span data-nb-cuenta></span>
    </div>
    <div class="nb-menu" data-nb-menu hidden></div>`;
  lugar.replaceWith(nb);
  nb.querySelector('[data-salas-todas]').onclick = () => import('./salas-todas.js').then((m) => m.abrirSalasTodas());
  const tabs = nb.querySelector('.nb-tabs'), ham = nb.querySelector('.nb-ham');
  ham.onclick = () => ham.setAttribute('aria-expanded', tabs.classList.toggle('abierta'));
  tabs.addEventListener('click', () => tabs.classList.remove('abierta'));
  // en la portada, las pestañas que son anclas se marcan al tocarlas
  if (ruta === '/') tabs.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { tabs.querySelectorAll('a').forEach((x) => x.classList.toggle('on', x === a)); }));

  const menu = nb.querySelector('[data-nb-menu]');
  const cerrar = (e) => { if (!menu.hidden && !e.target.closest('[data-nb-menu], .nb-yo')) menu.hidden = true; };
  document.addEventListener('click', cerrar);
  yo().then((u) => {
    const el = nb.querySelector('[data-nb-cuenta]');
    if (!u) {
      el.innerHTML = `<a class="nb-entrar" href="/entrar?volver=${encodeURIComponent(location.pathname)}">Entrar</a>`;
      return;
    }
    el.innerHTML = `<button class="nb-yo" title="${esc(u.nombre)}" aria-haspopup="menu">${fotoDe(u, { estado: true })}</button>`;
    menu.innerHTML = `<header>${fotoDe(u)}<div><b>${nombreCon(u)}</b><small>@${esc(u.usuario)}</small></div></header>
      <a href="/perfil">${ICONO.perfil}Ver mi perfil</a>
      <a href="/personaje">${ICONO.casillero}Casillero</a>
      <a href="/perfil#chats">${ICONO.chats}Amigos y chats</a>
      <a href="/perfil#cuenta">${ICONO.cuenta}Mi cuenta</a>
      <button data-nb-salir>${ICONO.salir}Salir</button>`;
    el.querySelector('.nb-yo').onclick = () => (menu.hidden = !menu.hidden);
    menu.querySelector('[data-nb-salir]').onclick = async () => {
      await api('/api/club/salir', {}).catch(() => {});
      location.href = '/';
    };
  });
  // fichas (las mismas del casino y la tienda)
  const chip = nb.querySelector('[data-nb-fichas]');
  const fichas = async () => {
    try {
      const { saldo } = await api('/api/club/fichas?pid=' + encodeURIComponent(pidDe('cadalado.pid')));
      chip.hidden = false;
      chip.querySelector('span').textContent = Number(saldo).toLocaleString('es-AR');
    } catch {}
  };
  fichas();
  addEventListener('focus', fichas);
  addEventListener('cadalado:fichas', fichas); // cuando una página cambia tu saldo (comprar, cargar, regalar)
  return nb;
}
