// La barra de arriba de todo el portal (lobby, casillero, tienda, perfil…): pestañas, fichas, lo social y tu foto.
import { yo, esc, api, pidDe } from './comun.js';
import { fotoDe, nombreCon } from '/comun/foto.js';

const CSS = `
.nb{position:relative;z-index:40;display:flex;align-items:center;gap:12px;height:48px;padding:0 14px 0 0;background:linear-gradient(180deg,rgba(5,8,22,.78),rgba(5,8,22,.5));backdrop-filter:blur(8px);font-family:'Barlow Condensed',Barlow,system-ui,sans-serif;color:#fff}
.nb.fija{position:sticky;top:0}
.nb a{color:inherit;text-decoration:none}
.nb-panel{display:flex;align-items:center;gap:4px;height:100%;padding:0 12px 0 8px;background:rgba(3,6,18,.72);border-radius:0 0 12px 0;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.nb-ico{display:grid;place-items:center;width:34px;height:34px;border:0;border-radius:6px;background:none;color:#fff;cursor:pointer;opacity:.92;transition:background .12s}
.nb-ico:hover{background:rgba(255,255,255,.14);opacity:1}
.nb-ico svg{width:19px;height:19px}
.nb-tabs{display:flex;align-items:center;gap:2px;margin-left:4px}
.nb-tabs a{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:5px;font:700 16px/1 'Barlow Condensed',sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#fff;white-space:nowrap;transition:background .12s,color .12s}
.nb-tabs a:hover{background:rgba(255,255,255,.16)}
.nb-tabs a.on{background:#fff;color:#0b1024}
.nb-tabs .punto{width:7px;height:7px;border-radius:50%;background:#f5e23a;box-shadow:0 0 6px #f5e23a99}
.nb-tabs .moneda{width:17px;height:17px;flex:none}
.nb-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.nb-der{margin-left:auto;display:flex;align-items:center;gap:14px}
.nb-saldo,.nb-social{position:relative;display:inline-flex;align-items:center;gap:6px;border:0;background:none;color:#fff;font:700 18px/1 'Barlow Condensed',sans-serif;cursor:pointer;padding:4px 2px;border-radius:6px}
.nb-saldo:hover,.nb-social:hover{background:rgba(255,255,255,.12)}
.nb-saldo svg{width:20px;height:20px}
.nb-saldo[hidden]{display:none}
.nb-social svg{width:21px;height:21px}
.nb-social.con-gente{color:#7dff95}
.nb-badge{position:absolute;top:-5px;right:-9px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;display:grid;place-items:center;background:#ff3b5c;color:#fff;font:800 11px/1 Barlow,sans-serif;box-shadow:0 0 0 2px #070a18}
.nb-badge[hidden]{display:none}
.nb-yo{position:relative;display:flex;align-items:center;background:none;border:0;padding:0;cursor:pointer}
.nb-yo .foto{width:34px;border-radius:7px;background:none}
.nb-yo .foto>img,.nb-yo .foto>svg{border-radius:7px!important;background:#2b3126;box-shadow:0 0 0 2px rgba(255,255,255,.8)}
.nb-yo .foto.con-estado::after{width:32%;right:-3px;bottom:-3px;box-shadow:0 0 0 2px #070a18}
.nb-entrar{display:inline-flex;align-items:center;height:32px;padding:0 16px;border-radius:5px;background:#f5e23a;color:#0b1024!important;font:800 17px/1 'Barlow Condensed',sans-serif;letter-spacing:.03em;text-transform:uppercase}
.nb-menu{position:absolute;top:52px;right:12px;z-index:60;width:250px;padding:8px;border-radius:12px;background:rgba(6,10,26,.96);border:1px solid #ffffff22;box-shadow:0 24px 60px rgba(0,0,0,.6);animation:nb-baja .18s ease-out}
.nb-menu[hidden]{display:none}
@keyframes nb-baja{from{opacity:0;transform:translateY(-8px)}}
.nb-menu header{display:flex;align-items:center;gap:10px;padding:10px 10px 12px;border-bottom:1px solid #ffffff1c;margin-bottom:6px}
.nb-menu header .foto{width:46px}
.nb-menu header b{display:block;font:800 19px/1.1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.nb-menu header small{color:#aab0c8;font:600 12px Barlow,sans-serif}
.nb-menu a,.nb-menu button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:8px;background:none;color:#fff;font:700 16px 'Barlow Condensed',sans-serif;letter-spacing:.02em;text-transform:uppercase;text-align:left;cursor:pointer}
.nb-menu a:hover,.nb-menu button:hover{background:#fff;color:#0b1024}
.nb-menu svg{width:18px;height:18px;flex:none;opacity:.85}
@media (max-width:1100px) and (min-width:981px){.nb-tabs a{padding:0 8px;font-size:15px}}
@media (max-width:980px){
  .nb{gap:8px;padding-right:10px}
  .nb-tabs{display:none;position:absolute;top:48px;left:0;right:0;flex-direction:column;align-items:stretch;gap:2px;margin:0;padding:8px;background:rgba(3,6,18,.96);border-bottom:1px solid #ffffff1c}
  .nb-tabs.abierta{display:flex}
  .nb-tabs a{height:44px;padding:0 14px;font-size:18px}
  .nb-der{gap:10px}
}
`;

