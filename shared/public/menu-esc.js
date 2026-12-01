// Menú de pausa compartido por todos los juegos (Esc o el botón de abajo a la derecha).
// Arriba, el juego en el que estás (con su imagen) y tu lobby; al medio, las acciones con íconos;
// abajo, la tira de juegos para cambiar rápido: si sos el líder de una lobby, van todos juntos.
const script = document.querySelector('script[src$="/comun/menu-esc.js"][data-juego]');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const IC = {
  seguir: svg('<path d="M7 4.500v15l12-7.500z" fill="currentColor" stroke="none"/>'),
  invitar: svg('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-3.600 3.200-5.500 6.500-5.500 1.300 0 2.500.3 3.500.9M18 13v7M14.500 16.500h7"/>'),
  reiniciar: svg('<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v5h5"/>'),
  cambiar: svg('<path d="M4 8h13l-3.500-3.500M20 16H7l3.500 3.500"/>'),
  sonido: svg('<path d="M4 10v4h4l5 4V6L8 10zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'),
  mudo: svg('<path d="M4 10v4h4l5 4V6L8 10zM17 9.500l5 5M22 9.500l-5 5"/>'),
  pantalla: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  camara: svg('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>'),
  salir: svg('<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>'),
  casa: svg('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
  pausa: svg('<path d="M8 5v14M16 5v14"/>', 'stroke-width="3.200"'),
  terminar: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  config: svg('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.300"/><circle cx="10" cy="17" r="2.300"/>'),
};

function estilos() {
  if (document.querySelector('#cl-esc-css')) return;
  const s = document.createElement('style');
  s.id = 'cl-esc-css';
  s.textContent = `
  .cl-esc{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:rgba(8,10,8,.78);backdrop-filter:blur(10px);font-family:Barlow,Arial,sans-serif;color:#efede4;animation:cl-esc-a .18s}
  @keyframes cl-esc-a{from{opacity:0}}@keyframes cl-esc-s{from{opacity:0;transform:translateY(22px) scale(.97)}}
  .cl-esc-caja{width:min(760px,100%);max-height:calc(100vh - 32px);overflow:auto;border:1px solid #3a4234;border-radius:22px;background:#161914;box-shadow:0 30px 100px #000c;animation:cl-esc-s .3s cubic-bezier(.2,1.2,.35,1);scrollbar-width:thin;scrollbar-color:#3a4034 transparent}
  .cl-esc-cabeza{position:relative;min-height:150px;display:flex;align-items:flex-end;justify-content:space-between;gap:14px;padding:18px 20px;border-radius:22px 22px 0 0;background:#20241d center/cover;overflow:hidden}
  .cl-esc-cabeza::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(14,16,13,.25),rgba(14,16,13,.94))}
  .cl-esc-cabeza>*{position:relative}
  .cl-esc-cabeza small{display:inline-flex;align-items:center;gap:8px;color:#141413;background:var(--c,#c5f04a);font:800 11px/1 'JetBrains Mono',monospace;letter-spacing:1.6px;text-transform:uppercase;padding:6px 9px;border-radius:6px;margin-bottom:9px}
  .cl-esc-cabeza small i{width:8px;height:10px;border-left:3px solid #141413;border-right:3px solid #141413}
  .cl-esc-cabeza h2{font:900 clamp(34px,6.5vw,56px)/.9 'Barlow Condensed',Arial,sans-serif;text-transform:uppercase;margin:0;text-shadow:0 3px 14px #000}
  .cl-esc-lobby{font:600 13px Barlow,sans-serif;color:#d7dccb;margin-top:8px}
  .cl-esc-lobby b{color:var(--c,#c5f04a)}
  .cl-esc-cerrar{position:absolute!important;top:14px;right:14px;width:42px;height:42px;border:1px solid #ffffff44;background:#141413bb;color:#fff;border-radius:12px;font-size:24px;cursor:pointer}
  .cl-esc-cerrar:hover{border-color:var(--c,#c5f04a)}
  .cl-esc-cuerpo{display:grid;gap:16px;padding:18px 20px 20px}
  .cl-esc-seguir{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;padding:17px;border:0;border-radius:14px;background:#c5f04a;color:#141413;font:900 30px/1 'Barlow Condensed',Arial,sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;box-shadow:0 6px 0 #7d9a25;transition:transform .1s,box-shadow .1s,filter .1s}
  .cl-esc-seguir:hover{filter:brightness(1.06)}.cl-esc-seguir:active{transform:translateY(5px);box-shadow:0 1px 0 #7d9a25}
  .cl-esc-seguir svg{width:26px;height:26px}
  .cl-esc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
  .cl-esc-opcion{display:grid;justify-items:start;gap:8px;width:100%;text-decoration:none;text-align:left;border:1px solid #2f352b;background:#1d211b;color:#f4f1ea;border-radius:14px;padding:13px;cursor:pointer;font:inherit;transition:transform .14s,border-color .14s,background .14s}
  .cl-esc-opcion:hover,.cl-esc-opcion:focus-visible{border-color:#c5f04a;background:#242a1f;transform:translateY(-3px);outline:none}
  .cl-esc-opcion .icono{display:grid;place-items:center;width:42px;height:42px;border-radius:11px;background:#2b3126;color:#c5f04a}
  .cl-esc-opcion .icono svg{width:23px;height:23px}
  .cl-esc-opcion b{font:800 18px/1 'Barlow Condensed',Arial,sans-serif;text-transform:uppercase}
  .cl-esc-opcion small{color:#a7ad9e;font:500 12px/1.3 Barlow,Arial,sans-serif}
  .cl-esc-partida{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
  .cl-esc-accion{position:relative;display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:14px;border:1px solid #3a2a25;background:linear-gradient(135deg,#2a1c19,#1d211b 70%);color:#f4f1ea;text-align:left;cursor:pointer;font:inherit;transition:transform .14s,border-color .14s}
  .cl-esc-accion:hover,.cl-esc-accion:focus-visible{border-color:#ff6b5a;transform:translateY(-3px);outline:none}
  .cl-esc-accion .icono{flex:none;display:grid;place-items:center;width:50px;height:50px;border-radius:13px;background:#3a1f1a;color:#ff8a7a}
  .cl-esc-accion .icono svg{width:27px;height:27px}
  .cl-esc-accion.config .icono{background:#22301b;color:#c5f04a}.cl-esc-accion.config{border-color:#2f3a28;background:linear-gradient(135deg,#1f2a1a,#1d211b 70%)}.cl-esc-accion.config:hover{border-color:#c5f04a}
  .cl-esc-accion b{display:block;font:800 21px/1 'Barlow Condensed',Arial,sans-serif;text-transform:uppercase}
  .cl-esc-accion small{display:block;margin-top:4px;color:#b8bcae;font:500 12.5px/1.3 Barlow,Arial,sans-serif}
  .cl-esc-caja{position:relative}
  .cl-esc-opcion.apagada{opacity:.55;cursor:default}.cl-esc-opcion.apagada:hover{transform:none;border-color:#2f352b;background:#1d211b}
  .cl-esc-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:2px 2px -6px;font:800 12px/1 Barlow,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#c5f04a}
  .cl-esc-h span{font:500 12px Barlow,sans-serif;letter-spacing:0;text-transform:none;color:#a7ad9e}
  .cl-esc-juegos{display:flex;gap:9px;overflow-x:auto;padding:4px 2px 8px;scrollbar-width:thin;scrollbar-color:#3a4034 transparent}
  .cl-esc-juego{position:relative;flex:none;width:132px;aspect-ratio:16/11;border:2px solid #2f352b;border-radius:12px;overflow:hidden;background:#262b22 center/cover;color:#fff;cursor:pointer;padding:0;transition:transform .14s,border-color .14s}
  .cl-esc-juego::after{content:'';position:absolute;inset:35% 0 0;background:linear-gradient(transparent,#0e100dee)}
  .cl-esc-juego b{position:absolute;left:8px;right:8px;bottom:7px;z-index:1;font:800 15px/1 'Barlow Condensed',sans-serif;text-transform:uppercase;text-align:left}
  .cl-esc-juego:hover:not(:disabled),.cl-esc-juego:focus-visible{transform:translateY(-4px);border-color:var(--cj,#c5f04a);outline:none}
  .cl-esc-juego.actual{border-color:var(--cj,#c5f04a)}
  .cl-esc-juego.actual i{position:absolute;top:6px;left:6px;z-index:1;font:800 9px/1 'JetBrains Mono',monospace;font-style:normal;letter-spacing:.5px;padding:4px 6px;border-radius:4px;background:var(--cj,#c5f04a);color:#141413}
  .cl-esc-juego:disabled{opacity:.5;cursor:default}
  .cl-esc-error{color:#ff9b8a;font-size:13px;min-height:0;margin:-8px 2px 0}
  .cl-esc-pie{display:flex;flex-wrap:wrap;gap:10px;border-top:1px solid #2f352b;padding-top:14px}
  .cl-esc-link{display:inline-flex;align-items:center;gap:9px;padding:11px 15px;border-radius:11px;border:1px solid #3a4234;background:none;color:#f4f1ea;text-decoration:none;font:800 16px/1 'Barlow Condensed',sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
  .cl-esc-link svg{width:19px;height:19px}
  .cl-esc-link:hover{border-color:#c5f04a;color:#c5f04a}
  .cl-esc-link.salir{border-color:#7a2a35;color:#ff9b8a}.cl-esc-link.salir:hover{background:#3a1c22;color:#ffc1b6;border-color:#ff6b5b}
  .cl-esc-atajo{margin-left:auto;align-self:center;color:#8f9b89;font:600 11px 'JetBrains Mono',monospace}
  .cl-esc-btn{position:fixed;z-index:999;right:10px;bottom:10px;width:44px;height:44px;display:grid;place-items:center;border-radius:12px;border:1px solid #ffffff33;background:#141413cf;color:#fff;cursor:pointer}
  .cl-esc-btn svg{width:20px;height:20px}
  .cl-esc-btn:hover{border-color:#c5f04a;color:#c5f04a}
  .cl-esc-rapido{position:fixed;z-index:999;right:62px;bottom:10px;height:44px;display:none;align-items:center;gap:8px;padding:0 14px;border-radius:12px;border:1px solid #c5f04a88;background:#141413d9;color:#c5f04a;font:800 15px/1 'Barlow Condensed',sans-serif;letter-spacing:.07em;text-transform:uppercase;cursor:pointer}
  .cl-esc-rapido svg{width:18px;height:18px}
  .cl-esc-rapido.ver{display:inline-flex}
  .cl-esc-rapido:hover{background:#c5f04a;color:#141413}
  @media(max-width:600px){.cl-esc-cabeza{min-height:120px}.cl-esc-grid{grid-template-columns:1fr 1fr}.cl-esc-atajo{display:none}.cl-esc-rapido span{display:none}}
  @media(prefers-reduced-motion:reduce){.cl-esc,.cl-esc-caja{animation:none}}
  `;
  document.head.append(s);
}

let juegosCache = null;
const juegosDelClub = () => (juegosCache ??= import('/js/datos.js').then((m) => m.JUEGOS.filter((j) => j.estado === 'disponible')).catch(() => []));

let abierto = null;
export function menuEsc({ juego = 'Juego', volver = '/', boton = true } = {}) {
  estilos();
  import('./voz.js').then((m) => m.montarVoz()).catch(() => {}); // chat de voz de la lobby
  const idActual = location.pathname.split('/')[1] || '';
  const cerrar = () => { abierto?.remove(); abierto = null; };
  const abrir = async ({ enfocarJuegos = false } = {}) => {
    if (abierto) return cerrar();
    const capa = (abierto = document.createElement('div'));
    capa.className = 'cl-esc';
    const lobby = window.__lobby || {};
    const enLobby = (lobby.miembros || 0) >= 2;
    const puedoCambiar = !enLobby || lobby.soyLider;
    const silencio = () => localStorage.getItem('cadalado.audio') === 'silencio';
    capa.innerHTML = `<div class="cl-esc-caja" role="dialog" aria-modal="true" aria-label="Menú de pausa de ${esc(juego)}">
      <header class="cl-esc-cabeza" data-cabeza><div><small><i></i>En pausa</small><h2>${esc(juego)}</h2>
        ${enLobby ? `<div class="cl-esc-lobby">Tu lobby: <b>${lobby.miembros} personas</b>${lobby.lider ? ` · líder: ${esc(lobby.lider)}` : ''}</div>` : ''}</div>
        <button class="cl-esc-cerrar" data-cerrar aria-label="Cerrar menú">×</button></header>
      <div class="cl-esc-cuerpo">
        <button class="cl-esc-seguir" data-seguir>${IC.seguir}Seguir jugando</button>
        <div class="cl-esc-grid">
          <button class="cl-esc-opcion" data-copiar><span class="icono">${IC.invitar}</span><b>Invitar</b><small>Copiá el enlace de esta partida.</small></button>
          <button class="cl-esc-opcion" data-audio><span class="icono" data-audio-icono></span><b>Sonido</b><small data-audio-estado></small></button>
          <button class="cl-esc-opcion" data-pantalla><span class="icono">${IC.pantalla}</span><b>Pantalla completa</b><small>Agrandá el juego.</small></button>
          ${juego === 'Battle Shmitz' ? `<button class="cl-esc-opcion" data-camara><span class="icono">${IC.camara}</span><b>Cámara</b><small data-camara-estado></small></button>` : ''}
        </div>
        ${window.__reiniciar?.puede?.() || window.__terminar?.puede?.() ? `<div class="cl-esc-h">Partida <span>Solo el anfitrión.</span></div>
        <div class="cl-esc-partida">
          ${window.__reiniciar?.puede?.() ? `<button class="cl-esc-accion config" data-reiniciar><span class="icono">${IC.config}</span><span><b>Volver a configurar</b><small>Se corta el partido y todos vuelven a elegir equipos, estadio y reglas.</small></span></button>` : ''}
          ${window.__terminar?.puede?.() ? `<button class="cl-esc-accion" data-terminar><span class="icono">${IC.terminar}</span><span><b>Terminar partido</b><small>Termina ahora con el resultado que hay y se ve el festejo.</small></span></button>` : ''}
        </div>` : ''}
        <div class="cl-esc-h">Cambiar de juego <span>${enLobby ? (lobby.soyLider ? 'Tocá uno y entra toda tu lobby junta.' : `Lo elige ${esc(lobby.lider || 'el líder')}, el líder de tu lobby.`) : 'Tocá uno para ir a su menú.'}</span></div>
        <div class="cl-esc-juegos" data-juegos></div>
        <p class="cl-esc-error" data-error></p>
        <div class="cl-esc-pie">
          <a class="cl-esc-link salir" href="${esc(volver)}">${IC.salir}Salir de la partida</a>
          <a class="cl-esc-link" href="/">${IC.casa}Ir a la lobby</a>
          <span class="cl-esc-atajo">Esc abre y cierra este menú</span>
        </div>
      </div></div>`;
    const $ = (s) => capa.querySelector(s);
    capa.addEventListener('click', (e) => { if (e.target === capa || e.target.closest('[data-seguir],[data-cerrar]')) cerrar(); });
    const caja = capa.querySelector('.cl-esc-caja');
    $('[data-reiniciar]')?.addEventListener('click', async () => {
      const { confirmar } = await import('./confirmar.js');
      if (await confirmar({ dentro: caja, titulo: '¿Volver a configurar?', texto: 'Se corta el partido y todos vuelven a la pantalla de equipos y reglas.', si: 'Sí, volver', icono: IC.config })) { window.__reiniciar?.hacer?.(); cerrar(); }
    });
    $('[data-terminar]')?.addEventListener('click', async () => {
      const { confirmar } = await import('./confirmar.js');
      if (await confirmar({ dentro: caja, titulo: '¿Terminar el partido?', texto: 'Termina ahora con el resultado que hay.', si: 'Terminar', peligro: true, icono: IC.terminar })) { window.__terminar?.hacer?.(); cerrar(); }
    });
    const pintarAudio = () => { $('[data-audio-icono]').innerHTML = silencio() ? IC.mudo : IC.sonido; $('[data-audio-estado]').textContent = silencio() ? 'Apagado. Tocá para activarlo.' : 'Activado. Tocá para silenciarlo.'; };
    pintarAudio();
    $('[data-audio]').onclick = () => { localStorage.setItem('cadalado.audio', silencio() ? 'activo' : 'silencio'); pintarAudio(); };
    $('[data-pantalla]').onclick = () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.().catch(() => {}));
    if (juego === 'Battle Shmitz') {
      const estado = $('[data-camara-estado]');
      const actualizar = () => { estado.textContent = localStorage.getItem('cadalado.royale.camara') === 'tercera' ? 'Tercera persona. Tocá para vista superior.' : 'Vista superior. Tocá para tercera persona.'; };
      actualizar();
      $('[data-camara]').onclick = () => { const modo = localStorage.getItem('cadalado.royale.camara') === 'tercera' ? 'superior' : 'tercera'; localStorage.setItem('cadalado.royale.camara', modo); dispatchEvent(new CustomEvent('cadalado:camara', { detail: modo })); actualizar(); };
    }
    $('[data-copiar]').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('[data-copiar] small').textContent = 'Enlace copiado: mandáselo a tus amigos.'; } catch { $('[data-copiar] small').textContent = 'Copiá la dirección de la barra del navegador.'; } };
    document.body.append(capa);
    $('[data-seguir]').focus();
    // la tira de juegos (y la imagen del juego actual arriba)
    const juegos = await juegosDelClub();
    if (abierto !== capa) return;
    const este = juegos.find((j) => j.id === idActual);
    if (este) { $('[data-cabeza]').style.backgroundImage = `url('${este.poster || este.captura}')`; capa.querySelector('.cl-esc-caja').style.setProperty('--c', este.color); }
    $('[data-juegos]').innerHTML = juegos.map((j) => `<button class="cl-esc-juego ${j.id === idActual ? 'actual' : ''}" data-ir-juego="${esc(j.id)}" data-url="${esc(j.url)}" style="background-image:url('${esc(j.captura || j.poster || '')}');--cj:${esc(j.color)}" ${puedoCambiar ? '' : 'disabled'} title="${esc(j.nombre)}">${j.id === idActual ? '<i>ESTÁS ACÁ</i>' : ''}<b>${esc(j.nombre)}</b></button>`).join('');
    $('[data-juegos]').onclick = async (e) => {
      const b = e.target.closest('[data-ir-juego]');
      if (!b || b.disabled) return;
      if (!enLobby) return (location.href = b.dataset.url); // solo: al menú de ese juego
      capa.querySelectorAll('[data-ir-juego]').forEach((x) => (x.disabled = true));
      b.querySelector('b').textContent = 'Armando la partida…';
      try {
        const { llevarLobbyA } = await import('./cambiar-juego.js');
        await llevarLobbyA(b.dataset.irJuego);
      } catch (err) {
        $('[data-error]').textContent = err.message || 'No se pudo cambiar de juego.';
        capa.querySelectorAll('[data-ir-juego]').forEach((x) => (x.disabled = false));
      }
    };
    if (enfocarJuegos) $('[data-juegos]').scrollIntoView({ block: 'center' }), $('[data-ir-juego]')?.focus();
  };
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.cf-capa, .en-capa')) return;
    if (e.target.closest?.('input, textarea, select') && !abierto) return e.target.blur();
    e.preventDefault(); abierto ? cerrar() : abrir();
  });
  if (boton) {
    const b = document.createElement('button');
    b.className = 'cl-esc-btn'; b.title = 'Pausa (Esc)'; b.setAttribute('aria-label', 'Pausa'); b.innerHTML = IC.pausa;
    b.onclick = () => abrir(); document.body.append(b);
    // con tu lobby adentro del juego: un botón siempre a mano para cambiar de juego (ideal al terminar la partida)
    const r = document.createElement('button');
    r.className = 'cl-esc-rapido'; r.title = 'Cambiar de juego con tu lobby'; r.innerHTML = `${IC.cambiar}<span>Cambiar de juego</span>`;
    r.onclick = () => abrir({ enfocarJuegos: true }); document.body.append(r);
    setInterval(() => r.classList.toggle('ver', (window.__lobby?.miembros || 0) >= 2 && !!window.__lobby?.soyLider), 1500);
  }
  window.__menuEsc = { abrir, cerrar }; // para los juegos que tienen su propio botón de menú
  return { abrir, cerrar };
}

if (script?.dataset?.juego) menuEsc({ juego: script.dataset.juego, volver: script.dataset.volver || '/', boton: script.dataset.boton !== 'no' });
