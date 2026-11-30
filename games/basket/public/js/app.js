// El basket de Poppy: básquet 5 contra 5 en 3D con los personajes del club, como un 2K.
// Modos: clásico (rojo contra azul) e inframundo (todos contra Poppy, que mide 4 metros y juega como el 23).
// Contra bots en tu compu u online (el anfitrión simula el partido y lo manda por WebRTC; cada uno manda sus teclas).
import { Sala, marco, api, pid, esc, toast, recordar, nombreGuardado, guardarNombre } from '/comun/sala.js';
import { NPCS, POR_ID } from '/comun/npcs.js';
import { Red } from '/comun/red.js';
import { cadaTanto } from '/comun/reloj.js';
import { crearEscena, COLOR_EQ } from './escena.js?v=4';
import { nuevoPartido, paso, PASO, codificar, decodificar, codificarEntrada, decodificarEntrada, NIVELES, TIPOS, VERDE, HX, puntosDesde } from './motor.js?v=4';
import { sfx, ambiente } from './sonido.js?v=2';

const app = document.querySelector('#app');
const COLOR_JUEGO = '#ff7a1a';
const cuenta = await marco({ juego: 'El basket de Poppy', color: COLOR_JUEGO, volver: '/basket/' });
const ROSTER = NPCS.filter((n) => n.look?.modelo).map((n) => n.id);
const foto = (id) => `/img/tienda/${id}.webp`;
const nombreNpc = (id) => (id === 'poppy' ? 'Poppy' : POR_ID[id]?.nombre || id);
const azarDe = (a) => a[Math.floor(Math.random() * a.length)];
const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const mmss = (s) => { s = Math.max(0, s); return s < 60 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const DIF = ['Fácil', 'Normal', 'Difícil', 'Leyenda'];
const SUSTOS = [['nunca', 'Nunca'], ['aveces', 'A veces'], ['siempre', 'Siempre']];
let limpiar = [];
// si un personaje todavía no tiene foto, se dibuja su cara con el modelo
addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.npc || img.dataset.cara) return;
  img.dataset.cara = '1';
  import('/comun/caras3d.js').then(({ caraRedonda }) => caraRedonda({ ...POR_ID[img.dataset.npc]?.look }, 256)).then((c) => { img.src = c.toDataURL(); img.style.objectFit = 'contain'; }).catch(() => {});
}, true);

function ir(ruta) { history.pushState(null, '', ruta); ruteo(); }
addEventListener('popstate', ruteo);
app.addEventListener('click', (e) => { const a = e.target.closest('a[data-ir]'); if (!a) return; e.preventDefault(); ir(a.getAttribute('href')); });
function ruteo() {
  limpiar.forEach((f) => f()); limpiar = [];
  document.body.classList.remove('en-cancha', 'infierno');
  ambiente(null);
  const m = location.pathname.match(/^\/basket\/sala\/([A-Za-z0-9-]{3,16})/);
  if (m) abrirSala(m[1].toUpperCase());
  else if (/^\/basket\/jugar/.test(location.pathname)) armado();
  else menu();
}

// ---------------------------------------------------------------- controles
const TECLAS = {
  izq: ['KeyA', 'ArrowLeft'], der: ['KeyD', 'ArrowRight'], arriba: ['KeyW', 'ArrowUp'], abajo: ['KeyS', 'ArrowDown'],
  sprint: ['ShiftLeft', 'ShiftRight'], tiro: ['KeyK', 'KeyX'], pase: ['KeyJ', 'KeyZ'], mov: ['KeyL'], alto: ['KeyI', 'KeyV'], cambiar: ['Space', 'KeyQ'],
};
const ACCIONES = ['sprint', 'tiro', 'pase', 'mov', 'alto', 'cambiar'];
function teclado() {
  const t = new Set();
  const abajo = (e) => { if (e.target.closest?.('input, select, textarea')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); t.add(e.code); };
  const arriba = (e) => t.delete(e.code);
  const blur = () => t.clear();
  addEventListener('keydown', abajo); addEventListener('keyup', arriba); addEventListener('blur', blur);
  const algun = (l) => l.some((k) => t.has(k));
  return {
    leer() {
      const e = { x: (algun(TECLAS.der) ? 1 : 0) - (algun(TECLAS.izq) ? 1 : 0), y: (algun(TECLAS.abajo) ? 1 : 0) - (algun(TECLAS.arriba) ? 1 : 0) };
      for (const b of ACCIONES) e[b] = algun(TECLAS[b]);
      const g = navigator.getGamepads?.()[0];
      if (g) {
        const b = (n) => !!g.buttons[n]?.pressed;
        if (Math.abs(g.axes[0]) > 0.25) e.x = g.axes[0]; if (Math.abs(g.axes[1]) > 0.25) e.y = g.axes[1];
        e.x += (b(15) ? 1 : 0) - (b(14) ? 1 : 0); e.y += (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
        e.pase ||= b(0); e.tiro ||= b(2); e.mov ||= b(1); e.alto ||= b(3); e.cambiar ||= b(4); e.sprint ||= b(7) || b(5);
      }
      return e;
    },
    destruir() { removeEventListener('keydown', abajo); removeEventListener('keyup', arriba); removeEventListener('blur', blur); },
  };
}
function tactil(raiz) {
  const e = { x: 0, y: 0 };
  raiz.insertAdjacentHTML('beforeend', `<div class="bk-tactil"><div class="bk-joy"><i></i></div><div class="bk-btns">
    <button data-b="cambiar">Cambio</button><button data-b="mov">Amague</button><button data-b="alto">Alley</button>
    <button data-b="sprint">Correr</button><button data-b="pase">Pase<small>roba</small></button><button data-b="tiro" class="grande">Tiro<small>salta</small></button></div></div>`);
  const joy = raiz.querySelector('.bk-joy');
  const mover = (ev) => {
    const r = joy.getBoundingClientRect();
    let x = (ev.clientX - r.left - r.width / 2) / (r.width / 2), y = (ev.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    e.x = x; e.y = y; joy.querySelector('i').style.transform = `translate(${x * 34}px,${y * 34}px)`;
  };
  joy.addEventListener('pointerdown', (ev) => { joy.setPointerCapture(ev.pointerId); mover(ev); });
  joy.addEventListener('pointermove', (ev) => ev.buttons && mover(ev));
  joy.addEventListener('pointerup', () => { e.x = e.y = 0; joy.querySelector('i').style.transform = ''; });
  raiz.querySelectorAll('[data-b]').forEach((b) => {
    b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); e[b.dataset.b] = true; b.classList.add('on'); });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => { e[b.dataset.b] = false; b.classList.remove('on'); });
  });
  return e;
}
const sumar = (a, b) => { const s = { x: Math.max(-1, Math.min(1, a.x + b.x)), y: Math.max(-1, Math.min(1, a.y + b.y)) }; for (const k of ACCIONES) s[k] = !!(a[k] || b[k]); return s; };
// las teclas son de la pantalla: se pasan a la cancha según la cámara
function aCancha(inp, escena, eq) {
  let x = inp.x, z = inp.y;
  if (escena?.modo === 'atras') { const s = eq ? -1 : 1; x = -inp.y * s; z = inp.x * s; }
  const out = { x, z };
  for (const k of ACCIONES) if (inp[k]) out[k] = true;
  return out;
}
const AYUDA = '<kbd>WASD</kbd> moverse · <kbd>Shift</kbd> correr · <kbd>K</kbd> tiro: mantené y soltá en el verde (sin pelota: saltar/tapón) · <kbd>J</kbd> pase (sin pelota: robar) · <kbd>L</kbd> amague · <kbd>I</kbd> alley-oop · <kbd>Espacio</kbd> cambiar · <kbd>C</kbd> cámara · <kbd>Esc</kbd> pausa';

