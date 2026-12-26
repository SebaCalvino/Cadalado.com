// La Carrera de Elidiprimio: carrera de karts con los personajes de cadalado. Menú, sala, carrera, ítems y charla de los NPC.
import { estiloBanner, avatarJugador } from '/comun/banners.js';
import { avatarSvg } from '/comun/avatar.js';
import { Sala, marco, api, pid, esc, toast, sonar, recordar, nombreGuardado, guardarNombre } from '/comun/sala.js';
import { POR_ID } from '/comun/npcs.js';
import { lookParaDibujo } from '/comun/look.js';
import { abrirAgregarBots, textoBots, botonAgregarBots, botsDeSala } from '/comun/elegir-npcs.js';
import { fondoMenu } from '/comun/fondo-menu.js';
import { Red } from '/comun/red.js';
import { Escena, calidadGuardada } from './escena.js';
import { crearPista, PISTAS, PISTA_INICIAL } from './pista.js';
import { crearKart, paso, avance, choque, golpear, DT, MAX_FICHAS } from './kart.js';
import { ITEMS, sortearItem, lanzar, avanzar, tocaA, efecto, usarEnKart, RADIO_SHOFAR } from './items.js';
import { manejar, usarItem, estilo } from './bots.js';
import { charla, nombreNpc } from './charla.js';
import { susurro, PISTAS_ACTIVAS } from '/comun/susurro.js';
import { VEHICULOS, POR_ID_VEHICULO, vehiculoBot } from './vehiculos.js';
import * as THREE from '/comun/vendor/three.module.min.js';
import { Bandada, PREMIO_PALOMA } from '/comun/palomas.js';
const miVehiculo = () => { try { const v = localStorage.getItem('picada.vehiculo'); return POR_ID_VEHICULO[v] ? v : 'clasico'; } catch { return 'clasico'; } };

const app = document.querySelector('#app');
const COLOR = '#ff6b2c';
const COLORES = ['#e0413a', '#2f80ed', '#27ae60', '#f2c94c', '#9b51e0', '#f2994a', '#56ccf2', '#c5f04a', '#ff4fa3', '#219653', '#bb6bd9', '#eb5757'];
const cuenta = await marco({ juego: 'La Carrera de Elidiprimio', color: COLOR, volver: '/picada/' });
let limpiar = [];
const pistaMenu = crearPista(PISTA_INICIAL);

function ir(ruta) {
  history.pushState(null, '', ruta);
  ruteo();
}
window.addEventListener('popstate', ruteo);
app.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-ir]');
  if (!a) return;
  e.preventDefault();
  ir(a.getAttribute('href'));
});
function ruteo() {
  limpiar.forEach((f) => f());
  limpiar = [];
  document.body.classList.remove('en-carrera');
  const m = location.pathname.match(/^\/picada\/sala\/([A-Za-z0-9-]{3,16})/);
  if (m) abrirSala(m[1].toUpperCase());
  else menu();
}

// Íconos de los ítems (dibujos propios, simples)
const ICONOS = {
  mate: '<svg viewBox="0 0 64 64"><path d="M18 22h28l-3 30a8 8 0 0 1-8 7h-6a8 8 0 0 1-8-7z" fill="#8a5a2b"/><path d="M18 22h28l-1 7H19z" fill="#6a4320"/><ellipse cx="32" cy="22" rx="14" ry="4" fill="#7bc96f"/><path d="M38 6l-4 18" stroke="#cfd3d6" stroke-width="3.5" stroke-linecap="round"/></svg>',
  fichas: '<svg viewBox="0 0 64 64"><g stroke="#141413" stroke-width="2"><ellipse cx="32" cy="46" rx="18" ry="7" fill="#e0413a"/><ellipse cx="32" cy="38" rx="18" ry="7" fill="#2f80ed"/><ellipse cx="32" cy="30" rx="18" ry="7" fill="#f2c94c"/></g><text x="32" y="34" text-anchor="middle" font-size="9" font-weight="800" fill="#141413">DOBRO</text></svg>',
  tiza: '<svg viewBox="0 0 64 64"><rect x="10" y="27" width="44" height="11" rx="5" fill="#f7f5ef" stroke="#c9c5b8" stroke-width="2" transform="rotate(-25 32 32)"/><path d="M8 52h18" stroke="#f7f5ef" stroke-width="3" stroke-dasharray="3 4"/></svg>',
  medialuna: '<svg viewBox="0 0 64 64"><path d="M10 40c4-16 18-26 32-24 8 1 13 6 12 10-8-5-18-3-25 4-6 6-8 13-6 18-7-1-12-4-13-8z" fill="#e0a54a" stroke="#a8702a" stroke-width="2"/><path d="M24 30l5 7M33 24l3 8M42 21l1 8" stroke="#a8702a" stroke-width="2"/></svg>',
  resumen: '<svg viewBox="0 0 64 64"><path d="M6 30L58 10 40 54 30 38z" fill="#f4f8ff" stroke="#7fa4d6" stroke-width="2"/><path d="M30 38L58 10M30 38l-2 14 8-9" fill="none" stroke="#7fa4d6" stroke-width="2"/></svg>',
  shofar: '<svg viewBox="0 0 64 64"><path d="M8 44c10 2 22-2 32-12 6-6 9-14 16-18 2 6-1 14-7 20-10 11-24 17-38 16z" fill="#d9b26a" stroke="#8b6a2e" stroke-width="2"/><path d="M50 12c4-2 8-1 8 2" stroke="#8b6a2e" stroke-width="2" fill="none"/></svg>',
  wooop: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#c5f04a" stroke="#141413" stroke-width="3"/><text x="32" y="40" text-anchor="middle" font-size="22" font-weight="900" fill="#141413" font-family="Barlow Condensed, sans-serif">W!</text></svg>',
};

// Cómo se ve cada persona: su personaje de /personaje, o uno con su color.
function lookJugador(id, color) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const r = () => ((h = (h * 1103515245 + 12345) >>> 0) % 1000) / 1000;
  const estilos = ['corto', 'corto', 'rulos', 'largo', 'poco'];
  const pelos = ['#1e1610', '#3b2a1e', '#6b4226', '#c49a5a', '#141414'];
  const pieles = ['#f0cfb4', '#e8c4a8', '#d9a982', '#b98463', '#8d5b3e'];
  return {
    piel: pieles[Math.floor(r() * pieles.length)],
    pelo: { estilo: estilos[Math.floor(r() * estilos.length)], color: pelos[Math.floor(r() * pelos.length)] },
    ojos: '#3a2a1c',
    cuerpo: 'normal',
    ropa: { remera: color, pantalon: '#2b2b33' },
  };
}

// ---------------------------------------------------------------- menú
function pistaDeFondo(canvas) {
  const esc3 = new Escena(canvas, { calidad: 'baja' });
  esc3.construirPista(pistaMenu);
  const pilotos = ['volcho', 'marti', 'dobro', 'julo', 'maica', 'glinsky', 'faur', 'ferchus'];
  pilotos.forEach((n, i) => {
    const p = pistaMenu.largada(i);
    esc3.kart(n, { color: COLORES[i], look: { ...POR_ID[n]?.look }, nombre: POR_ID[n]?.nombre || n, vehiculo: VEHICULOS[1 + (i % (VEHICULOS.length - 1))].id });
    esc3.moverKart(n, { x: p.x, y: p.y, z: p.z, h: p.rumbo, v: 0 }, 0);
    esc3.karts.get(n).piloto.listo?.then?.(() => pintar());
  });
  const pintar = () => {
    esc3.redimensionar();
    const a = pistaMenu.punto(12, 12), b = pistaMenu.punto(-24, -3);
    const V = esc3.camara.position.constructor; // THREE.Vector3
    esc3.mirar(new V(a.x, 5.5, a.z), new V(b.x, 1.2, b.z));
    esc3.render(0);
  };
  pintar();
  addEventListener('resize', pintar);
  return () => {
    removeEventListener('resize', pintar);
    esc3.destruir();
  };
}