const ICONO = {
  fichas: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2c94c"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#8a6410" stroke-width="1.6"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="#8a6410" stroke-width="2"/></svg>',
  social: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c.6-3.6 3.200-5.600 6.500-5.600s5.900 2 6.500 5.600"/><circle cx="17.500" cy="9" r="2.600"/><path d="M17 14.500c2.500.2 4.100 1.700 4.600 4.500"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.200 2 8 6"/></svg>',
  casillero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3l4 2 4-2 5 4-3 3v11H6V10L3 7z"/></svg>',
  chats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  cuenta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  salir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/></svg>',
  cuadros: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1.2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.2"/></svg>',
  lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>',
};

// [id, enlace, texto, adorno]: 'punto' = el puntito amarillo de "hay algo nuevo", 'moneda' = la ficha delante
const TABS = [
  ['lobby', '/', 'Lobby'],
  ['casillero', '/personaje', 'Casillero'],
  ['tienda', '/tienda', 'Tienda', 'punto'],
  ['juegos', '/#juegos', 'Juegos'],
  ['podio', '/podio', 'Podio', 'punto'],
  ['fichas', '/fichas', 'Fichas', 'moneda'],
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
  const adorno = (a) => (a === 'punto' ? '<i class="punto" aria-hidden="true"></i>' : a === 'moneda' ? ICONO.fichas.replace('<svg', '<svg class="moneda"') : '');
  nb.innerHTML = `
    <div class="nb-panel">
      <button class="nb-ico" data-nb-cuadros title="Menú (Esc)" aria-label="Abrir el menú" aria-expanded="false">${ICONO.cuadros}</button>
      <button class="nb-ico" data-salas-todas title="Buscar salas abiertas" aria-label="Buscar salas abiertas">${ICONO.lupa}<span class="nb-oculto" hidden><span data-salas></span></span></button>
      <nav class="nb-tabs" aria-label="Principal">${TABS.map(([id, href, txt, a]) => `<a href="${href}" class="${id === activo ? 'on' : ''}"${id === activo ? ' aria-current="page"' : ''}>${adorno(a)}<span>${txt}</span></a>`).join('')}</nav>
    </div>
    <div class="nb-der">
      <button class="nb-social" data-social-abrir data-lobbys title="Amigos, lobbys y notificaciones (Esc)" aria-label="Amigos, lobbys y notificaciones">${ICONO.social}<b data-social-n>0</b><i class="nb-badge" data-social-badge hidden></i></button>
      <a class="nb-saldo" href="/fichas" title="Tus fichas (comprar más)" hidden data-nb-fichas>${ICONO.fichas}<span>…</span></a>
      <span data-nb-cuenta></span>
    </div>
    <div class="nb-menu" data-nb-menu hidden></div>`;
  lugar.replaceWith(nb);
  nb.querySelector('[data-salas-todas]').onclick = () => import('./salas-todas.js').then((m) => m.abrirSalasTodas());
  const tabs = nb.querySelector('.nb-tabs'), cuadros = nb.querySelector('[data-nb-cuadros]');
  // los cuadraditos: en la compu abren el menú de Esc (amigos, lobbys, ajustes); en el celu, las pestañas
  cuadros.onclick = () => {
    if (matchMedia('(max-width:980px)').matches) cuadros.setAttribute('aria-expanded', tabs.classList.toggle('abierta'));
    else nb.querySelector('[data-social-abrir]').click();
  };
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