// ---------------------------------------------------------------- menú
function menu() {
  document.title = 'El basket de Poppy · cadalado';
  app.innerHTML = `
  <div class="menu bk-menu">
    <div class="menu-hero bk-hero"><div><span class="etq">Básquet 5 contra 5 en 3D</span><h1>El basket<br><em>de Poppy.</em></h1>
      <p>Cancha completa con los personajes del club: triples, volcadas, alley-oops, tapones y el medidor de tiro del 2K. Y si te animás, bajá al inframundo: los cinco contra Poppy, que mide cuatro metros y juega como el 23.</p>
      <div class="bk-chips"><span>5 contra 5</span><span>Contra bots</span><span>Online</span><span class="rojo">Todos contra Poppy</span></div></div></div>
    <section class="panel">
      ${cuenta ? '' : `<h2>Tu nombre</h2><input class="entrada" data-nombre maxlength="20" value="${esc(nombreGuardado())}" placeholder="¿Cómo te llaman?" style="margin-bottom:18px">`}
      <h2>Elegí el modo</h2>
      <div class="bk-modos">
        <a class="bk-modo" href="/basket/jugar?modo=clasico" data-ir><b>Básquet clásico</b><span>Rojo contra azul en la arena del club, 5 contra 5. Vos y tus bots contra otro equipo.</span><small>Elegís a tu crack y el nivel de los bots</small></a>
        <a class="bk-modo infierno" href="/basket/jugar?modo=inframundo" data-ir><b>Basket inframundo</b><span>Una cancha flotando en la lava. Ustedes cinco contra Poppy. Ajustá qué tan bueno es, de Fácil a El 23.</span><small>Contiene sustos (los podés apagar)</small></a>
        <form class="bk-modo" data-crear><b>Sala online</b><span>Armá la sala, pasá el link y jueguen. Los bots completan los equipos.</span>
          <span class="bk-fila"><select class="entrada" name="modo"><option value="clasico">Clásico 5 contra 5</option><option value="inframundo">Inframundo: todos contra Poppy</option></select>
          <label><input type="checkbox" name="publica" checked> Pública</label><button class="btn btn-lima">Crear sala</button></span></form>
      </div>
    </section>
    <section class="panel bk-salon" data-salon hidden></section>
    <section class="panel">
      <h2>Unirse a una sala</h2>
      <form class="fila-form" data-unirse><input class="entrada" maxlength="16" placeholder="Código, ej: K7QX2" autocapitalize="characters" required><button class="btn">Unirme</button></form>
      <h2 style="margin-top:22px">Salas abiertas</h2>
      <div class="salas" data-salas><div class="vacio">Buscando…</div></div>
      <h2 style="margin-top:22px">Cómo se juega</h2>
      <div class="bk-teclas">
        <span><kbd>WASD</kbd></span><span>Moverse · con <kbd>Shift</kbd> corrés (gasta aire)</span>
        <span><kbd>K</kbd></span><span><b>Tiro.</b> Mantené y soltá cuando el medidor pasa por la franja verde. Verde perfecto: casi siempre adentro. Sin la pelota, saltás para taponar o rebotear</span>
        <span><kbd>J</kbd></span><span>Pase al compañero para el lado que apuntás · sin la pelota, intentás robar</span>
        <span><kbd>L</kbd></span><span>Amague: de costado cruzás, hacia el aro girás y para atrás hacés el paso atrás. Si te sale, le rompés los tobillos</span>
        <span><kbd>I</kbd></span><span>Alley-oop: pase alto al que corre al aro, y la clava en el aire</span>
        <span><kbd>Espacio</kbd></span><span>Cambiar al compañero más cerca de la pelota</span>
        <span><kbd>C</kbd></span><span>Cámara: de la tele o atrás de tu jugador</span>
      </div>
      <h2 style="margin-top:22px">Los tiros</h2>
      <div class="bk-tiros">
        <span><b>Bandeja</b>Llegando al aro. La más segura.</span>
        <span><b>Volcada</b>Corriendo al aro con <kbd>Shift</kbd>, si tu jugador tiene salto.</span>
        <span><b>Tiro de media</b>Parado, adentro de la línea de tres.</span>
        <span><b>Triple</b>Desde atrás de la línea. Vale 3.</span>
        <span><b>Tiro hacia atrás</b>Tirando mientras te alejás del aro: cuesta más taparlo.</span>
        <span><b>En carrera</b>Bandeja larga a toda velocidad.</span>
        <span><b>Gancho</b>Cerca del aro, de espaldas o parado.</span>
        <span><b>En llamas</b>Tres seguidos y te prendés fuego: la franja verde se agranda.</span>
      </div>
      <p class="bk-credito">Modelo 3D de Poppy: «Poppy Playtime | Huggy Wuggy», de <a href="https://sketchfab.com/3d-models/poppy-playtime-huggy-wuggy-d9f60b608de24bb0b48e0da3003edec9" target="_blank" rel="noopener">SquishyFishyFish</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>). Lo achicamos de 40 MB a 1,7 MB: sin el pelo, con texturas livianas y animaciones comprimidas.</p>
    </section>
  </div>`;
  const nombre = () => app.querySelector('[data-nombre]')?.value.trim();
  app.querySelector('[data-nombre]')?.addEventListener('change', () => guardarNombre(nombre()));
  app.querySelector('[data-crear]').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!cuenta) guardarNombre(nombre());
    try {
      const { code } = await api('/api/basket/crear', { pid: pid(), nombre: nombre(), opciones: { publica: f.get('publica') === 'on', modo: f.get('modo'), personaje: leer('basket.personaje', azarDe(ROSTER)), nivel: Number(leer('basket.nivel', 2)), sustos: leer('basket.sustos', 'aveces') } });
      ir(`/basket/sala/${code}`);
    } catch (err) { toast(err.message, true); }
  };
  app.querySelector('[data-unirse]').onsubmit = (e) => { e.preventDefault(); const c = e.target.querySelector('input').value.trim().toUpperCase().replace(/.*\//, ''); if (c) ir(`/basket/sala/${c}`); };
  const cargar = async () => {
    try {
      const { salas } = await api('/api/basket/lobby');
      const el = app.querySelector('[data-salas]'); if (!el) return;
      el.innerHTML = salas.length ? salas.map((s) => `<a class="sala-fila" href="/basket/sala/${s.code}" data-ir><span class="avatar" style="--av:${s.modo === 'inframundo' ? '#ff2a1a' : COLOR_JUEGO}">${s.jugadores}</span><span class="q"><b>${esc(s.titulo)}</b><small>${s.fase === 'lobby' ? 'Armando equipos' : s.fase === 'fin' ? 'Terminando' : 'Jugando ahora'} · ${s.modo === 'inframundo' ? 'contra Poppy' : '5 contra 5'}</small></span><span class="btn btn-chico btn-lima">Entrar</span></a>`).join('') : '<div class="vacio">No hay salas abiertas. ¡Armá una!</div>';
    } catch {}
  };
  cargar();
  const t = setInterval(cargar, 5000);
  limpiar.push(() => clearInterval(t));
  salon(app.querySelector('[data-salon]'));
}
// El salón de la leyenda: los que le ganaron a Poppy en Imposible y los que más puntos le metieron
async function salon(el) {
  let d = null;
  try { d = await api('/api/basket/leyenda'); } catch {}
  if (!d || !el) return;
  el.hidden = false;
  const fecha = (t) => new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
  el.innerHTML = `<h2>La leyenda del inframundo</h2>
    <p class="bk-leyenda-sub">Ganale a Poppy en <b>Imposible</b>: 50.000 fichas, su skin y tu nombre acá para siempre.</p>
    ${d.campeones.length ? `<ol class="bk-campeones">${d.campeones.map((c) => `<li><span class="corona">♛</span><b>${esc(c.nombre)}</b><small>${c.marcador ? `${c.marcador[0]} a ${c.marcador[1]}` : ''} · ${c.pts} pts · ${fecha(c.cuando)}</small></li>`).join('')}</ol>` : '<p class="bk-nadie">Nadie le ganó todavía. Poppy espera.</p>'}
    ${d.individual.length ? `<h3>Los que más le metieron</h3><ol class="bk-rank">${d.individual.map((c) => `<li><b>${esc(c.nombre)}</b><span>${c.pts} pts${c.gano ? ' · ganó' : ''}</span></li>`).join('')}</ol>` : ''}
    ${d.equipos.length ? `<h3>Los equipos que más le metieron</h3><ol class="bk-rank">${d.equipos.slice(0, 5).map((e) => `<li><b>${e.nombres.map(esc).join(', ')}</b><span>${e.total} a ${e.poppy}${e.gano ? ' · ganaron' : ''}</span></li>`).join('')}</ol>` : ''}`;
}

// ---------------------------------------------------------------- armar el partido (contra bots)
const seg = (nombre, op, valor, opciones, deshab = false) => `<div class="bk-grupo"><span>${nombre}</span><div class="bk-seg" data-op="${op}">${opciones.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(v) === String(valor) ? 'on' : ''}" ${deshab ? 'disabled' : ''}>${t}</button>`).join('')}</div></div>`;
function armado() {
  const q = new URLSearchParams(location.search);
  const num = (k, def, ok) => { const v = Number(leer(k, def)); return ok.includes(v) ? v : def; };
  const conf = { modo: q.get('modo') === 'inframundo' ? 'inframundo' : q.get('modo') === 'clasico' ? 'clasico' : leer('basket.modo', 'clasico') === 'inframundo' ? 'inframundo' : 'clasico',
    minutos: num('basket.minutos', 4, [2, 4, 6, 8]), dif: num('basket.dif', 1, DIF.map((_, i) => i)), nivel: num('basket.nivel', 2, NIVELES.map((n) => n.id)),
    sustos: SUSTOS.some(([v]) => v === leer('basket.sustos', 'aveces')) ? leer('basket.sustos', 'aveces') : 'aveces' };
  let yo = ROSTER.includes(leer('basket.personaje', '')) ? leer('basket.personaje', '') : null;
  const pintar = () => {
    const inf = conf.modo === 'inframundo';
    document.body.classList.toggle('infierno', inf);
    document.title = `${inf ? 'Inframundo' : 'Clásico'} · El basket de Poppy`;
    app.innerHTML = `<div class="bk-armado ${inf ? 'infierno' : ''}">
      <header><span class="bk-kicker">El basket de Poppy · contra bots</span><h1>${inf ? 'Bajá al inframundo' : 'Armá tu equipo'}</h1>
        <p>${inf ? 'Vos y cuatro bots del club contra Poppy. Ella no se cansa, no se cae y mide cuatro metros.' : 'Elegí a tu crack. Tus compañeros y los rivales salen del club.'}</p></header>
      <div class="bk-modo-sel">${seg('Modo', 'modo', conf.modo, [['clasico', 'Clásico 5 contra 5'], ['inframundo', 'Inframundo: todos contra Poppy']])}</div>
      <h2>Tu crack</h2>
      <div class="bk-grilla">${ROSTER.map((id) => `<button type="button" class="bk-cara ${yo === id ? 'on' : ''}" data-id="${id}"><img src="${foto(id)}" data-npc="${id}" alt="" loading="lazy"><span>${esc(nombreNpc(id))}</span></button>`).join('')}
        <button type="button" class="bk-cara azar" data-id="azar"><span class="bk-dado">?</span><span>Al azar</span></button></div>
      <section class="bk-ajustes">
        ${seg('Minutos (4 cuartos)', 'minutos', conf.minutos, [[2, '2'], [4, '4'], [6, '6'], [8, '8']])}
        ${inf ? seg('Nivel de Poppy', 'nivel', conf.nivel, NIVELES.map((n) => [n.id, n.nombre])) : seg('Nivel de los bots', 'dif', conf.dif, DIF.map((d, i) => [i, d]))}
        ${inf ? seg('Tus compañeros', 'dif', conf.dif, DIF.map((d, i) => [i, d])) : ''}
        ${inf ? seg('Sustos', 'sustos', conf.sustos, SUSTOS) : ''}
        ${inf ? `<p class="bk-nota">${['Poppy recién despierta: lenta, erra volcadas y se cae del aro.', 'Poppy juega en serio, pero se le puede ganar.', 'Poppy tapa todo lo que pasa cerca y vuela desde la línea.', 'Poppy no erra. Corre más que vos. Te escucha respirar.', 'El 23. Vuela desde la línea de libres, tira hacia atrás por arriba de todos y no se le gana. Casi.', 'Imposible: mide seis metros y está en ultra instinto. Se la pasa a sí mismo, hace jueguitos, te baila y aprende de dónde tirás. Si le ganás: 50.000 fichas, su skin y tu nombre en la leyenda.'][conf.nivel]}</p>` : ''}
      </section>
      <footer class="bk-pie"><a class="btn btn-borde" href="/basket/" data-ir>Volver</a>
        <button class="btn btn-lima btn-grande" data-jugar ${yo ? '' : 'disabled'}>${yo ? (inf ? 'Entrar al inframundo' : '¡Salto inicial!') : 'Elegí tu crack'}</button></footer>
    </div>`;
    app.querySelectorAll('.bk-cara').forEach((b) => (b.onclick = () => { yo = b.dataset.id === 'azar' ? azarDe(ROSTER) : b.dataset.id; guardar('basket.personaje', yo); sfx('click'); pintar(); }));
    app.querySelectorAll('[data-op]').forEach((s) => s.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const op = s.dataset.op;
      conf[op] = ['modo', 'sustos'].includes(op) ? b.dataset.v : Number(b.dataset.v);
      guardar('basket.' + op, b.dataset.v); sfx('click'); pintar();
    })));
    app.querySelector('[data-jugar]')?.addEventListener('click', () => {
      const usados = new Set([yo]);
      const otro = () => { const l = ROSTER.filter((x) => !usados.has(x)); const id = azarDe(l.length ? l : ROSTER); usados.add(id); return id; };
      const jugadores = [{ id: 'yo', eq: 0, npc: yo }];
      for (let i = 0; i < 4; i++) jugadores.push({ id: 'b0' + i, eq: 0, npc: otro() });
      if (conf.modo === 'inframundo') jugadores.push({ id: 'poppy', eq: 1, npc: 'poppy', poppy: true });
      else for (let i = 0; i < 5; i++) jugadores.push({ id: 'b1' + i, eq: 1, npc: otro() });
      limpiar.forEach((f) => f()); limpiar = [];
      jugar({ conf, jugadores, alVolver: () => { limpiar.forEach((f) => f()); limpiar = []; document.body.classList.remove('en-cancha'); armado(); } });
    });
  };
  pintar();
}

// ---------------------------------------------------------------- pantalla del partido (común)
function htmlCancha(inf) {
  return `<div class="bk ${inf ? 'infierno' : ''}">
    <canvas class="bk-lienzo"></canvas>
    <div class="bk-marcador">
      <div class="eq" style="--c:${COLOR_EQ[0]}"><span data-n0>${inf ? 'VIVOS' : 'ROJO'}</span><b data-g0>0</b></div>
      <div class="medio"><span data-cuarto>1º</span><time data-reloj>1:00</time><i data-24>24</i></div>
      <div class="eq" style="--c:${inf ? '#ff2a1a' : COLOR_EQ[1]}"><b data-g1>0</b><span>${inf ? 'POPPY' : 'AZUL'}</span></div>
    </div>
    <div class="bk-medidor" data-medidor><i data-carga></i><u style="bottom:${VERDE * 100 - 7}%"></u><small data-tipo></small></div>
    <div class="bk-timing" data-timing></div>
    <div class="bk-aviso" data-aviso></div>
    <ol class="bk-relato" data-relato aria-live="polite"></ol>
    <div class="bk-flotan" data-flotan></div>
    <div class="bk-yo" data-yo><b data-yo-nombre></b><div class="bk-aire"><i data-aire></i></div></div>
    <div class="bk-fuego" data-fuego>EN LLAMAS</div>
    <div class="bk-susto" data-susto></div>
    <button class="bk-boton" data-menu>Pausa · Esc</button>
    <div class="bk-ayuda" data-pie>${AYUDA}</div>
    <div class="bk-cargando" data-cargando>${inf ? 'Abriendo el inframundo…' : 'Encerando el parquet…'}</div>
    <div class="bk-capa hidden" data-capa></div>
  </div>`;
}
// HUD, carteles de jugada, sonidos y el susto (lo usan el partido local y la sala)
function crearHud(raiz, escena, jugadores, { mios, sustos = 'aveces', inf, personas = {} }) {
  const $ = (s) => raiz.querySelector(s);
  let visto = 0, avisoT = 0, timingT = 0, ultimoSusto = -1e9, latidoT = 0, ultimoRisa = 0, primero = true;
  const nombre = (id) => personas[id] || nombreNpc(jugadores.find((j) => j.id === id)?.npc);
  const aviso = (txt, cls = '') => { const el = $('[data-aviso]'); el.className = 'bk-aviso ' + cls; el.innerHTML = txt; void el.offsetWidth; el.classList.add('on'); avisoT = performance.now(); };
  // El relato: cada jugada queda escrita en una lista (arriba a la izquierda) y además salta un cartelito
  // arriba del jugador que la hizo (+3, ROBO, TAPÓN, REBOTE…), para entender qué pasa sin mirar el marcador.
  const colorDe = (id) => { const j = jugadores.find((x) => x.id === id); return !j ? '#fff' : j.poppy || (inf && j.eq === 1) ? '#ff3a1a' : COLOR_EQ[j.eq]; };
  const relato = (etiqueta, texto, id, fuerte = false) => {
    const ol = $('[data-relato]'); if (!ol) return;
    const li = document.createElement('li');
    if (fuerte) li.className = 'fuerte';
    li.style.setProperty('--c', colorDe(id));
    li.innerHTML = `<b>${etiqueta}</b><span>${texto}</span>`;
    ol.prepend(li);
    while (ol.children.length > 6) ol.lastChild.remove();
  };
  const flotar = (v, id, txt, fuerte = false) => {
    const j = v.jug.find((x) => x.id === id), cont = $('[data-flotan]');
    if (!j || !cont) return;
    const s = escena.enPantalla(j.x, (j.poppy ? (j.alto || 4) : 2) + 0.4 + (j.y || 0), j.z);
    if (s.atras) return;
    const d = document.createElement('div');
    d.className = 'bk-flota' + (fuerte ? ' fuerte' : '');
    d.style.cssText = `left:${s.x}px;top:${s.y}px;--c:${colorDe(id)}`;
    d.textContent = txt;
    cont.append(d);
    setTimeout(() => d.remove(), 1400);
  };
  const susto = () => {
    if (!escena.asustar()) return;
    ultimoSusto = performance.now();
    sfx('grito');
    const s = $('[data-susto]'); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
    setTimeout(() => s.classList.remove('on'), 1700);
  };
  return (v, dt) => {
    $('[data-g0]').textContent = v.marcador[0]; $('[data-g1]').textContent = v.marcador[1];
    $('[data-cuarto]').textContent = v.cuarto > 4 ? 'TE' : `${v.cuarto}º`;
    $('[data-reloj]').textContent = mmss(v.tiempo);
    $('[data-24]').textContent = Math.ceil(Math.max(0, v.reloj24));
    $('[data-24]').classList.toggle('poco', v.reloj24 < 5);
    // tu jugador
    const miId = Object.entries(v.mando || {}).find(([h]) => mios.includes(h))?.[1];
    const yo = v.jug.find((j) => j.id === miId);
    $('[data-yo]').classList.toggle('hidden', !yo);
    if (yo) {
      $('[data-yo-nombre]').textContent = nombre(yo.id);
      $('[data-aire]').style.width = Math.round((yo.energia ?? 1) * 100) + '%';
    }
    // el medidor de tiro, al lado de tu jugador
    const med = $('[data-medidor]');
    if (yo && yo.cargando) {
      const s = escena.enPantalla(yo.x, (yo.poppy ? 4 : 1.9) * 0.75 + yo.y, yo.z);
      med.style.transform = `translate(${s.x + 46}px, ${s.y - 70}px)`;
      med.classList.add('on');
      $('[data-carga]').style.height = Math.min(100, yo.carga * 100) + '%';
      $('[data-carga]').classList.toggle('verde', Math.abs(yo.carga - VERDE) < 0.06);
      const tipo = yo.tipoTiro || 'media';
      const pts = puntosDesde(yo.eq, yo.x, yo.z).pts;
      $('[data-tipo]').textContent = (TIPOS[tipo] || '') + (tipo === 'triple' || (pts === 3 && tipo !== 'volcada' && tipo !== 'vuelo') ? ' · 3' : '');
    } else med.classList.remove('on');
    $('[data-fuego]').classList.toggle('on', !!v.fuego && mios.some((h) => v.mando?.[h] === v.fuego));
    // las jugadas
    for (const e of v.ev || []) {
      if (e.n <= visto) continue;
      visto = e.n;
      if (primero) continue; // lo que ya había pasado antes de entrar no se repite
      const mio = mios.some((h) => v.mando?.[h] === e.id);
      const quien = e.id ? esc(nombre(e.id)) : '';
      switch (e.k) {
        case 'canasta': {
          const como = e.tipo === 'vuelo' ? 'volcada desde la línea' : e.tipo === 'aleyhop' ? 'alley-oop' : e.tipo === 'volcada' ? 'volcada' : e.pts === 3 ? 'triple' : (TIPOS[e.tipo] || 'doble').toLowerCase();
          relato(`+${e.pts}`, `<i>${quien}</i> ${como}${e.asist ? ` · asist. ${esc(nombre(e.asist))}` : ''}`, e.id, e.pts === 3);
          flotar(v, e.id, `+${e.pts}${e.pts === 3 ? ' TRIPLE' : ''}`, true); break;
        }
        case 'errado': relato('ERRÓ', `<i>${quien}</i> falló el tiro`, e.id); flotar(v, e.id, 'ERRÓ'); break;
        case 'rebote': relato('REBOTE', `<i>${quien}</i>${e.ofensivo ? ' (ofensivo)' : ''}`, e.id); flotar(v, e.id, 'REBOTE'); break;
        case 'tapon': relato('TAPÓN', `<i>${quien}</i>${e.a ? ` a ${esc(nombre(e.a))}` : ''}`, e.id, true); flotar(v, e.id, 'TAPÓN', true); break;
        case 'robo': relato('ROBO', e.a ? `<i>${quien}</i> le roba a ${esc(nombre(e.a))}` : `<i>${quien}</i> corta el pase`, e.id, true); flotar(v, e.id, 'ROBO', true); break;
        case 'tobillos': relato('TOBILLOS', `<i>${quien}</i> deja tirado a ${esc(nombre(e.a))}`, e.id, true); break;
        case 'reloj24': relato('24 s', 'Se terminó la posesión', null); break;
        case 'afuera': relato('AFUERA', 'Pelota afuera', null); break;
        case 'salto': relato('SALTO', `Empieza con la pelota ${e.eq === 1 ? (inf ? 'Poppy' : 'Azul') : inf ? 'Vivos' : 'Rojo'}`, null); break;
        case 'cuarto': relato('CUARTO', `Fin del ${e.n - 1}º cuarto`, null); break;
        case 'cambio': if (mios.includes(e.hid)) relato('VOS', `Ahora manejás a <i>${quien}</i>`, e.id); break;
      }
      switch (e.k) {
        case 'tiro':
          if (mio) { const t = $('[data-timing]'); t.className = 'bk-timing ' + e.timing; t.textContent = { perfecto: '¡VERDE!', bueno: 'Bueno', temprano: 'Temprano', tarde: 'Tarde' }[e.timing]; void t.offsetWidth; t.classList.add('on'); timingT = performance.now(); if (e.timing === 'perfecto') sfx('verde'); }
          break;
        case 'canasta': {
          escena.canasta(e.eq, e.swish);
          sfx(e.tipo === 'volcada' || e.tipo === 'vuelo' || e.tipo === 'aleyhop' ? 'volcada' : 'red');
          if (e.tipo === 'volcada' || e.tipo === 'vuelo') escena.temblar(e.poppy ? 0.35 : 0.12);
          const txt = e.tipo === 'vuelo' ? '¡VOLÓ DESDE LA LÍNEA!' : e.tipo === 'aleyhop' ? '¡ALLEY-OOP!' : e.tipo === 'volcada' ? '¡VOLCADA!' : e.pts === 3 ? '¡TRIPLE!' : e.swish && e.tipo !== 'bandeja' ? '¡LIMPITA!' : `${TIPOS[e.tipo] || 'Doble'}`;
          aviso(`${txt}<small>${esc(nombre(e.id))}${e.asist ? ` · asistencia de ${esc(nombre(e.asist))}` : ''}</small>`, e.poppy ? 'poppy' : e.eq === 1 ? 'azul' : 'rojo');
          if (e.poppy) {
            if (performance.now() - ultimoRisa > 2500) { sfx('risa'); ultimoRisa = performance.now(); }
            // el screamer: a veces (o siempre) cuando Poppy anota
            const toca = sustos === 'siempre' || (sustos === 'aveces' && (e.tipo === 'vuelo' || Math.random() < 0.3) && performance.now() - ultimoSusto > 25000);
            if (toca) setTimeout(susto, e.tipo === 'volcada' || e.tipo === 'vuelo' ? 350 : 650);
          } else sfx('publico', e.pts === 3 ? 1.2 : 0.8);
          if (e.fuego) { setTimeout(() => aviso(`¡EN LLAMAS!<small>${esc(nombre(e.id))} no erra más</small>`, 'fuego'), 1300); sfx('fuego'); }
          break;
        }
        case 'tapon': aviso(`¡TAPÓN!<small>${esc(nombre(e.id))}</small>`, e.poppy ? 'poppy' : ''); sfx('tapon'); escena.temblar(0.08); if (e.poppy && inf) sfx('risa'); break;
        case 'robo': aviso(`¡ROBO!<small>${esc(nombre(e.id))}${e.a ? ` le sacó la pelota a ${esc(nombre(e.a))}` : ' cortó el pase'}</small>`, e.poppy ? 'poppy' : ''); sfx('tapon'); if (e.poppy && inf) sfx('risa'); break;
        case 'manotazo': if (mio) sfx('zapatilla'); break;
        case 'tobillos': aviso(`¡LE ROMPIÓ LOS TOBILLOS!<small>${esc(nombre(e.id))} a ${esc(nombre(e.a))}</small>`, 'fuego'); sfx('publico', 1); break;
        case 'aro': sfx(e.fuerte ? 'aroFuerte' : 'aro'); break;
        case 'tablero': sfx('tablero'); break;
        case 'pique': sfx('pique', e.fuerza); break;
        case 'mov': sfx('zapatilla'); break;
        case 'reloj24': aviso('RELOJ DE POSESIÓN<small>Se terminaron los 24 segundos</small>'); sfx('bocina'); break;
        case 'afuera': aviso('AFUERA'); sfx('silbato'); break;
        case 'cuarto': aviso(`FIN DEL ${e.n - 1}º CUARTO`); sfx('bocina'); break;
        case 'alargue': aviso('¡TIEMPO EXTRA!<small>Empate: un minuto más</small>'); sfx('bocina'); break;
        case 'final': sfx('bocina'); if (inf && e.ganador === 1) setTimeout(() => sustos !== 'nunca' && susto(), 900); break;
        case 'salto': sfx('silbato'); break;
        case 'jueguitos': aviso('JUEGUITOS<small>Poppy se está burlando: ¡andá a robársela!</small>', 'poppy'); sfx('risa'); break;
        case 'baile': aviso('TE BAILA<small>Poppy festeja en tu cara</small>', 'poppy'); break;
        case 'autoPase': aviso('¡SE LA PASÓ A ÉL MISMO!', 'poppy'); break;
        case 'leido': aviso('POPPY TE LEYÓ<small>Ya sabe de dónde tirás: cambiá</small>', 'poppy'); sfx('risa'); break;
      }
    }
    primero = false;
    if (performance.now() - avisoT > 1700) $('[data-aviso]').classList.remove('on');
    if (performance.now() - timingT > 900) $('[data-timing]').classList.remove('on');
    // en el inframundo: si Poppy está cerca de tu jugador, se te acelera el corazón
    if (inf && yo) {
      const pp = v.jug.find((j) => j.poppy);
      if (pp) {
        const d = Math.hypot(pp.x - yo.x, pp.z - yo.z);
        latidoT -= dt;
        if (d < 7 && latidoT <= 0) { sfx('latido', 1 - d / 9); latidoT = 0.35 + d * 0.12; }
        raiz.querySelector('.bk').style.setProperty('--cerca', Math.max(0, 1 - d / 8).toFixed(2));
      }
    }
  };
}
function tablaFinal(v, jugadores, personas = {}) {
  const fila = (j) => { const s = v.stats?.[j.id] || {}; return `<tr><td>${esc(personas[j.id] || nombreNpc(j.npc))}${personas[j.id] ? ` <small>(${esc(nombreNpc(j.npc))})</small>` : ''}</td><td><b>${s.pts || 0}</b></td><td>${s.reb || 0}</td><td>${s.ast || 0}</td><td>${s.tap || 0}</td><td>${s.rob || 0}</td></tr>`; };
  return [0, 1].map((eq) => `<table class="bk-tabla" style="--c:${eq && v.modo === 'inframundo' ? '#ff2a1a' : COLOR_EQ[eq]}"><thead><tr><th>${eq ? (v.modo === 'inframundo' ? 'Poppy' : 'Azul') : v.modo === 'inframundo' ? 'Vivos' : 'Rojo'}</th><th>PTS</th><th>REB</th><th>AST</th><th>TAP</th><th>ROB</th></tr></thead><tbody>${jugadores.filter((j) => j.eq === eq).map(fila).join('')}</tbody></table>`).join('');
}

// la placa de video se reinició (pasa en algunas compus con Windows): avisamos y three.js se recupera solo
document.addEventListener('bk-gpu', (e) => {
  const raiz = document.querySelector('.bk'); if (!raiz) return;
  let el = raiz.querySelector('.bk-gpu');
  if (e.detail === 'vuelve') { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'bk-fallo bk-gpu'; raiz.append(el); }
  el.innerHTML = '<b>Se reinició la placa de video</b><span>Esperá unos segundos, el partido sigue solo. Si pasa seguido, cerrá otras pestañas con 3D.</span>';
});

// Si algo falla en un cuadro, en vez de quedar congelado en silencio se ve qué pasó (para mandar captura)
let falloVisto = 0;
function fallo(raiz, e) {
  console.error(e);
  if (performance.now() - falloVisto < 4000) return;
  falloVisto = performance.now();
  let el = raiz.querySelector('.bk-fallo');
  if (!el) { el = document.createElement('div'); el.className = 'bk-fallo'; (raiz.querySelector('.bk') || raiz).append(el); }
  el.innerHTML = `<b>Algo falló en el partido</b><span>${esc(String(e?.message || e).slice(0, 160))}</span><small>${esc(String(e?.stack || '').split('\n')[1]?.trim().slice(0, 120) || '')}</small><small>Sacale captura y mandámela.</small>`;
}

// ---------------------------------------------------------------- partido contra bots
async function jugar({ conf, jugadores, alVolver }) {
  const inf = conf.modo === 'inframundo';
  document.body.classList.add('en-cancha'); document.body.classList.toggle('infierno', inf);
  app.innerHTML = htmlCancha(inf);
  const $ = (s) => app.querySelector(s);
  const escena = crearEscena($('.bk-lienzo'), { modo: conf.modo });
  escena.ponerCamara(leer('basket.camara', 'tv'));
  const tec = teclado(), toque = tactil($('.bk'));
  let m = null, pausa = false, raf = 0, viva = true, finMostrado = false;
  const humanos = [{ hid: 'p1', eq: 0, id: 'yo', cambia: true }];
  const nuevo = () => { m = nuevoPartido({ modo: conf.modo, jugadores, humanos, minutos: conf.minutos, dificultad: conf.dif, nivel: conf.nivel, semilla: (Math.random() * 1e9) | 0 }); finMostrado = false; };
  nuevo();
  limpiar.push(() => { viva = false; cancelAnimationFrame(raf); tec.destruir(); escena.destruir(); ambiente(null); });
  await escena.armar(m.jug).catch((e) => console.error(e));
  if (!viva) return;
  $('[data-cargando]').classList.add('hidden');
  ambiente(conf.modo);
  const miNombre = cuenta?.nombre || nombreGuardado() || 'Vos';
  const personas = { yo: miNombre };
  escena.alPicar((k) => sfx('pique', k));
  const hud = crearHud(app, escena, m.jug, { mios: ['p1'], sustos: conf.sustos, inf, personas });
  const capa = $('[data-capa]');
  const menuPausa = () => {
    pausa = true; capa.classList.remove('hidden');
    capa.innerHTML = `<div class="bk-caja"><h2>Pausa</h2><p class="bk-ayuda-caja">${AYUDA}</p><div class="bk-opc">
      <button data-a="seguir"><b>▶ Seguir</b></button>
      <button data-a="camara"><b>🎥 Cámara: ${escena.modo === 'tv' ? 'de la tele' : 'atrás de tu jugador'}</b><small>También con C.</small></button>
      <button data-a="otra"><b>↻ Empezar de nuevo</b><small>Mismos equipos, 0 a 0.</small></button>
      <button data-a="elegir"><b>☰ Cambiar modo y equipo</b></button>
      <a href="/basket/" data-ir><b>↩ Salir</b></a></div></div>`;
    capa.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'seguir') { capa.classList.add('hidden'); pausa = false; }
      if (a === 'camara') { guardar('basket.camara', escena.cambiarCamara()); menuPausa(); }
      if (a === 'otra') { capa.classList.add('hidden'); pausa = false; nuevo(); }
      if (a === 'elegir') alVolver();
    }));
  };
  const tecla = (e) => {
    if (e.code === 'Escape' && !document.querySelector('.cj-capa, .en-capa')) { e.preventDefault(); e.stopPropagation(); pausa ? (capa.classList.add('hidden'), (pausa = false)) : menuPausa(); }
    if (e.code === 'KeyC' && !pausa) guardar('basket.camara', escena.cambiarCamara());
  };
  addEventListener('keydown', tecla, true);
  limpiar.push(() => removeEventListener('keydown', tecla, true));
  $('[data-menu]').onclick = menuPausa;
  const finPanel = async () => {
    capa.classList.remove('hidden');
    const gane = m.ganador === 0;
    // contra Poppy, con tu cuenta: cuenta para la Misión Steve y la leyenda del inframundo
    let premio = false;
    if (inf && cuenta) {
      try { premio = (await api('/api/basket/local', { modo: 'inframundo', nivel: conf.nivel, minutos: conf.minutos, marcador: m.marcador, pts: m.stats.yo?.pts || 0, triples: m.stats.yo?.tri || 0, bots: m.jug.filter((j) => j.eq === 0 && j.id !== 'yo').map((j) => nombreNpc(j.npc)) })).premio; } catch {}
    }
    const titulo = inf ? (gane ? '¡Salieron del inframundo!' : 'Poppy se los quedó') : gane ? '¡Ganaste!' : 'Perdiste…';
    capa.innerHTML = `<div class="bk-caja ancha"><div class="bk-festejo ${inf && !gane ? 'poppy' : ''}"><b>${titulo}</b><span>${m.marcador[0]} a ${m.marcador[1]}${inf ? ` · Poppy en ${(NIVELES[conf.nivel] || NIVELES[2]).nombre}` : ''}</span></div>
      ${premio ? '<div class="bk-leyenda-gano"><b>Sos leyenda</b><span>Le ganaste a Poppy en Imposible: +50.000 fichas, la skin de Poppy y tu nombre en el salón de la leyenda.</span></div>' : ''}
      ${inf && !cuenta ? '<p class="bk-nota"><a href="/entrar">Entrá con tu cuenta</a> para que tus partidos contra Poppy cuenten para las misiones y la leyenda.</p>' : ''}
      <div class="bk-tablas">${tablaFinal(m, m.jug, personas)}</div>
      <div class="bk-opc"><button data-a="otra"><b>↻ Revancha</b></button><button data-a="elegir"><b>☰ Cambiar modo y equipo</b></button><a href="/basket/" data-ir><b>↩ Menú</b></a></div></div>`;
    capa.querySelector('[data-a="otra"]').onclick = () => { capa.classList.add('hidden'); nuevo(); };
    capa.querySelector('[data-a="elegir"]').onclick = alVolver;
  };
  let acum = 0, antes = performance.now();
  const cuadro = (ms) => {
    raf = requestAnimationFrame(cuadro);
    try { cuadroSeguro(ms); } catch (e) { fallo(app, e); }
  };
  const cuadroSeguro = (ms) => {
    const dt = Math.min(0.1, (ms - antes) / 1000); antes = ms;
    if (!pausa && !escena.enSusto) {
      acum += dt;
      while (acum >= PASO) {
        acum -= PASO;
        const inp = aCancha(sumar(tec.leer(), toque), escena, 0);
        paso(m, new Map([['p1', inp]]));
      }
      if (m.fase === 'fin' && m.faseT > 3 && !finMostrado) { finMostrado = true; finPanel(); }
    } else acum = 0;
    const celebra = m.fase === 'canasta' ? m.ultimoAnoto : m.fase === 'fin' ? 'gana' : null;
    escena.actualizar(m, pausa ? 0 : dt, { mios: ['p1'], celebra });
    hud(m, dt);
  };
  raf = requestAnimationFrame(cuadro);
  window.__basket = { get partido() { return m; }, escena };
}

// ---------------------------------------------------------------- online
function abrirSala(code) {
  document.title = `El basket de Poppy ${code} · cadalado`;
  document.body.classList.add('en-cancha');
  app.innerHTML = htmlCancha(false);
  const $ = (s) => app.querySelector(s);
  $('.bk').insertAdjacentHTML('beforeend', '<div class="bk-chat"><div class="log" data-log></div><form data-chat><input class="entrada" maxlength="200" placeholder="Chat… (Enter)" autocomplete="off"></form></div>');
  $('[data-cargando]').textContent = 'Entrando a la sala…';
  const tec = teclado(), toque = tactil($('.bk'));
  let est = null, escena = null, jugadores = [], m = null, vista = null, vistaT = 0, base = null, partidoN = -1, hud = null, avisado = false, modoEscena = null;
  const entradas = new Map();
  const idAnfitrion = () => {
    if (!est) return null;
    const online = est.jugadores.filter((j) => j.online && est.participantes.includes(j.id)).map((j) => j.id);
    return online.includes(est.host) ? est.host : online.sort()[0];
  };
  const soyAnfitrion = () => !!est && idAnfitrion() === est.yo;
  const participa = () => est?.participantes?.includes(est.yo);
  const nombreDe = (id) => est?.jugadores.find((j) => j.id === id)?.nombre || '—';
  function recibir(id, s) {
    if (typeof s !== 'string') return;
    if (s[0] === 'M') { if (soyAnfitrion() || id !== idAnfitrion() || !base) return; const d = decodificar(s, base); if (d) { vista = d; vistaT = performance.now(); } }
    else if (s[0] === 'I' && soyAnfitrion()) entradas.set(id, decodificarEntrada(s));
  }
  const red = { actual: null };
  window.__reiniciar = { puede: () => !!est && est.host === est.yo && est.fase !== 'lobby', hacer: () => sala.enviar({ t: 'reiniciar' }) };
  const sala = new Sala('/api/basket', code, {
    intervalo: (e) => (e?.fase === 'partido' ? 1000 : 900),
    onEstado: (e) => {
      est = e;
      red.actual ??= new Red({ sala, code, miId: e.yo, alRecibir: recibir, alMensaje: () => {}, ruta: '/api/basket', accionPlanB: 'mensaje', cadaHttp: 300, cadaVivo: 50 });
      red.actual.sincronizar(e.jugadores.filter((j) => j.online && j.id !== e.yo).map((j) => j.id));
      document.body.classList.toggle('infierno', e.modo === 'inframundo');
      $('.bk').classList.toggle('infierno', e.modo === 'inframundo');
      if (e.fase === 'partido' && e.partidoN !== partidoN) empezar();
      if (e.fase !== 'partido') pintarPanel(); else { const cp = $('[data-capa]'); if (cp.dataset.panel) { cp.classList.add('hidden'); cp.dataset.panel = ''; cp.dataset.firma = ''; } }
      if (e.fase !== 'partido' || escena) $('[data-cargando]').classList.add('hidden');
    },
    onEvento: (ev) => {
      if (ev.k === 'senal') return red.actual?.senal(ev.de, ev.data);
      if (ev.k !== 'chat') return;
      const log = $('[data-log]'); const d = document.createElement('div');
      if (ev.sistema) { d.className = 'sis'; d.textContent = ev.texto; } else { if (ev.bot) d.className = 'bot'; d.innerHTML = `<b>${esc(ev.nombre)}:</b> ${esc(ev.texto)}`; }
      log.append(d); while (log.children.length > 30) log.firstChild.remove(); log.scrollTop = log.scrollHeight;
    },
    onError: (msg) => toast(msg, true),
    onNoExiste: () => { toast('Esa sala no existe.', true); ir('/basket/'); },
  });
  recordar('basket', `/basket/sala/${code}`, `El basket de Poppy ${code}`);
  $('[data-chat]').onsubmit = (e) => { e.preventDefault(); const i = e.target.querySelector('input'); if (i.value.trim()) sala.enviar({ t: 'chat', texto: i.value }); i.value = ''; i.blur(); };
  const abrirChat = (e) => { if (e.code === 'Enter' && !e.target.closest?.('input, select, textarea') && est?.fase !== 'partido') { e.preventDefault(); $('[data-chat] input').focus(); } };
  addEventListener('keydown', abrirChat);

  // los jugadores del partido: iguales en todas las compus
  function armarJugadores() {
    const lista = [], humanos = [];
    for (const [eq, nom] of [[0, 'rojo'], [1, 'azul']]) {
      const gente = est.participantes.filter((p) => est.equipos[p] === nom);
      for (const p of gente) { lista.push({ id: p, eq, npc: est.personaje[p] || ROSTER[0] }); humanos.push({ hid: p, eq, id: p, cambia: gente.length === 1 }); }
      (est.bots[nom] || []).forEach((npc, i) => lista.push({ id: `b${eq}${i}`, eq, npc }));
    }
    if (est.modo === 'inframundo') lista.push({ id: 'poppy', eq: 1, npc: 'poppy', poppy: true });
    return { lista, humanos };
  }
  async function empezar() {
    partidoN = est.partidoN; avisado = false; vista = null;
    const { lista, humanos } = armarJugadores();
    jugadores = lista;
    const semilla = [...code].reduce((a, c) => a * 31 + c.charCodeAt(0), est.partidoN * 7919) >>> 0;
    m = nuevoPartido({ modo: est.modo, jugadores: lista, humanos, minutos: est.minutos, dificultad: est.dificultad, nivel: est.nivel, semilla });
    base = m;
    escena?.destruir();
    const lienzo = $('.bk-lienzo'); const nuevo = lienzo.cloneNode(); lienzo.replaceWith(nuevo);
    modoEscena = est.modo;
    escena = crearEscena(nuevo, { modo: est.modo });
    escena.ponerCamara(leer('basket.camara', 'tv'));
    $('[data-n0]').textContent = est.modo === 'inframundo' ? 'VIVOS' : 'ROJO';
    $('.bk-marcador .eq:last-child span').textContent = est.modo === 'inframundo' ? 'POPPY' : 'AZUL';
    $('[data-cargando]').classList.remove('hidden'); $('[data-cargando]').textContent = est.modo === 'inframundo' ? 'Abriendo el inframundo…' : 'Encerando el parquet…';
    await escena.armar(m.jug).catch(() => {});
    $('[data-cargando]').classList.add('hidden');
    const personas = Object.fromEntries(humanos.map((h) => [h.hid, nombreDe(h.hid)]));
    escena.alPicar((k) => sfx('pique', k));
    hud = crearHud(app, escena, m.jug, { mios: [est.yo], sustos: est.sustos, inf: est.modo === 'inframundo', personas });
    ambiente(est.modo);
  }

  function pintarPanel() {
    if (!est) return;
    const capa = $('[data-capa]'); capa.classList.remove('hidden'); capa.dataset.panel = '1';
    const host = est.host === est.yo, fin = est.fase === 'fin', inf = est.modo === 'inframundo';
    const de = (eq) => est.jugadores.filter((j) => j.online && est.equipos[j.id] === eq);
    const mio = est.personaje[est.yo], miEq = est.equipos[est.yo];
    const fila = (j) => `<li class="${j.id === est.yo ? 'yo' : ''}"><img src="${foto(est.personaje[j.id])}" data-npc="${est.personaje[j.id]}" alt=""><span><b>${esc(j.nombre)}${j.id === est.host ? ' ★' : ''}</b><small>${esc(nombreNpc(est.personaje[j.id]))}</small></span></li>`;
    const tarjeta = (eq, k) => {
      const gente = de(eq);
      const bots = Math.max(0, 5 - gente.length);
      return `<article class="bk-eq" style="--c:${COLOR_EQ[k]}"><header><b>${inf ? 'Los vivos' : `Equipo ${k ? 'Azul' : 'Rojo'}`}</b><span>${gente.length} ${gente.length === 1 ? 'persona' : 'personas'} · ${bots} bots</span></header>
        <ol>${gente.map(fila).join('')}${Array.from({ length: bots }, () => '<li class="bot"><span class="bk-dado">?</span><span><b>Bot del club</b><small>Al azar</small></span></li>').join('')}</ol>
        ${miEq === eq ? '<span class="bk-aca">Estás acá</span>' : `<button type="button" class="btn btn-chico" data-eq="${eq}">Pasarme acá</button>`}</article>`;
    };
    const poppyCarta = `<article class="bk-eq poppy"><header><b>Poppy</b><span>${(NIVELES[est.nivel] || NIVELES[2]).nombre}</span></header><div class="bk-poppy-carta"><b>4,00 m</b><span>Juega sola contra los cinco. Vuela desde la línea, tapa todo y no se cansa.</span></div></article>`;
    const mirando = est.jugadores.filter((j) => j.online && est.equipos[j.id] === 'afuera');
    const titulo = fin ? (inf ? (est.ganador === 0 ? '¡Le ganaron a Poppy!' : 'Poppy se los quedó') : est.ganador === null ? '¡Empate!' : `¡Ganó el ${est.ganador ? 'Azul' : 'Rojo'}!`) : inf ? 'El inframundo' : 'Armá el partido';
    const html = `<div class="bk-armado bk-sala ${inf ? 'infierno' : ''}">
      <header class="bk-cab"><div><span class="bk-kicker">El basket de Poppy · Sala ${esc(code)}</span><h1>${titulo}</h1>${fin ? `<p class="bk-final">${est.marcador[0]} a ${est.marcador[1]}</p>` : ''}</div>
        <div><button type="button" class="btn btn-chico" data-copiar>Copiar link</button> <a class="btn btn-chico btn-borde" href="/basket/" data-ir>Salir</a></div></header>
      <div class="bk-equipos">${tarjeta('rojo', 0)}${inf ? poppyCarta : tarjeta('azul', 1)}</div>
      <div class="bk-mirando">Mirando: ${mirando.map((j) => esc(j.nombre)).join(', ') || 'nadie'} ${miEq !== 'afuera' ? '<button type="button" class="btn btn-chico btn-borde" data-eq="afuera">Solo mirar</button>' : ''}</div>
      <h2>Tu crack</h2>
      <div class="bk-grilla chica">${ROSTER.map((id) => `<button type="button" class="bk-cara ${mio === id ? 'on' : ''}" data-pj="${id}"><img src="${foto(id)}" data-npc="${id}" alt="" loading="lazy"><span>${esc(nombreNpc(id))}</span></button>`).join('')}</div>
      <section class="bk-ajustes">
        ${seg('Modo', 'modo', est.modo, [['clasico', 'Clásico 5 contra 5'], ['inframundo', 'Todos contra Poppy']], !host)}
        ${seg('Minutos', 'minutos', est.minutos, [[2, '2'], [4, '4'], [6, '6'], [8, '8']], !host)}
        ${inf ? seg('Nivel de Poppy', 'nivel', est.nivel, NIVELES.map((n) => [n.id, n.nombre]), !host) : ''}
        ${seg('Nivel de los bots', 'dificultad', est.dificultad, DIF.map((d, i) => [i, d]), !host)}
        ${inf ? seg('Sustos', 'sustos', est.sustos, SUSTOS, !host) : ''}
        ${host ? '' : '<p class="bk-nota">El modo, el tiempo y los niveles los elige el anfitrión (★).</p>'}
      </section>
      <footer class="bk-pie">${host ? `<button class="btn btn-lima btn-grande" data-empezar>${fin ? 'Revancha' : inf ? 'Entrar al inframundo' : '¡Salto inicial!'}</button>` : '<span class="bk-espera">Esperando que el anfitrión (★) arranque…</span>'}</footer>
    </div>`;
    if (capa.dataset.firma === html) return;
    if (capa.contains(document.activeElement) && document.activeElement.matches('input')) return;
    const scroll = capa.scrollTop;
    capa.dataset.firma = html; capa.innerHTML = html; capa.scrollTop = scroll;
    capa.querySelector('[data-copiar]').onclick = () => { navigator.clipboard?.writeText(location.href); toast('Link copiado'); };
    capa.querySelectorAll('[data-eq]').forEach((b) => (b.onclick = () => { sfx('click'); sala.enviar({ t: 'equipo', e: b.dataset.eq }); }));
    capa.querySelectorAll('[data-pj]').forEach((b) => (b.onclick = () => { guardar('basket.personaje', b.dataset.pj); sfx('click'); sala.enviar({ t: 'personaje', id: b.dataset.pj }); }));
    capa.querySelectorAll('[data-op]').forEach((s) => s.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      const op = s.dataset.op; sfx('click');
      sala.enviar({ t: 'config', [op]: ['modo', 'sustos'].includes(op) ? b.dataset.v : Number(b.dataset.v) });
    })));
    capa.querySelector('[data-empezar]')?.addEventListener('click', () => sala.enviar({ t: 'empezar' }));
  }

  let acum = 0, ultSim = performance.now(), envio = 0, enviado = 0;
  const miEntrada = () => { const eq = est.equipos[est.yo] === 'azul' ? 1 : 0; return aCancha(sumar(tec.leer(), toque), escena, eq); };
  function simular() {
    const ahora = performance.now();
    const dt = Math.min(0.5, (ahora - ultSim) / 1000); ultSim = ahora;
    if (!est || est.fase !== 'partido' || !soyAnfitrion() || !m) { acum = 0; return; }
    if (participa()) entradas.set(est.yo, miEntrada());
    acum += dt;
    while (acum >= PASO) { acum -= PASO; paso(m, entradas); }
    if (ahora - envio > 50) { envio = ahora; red.actual?.enviar(codificar(m)); }
    if (m.fase === 'fin' && m.faseT > 3 && !avisado) {
      avisado = true;
      const puntos = Object.fromEntries(est.participantes.map((p) => [p, m.stats[p]?.pts || 0]));
      const triples = Object.fromEntries(est.participantes.map((p) => [p, m.stats[p]?.tri || 0]));
      sala.enviar({ t: 'resultado', n: est.partidoN, marcador: m.marcador, puntos, triples });
    }
  }
  const sim = cadaTanto(() => { try { simular(); } catch (e) { fallo(app, e); } }, 1000 / 60);
  let raf, antes = performance.now();
  function cuadro(ms) {
    raf = requestAnimationFrame(cuadro);
    try { cuadroSeguro(ms); } catch (e) { fallo(app, e); }
  }
  function cuadroSeguro(ms) {
    const dt = Math.min(0.1, (ms - antes) / 1000); antes = ms;
    if (!escena) return;
    let v = null;
    if (est?.fase === 'partido') {
      if (soyAnfitrion()) {
        // si el anfitrión anterior se fue, sigo desde lo último que vi
        if (vista && m && !m.tomado) { m.tomado = true; m.marcador = [...vista.marcador]; m.tiempo = vista.tiempo; m.cuarto = vista.cuarto; vista.jug.forEach((j, i) => Object.assign(m.jug[i], { x: j.x, z: j.z })); }
        v = m;
      } else {
        v = vista;
        if (v && ms - vistaT < 300) {
          for (const j of v.jug) if (j.vx || j.vz) { j.x += j.vx * dt; j.z += j.vz * dt; }
          const p = v.pel;
          if (p && p.estado !== 'control' && p.estado !== 'volcada') { p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(0.12, p.y + p.vy * dt); p.vy -= 9.8 * dt; }
        }
        if (participa() && ms - enviado > 33) { enviado = ms; red.actual?.enviar(codificarEntrada(miEntrada())); }
      }
    }
    if (v) {
      const celebra = v.fase === 'canasta' ? (v.ev?.slice().reverse().find((e) => e.k === 'canasta')?.eq ?? null) : v.fase === 'fin' ? 'gana' : null;
      escena.actualizar(v, dt, { mios: [est.yo], celebra }); hud?.(v, dt);
    } else escena.actualizar(null, dt);
  }
  raf = requestAnimationFrame(cuadro);
  const tecla = (e) => {
    if (e.code === 'KeyC' && est?.fase === 'partido' && escena && !e.target.closest?.('input')) guardar('basket.camara', escena.cambiarCamara());
    if (e.code === 'Escape' && est?.fase === 'partido' && !document.querySelector('.cj-capa, .en-capa')) {
      e.preventDefault(); e.stopPropagation();
      const cp = $('[data-capa]');
      if (!cp.classList.contains('hidden')) { cp.classList.add('hidden'); return; }
      cp.classList.remove('hidden'); cp.dataset.firma = ''; cp.dataset.panel = '';
      cp.innerHTML = `<div class="bk-caja"><h2>Menú</h2><p>El partido sigue mientras mirás esto.</p><div class="bk-opc"><button data-x><b>▶ Volver</b></button><button data-cam><b>🎥 Cámara: ${escena?.modo === 'atras' ? 'atrás de tu jugador' : 'de la tele'}</b></button>${est.host === est.yo ? '<button data-terminar><b>■ Terminar el partido</b><small>Vuelven todos a la sala.</small></button>' : ''}<a href="/basket/" data-ir><b>↩ Salir de la sala</b></a></div></div>`;
      cp.querySelector('[data-x]').onclick = () => cp.classList.add('hidden');
      cp.querySelector('[data-cam]').onclick = () => { guardar('basket.camara', escena.cambiarCamara()); cp.classList.add('hidden'); };
      cp.querySelector('[data-terminar]')?.addEventListener('click', () => { sala.enviar({ t: 'reiniciar' }); cp.classList.add('hidden'); });
    }
  };
  addEventListener('keydown', tecla, true);
  $('[data-menu]').onclick = () => tecla({ code: 'Escape', preventDefault() {}, stopPropagation() {}, target: document.body });
  window.__basket = { get estado() { return est; }, get partido() { return m; }, get vista() { return vista; } };
  limpiar.push(() => { sala.cerrar(); red.actual?.cerrar(); cancelAnimationFrame(raf); sim(); tec.destruir(); escena?.destruir(); removeEventListener('keydown', tecla, true); removeEventListener('keydown', abrirChat); delete window.__reiniciar; ambiente(null); });
}

ruteo();