function menu() {
  document.title = 'La Carrera de Elidiprimio · cadalado';
  app.innerHTML = `
  <div class="menu">
    <div class="menu-hero"><div><span class="etq">Karts 3D · hasta 12 · con los personajes del club</span><h1>La Carrera de <em>Elidiprimio.</em></h1>
      <p>Elidiprimio organizó una carrera y te invitó (no sabe a quién más invitó). Elegí con qué correr, derrapá para cargar el mini-turbo y agarrá las <b>cajas del club</b> para tirar tizas, medialunas, resúmenes y el WOOOP. Los NPC corren, pelean y hablan todo el tiempo. WOOOP.</p>
      <p><a href="/picada/como-jugar/" style="color:#c5f04a;font-weight:700;text-decoration:underline;pointer-events:auto">Cómo se juega: guía de la carrera</a></p></div></div>
    <section class="panel">
      <h2>Armar una carrera</h2>
      <form data-crear style="display:grid;gap:12px">
        ${cuenta ? '' : `<label><span class="etq">Tu nombre</span><input class="entrada" name="nombre" maxlength="20" required value="${esc(nombreGuardado())}" placeholder="¿Cómo te llaman?"></label>`}
        <label><span class="etq">Bots (son los personajes de cadalado, hasta 11)</span><button class="btn btn-borde" data-agregar-bots style="width:100%"></button></label>
        <label><span class="etq">Vueltas</span><select class="entrada" name="vueltas"><option value="1">1 vuelta</option><option value="2">2 vueltas</option><option value="3" selected>3 vueltas</option><option value="5">5 vueltas</option></select></label>
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="publica" checked style="accent-color:${COLOR};width:18px;height:18px"> Pública (cualquiera puede entrar)</label>
        <button class="btn btn-lima btn-grande">Crear carrera</button>
      </form>
    </section>
    <section class="panel">
      <h2>Entrar a una carrera</h2>
      <form class="fila-form" data-unirse><input class="entrada" maxlength="16" placeholder="Código, ej: K7QX2" autocapitalize="characters" required><button class="btn">Entrar</button></form>
      <h2 style="margin-top:22px">Carreras abiertas</h2>
      <div class="salas" data-salas><div class="vacio">Buscando…</div></div>
    </section>
  </div>`;
  const botsMenu = botonAgregarBots(app.querySelector('[data-agregar-bots]'), { max: 11, azar: 7, color: COLOR });
  app.querySelector('[data-crear]').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!cuenta) guardarNombre(f.get('nombre'));
    try {
      const { code } = await api('/api/picada/crear', { pid: pid(), nombre: f.get('nombre'), opciones: { bots: botsMenu.bots, npcs: botsMenu.npcs, vueltas: Number(f.get('vueltas')), publica: f.get('publica') === 'on' } });
      ir(`/picada/sala/${code}`);
    } catch (err) {
      toast(err.message, true);
    }
  };
  app.querySelector('[data-unirse]').onsubmit = (e) => {
    e.preventDefault();
    const c = e.target.querySelector('input').value.trim().toUpperCase().replace(/.*\//, '');
    if (c) ir(`/picada/sala/${c}`);
  };
  const cargar = async () => {
    try {
      const { salas } = await api('/api/picada/lobby');
      const el = app.querySelector('[data-salas]');
      if (!el) return;
      el.innerHTML = salas.length
        ? salas.map((s) => `<a class="sala-fila" href="/picada/sala/${s.code}" data-ir><span class="avatar" style="--av:${COLOR}">${s.jugadores}</span>
          <span class="q"><b>${esc(s.titulo)}</b><small>${s.fase === 'lobby' ? 'En la grilla, esperando' : s.fase === 'podio' ? 'En el podio' : 'Corriendo ahora'} · ${s.bots} bots</small></span>
          <span class="btn btn-chico btn-lima">Entrar</span></a>`).join('')
        : '<div class="vacio">No hay carreras abiertas. ¡Armá una!</div>';
    } catch {}
  };
  limpiar.push(fondoMenu(app.querySelector('.menu'), { dibujar: pistaDeFondo }));
  cargar();
  const t = setInterval(cargar, 5000);
  limpiar.push(() => clearInterval(t));
}

// ---------------------------------------------------------------- red: estado de un kart en texto corto
// x,y,z,rumbo,velocidad,marcas,cruces,s,giro
function codificar(k) {
  const m = (k.derrape === 1 ? 1 : k.derrape === -1 ? 2 : 0) | (k.nivel << 2) | ((k.turbo > 0) << 4) | ((k.trompo > 0) << 5) | (k.aire << 6) | ((k.wooop > 0) << 7) | ((k.llego ? 1 : 0) << 8) | ((k.salto > 0) << 9) | ((k.planea ? 1 : 0) << 10);
  return `${k.x.toFixed(2)},${k.y.toFixed(2)},${k.z.toFixed(2)},${k.h.toFixed(3)},${k.v.toFixed(1)},${m},${k.cruces},${k.s.toFixed(1)},${(k.giro || 0).toFixed(2)}`;
}
function decodificar(t) {
  const p = t.split(',').map(Number);
  if (p.length < 9 || p.some((n) => !Number.isFinite(n))) return null;
  const m = p[5];
  return { x: p[0], y: p[1], z: p[2], h: p[3], v: p[4], derrape: m & 1 ? 1 : m & 2 ? -1 : 0, nivel: (m >> 2) & 3, turbo: m & 16 ? 1 : 0, trompo: m & 32 ? 1 : 0, aire: !!(m & 64), wooop: m & 128 ? 1 : 0, llego: !!(m & 256), salto: m & 512 ? 0.1 : 0, planea: !!(m & 1024), cruces: p[6], s: p[7], giro: p[8] };
}

// ---------------------------------------------------------------- sala y carrera
function abrirSala(code) {
  document.title = `La Carrera de Elidiprimio ${code} · cadalado`;
  document.body.classList.add('en-carrera');
  const tactil = matchMedia('(pointer: coarse)').matches;
  app.innerHTML = `
  <div class="juego">
    <canvas data-lienzo></canvas>
    <div class="capa hud-arriba">
      <div class="hud-chip"><span class="etq" style="color:#fff">Sala</span><b>${esc(code)}</b><button class="btn btn-chico" data-copiar>Invitar</button></div>
      <div class="hud-centro hidden" data-hud><div class="puesto" data-puesto>—</div><div class="pk-vuelta" data-vuelta></div><div class="cronometro" data-crono>0:00.00</div></div>
      <div class="hud-chip" data-red title="Conexión con los demás">● <span>—</span></div>
    </div>
    <canvas class="capa pk-mapa hidden" data-mapa width="200" height="200"></canvas>
    <div class="capa pk-item hidden" data-item><div class="pk-item-caja" data-item-icono></div><div><b data-item-nombre></b><small data-item-ayuda></small></div><kbd>E</kbd></div>
    <div class="capa pk-velo hidden" data-velo><b>0</b><small>km/h</small><i data-carga></i></div>
    <div class="capa panel-flota hidden" data-lobby></div>
    <div class="capa cuenta" data-cuenta></div>
    <div class="capa aviso" data-aviso></div>
    <div class="capa pk-banda hidden" data-banda></div>
    <div class="capa pk-llegada hidden" data-llegada></div>
    <div class="capa panel-flota podio-flota hidden" data-podio></div>
    <div class="capa chat-mini"><div class="log" data-log aria-live="polite"></div><form data-chat><input class="entrada" maxlength="200" placeholder="Escribí y pulsá Enter · Esc cierra" autocomplete="off"></form><button type="button" class="chat-ayuda" data-chat-abrir>T para hablar</button></div>
    <div class="capa tactil ${tactil ? '' : 'hidden'}" data-tactil>
      <div class="pk-t-izq"><button data-t="izq" aria-label="Izquierda">&#9664;</button><button data-t="der" aria-label="Derecha">&#9654;</button></div>
      <div class="pk-t-der"><button data-t="item" class="chico">ÍTEM</button><button data-t="derrape" class="chico">DERRAPE</button><button data-t="freno" class="chico">FRENO</button><button data-t="acel">ACELERAR</button></div>
    </div>
  </div>`;
  const $ = (s) => app.querySelector(s);
  const escena = new Escena($('[data-lienzo]'));
  let pista = crearPista(PISTA_INICIAL);
  escena.construirPista(pista);
  queueMicrotask(() => armarPalomas());
  // cambia de pista (el anfitrión la elige en la grilla): se rearma la escena y el minimapa
  function usarPista(id) {
    if (!PISTAS[id] || pista.id === id) return false;
    pista = crearPista(id);
    escena.construirPista(pista);
    armarMapa();
    armarPalomas();
    return true;
  }
  // palomas: pocas, picoteando sobre la pista; si las atropellás te dan fichas
  let bandada = null;
  function armarPalomas() {
    bandada?.destruir();
    const hasta = pista.L;
    bandada = new Bandada(THREE, escena.scene, {
      escala: 2,
      altoVuelo: 3,
      lugar: (i, k) => {
        let h = (k * 2654435761 + i * 40503) >>> 0;
        h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
        const s = 40 + ((h % 10000) / 10000) * (hasta - 60);
        const q = pista.punto(s);
        const p = pista.punto(s, ((((h >>> 8) % 1000) / 1000) * 2 - 1) * q.w * 0.75);
        return { x: p.x, y: p.y, z: p.z };
      },
    });
    if (est?.palomas) bandada.sincronizar(est.palomas, sala.ahora(), sala.ahora() / 1000);
  }
  let llegadaT = 0; // cuándo crucé la meta (para la cámara que gira)
  window.__reiniciar = { puede: () => !!est && est.host === est.yo && est.fase !== 'lobby', hacer: () => sala.enviar({ t: 'reiniciar' }) };
  limpiar.push(() => { delete window.__reiniciar; });

  let est = null;
  let fase = null;
  let clave = 'lobby';
  let kart = crearKart(pista, 0);
  let ubicadoEnLobby = false;
  // en la grilla del lobby: primero las personas (en el orden en que entraron), después los bots
  const lugarLobby = () => Math.max(0, (est?.jugadores || []).filter((j) => j.online || j.id === est?.yo).findIndex((j) => j.id === est?.yo));
  const humanosLobby = () => (est?.jugadores || []).filter((j) => j.online).length;
  let miItem = null, usos = 0, ruleta = 0, esperaItem = 0;
  let enviadoMeta = false;
  let largadaTurbo = 0; // apretar acelerar justo antes del ¡YA! da un turbito
  let bots = []; // solo los maneja el coordinador: { i, id, npc, k, est, item, usos, espera, habla, llego }
  const remotos = new Map(); // id -> { obj, meta, visto }
  const cosas = new Map(); // proyectiles y medialunas en pista
  const vistos = new Set();
  let nTiro = 0;
  let ultimaVoz = 0;
  const yo = () => est?.yo;
  const soyCoord = () => est && est.coordinador === est.yo;
  const nombreDe = (id) => (id?.startsWith('bot') ? nombreBot(Number(id.slice(3))) : est?.jugadores.find((j) => j.id === id)?.nombre || '');
  const nombreBot = (i) => {
    const id = est?.botNpc?.[i];
    const rep = (est?.botNpc || []).slice(0, i).filter((x) => x === id).length;
    return nombreNpc(id) + (rep ? ` ${rep + 1}` : '');
  };
  const lugarEnGrilla = (id) => Math.max(0, est?.grilla?.indexOf(id) ?? 0);
  const colorDe = (id) => COLORES[(est?.grilla?.indexOf(id) ?? -1) >= 0 ? est.grilla.indexOf(id) % COLORES.length : Math.abs([...String(id)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % COLORES.length];
  const lookDe = (id) => {
    if (id.startsWith('bot')) return { ...POR_ID[est.botNpc[Number(id.slice(3))]]?.look };
    const l = est?.jugadores.find((j) => j.id === id)?.look;
    return l ? lookParaDibujo(l) : lookJugador(id, colorDe(id));
  };
  // con qué corre cada uno: yo lo elijo en la grilla; los bots, según quién es
  const vehiculoDe = (id) => {
    if (id === yo()) return miVehiculo();
    if (id?.startsWith('bot')) { const npc = est?.botNpc?.[Number(id.slice(3))] || ''; return vehiculoBot(Number(id.slice(3)), [...npc].reduce((n, c) => n + c.charCodeAt(0), 0)); }
    return est?.vehiculos?.[id] || 'clasico';
  };
  let vehiculoAvisado = null;
  const algunJugador = () => {
    const js = est?.jugadores.filter((j) => j.online) || [];
    return js.length ? js[Math.floor(Math.random() * js.length)].nombre : 'alguien';
  };
  const corriendo = () => fase === 'carrera' || fase === 'cuenta';

  // ---------------------------------------------------------------- sala
  const red = { actual: null };
  const sala = new Sala('/api/picada', code, {
    intervalo: (e) => (e?.fase === 'carrera' ? 1500 : e?.fase === 'cuenta' ? 500 : 1000),
    onEstado: (e) => {
      est = e;
      red.actual ??= new Red({ sala, code, miId: e.yo, alRecibir: recibir, alMensaje: mensaje, ruta: '/api/picada', accionPlanB: 'mensaje' });
      red.actual.sincronizar(e.jugadores.filter((j) => j.online && j.id !== e.yo).map((j) => j.id));
      if (!ubicadoEnLobby && e.fase === 'lobby') {
        ubicadoEnLobby = true;
        kart = crearKart(pista, lugarLobby());
      }
      if (e.fase !== fase || (corriendo() && `${e.carreras}` !== clave)) cambioDeFase(e.fase);
      if (e.palomas) bandada?.sincronizar(e.palomas, sala.ahora(), sala.ahora() / 1000);
      pintarPaneles();
    },
    onEvento: (ev) => {
      if (ev.k === 'senal') return red.actual?.senal(ev.de, ev.data);
      if (ev.k === 'msg') return mensaje(ev.de, ev.datos);
      if (ev.k !== 'chat') return;
      if (ev.sistema) logChat(null, ev.texto);
      else {
        logChat(ev.nombre, ev.texto);
        escena.decir(ev.de, ev.texto, 5);
      }
    },
    onError: (m) => toast(m, true),
    onNoExiste: () => {
      toast('Esa carrera no existe.', true);
      ir('/picada/');
    },
  });
  recordar('picada', `/picada/sala/${code}`, `Carrera de Elidiprimio ${code}`);
  let raf = 0;
  limpiar.push(() => {
    sala.cerrar();
    red.actual?.cerrar();
    cancelAnimationFrame(raf);
    motor.parar();
    escena.destruir();
  });

  function logChat(nombre, texto, bot = false) {
    const log = $('[data-log]');
    const d = document.createElement('div');
    if (!nombre) {
      d.className = 'sis';
      d.textContent = texto;
    } else {
      if (bot) d.className = 'bot';
      d.innerHTML = `<b>${esc(nombre)}:</b> ${esc(texto)}`;
    }
    log.append(d);
    while (log.children.length > 30) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  // posiciones que llegan de los demás (y, del coordinador, las de los bots)
  function recibir(id, s) {
    const [mio, ...resto] = String(s).split('|');
    guardarRemoto(id, mio);
    if (id === est?.coordinador && !soyCoord() && resto[0]) {
      for (const parte of resto[0].split(';')) {
        const i = parte.indexOf('=');
        if (i > 0) guardarRemoto(parte.slice(0, i), parte.slice(i + 1));
      }
    }
  }
  function guardarRemoto(id, texto) {
    const e = decodificar(texto);
    if (!e) return;
    let r = remotos.get(id);
    if (!r) remotos.set(id, (r = { obj: { ...e }, meta: e }));
    r.meta = e;
    r.visto = performance.now();
  }

  // mensajes sueltos: tiros, golpes, cajas, lo que dicen los bots
  function aTodos(m) {
    const ids = (est?.jugadores || []).filter((j) => j.online && j.id !== yo()).map((j) => j.id);
    const n = Math.random();
    for (const id of ids) red.actual?.a(id, { ...m, n });
  }
  function mensaje(de, m) {
    if (!m || typeof m !== 'object') return;
    const k = `${de}:${m.n}`;
    if (vistos.has(k)) return;
    vistos.add(k);
    if (vistos.size > 2000) vistos.clear();
    if (m.k === 'tiro' && m.p && ITEMS[m.p.tipo]) {
      cosas.set(m.p.id, { ...m.p });
      escena.ponerCosa(m.p);
    } else if (m.k === 'pega') {
      const p = cosas.get(m.p);
      cosas.delete(m.p);
      escena.quitarCosa(m.p);
      const r = remotos.get(m.a);
      if (r) escena.onda(r.obj.x, r.obj.y, r.obj.z, '#ffffff', 4);
      // a mí: el WOOOP de otro me llevó puesto
      if (m.a === yo() && m.tipo === 'wooop' && golpear(kart, 1)) {
        sonar('pina');
        aviso(`¡${nombreDe(de)} te llevó puesto con el WOOOP!`, true);
      }
      if (m.a?.startsWith('bot') && soyCoord() && m.tipo === 'wooop') {
        const b = bots.find((x) => x.id === m.a);
        if (b && golpear(b.k, 1)) hablar(b, 'golpe', nombreDe(de));
      }
      if (p && m.a === yo()) aviso(`${ITEMS[p.tipo]?.nombre}: ¡te dio ${nombreDe(p.dueno)}!`, true);
    } else if (m.k === 'shofar') {
      escena.onda(m.x, m.y, m.z, '#d9b26a', RADIO_SHOFAR);
      sonar('aviso');
      aturdirCerca(m.x, m.z, de);
    } else if (m.k === 'caja') {
      escena.cajaTomada(m.c, performance.now() + 2600);
    } else if (m.k === 'ficha') {
      escena.fichaTomada(m.c, performance.now() + 9000);
    } else if (m.k === 'dice' && m.a && m.texto) {
      escena.decir(m.a, String(m.texto).slice(0, 140), 4.5);
      logChat(nombreDe(m.a), String(m.texto).slice(0, 140), true);
    }
  }
  // el shofar aturde a los karts que yo manejo y están cerca
  function aturdirCerca(x, z, de) {
    if (de !== yo() && Math.hypot(kart.x - x, kart.z - z) < RADIO_SHOFAR && efecto('shofar', kart)) aviso(`¡El shofar de ${nombreDe(de)} te aturdió!`, true);
    if (soyCoord()) for (const b of bots) if (b.id !== de && Math.hypot(b.k.x - x, b.k.z - z) < RADIO_SHOFAR && efecto('shofar', b.k)) hablar(b, 'golpe', nombreDe(de));
  }

  // ---------------------------------------------------------------- charla de los bots (la decide el coordinador)
  function hablar(b, situacion, jugador = algunJugador(), item = null, forzar = false) {
    const ahora = performance.now();
    if (!forzar && (ahora - (b.habla || 0) < 7000 || ahora - ultimaVoz < 1300)) return;
    const texto = charla(b.npc, situacion, jugador, item);
    if (!texto) return;
    b.habla = ahora;
    ultimaVoz = ahora;
    escena.decir(b.id, texto, 4.5);
    logChat(nombreDe(b.id), texto, true);
    aTodos({ k: 'dice', a: b.id, texto });
  }

  // ---------------------------------------------------------------- fases
  function karts() {
    // todos los karts que se ven: el mío, los de los demás y los bots
    const lista = [];
    if (yo()) lista.push({ id: yo(), k: kart, mio: true });
    for (const [id, r] of remotos) if (id !== yo() && (corriendo() || fase === 'podio' ? true : !id.startsWith('bot'))) lista.push({ id, k: r.obj, remoto: true });
    if (soyCoord()) for (const b of bots) lista.push({ id: b.id, k: b.k, bot: b });
    return lista;
  }
  function prepararCarrera() {
    clave = `${est.carreras}`;
    usarPista(est.pista);
    escena.quitarPodio();
    llegadaT = 0;
    remotos.clear();
    for (const id of cosas.keys()) escena.quitarCosa(id);
    cosas.clear();
    escena.quitarKartsSi((id) => id !== yo());
    kart = crearKart(pista, lugarEnGrilla(yo()));
    kart.cruces = 0;
    miItem = null;
    usos = 0;
    ruleta = 0;
    enviadoMeta = false;
    largadaTurbo = 0;
    // los bots: los arma todo el mundo (para dibujarlos en la grilla); solo el coordinador los maneja
    bots = Array.from({ length: est.botsCorren }, (_, i) => {
      const id = 'bot' + i;
      const npc = est.botNpc[i];
      const k = crearKart(pista, lugarEnGrilla(id));
      k.potencia = 1;
      return { i, id, npc, k, est: estilo(npc, i), item: null, usos: 0, espera: 0, habla: 0, llego: false, puesto: 0 };
    });
    for (const b of bots) remotos.set(b.id, { obj: { ...b.k }, meta: { ...b.k }, visto: performance.now() });
    // los demás arrancan en su lugar de la grilla hasta que llegue su posición
    for (const id of est.participantes) if (id !== yo()) {
      const p = pista.largada(lugarEnGrilla(id));
      const e = { x: p.x, y: p.y, z: p.z, h: p.rumbo, v: 0, cruces: 0, s: p.s };
      remotos.set(id, { obj: { ...e }, meta: e, visto: performance.now() });
    }
    if (soyCoord()) for (const b of bots) remotos.delete(b.id);
    setTimeout(() => {
      if (!soyCoord() || fase !== 'cuenta') return;
      const charlatanes = [...bots].sort(() => Math.random() - 0.5).slice(0, 3);
      charlatanes.forEach((b, j) => setTimeout(() => hablar(b, 'largada', algunJugador(), null, true), j * 1400));
    }, 600);
  }
  function cambioDeFase(nueva) {
    const antes = fase;
    fase = nueva;
    if ((nueva === 'cuenta' || nueva === 'carrera') && clave !== `${est.carreras}`) prepararCarrera();
    if (nueva === 'lobby' && antes && antes !== 'lobby') {
      clave = 'lobby';
      remotos.clear();
      bots = [];
      escena.quitarKartsSi((id) => id !== yo());
      for (const id of cosas.keys()) escena.quitarCosa(id);
      cosas.clear();
      kart = crearKart(pista, lugarLobby());
      miItem = null;
    }
    if (nueva !== 'carrera') cerrarLlegada();
    if (nueva !== 'podio') escena.quitarPodio();
    if (nueva === 'podio') {
      const res = est.resultados || [];
      escena.armarPodio(res.slice(0, 3).map((x) => ({ nombre: x.nombre, look: lookDe(x.id) })));
      const mio = res.find((x) => x.id === yo());
      if (mio) sonar(mio.puesto === 1 ? 'gana' : mio.puesto <= 3 ? 'jackpot' : 'pierde');
      // el que sale último en el estadio recibe un mensaje raro en las pantallas
      if (PISTAS_ACTIVAS && mio && est.pista === 'estadio' && res.length >= 3 && mio.puesto === res.length) {
        pantallaRara = performance.now() + 14000;
        setTimeout(() => susurro(2), 2600);
      }
      if (soyCoord()) {
        const g = res[0];
        const bg = bots.find((b) => b.id === g?.id);
        if (bg) hablar(bg, 'gana', algunJugador(), null, true);
        const ult = bots.find((b) => b.id === res[res.length - 1]?.id);
        if (ult) setTimeout(() => hablar(ult, 'pierde', algunJugador(), null, true), 1600);
      }
    }
    $('[data-hud]').classList.toggle('hidden', !corriendo());
    $('[data-mapa]').classList.toggle('hidden', !(corriendo() || nueva === 'lobby'));
    $('[data-velo]').classList.toggle('hidden', nueva === 'podio');
    if (nueva === 'podio') { miItem = null; ruleta = 0; pintarItem(); }
  }

  // ---------------------------------------------------------------- paneles
  function pintarPaneles() {
    if (!est) return;
    const host = est.jugadores.find((j) => j.id === est.host);
    const soyHost = est.host === est.yo;
    const lobby = $('[data-lobby]');
    lobby.classList.toggle('hidden', fase !== 'lobby');
    if (fase === 'lobby') {
      const firma = JSON.stringify([est.jugadores, est.bots, est.botNpc, est.vueltas, est.pista, soyHost, miVehiculo()]);
      if (lobby.dataset.firma !== firma) {
        lobby.dataset.firma = firma;
        const pistaSala = PISTAS[est.pista] || PISTAS[PISTA_INICIAL];
        lobby.innerHTML = `<span class="etq">${esc(pistaSala.nombre)}</span><h2>La Carrera de Elidiprimio</h2>
          <p>Mientras esperan, manejá por la pista para calentar motores.</p>
          <div class="lista-j">${est.jugadores.filter((j) => j.online).map((j) => `<div class="${j.banner ? 'con-banner' : ''}" style="${estiloBanner(j)}border-left:5px solid ${colorDe(j.id)}"><span class="jb-av">${avatarJugador(j, j.id, colorDe(j.id))}</span>${esc(j.nombre)}${j.id === est.host ? '<small>arma la carrera</small>' : j.id === est.yo ? '<small>vos</small>' : ''}</div>`).join('')}</div>
          <span class="etq">Tu vehículo</span><div class="pk-vehiculos">${VEHICULOS.map((v) => `<button class="pk-veh ${miVehiculo() === v.id ? 'on' : ''}" data-veh="${v.id}" title="${esc(v.nombre)}"><img src="/picada/img/vehiculos/${v.id}.webp" alt="" loading="lazy"><small>${esc(v.nombre)}</small></button>`).join('')}</div>
          ${soyHost ? `
          <span class="etq">Bots</span><button class="btn btn-borde" data-npcs style="width:100%;margin:6px 0 12px">${textoBots(est.bots)}</button>
          <span class="etq">Pista</span><div class="pk-pistas">${Object.entries(PISTAS).map(([id, p]) => `<button class="pk-pista ${est.pista === id ? 'on' : ''}" data-pista="${id}"><b>${esc(p.nombre)}</b><small>${p.pesada ? 'Pesada · PC del labo' : 'Liviana · notebook'}</small></button>`).join('')}</div>
          <span class="etq">Vueltas</span><div class="pk-vueltas">${[1, 2, 3, 5].map((n) => `<button class="btn btn-chico ${est.vueltas === n ? 'btn-lima' : 'btn-borde'}" data-vueltas="${n}">${n}</button>`).join('')}</div>
          <button class="btn btn-lima btn-grande" data-largar style="width:100%;margin-top:14px">Largar la carrera</button>`
            : `<p style="margin-top:10px">${esc(pistaSala.nombre)} · ${est.bots} bots · ${est.vueltas} ${est.vueltas === 1 ? 'vuelta' : 'vueltas'}. Esperando que <b>${esc(host?.nombre || 'el anfitrión')}</b> largue.</p>`}
          <div class="teclas"><kbd>↑ W</kbd><span>Acelerar</span><kbd>↓ S</kbd><span>Frenar / atrás</span><kbd>← → A D</kbd><span>Doblar</span><kbd>Espacio</kbd><span>Derrapar: mantené y soltá para el mini-turbo</span><kbd>E</kbd><span>Usar el ítem</span><kbd>C</kbd><span>Mirar para atrás</span><kbd>T</kbd><span>Chat</span></div>
          <label class="pk-calidad"><span class="etq">Gráficos</span><select class="entrada" data-calidad><option value="auto">Automático (recomendado)</option><option value="baja">Notebook (más fluido)</option><option value="alta">PC potente (más lindo)</option></select></label>`;
        lobby.querySelector('[data-calidad]').value = calidadGuardada();
        lobby.querySelector('[data-calidad]').onchange = (e) => {
          try { localStorage.setItem('picada.calidad', e.target.value); } catch {}
          toast('Listo. Se aplica al volver a entrar a la sala.');
        };
        lobby.querySelector('[data-largar]')?.addEventListener('click', () => sala.enviar({ t: 'empezar' }));
        lobby.querySelectorAll('[data-veh]').forEach((b) => (b.onclick = () => {
          try { localStorage.setItem('picada.vehiculo', b.dataset.veh); } catch {}
          sala.enviar({ t: 'vehiculo', id: b.dataset.veh }); vehiculoAvisado = b.dataset.veh;
          lobby.dataset.firma = ''; pintarPaneles();
        }));
        lobby.querySelectorAll('[data-pista]').forEach((b) => (b.onclick = () => sala.enviar({ t: 'pista', id: b.dataset.pista })));
        lobby.querySelectorAll('[data-vueltas]').forEach((b) => (b.onclick = () => sala.enviar({ t: 'vueltas', n: Number(b.dataset.vueltas) })));
        lobby.querySelector('[data-npcs]')?.addEventListener('click', () => abrirAgregarBots({ ...botsDeSala(est, 11), color: COLOR, alGuardar: ({ ids, azar }) => sala.enviar({ t: 'npcs', ids, azar }) }));
      }
    }
    const podio = $('[data-podio]');
    podio.classList.toggle('hidden', fase !== 'podio');
    if (fase === 'podio') {
      const res = est.resultados || [];
      const firma = JSON.stringify(res) + soyHost;
      if (podio.dataset.firma !== firma) {
        podio.dataset.firma = firma;
        const top = [res[1], res[0], res[2]];
        podio.innerHTML = `<span class="etq">La Carrera de Elidiprimio · ${esc(pista.nombre)}</span><h2>${res[0] ? `¡Ganó ${esc(res[0].nombre)}!` : 'Terminó la carrera'}</h2>
          <div class="podio-top">${top.map((x, j) => (x ? `<div class="p${[2, 1, 3][j]}"><span class="etq">${[2, 1, 3][j]}º</span><b>${esc(x.nombre)}</b><small class="mono">${x.tiempo != null ? tiempoTxt(x.tiempo) : '—'}</small></div>` : '<div></div>')).join('')}</div>
          <div class="tabla-res">${res.map((x) => `<div class="${x.id === est.yo ? 'yo' : ''}"><b>${x.puesto}º</b><span>${esc(x.nombre)}${x.bot ? ' <small>(bot)</small>' : ''}</span><span class="mono">${x.tiempo != null ? tiempoTxt(x.tiempo) : 'no llegó'}</span></div>`).join('')}</div>
          ${soyHost ? '<button class="btn btn-lima btn-grande" data-otra style="width:100%;margin-top:14px">Otra carrera</button>' : '<p style="margin-top:12px">En un ratito vuelven todos a la grilla.</p>'}`;
        podio.querySelector('[data-otra]')?.addEventListener('click', () => sala.enviar({ t: 'empezar' }));
      }
    }
  }
  const tiempoTxt = (ms) => {
    const s = Math.max(0, ms) / 1000;
    return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
  };

  // ---------------------------------------------------------------- pantalla de llegada
  // Al cruzar la meta: arriba de todo, el puesto gigante y la tabla de la carrera, que se va completando en vivo
  // a medida que llegan los demás. Cuando termina la carrera para todos, se pasa al podio.
  let llegada = null, llegadaT2 = 0;
  function abrirLlegada(puesto) {
    const el = $('[data-llegada]');
    const total = ordenCarrera().length;
    const medalla = ['oro', 'plata', 'bronce'][puesto - 1] || 'resto';
    const frase = puesto === 1 ? '¡Ganaste la carrera!' : puesto <= 3 ? '¡Al podio!' : puesto === total && total > 3 ? 'Último. WOOOP.' : `Llegaste ${puesto}º de ${total}`;
    llegada = { puesto, firma: '', primera: true };
    const papelitos = puesto <= 3 ? Array.from({ length: 36 }, (_, i) => `<i style="--x:${(i * 37) % 100};--d:${(i * 0.13) % 2.4}s;--r:${(i * 47) % 360}deg;--c:${['#c8f449', '#f2c94c', '#ff4fa3', '#3fd0ff', '#fff'][i % 5]}"></i>`).join('') : '';
    el.innerHTML = `<div class="pll-fondo"></div><div class="pll-bandera"></div><div class="pll-papelitos">${papelitos}</div>
      <div class="pll-cartel"><span class="pll-meta">¡Llegaste!</span><div class="pll-puesto ${medalla}">${puesto}</div><b class="pll-frase">${esc(frase)}</b><span class="pll-crono mono">${tiempoTxt(kart.tiempo)}</span></div>
      <div class="pll-tabla"><div class="pll-cab"><span class="etq">Resultado · ${esc(pista.nombre)}</span><small data-pll-faltan></small></div><ol data-pll-filas></ol><button type="button" class="btn btn-borde btn-chico" data-pll-ver>Mirar la carrera</button></div>`;
    el.querySelector('[data-pll-ver]').onclick = () => cerrarLlegada();
    el.classList.remove('hidden');
    $('.juego').classList.add('llegue');
    pintarLlegada();
  }
  function cerrarLlegada() {
    if (!llegada) return;
    llegada = null;
    const el = $('[data-llegada]');
    el.classList.add('hidden');
    el.innerHTML = '';
    $('.juego').classList.remove('llegue');
  }
  function pintarLlegada() {
    if (!llegada) return;
    const lleg = est?.llegadas || {};
    const filas = ordenCarrera().map((x, i) => {
      const mio = x.id === yo(), llego = !!x.k.llego || lleg[x.id] != null;
      return { id: x.id, puesto: i + 1, mio, llego, tiempo: lleg[x.id] ?? (mio ? kart.tiempo : null), nombre: nombreDe(x.id) || 'Alguien' };
    });
    const firma = JSON.stringify(filas.map((f) => [f.id, f.llego, f.tiempo]));
    if (firma === llegada.firma) return;
    llegada.firma = firma;
    const entra = llegada.primera;
    llegada.primera = false;
    const av = (id) => {
      if (id.startsWith('bot')) return avatarSvg(lookDe(id));
      const j = est?.jugadores.find((x) => x.id === id);
      return j ? avatarJugador(j, id, colorDe(id)) : avatarSvg(lookDe(id));
    };
    $('[data-pll-filas]').innerHTML = filas.map((f, i) => `<li class="${f.mio ? 'yo' : ''} ${f.llego ? '' : 'corre'} ${entra ? 'entra' : ''}" style="--i:${i};--c:${colorDe(f.id)}">
      <span class="pll-n">${f.puesto}</span><span class="pll-av">${av(f.id)}</span><span class="pll-nom">${esc(f.nombre)}${f.mio ? ' <small>vos</small>' : ''}</span>
      <span class="pll-t mono">${f.llego ? (f.tiempo != null ? tiempoTxt(f.tiempo) : 'llegó') : 'en carrera'}</span></li>`).join('');
    const faltan = filas.filter((f) => !f.llego).length;
    $('[data-pll-faltan]').textContent = faltan ? `Faltan ${faltan} · después, el podio` : 'Llegaron todos · ya viene el podio';
  }

  function aviso(texto, malo = false) {
    const el = $('[data-aviso]');
    el.innerHTML = `<span class="${malo ? 'malo' : ''}">${esc(texto)}</span>`;
    clearTimeout(aviso.t);
    aviso.t = setTimeout(() => (el.innerHTML = ''), 2200);
  }
  function banda(texto) {
    const el = $('[data-banda]');
    el.textContent = texto;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(banda.t);
    banda.t = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  // ---------------------------------------------------------------- teclado y táctil
  const teclas = new Set();
  let derrapeT = false, itemT = false, mirarAtras = false;
  const enChat = () => document.activeElement?.closest?.('[data-chat]');
  const abajo = (e) => {
    if (enChat()) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      app.querySelector('[data-chat]').classList.add('abierto');
      app.querySelector('[data-chat] input').focus();
      return;
    }
    teclas.add(e.key.toLowerCase());
    if ((e.key === 'e' || e.key === 'E' || e.key === 'Control') && !e.repeat) usarMiItem();
    motor.encender();
  };
  const arriba = (e) => teclas.delete(e.key.toLowerCase());
  addEventListener('keydown', abajo);
  addEventListener('keyup', arriba);
  addEventListener('blur', () => teclas.clear());
  limpiar.push(() => {
    removeEventListener('keydown', abajo);
    removeEventListener('keyup', arriba);
  });
  const toques = new Map();
  $('[data-tactil]').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    e.preventDefault();
    toques.set(e.pointerId, b.dataset.t);
    if (b.dataset.t === 'item') usarMiItem();
    motor.encender();
  });
  const soltar = (e) => toques.delete(e.pointerId);
  $('[data-tactil]').addEventListener('pointerup', soltar);
  $('[data-tactil]').addEventListener('pointercancel', soltar);
  const tocando = (q) => [...toques.values()].includes(q);
  function entradas() {
    const t = (...ks) => ks.some((k) => teclas.has(k));
    const izq = t('arrowleft', 'a') || tocando('izq');
    const der = t('arrowright', 'd') || tocando('der');
    mirarAtras = t('c');
    return {
      acel: t('arrowup', 'w') || tocando('acel'),
      freno: t('arrowdown', 's') || tocando('freno'),
      giro: (der ? 1 : 0) - (izq ? 1 : 0),
      derrape: t(' ', 'shift') || tocando('derrape'),
    };
  }
  // chat
  const formChat = $('[data-chat]');
  formChat.onsubmit = (e) => {
    e.preventDefault();
    const inp = formChat.querySelector('input');
    const texto = inp.value.trim();
    if (texto) sala.enviar({ t: 'chat', texto });
    inp.value = '';
    inp.blur();
    formChat.classList.remove('abierto');
  };
  formChat.querySelector('input').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.target.blur();
      formChat.classList.remove('abierto');
    }
  });
  $('[data-chat-abrir]').onclick = () => {
    formChat.classList.add('abierto');
    formChat.querySelector('input').focus();
  };
  $('[data-copiar]').onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      toast('Enlace copiado: pasáselo a tus amigos.');
    } catch {
      toast(location.href);
    }
  };

  // ---------------------------------------------------------------- ítems
  function puestoDe(id, lista = ordenCarrera()) {
    return lista.findIndex((x) => x.id === id) + 1;
  }
  function ordenCarrera() {
    const L = pista.L;
    const llegadas = est?.llegadas || {};
    return karts()
      .map((x) => ({ id: x.id, k: x.k, a: x.k.llego || llegadas[x.id] != null ? 1e9 - (llegadas[x.id] ?? 0) : avance(x.k, L) }))
      .sort((a, b) => b.a - a.a);
  }
  function usarMiItem() {
    if (!miItem || ruleta > 0 || kart.trompo > 0 || !(fase === 'carrera' || fase === 'lobby')) return;
    const tipo = miItem;
    if (tipo === 'fichas') {
      usos -= 1;
      if (usos <= 0) miItem = null;
    } else miItem = null;
    tirar(yo(), kart, tipo);
    sonar(tipo === 'mate' || tipo === 'fichas' || tipo === 'wooop' ? 'turbo' : 'clic');
    pintarItem();
  }
  // tirar/usar un ítem desde un kart (el mío o un bot)
  function tirar(id, k, tipo) {
    if (['mate', 'fichas', 'wooop'].includes(tipo)) {
      usarEnKart(tipo, k);
      if (tipo === 'wooop') escena.onda(k.x, k.y, k.z, '#c5f04a', 6);
      return;
    }
    if (tipo === 'shofar') {
      escena.onda(k.x, k.y, k.z, '#d9b26a', RADIO_SHOFAR);
      aTodos({ k: 'shofar', x: k.x, y: k.y, z: k.z });
      aturdirCerca(k.x, k.z, id);
      return;
    }
    let objetivo = null;
    if (tipo === 'resumen') {
      const orden = ordenCarrera();
      const i = orden.findIndex((x) => x.id === id);
      objetivo = orden[i - 1]?.id || null;
    }
    const p = lanzar(tipo, { s: k.s, d: k.d, v: k.v, dueno: id, objetivo, id: `${id}-${++nTiro}-${Math.floor(Math.random() * 1e4)}`, L: pista.L });
    cosas.set(p.id, p);
    escena.ponerCosa(p);
    aTodos({ k: 'tiro', p });
  }
  function pintarItem() {
    const el = $('[data-item]');
    const visible = !!miItem || ruleta > 0;
    el.classList.toggle('hidden', !visible);
    if (!visible) return;
    const tipo = ruleta > 0 ? Object.keys(ITEMS)[Math.floor(performance.now() / 90) % 7] : miItem;
    $('[data-item-icono]').innerHTML = ICONOS[tipo];
    $('[data-item-icono]').classList.toggle('girando', ruleta > 0);
    $('[data-item-nombre]').textContent = ruleta > 0 ? '…' : ITEMS[tipo].nombre + (tipo === 'fichas' ? ` ×${usos}` : '');
    $('[data-item-ayuda]').textContent = ruleta > 0 ? '' : ITEMS[tipo].ayuda;
  }
  // cajas: el que pasa por arriba se lleva un ítem (si no tiene)
  function revisarCajas(id, k, darItem) {
    const ahora = performance.now();
    escena.lugaresCaja?.forEach((c, n) => {
      if (c.hasta > ahora) return;
      let ds = Math.abs(k.s - c.s);
      ds = Math.min(ds, pista.L - ds);
      if (ds < 1.8 && Math.abs(k.d - c.d) < 1.7 && !k.aire) {
        escena.cajaTomada(n, ahora + 2600);
        aTodos({ k: 'caja', c: n });
        darItem();
      }
    });
  }
  // fichas del casino en la pista: cada una suma un poquito de velocidad máxima (se pierden 3 al chocar)
  function revisarFichas(k, mia) {
    const ahora = performance.now();
    escena.lugaresFicha?.forEach((c, n) => {
      if (c.hasta > ahora || k.aire) return;
      let ds = Math.abs(k.s - c.s);
      ds = Math.min(ds, pista.L - ds);
      if (ds < 1.3 && Math.abs(k.d - c.d) < 1.4) {
        escena.fichaTomada(n, ahora + 9000);
        aTodos({ k: 'ficha', c: n });
        k.fichas = Math.min(MAX_FICHAS, (k.fichas || 0) + 1);
        if (mia) sonar('ficha');
      }
    });
  }
  // placas de turbo
  function revisarTurbos(k, ev) {
    for (const t of pista.turbos) {
      const ds = (k.s - t.s + pista.L) % pista.L;
      if (ds < t.largo && Math.abs(k.d - t.d) < t.ancho / 2 + 0.6 && !k.aire) {
        if (k.turbo < 0.9) ev?.push('placa');
        k.turbo = Math.max(k.turbo, 1.0);
      }
    }
  }

  // ---------------------------------------------------------------- motor (sonido) simple
  const motor = (() => {
    let ctx = null, osc = null, gan = null, filtro = null;
    return {
      encender() {
        if (ctx || localStorage.getItem('cadalado.audio') === 'silencio') return;
        try {
          ctx = new AudioContext();
          osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          filtro = ctx.createBiquadFilter();
          filtro.type = 'lowpass';
          filtro.frequency.value = 500;
          gan = ctx.createGain();
          gan.gain.value = 0;
          osc.connect(filtro).connect(gan).connect(ctx.destination);
          osc.start();
        } catch {}
      },
      ajustar(v, prendido) {
        if (!ctx) return;
        const silencio = localStorage.getItem('cadalado.audio') === 'silencio';
        gan.gain.setTargetAtTime(prendido && !silencio ? 0.035 : 0, ctx.currentTime, 0.1);
        osc.frequency.setTargetAtTime(48 + Math.abs(v) * 4.2, ctx.currentTime, 0.05);
      },
      parar() {
        try { ctx?.close(); } catch {}
      },
    };
  })();

  // ---------------------------------------------------------------- minimapa
  const mapa = $('[data-mapa]');
  const mctx = mapa.getContext('2d');
  const fondoMapa = document.createElement('canvas');
  fondoMapa.width = fondoMapa.height = 200;
  let escalaMapa = null;
  function armarMapa() {
    const xs = Array.from(pista.x), zs = Array.from(pista.z);
    const mx = Math.min(...xs), Mx = Math.max(...xs), mz = Math.min(...zs), Mz = Math.max(...zs);
    const k = 176 / Math.max(Mx - mx, Mz - mz);
    escalaMapa = { k, ox: 100 - ((mx + Mx) / 2) * k, oz: 100 - ((mz + Mz) / 2) * k };
    const g = fondoMapa.getContext('2d');
    g.clearRect(0, 0, 200, 200);
    g.lineJoin = 'round';
    g.beginPath();
    xs.forEach((x, i) => (i ? g.lineTo : g.moveTo).call(g, x * k + escalaMapa.ox, zs[i] * k + escalaMapa.oz));
    g.closePath();
    g.strokeStyle = 'rgba(20,20,19,.85)';
    g.lineWidth = 11;
    g.stroke();
    g.strokeStyle = '#d9dbd2';
    g.lineWidth = 5;
    g.stroke();
    const p0 = pista.punto(0);
    g.fillStyle = COLOR;
    g.fillRect(p0.x * k + escalaMapa.ox - 4, p0.z * k + escalaMapa.oz - 4, 8, 8);
  }
  armarMapa();
  function pintarMapa(lista) {
    mctx.clearRect(0, 0, 200, 200);
    mctx.drawImage(fondoMapa, 0, 0);
    const { k, ox, oz } = escalaMapa;
    for (const x of lista) {
      const mio = x.mio;
      mctx.beginPath();
      mctx.arc(x.k.x * k + ox, x.k.z * k + oz, mio ? 6 : 4.5, 0, Math.PI * 2);
      mctx.fillStyle = colorDe(x.id);
      mctx.fill();
      mctx.lineWidth = mio ? 3 : 1.5;
      mctx.strokeStyle = mio ? '#fff' : '#141413';
      mctx.stroke();
    }
  }

  // ---------------------------------------------------------------- bucle
  let previo = performance.now();
  let acum = 0;
  let pantallaRara = 0;
  let envioT = 0, reporteT = 0, puestoT = 0, pantallaT = 0, charlaT = 8 + Math.random() * 6;
  const llegadasBots = {};
  function bucle(ahoraMs) {
    raf = requestAnimationFrame(bucle);
    const dt = Math.min(0.1, (ahoraMs - previo) / 1000);
    previo = ahoraMs;
    if (!est) return escena.render(dt);
    if (fase === 'lobby' && est.pista && usarPista(est.pista)) kart = crearKart(pista, lugarLobby());
    if (yo() && est.vehiculos?.[yo()] !== miVehiculo() && vehiculoAvisado !== miVehiculo()) { vehiculoAvisado = miVehiculo(); sala.enviar({ t: 'vehiculo', id: miVehiculo() }); }
    const tCarrera = (sala.ahora() - est.inicio) / 1000;
    const quieto = fase === 'cuenta' || (fase === 'carrera' && tCarrera < 0);
    const corre = yo() && (fase === 'lobby' || fase === 'carrera' || fase === 'podio') && !quieto;
    const participo = est.participantes?.includes(yo());
    const entrada = entradas();
    // cuenta regresiva y largada con turbo
    const cuentaEl = $('[data-cuenta]');
    if (fase === 'cuenta' || (fase === 'carrera' && tCarrera < 0.8)) {
      const falta = -tCarrera;
      const txt = falta > 3 ? '' : falta > 2 ? '3' : falta > 1 ? '2' : falta > 0 ? '1' : '¡YA!';
      if (cuentaEl.dataset.txt !== txt) {
        cuentaEl.dataset.txt = txt;
        cuentaEl.innerHTML = txt ? `<span>${txt}</span>` : '';
        if (txt) sonar(txt === '¡YA!' ? 'gana' : 'tick');
      }
      if (falta > 0 && falta < 0.9 && entrada.acel) largadaTurbo = largadaTurbo || 1;
      if (falta > 1.6 && entrada.acel) largadaTurbo = -1; // muy temprano: nada
    } else if (cuentaEl.dataset.txt) {
      cuentaEl.dataset.txt = '';
      cuentaEl.innerHTML = '';
    }
    if (fase === 'carrera' && tCarrera >= 0 && largadaTurbo === 1) {
      kart.turbo = Math.max(kart.turbo, 0.9);
      largadaTurbo = 2;
      aviso('¡Largada perfecta!');
    }

    // palomas: viven en el tiempo del servidor (todos las ven en el mismo lugar)
    if (bandada) {
      bandada.actualizar(sala.ahora() / 1000, dt);
      if (corre && Math.abs(kart.v) > 4) {
        const p = bandada.tocar(kart.x, kart.y + 0.45, kart.z, 2.1);
        if (p && bandada.cazar(p.i)) {
          sala.enviar({ t: 'paloma', i: p.i, g: p.g });
          sonar('ficha');
          aviso(`¡Paloma! +${PREMIO_PALOMA} fichas`);
        }
      }
    }
    // física a paso fijo
    acum += dt;
    let pasos = 0;
    while (acum >= DT && pasos < 6) {
      acum -= DT;
      pasos++;
      // mi kart
      if (corre && (participo || fase === 'lobby')) {
        let e = entrada;
        if (kart.llego || (fase === 'podio')) e = manejar(kart, pista, estilo('yo', 0), { peligros: [] }); // llegué: maneja solo
        const ev = paso(kart, e, pista);
        revisarTurbos(kart, ev);
        revisarFichas(kart, true);
        for (const x of ev) eventoMio(x);
        if (!miItem && ruleta <= 0 && (fase === 'carrera' || fase === 'lobby')) revisarCajas(yo(), kart, () => { ruleta = 1.1; sonar('ficha'); });
      }
      // bots (solo el coordinador)
      if (soyCoord() && fase === 'carrera' && tCarrera >= 0) pasoBots(tCarrera);
      // choques entre karts
      const lista = karts();
      for (let a = 0; a < lista.length; a++) for (let b = a + 1; b < lista.length; b++) {
        const A = lista[a], B = lista[b];
        if (A.remoto && B.remoto) continue;
        if (A.mio || A.bot) {
          if (!choque(A.k, B.k, !(B.bot && A.bot))) continue;
          wooopChoque(A, B);
        } else if (B.mio || B.bot) {
          if (!choque(B.k, A.k, true)) continue;
          wooopChoque(B, A);
        }
      }
    }
    // ruleta del ítem
    if (ruleta > 0) {
      ruleta -= dt;
      if (ruleta <= 0) {
        const orden = ordenCarrera();
        miItem = sortearItem(puestoDe(yo(), orden), orden.length);
        usos = ITEMS[miItem].usos || 1;
        sonar('aviso');
      }
      pintarItem();
    }
    // proyectiles
    const porId = new Map(karts().map((x) => [x.id, x.k]));
    for (const [id, p] of cosas) {
      const fin = avanzar(p, dt, pista, porId);
      escena.moverCosa(p);
      if (fin) {
        cosas.delete(id);
        escena.quitarCosa(id);
        continue;
      }
      // pega en un kart que manejo yo
      const mios = [[yo(), kart], ...(soyCoord() ? bots.map((b) => [b.id, b.k, b]) : [])];
      for (const [kid, k, b] of mios) {
        if (!kid || !tocaA(p, kid, k, pista)) continue;
        cosas.delete(id);
        escena.quitarCosa(id);
        escena.onda(k.x, k.y, k.z, '#ffffff', 4);
        aTodos({ k: 'pega', p: id, a: kid });
        if (efecto(p.tipo, k)) {
          if (kid === yo()) {
            sonar('pina');
            aviso(`${ITEMS[p.tipo].nombre}: ¡te dio ${nombreDe(p.dueno)}!`, true);
          } else if (b) hablar(b, 'golpe', nombreDe(p.dueno));
          const tirador = bots.find((x) => x.id === p.dueno);
          if (tirador && soyCoord()) setTimeout(() => hablar(tirador, 'pega', nombreDe(kid)), 700);
        }
        break;
      }
    }
    // los demás: se acercan suave a la última posición recibida
    for (const [id, r] of remotos) {
      const f = Math.min(1, dt * 12);
      const o = r.obj, m = r.meta;
      if (Math.hypot(m.x - o.x, m.z - o.z) > 25) Object.assign(o, m);
      o.x += (m.x - o.x) * f;
      o.y += (m.y - o.y) * f;
      o.z += (m.z - o.z) * f;
      o.h += Math.atan2(Math.sin(m.h - o.h), Math.cos(m.h - o.h)) * f;
      Object.assign(o, { v: m.v, derrape: m.derrape, nivel: m.nivel, turbo: m.turbo, trompo: m.trompo, aire: m.aire, wooop: m.wooop, llego: m.llego, cruces: m.cruces, s: m.s, giro: m.giro, salto: m.salto, planea: m.planea });
      if (m.s != null) o.d = pista.proyectar(o.x, o.z, o.i ?? null).d;
      if (!id.startsWith('bot') && !est.jugadores.some((j) => j.id === id && j.online)) {
        remotos.delete(id);
        escena.quitarKart(id);
      }
    }
    // si me toca coordinar y los bots venían de otro, los sigo yo desde donde estaban
    if (soyCoord() && fase === 'carrera') for (const b of bots) {
      const r = remotos.get(b.id);
      if (r) {
        Object.assign(b.k, { x: r.meta.x, y: r.meta.y, z: r.meta.z, h: r.meta.h, v: r.meta.v, cruces: r.meta.cruces, s: r.meta.s, i: null, marca: 0 });
        remotos.delete(b.id);
      }
    }

    // dibujar todos los karts
    const lista = karts();
    const vistosAhora = new Set();
    for (const x of lista) {
      vistosAhora.add(x.id);
      const veh = vehiculoDe(x.id);
      if (!escena.hayKart(x.id) || escena.karts.get(x.id).vehiculo !== veh) escena.kart(x.id, { color: colorDe(x.id), look: lookDe(x.id), nombre: x.id === yo() ? (est.jugadores.find((j) => j.id === yo())?.nombre || 'Vos') : nombreDe(x.id), esYo: x.mio, vehiculo: veh });
      escena.moverKart(x.id, x.k, dt, escena.camPos);
    }
    // en el lobby los bots esperan en la grilla
    if (fase === 'lobby') for (let i = 0; i < Math.min(est.bots, 11); i++) {
      const id = 'bot' + i;
      const p = pista.largada(i + humanosLobby());
      if (!escena.hayKart(id)) escena.kart(id, { color: COLORES[(i + humanosLobby()) % COLORES.length], look: { ...POR_ID[est.botNpc[i]]?.look }, nombre: nombreBot(i), vehiculo: vehiculoDe(id) });
      escena.moverKart(id, { x: p.x, y: p.y, z: p.z, h: p.rumbo, v: 0 }, dt, escena.camPos);
      vistosAhora.add(id);
    }
    escena.quitarKartsSi((id) => !vistosAhora.has(id));

    // cámara
    const sigo = participo || fase === 'lobby' ? kart : (ordenCarrera()[0]?.k || kart);
    const desdeMeta = llegadaT ? (performance.now() - llegadaT) / 1000 : Infinity;
    if (fase === 'podio' && escena.podio) escena.camaraPodio(dt);
    else if (desdeMeta < 5 || (llegada && fase === 'carrera')) escena.camaraMeta(kart, dt, desdeMeta); // crucé la meta: la cámara gira y me mira de frente
    else escena.seguir(sigo, dt, { mirarAtras, turbo: sigo.turbo > 0 || sigo.wooop > 0 });
    // pantallas gigantes del estadio
    pantallaT -= dt;
    if (pantallaT <= 0) {
      pantallaT = 1;
      if (performance.now() < pantallaRara) escena.pantallas('???', [{ nombre: '¿ÚLTIMO?', color: '#c23b3b' }, { nombre: 'QUÉ DESASTRE', color: '#c23b3b' }, { nombre: 'FUERA DE ACÁ', color: '#c23b3b' }, { nombre: '— A.', color: '#c23b3b', dato: '2/4' }]);
      else if (corriendo()) escena.pantallas(`VUELTA ${Math.min(est.vueltas, Math.max(1, kart.cruces))}/${est.vueltas}`, ordenCarrera().map((x) => ({ nombre: x.id === yo() ? 'Vos' : nombreDe(x.id), color: colorDe(x.id), yo: x.id === yo(), dato: x.k.llego ? 'LLEGÓ' : '' })));
      else if (fase === 'podio') escena.pantallas('RESULTADO', (est.resultados || []).map((x) => ({ nombre: x.nombre, color: colorDe(x.id), yo: x.id === yo(), dato: x.tiempo != null ? tiempoTxt(x.tiempo) : '—' })));
      else escena.pantallas('EN LA GRILLA', est.jugadores.filter((j) => j.online).map((j) => ({ nombre: j.nombre, color: colorDe(j.id), yo: j.id === yo(), dato: j.id === est.host ? 'ARMA' : '' })).concat(Array.from({ length: est.bots }, (_, i) => ({ nombre: nombreBot(i), color: COLORES[(i + humanosLobby()) % COLORES.length], dato: 'BOT' }))));
    }
    llegadaT2 -= dt;
    if (llegada && llegadaT2 <= 0) { llegadaT2 = 0.25; pintarLlegada(); }
        motor.ajustar(kart.v, corre && document.visibilityState === 'visible');

    // HUD
    if (corriendo()) {
      const orden = ordenCarrera();
      const puesto = puestoDe(participo ? yo() : orden[0]?.id, orden);
      $('[data-puesto]').innerHTML = `${puesto || '—'}<small>º/${orden.length}</small>`;
      $('[data-vuelta]').textContent = `VUELTA ${Math.min(est.vueltas, Math.max(1, kart.cruces))}/${est.vueltas}`;
      $('[data-crono]').textContent = tiempoTxt(kart.llego ? kart.tiempo : Math.max(0, tCarrera * 1000));
    }
    $('[data-velo] b').textContent = Math.round(Math.abs(kart.v) * 3.6);
    $('[data-carga]').style.setProperty('--n', kart.nivel || 0);
    $('[data-carga]').classList.toggle('on', !!kart.derrape);
    pintarMapa(lista);

    // red: 15 veces por segundo
    envioT += dt;
    if (envioT > 1 / 15 && yo()) {
      envioT = 0;
      let s = codificar(kart);
      if (soyCoord() && bots.length && corriendo()) s += '|' + bots.map((b) => `${b.id}=${codificar(b.k)}`).join(';');
      red.actual?.enviar(s);
      const conn = red.actual?.estadoConexiones();
      if (conn) $('[data-red] span').textContent = conn.total ? `${conn.directas}/${conn.total} directo` : 'Solo vos';
    }
    // el coordinador le cuenta al servidor cómo van los bots
    reporteT += dt;
    if (soyCoord() && fase === 'carrera' && reporteT > 2.5) {
      reporteT = 0;
      const avances = {};
      for (const x of karts()) avances[x.id] = Math.round(avance(x.k, pista.L));
      const llegadas = { ...llegadasBots };
      sala.enviar({ t: 'bots', llegadas, avances });
    }
    // charla de los bots: pases y comentarios sueltos
    if (soyCoord() && fase === 'carrera' && tCarrera > 2) {
      puestoT += dt;
      if (puestoT > 0.6) {
        puestoT = 0;
        const orden = ordenCarrera();
        for (const b of bots) {
          const p = puestoDe(b.id, orden);
          if (b.puesto && p < b.puesto && !b.llego) {
            const pasado = orden[p]?.id; // el que quedó justo atrás
            if (pasado && Math.random() < 0.55) hablar(b, 'pasa', nombreDe(pasado));
            const pb = bots.find((x) => x.id === pasado);
            if (pb && Math.random() < 0.25) setTimeout(() => hablar(pb, 'pasado', nombreDe(b.id)), 900);
          }
          if (b.puesto && p > b.puesto && orden[p - 2]?.id === yo() && Math.random() < 0.6) hablar(b, 'pasado', nombreDe(yo()));
          b.puesto = p;
        }
      }
      charlaT -= dt;
      if (charlaT <= 0) {
        charlaT = 9 + Math.random() * 10;
        const b = bots[Math.floor(Math.random() * bots.length)];
        if (b && !b.llego) hablar(b, 'charla');
      }
    }
    escena.render(dt);
  }
  raf = requestAnimationFrame(bucle);
  window.__picada = { escena, get bandada() { return bandada; }, get kart() { return kart; }, get bots() { return bots; }, get estado() { return est; }, get remotos() { return remotos; }, get cosas() { return cosas; } };

  function eventoMio(x) {
    if (x === 'vuelta' && fase === 'carrera') {
      if (kart.cruces > est.vueltas && !kart.llego) {
        kart.llego = true;
        kart.tiempo = Math.max(0, sala.ahora() - est.inicio);
        if (!enviadoMeta) {
          enviadoMeta = true;
          sala.enviar({ t: 'meta', tiempo: kart.tiempo });
        }
        const p = puestoDe(yo());
        llegadaT = performance.now();
        abrirLlegada(p);
        sonar(p === 1 ? 'gana' : p <= 3 ? 'jackpot' : 'aviso');
      } else if (kart.cruces === est.vueltas && est.vueltas > 1) {
        banda('¡ÚLTIMA VUELTA!');
        sonar('jackpot');
        if (soyCoord()) {
          const b = bots[Math.floor(Math.random() * bots.length)];
          if (b) hablar(b, 'ultima');
        }
      } else if (kart.cruces > 1) {
        banda(`VUELTA ${kart.cruces}/${est.vueltas}`);
        sonar('tick');
      }
    }
    if (x === 'salto') sonar('salto');
    if (x === 'planea' && !kart.vioBarrilete) { kart.vioBarrilete = true; aviso('¡Barrilete! Doblá en el aire para elegir dónde caer'); }
    if (x === 'muro') sonar('rebote');
    if (x.startsWith('miniturbo') || x === 'truco' || x === 'placa') sonar('turbo');
  }
  function wooopChoque(A, B) {
    // el que va con el WOOOP lleva puesto al otro
    if (A.k.wooop > 0 && !(B.k.wooop > 0)) {
      if (B.bot) golpear(B.k, 1);
      else if (B.remoto) aTodos({ k: 'pega', p: null, a: B.id, tipo: 'wooop' });
    }
  }

  function pasoBots(tCarrera) {
    const orden = ordenCarrera();
    const L = pista.L;
    const humanos = orden.filter((x) => !x.id.startsWith('bot'));
    const lider = humanos.length ? humanos[0].a : null;
    const peligros = [...cosas.values()].filter((p) => p.tipo === 'medialuna');
    for (const b of bots) {
      const k = b.k;
      const i = orden.findIndex((x) => x.id === b.id);
      const adelante = orden[i - 1]?.k || null;
      const atras = orden[i + 1]?.k || null;
      let e;
      if (b.llego) e = manejar(k, pista, b.est, { peligros });
      else e = manejar(k, pista, b.est, { lider, miAvance: avance(k, L), adelante, atras, peligros });
      const ev = paso(k, e, pista);
      revisarTurbos(k);
      if (!b.llego) revisarFichas(k, false);
      for (const x of ev) {
        if (x === 'vuelta' && k.cruces > est.vueltas && !b.llego) {
          b.llego = true;
          k.llego = true;
          llegadasBots[b.i] = Math.round(tCarrera * 1000);
          sala.enviar({ t: 'bots', llegadas: { [b.i]: llegadasBots[b.i] } });
          const p = puestoDe(b.id, orden);
          if (p <= 2) hablar(b, 'gana', algunJugador(), null, true);
        } else if (x === 'muro' && Math.random() < 0.25) hablar(b, 'muro');
        else if (x === 'salto' && Math.random() < 0.2) hablar(b, 'salto');
        else if (x.startsWith('miniturbo3') && Math.random() < 0.3) hablar(b, 'miniturbo');
      }
      // ítems
      if (!b.item && !b.ruleta && !b.llego) revisarCajas(b.id, k, () => (b.ruleta = 1.1));
      if (b.ruleta) {
        b.ruleta -= DT;
        if (b.ruleta <= 0) {
          b.ruleta = 0;
          b.item = sortearItem(i + 1, orden.length);
          b.usos = ITEMS[b.item].usos || 1;
          b.espera = 0;
        }
      }
      if (b.item) {
        b.espera += DT;
        const cerca = orden.filter((x) => x.id !== b.id && Math.hypot(x.k.x - k.x, x.k.z - k.z) < RADIO_SHOFAR - 2).length;
        const curva = pista.curva[Math.floor(k.s / pista.paso) % pista.cant];
        if (k.trompo <= 0 && usarItem(b.item, b.espera, k, b.est, { L, adelante, atras, cerca, curva })) {
          const tipo = b.item;
          tirar(b.id, k, tipo);
          if (Math.random() < 0.55) hablar(b, 'item', nombreDe(orden[i - 1]?.id || orden[i + 1]?.id || ''), tipo);
          b.usos -= 1;
          b.espera = 0;
          if (b.usos <= 0) b.item = null;
        }
      }
    }
  }
}

ruteo();
