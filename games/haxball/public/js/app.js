import { navidadActiva } from '/comun/estilos-npc.js';
// Haxball de cadalado, igual al HaxBall original: mismos estadios, física y saques; las fichas son la cabeza
// de cada personaje (sacada de su modelo 3D). Modos: entrenamiento, local 1v1 en la misma pantalla y online.
// Online: el anfitrión simula y manda la cancha por WebRTC; cada uno manda sus teclas; los goles los cuenta el servidor.
import { Sala, marco, api, pid, esc, toast, sonar, recordar, nombreGuardado, guardarNombre, lookGuardado } from '/comun/sala.js';
import { elegirBot } from '/comun/elegir-npcs.js';
import { POR_ID } from '/comun/npcs.js';
import { susurro } from '/comun/susurro.js';
import { lookDeJugador, fotoPersonaje } from '/comun/avatar.js';
import { lookParaDibujo } from '/comun/look.js';
import { caraRedonda } from '/comun/caras3d.js';
import { Red } from '/comun/red.js';
import { cadaTanto } from '/comun/reloj.js';
import { ESTADIOS, COLOR, R_JUG, R_PEL, COMBA, rojoPelota, REGLAS, REGLAS_BASE, limpiarReglas, reglasDe, estadio, nuevoMundo, acomodar, paso, pensarBot, codificar, decodificar } from './fisica.js';
import * as THREE from '/comun/vendor/three.module.min.js';
import { crearPersona } from '/comun/persona3d.js';
import { fondoMenu } from '/comun/fondo-menu.js';

const app = document.querySelector('#app');
const COLOR_JUEGO = '#4fd1c5';
const NOMBRE_EQ = { rojo: 'Rojo', azul: 'Azul' };
const cuenta = await marco({ juego: 'Haxball', color: COLOR_JUEGO, volver: '/haxball/' });
let limpiar = [];

function ir(ruta) { history.pushState(null, '', ruta); ruteo(); }
addEventListener('popstate', ruteo);
app.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-ir]');
  if (!a) return;
  e.preventDefault(); ir(a.getAttribute('href'));
});
function ruteo() {
  limpiar.forEach((f) => f()); limpiar = [];
  document.body.classList.remove('en-cancha');
  const m = location.pathname.match(/^\/haxball\/sala\/([A-Za-z0-9-]{3,16})/);
  if (m) abrirSala(m[1].toUpperCase());
  else { if (/^\/haxball\/(local|entrenar)/.test(location.pathname)) history.replaceState(null, '', '/haxball/'); menu(); }
}

// ---------------------------------------------------------------- menú
function menu() {
  document.title = 'Haxball · cadalado';
  app.innerHTML = `
  <div class="menu hx-menu">
    <div class="menu-hero"><div><span class="etq">HaxBall, con la física del original</span><h1>Hax<em>ball.</em></h1>
      <p>Dos equipos, una pelota y mucho caos. La física del HaxBall de siempre, con comba, futsal y la cabeza de tu personaje en cada ficha.</p></div></div>
    <div class="hx-inicio">
      <form class="hx-crear" data-crear>
        <span class="hx-crear-ic" aria-hidden="true"><svg viewBox="0 0 48 32"><rect x="1.5" y="1.5" width="45" height="29" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M24 1.5v29" stroke="currentColor" stroke-width="2.4"/><circle cx="24" cy="16" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M1.5 11h4v10h-4M46.5 11h-4v10h4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></span>
        <div class="hx-crear-tx"><b>Armá tu cancha</b><span>Elegís estadio, reglas y bots adentro de la sala. Compartí el link o dejala pública.</span></div>
        <div class="hx-crear-op">${cuenta ? '' : `<input class="entrada" data-nombre maxlength="20" value="${esc(nombreGuardado())}" placeholder="Tu nombre">`}
          <label class="hx-publica"><input type="checkbox" name="publica" checked> Pública</label>
          <button class="btn btn-lima btn-grande">Crear sala</button></div>
      </form>
      <section class="hx-salas-caja">
        <header><h2>Salas abiertas</h2><span class="hx-total" data-total></span>
          <form class="hx-codigo" data-unirse><input maxlength="16" placeholder="Código" autocapitalize="characters" required><button aria-label="Entrar con código">→</button></form></header>
        <div class="hx-salas" data-salas><div class="vacio">Buscando…</div></div>
      </section>
    </div>
  </div>`;
  limpiar.push(fondoMenu(app.querySelector('.menu'), { dibujar: partidoDeFondo }));
  const nombre = () => app.querySelector('[data-nombre]')?.value.trim();
  app.querySelector('[data-nombre]')?.addEventListener('change', () => guardarNombre(nombre()));
  app.querySelector('[data-crear]').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (!cuenta) guardarNombre(nombre());
    try {
      const { code } = await api('/api/haxball/crear', { pid: pid(), nombre: nombre(), opciones: { bots: 0, publica: f.get('publica') === 'on' } });
      ir(`/haxball/sala/${code}`);
    } catch (err) { toast(err.message, true); }
  };
  app.querySelector('[data-unirse]').onsubmit = (e) => {
    e.preventDefault();
    const c = e.target.querySelector('input').value.trim().toUpperCase().replace(/.*\//, '');
    if (c) ir(`/haxball/sala/${c}`);
  };
  const nombreEstadio = (id) => ESTADIOS.find((x) => x.id === id)?.nombre || 'Classic';
  const cargar = async () => {
    try {
      const { salas } = await api('/api/haxball/lobby');
      const el = app.querySelector('[data-salas]');
      if (!el) return;
      const con = salas.reduce((a, s) => a + (s.conectados ?? s.jugadores ?? 0), 0);
      app.querySelector('[data-total]').textContent = salas.length ? `${salas.length} ${salas.length === 1 ? 'sala' : 'salas'} · ${con} ${con === 1 ? 'conectado' : 'conectados'}` : '';
      el.innerHTML = salas.length
        ? salas.map((s) => {
          const n = s.conectados ?? s.jugadores ?? 0, jugando = s.fase === 'partida' || s.fase === 'cuenta';
          return `<a class="hx-sala ${jugando ? 'jugando' : ''}" href="/haxball/sala/${s.code}" data-ir>
            <span class="hx-sala-mini" aria-hidden="true"><svg viewBox="0 0 48 32"><rect x="1" y="1" width="46" height="30" rx="3"/><path d="M24 1v30"/><circle cx="24" cy="16" r="5"/></svg></span>
            <span class="q"><b>${esc(s.titulo)}</b><small><i class="hx-estado">${jugando ? 'Jugando' : s.fase === 'fin' ? 'Terminando' : 'Armando equipos'}</i> · ${esc(nombreEstadio(s.estadio))}${s.bots ? ` · ${s.bots} bots` : ''}</small></span>
            <span class="hx-conectados" title="Conectados ahora"><i></i>${n}</span>
            <span class="hx-entrar" title="Entrar" aria-label="Entrar">›</span></a>`;
        }).join('')
        : '<div class="vacio">No hay salas abiertas. ¡Armá una!</div>';
    } catch {}
  };
  cargar();
  const t = setInterval(cargar, 5000);
  limpiar.push(() => clearInterval(t));
}

// Fondo del menú: un partido de bots del club, frenado en una jugada (como en pausa)
function partidoDeFondo(canvas) {
  const m = nuevoMundo('big');
  const npcs = ['glinsky', 'julo', 'faur', 'volcho', 'angeles', 'teo', 'ferchus', 'dobro'];
  npcs.forEach((n, i) => m.jug.set('bot' + n, { x: 0, y: 0, vx: 0, vy: 0, equipo: i % 2 ? 'azul' : 'rojo' }));
  acomodar(m, 'rojo');
  for (let k = 0; k < 520; k++) { const e = new Map(); for (const id of m.jug.keys()) e.set(id, pensarBot(m, id, k / 60)); paso(m, e); if (m.gol) { m.gol = null; acomodar(m, 'azul'); } }
  const caras = new Map();
  const g = canvas.getContext('2d');
  const pintar = () => {
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, r.width * Math.min(2, devicePixelRatio)); canvas.height = Math.max(200, r.height * Math.min(2, devicePixelRatio));
    // la cancha corrida a la derecha, para que el menú quede a la izquierda
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#718C5A'; g.fillRect(0, 0, canvas.width, canvas.height);
    const ancho = canvas.width;
    canvas.width = ancho;
    const c2 = document.createElement('canvas'); c2.width = Math.round(ancho * 0.72); c2.height = canvas.height;
    dibujarCancha(c2.getContext('2d'), c2, m, { yo: null, nombre: (id) => POR_ID[id.slice(3)]?.nombre || '', cara: (id) => caras.get(id) });
    g.fillStyle = '#718C5A'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(c2, ancho - c2.width, 0);
  };
  pintar();
  for (const n of npcs) caraRedonda({ ...POR_ID[n]?.look }, 96).then((c) => { caras.set('bot' + n, c); pintar(); }).catch(() => {});
  addEventListener('resize', pintar);
  return () => removeEventListener('resize', pintar);
}

const mezclar = (a, b, t) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const c = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t); return `rgb(${c(16)},${c(8)},${c(0)})`; };
// Retrato del personaje recortado en círculo (el mismo encuadre que los avatares del sitio)
const retratos = new Map();
function retrato(src, tam) {
  if (!retratos.has(src)) retratos.set(src, new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = tam;
      const g = c.getContext('2d'), W = img.naturalWidth, H = img.naturalHeight;
      g.beginPath(); g.arc(tam / 2, tam / 2, tam / 2, 0, Math.PI * 2); g.fillStyle = '#5b6660'; g.fill(); g.clip();
      g.drawImage(img, (40 / 180) * W, (6 / 180) * H, (100 / 180) * W, (100 / 180) * H, 0, 0, tam, tam);
      ok(c);
    };
    img.onerror = mal; img.src = src;
  }));
  return retratos.get(src);
}

// ---------------------------------------------------------------- cancha (común a todos los modos)
// Dibujo como HaxBall: fondo verde, pasto a franjas, líneas claras, redes negras, postes de color,
// discos con borde negro (blanco al patear), nombre abajo y un aro tenue alrededor del tuyo.
const LINEA = '#C7E6BD';
let patron = null;
function pasto(g) {
  if (!patron) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#718C5A'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#6E8958'; x.fillRect(0, 0, 64, 128);
    let t = 7;
    for (let n = 0; n < 420; n++) { t = (t * 16807) % 2147483647; const r = t % 128; t = (t * 16807) % 2147483647; x.fillStyle = n % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'; x.fillRect(r, t % 128, 2, 2); }
    patron = c;
  }
  return g.createPattern(patron, 'repeat');
}
// piso de futsal: gris con franjas, como las salas de futsal del HaxBall
let patronGris = null;
function pisoGris(g) {
  if (!patronGris) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#6f6f6f'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, 64, 128);
    let t = 11;
    for (let n = 0; n < 420; n++) { t = (t * 16807) % 2147483647; const r = t % 128; t = (t * 16807) % 2147483647; x.fillStyle = n % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)'; x.fillRect(r, t % 128, 2, 2); }
    patronGris = c;
  }
  return g.createPattern(patronGris, 'repeat');
}
function rectRedondo(g, x, y, w, h, r) {
  const X = x + w, Y = y + h;
  g.beginPath(); g.moveTo(X - r, y); g.arcTo(X, y, X, y + r, r); g.lineTo(X, Y - r); g.arcTo(X, Y, X - r, Y, r);
  g.lineTo(x + r, Y); g.arcTo(x, Y, x, Y - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
}
function dibujarCancha(g, lienzo, m, { yo, nombre, cara, cartel }) {
  const est = m.est, w = lienzo.width, h = lienzo.height;
  const zoom = Math.min(w / (est.ancho * 2 + 30), h / (est.alto * 2 + 30));
  g.setTransform(1, 0, 0, 1, 0, 0);
  const futsal = est.estilo === 'futsal';
  const navidad = navidadActiva();
  g.fillStyle = navidad ? '#213e35' : futsal ? '#5e5e5e' : '#718C5A'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2); g.scale(zoom, zoom);
  if (navidad) {
    for (const lado of [-1, 1]) {
      for (let i = 0; i <= 30; i++) {
        const x = (i / 15 - 1) * est.campoW;
        const y = lado * (est.campoH + 10 + Math.cos(x / 22) * 1.8);
        g.fillStyle = ['#ffe1a0', '#c06570', '#99d3aa'][i % 3];
        g.beginPath(); g.arc(x, y, 2.1, 0, Math.PI * 2); g.fill();
      }
    }
  }
  g.lineWidth = 3; g.strokeStyle = futsal ? '#f2f2ee' : LINEA;
  g.fillStyle = futsal ? pisoGris(g) : pasto(g);
  rectRedondo(g, -est.campoW, -est.campoH, est.campoW * 2, est.campoH * 2, est.esquina || 0.01);
  g.save(); g.scale(2, 2); g.fill(); g.restore(); g.stroke();
  g.beginPath(); g.moveTo(0, -est.campoH); g.lineTo(0, est.campoH); g.stroke();
  g.beginPath(); g.arc(0, 0, est.saque, 0, Math.PI * 2); g.stroke();
  // futsal: las áreas en forma de D frente a cada arco
  if (futsal) {
    const W = est.campoW, A = est.arco, fondo = Math.round(est.campoW * 0.27), alto = A + Math.round(est.campoH * 0.35);
    for (const sx of [-1, 1]) {
      g.beginPath(); g.moveTo(sx * W, -alto); g.lineTo(sx * (W - fondo * 0.5), -alto);
      g.quadraticCurveTo(sx * (W - fondo), -alto, sx * (W - fondo), -alto + fondo * 0.5);
      g.lineTo(sx * (W - fondo), alto - fondo * 0.5);
      g.quadraticCurveTo(sx * (W - fondo), alto, sx * (W - fondo * 0.5), alto);
      g.lineTo(sx * W, alto); g.stroke();
    }
  }
  // redes
  g.strokeStyle = '#000';
  for (const pts of est.dibujo) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); }
  if (!m) return;
  g.lineWidth = 2;
  // nombres de los demás y aro tenue del tuyo
  for (const [id, j] of m.jug) {
    if (id === yo) { g.beginPath(); g.strokeStyle = 'white'; g.globalAlpha = 0.3; g.arc(j.x, j.y, 25, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; continue; }
    g.font = '13px sans-serif'; g.fillStyle = 'white'; g.textAlign = 'center'; g.fillText(nombre(id), j.x, j.y + 30.5, 80);
  }
  // jugadores: la cabeza adentro del disco del color del equipo
  for (const [id, j] of m.jug) {
    g.beginPath(); g.arc(j.x, j.y, R_JUG, 0, Math.PI * 2); g.fillStyle = COLOR[j.equipo] || '#ddd'; g.fill();
    const c = cara(id);
    // la cara adentro, dejando un aro grueso del color del equipo
    if (c) { const rc = R_JUG - 4; g.save(); g.beginPath(); g.arc(j.x, j.y, rc, 0, Math.PI * 2); g.clip(); g.drawImage(c, j.x - rc, j.y - rc, rc * 2, rc * 2); g.restore(); }
    g.beginPath(); g.arc(j.x, j.y, R_JUG, 0, Math.PI * 2); g.strokeStyle = j.patea ? 'white' : 'black'; g.stroke();
  }
  const p = m.pelota;
  // comba: se va poniendo roja mientras la llevás dominada; cuanto más roja, más dobla al patearla
  const carga = rojoPelota(p, m.reglas?.comba ?? 1);
  g.beginPath(); g.arc(p.x, p.y, m.reglas?.rPel || R_PEL, 0, Math.PI * 2); g.fillStyle = carga > 0.02 ? mezclar(est.pelota || '#FFFFFF', '#ff2a1a', carga) : est.pelota || '#FFFFFF'; g.fill(); g.strokeStyle = 'black'; g.stroke();
  for (const q of est.postes) { g.beginPath(); g.arc(q.x, q.y, q.r, 0, Math.PI * 2); g.fillStyle = q.color; g.fill(); g.strokeStyle = 'black'; g.stroke(); }
  // cartel de gol animado
  if (cartel) {
    const t = (performance.now() - cartel.desde) / 1000;
    if (t < 2.4) {
      g.setTransform(1, 0, 0, 1, w / 2, h / 2);
      const k = Math.min(1, t * 4), sale = t > 1.9 ? (t - 1.9) * 2 : 0;
      g.globalAlpha = 1 - sale;
      g.font = `900 ${Math.round(70 * Math.min(w / 900, 1.3))}px 'Arial Black','Arial Bold',Gadget,sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const x = (1 - k) * -w * 0.6 + sale * w * 0.6;
      g.fillStyle = 'black'; g.fillText(cartel.texto, x + 7, 7);
      g.fillStyle = cartel.color; g.fillText(cartel.texto, x, 0);
      g.globalAlpha = 1;
    }
  }
}
// teclado: J1 (WASD + Espacio/ShiftIzq/CtrlIzq) y J2 (flechas + Enter/ShiftDer/CtrlDer)
function teclado() {
  const t = new Set();
  const abajo = (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    t.add(e.code);
  };
  const arriba = (e) => t.delete(e.code);
  addEventListener('keydown', abajo); addEventListener('keyup', arriba);
  addEventListener('blur', () => t.clear());
  return {
    j1: () => ({ x: (t.has('KeyD') ? 1 : 0) - (t.has('KeyA') ? 1 : 0), y: (t.has('KeyS') ? 1 : 0) - (t.has('KeyW') ? 1 : 0), patea: t.has('Space') || t.has('ShiftLeft') || t.has('ControlLeft') || t.has('KeyX') }),
    j2: () => ({ x: (t.has('ArrowRight') ? 1 : 0) - (t.has('ArrowLeft') ? 1 : 0), y: (t.has('ArrowDown') ? 1 : 0) - (t.has('ArrowUp') ? 1 : 0), patea: t.has('Enter') || t.has('ShiftRight') || t.has('ControlRight') || t.has('NumpadEnter') }),
    solo: () => ({ x: (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0), y: (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0) - (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0), patea: t.has('Space') || t.has('ShiftLeft') || t.has('ControlLeft') || t.has('KeyX') }),
    destruir: () => { removeEventListener('keydown', abajo); removeEventListener('keyup', arriba); },
  };
}
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function htmlCancha() {
  return `
  <div class="hx">
    <div class="hx-barra"><span class="hx-cuad rojo"></span><b data-marca>0 - 0</b><span class="hx-cuad azul"></span><span class="hx-tiempo" data-tiempo>00:00</span>
      <span class="hx-info" data-info></span><button class="hx-menu-btn" data-menu>Menú (ESC)</button></div>
    <div class="hx-lienzo"><canvas data-cancha></canvas><div class="hx-cuenta hidden" data-cuenta-inicio></div><div class="hx-mirando hidden" data-mirando></div></div>
    <div class="hx-panel hidden" data-panel></div>
    <div class="hx-chat hidden" data-chatbox><div class="log" data-log></div><form data-chat><input maxlength="200" placeholder="Tocá Enter para escribir en el chat" autocomplete="off"></form><div class="hx-pie" data-pie></div></div>
    <div class="hx-tactil"><div class="hx-joy" data-joy><i></i></div><button class="hx-patear" data-patear>PATEAR</button></div>
  </div>`;
}
function festejo(raiz, miembros) {
  if (!miembros.length) return () => {};
  const lienzo = raiz.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({canvas:lienzo,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff7df','#4b6555',2));
  const luz = new THREE.DirectionalLight('#fff1cc',2);luz.position.set(-3,6,5);scene.add(luz);
  const camera = new THREE.PerspectiveCamera(35,1,.1,60);
  const escala=Math.min(1,7/miembros.length);
  const personajes=miembros.map((m,i)=>{
    const p=crearPersona(THREE,m.look,{sombras:false});
    p.grupo.scale.setScalar(escala);
    p.grupo.position.x=(i-(miembros.length-1)/2)*1.2*escala;
    scene.add(p.grupo);
    return p;
  });
  let raf,antes=performance.now();
  const cuadro=(ms)=>{
    raf=requestAnimationFrame(cuadro);
    const dt=Math.min(.05,(ms-antes)/1000);antes=ms;
    const w=lienzo.clientWidth,h=lienzo.clientHeight;
    if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(0,1.7,Math.max(5,miembros.length*0.75));camera.lookAt(0,.9,0);camera.updateProjectionMatrix();}
    personajes.forEach((p,i)=>{p.animar({festeja:true},dt);p.grupo.rotation.y=Math.PI+Math.sin(ms/900+i)*.22;});
    renderer.render(scene,camera);
  };
  raf=requestAnimationFrame(cuadro);
  return ()=>{cancelAnimationFrame(raf);personajes.forEach(p=>p.dispose?.());renderer.dispose();};
}
function medidor(lienzo) {
  const medir = () => {
    const caja = lienzo.parentElement;
    const dpr = Math.min(devicePixelRatio, 2);
    lienzo.width = Math.round(caja.clientWidth * dpr); lienzo.height = Math.round(caja.clientHeight * dpr);
    lienzo.style.width = caja.clientWidth + 'px'; lienzo.style.height = caja.clientHeight + 'px';
  };
  medir(); addEventListener('resize', medir);
  return () => removeEventListener('resize', medir);
}
function tactil(raiz) {
  const joy = { x: 0, y: 0, patea: false };
  const el = raiz.querySelector('[data-joy]');
  const mover = (e) => {
    const r = el.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    joy.x = x; joy.y = y; el.querySelector('i').style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); mover(e); });
  el.addEventListener('pointermove', (e) => e.buttons && mover(e));
  el.addEventListener('pointerup', () => { joy.x = joy.y = 0; el.querySelector('i').style.transform = ''; });
  const p = raiz.querySelector('[data-patear]');
  p.addEventListener('pointerdown', () => (joy.patea = true)); p.addEventListener('pointerup', () => (joy.patea = false));
  return joy;
}
const sumar = (a, b) => ({ x: Math.max(-1, Math.min(1, a.x + b.x)), y: Math.max(-1, Math.min(1, a.y + b.y)), patea: a.patea || b.patea });

// configuración de la partida (cancha, tiempo, goles y reglas): el anfitrión la cambia, los demás la ven
const GRUPOS_CANCHA = [['Fútbol', ['classic', 'easy', 'small', 'rounded', 'big', 'bigEasy', 'bigRounded', 'huge']], ['Futsal', ['futsal', 'futsal7']]];
const OPC_MIN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30];
const OPC_GOLES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20];
function modificadores(c, puede) {
  const dis = puede ? '' : 'disabled';
  const opciones = (lista, actual, texto) => lista.map((v) => `<option value="${v}" ${v === actual ? 'selected' : ''}>${texto(v)}</option>`).join('');
  const canchas = GRUPOS_CANCHA.map(([g, ids]) => `<optgroup label="${g}">${ids.map((id) => ESTADIOS.find((e) => e.id === id)).filter(Boolean).map((e) => `<option value="${e.id}" ${c.estadio === e.id ? 'selected' : ''}>${e.nombre}</option>`).join('')}</optgroup>`).join('');
  const reglas = Object.entries({ pelota: 'Pelota', comba: 'Comba', velocidad: 'Velocidad', patada: 'Patada' }).map(([k, t]) => {
    const actual = limpiarReglas(c.reglas)[k];
    return `<div class="hx-regla"><b>${t}</b><div>${Object.entries(REGLAS[k]).map(([v, o]) => `<button type="button" class="${actual === v ? 'on' : ''}" data-regla="${k}" data-valor="${v}" ${dis}>${o.nombre}</button>`).join('')}</div></div>`;
  }).join('');
  return `<section class="hx-conf"><header><b>Partida</b><small>${puede ? 'Sos el anfitrión: la configurás vos' : 'La configura el anfitrión'}</small></header>
    <div class="hx-conf-fila">
      <label><span>Cancha</span><select data-sel="estadio" ${dis}>${canchas}</select></label>
      <label><span>Tiempo</span><select data-sel="minutos" ${dis}>${opciones(OPC_MIN, c.minutos, (v) => (v ? `${v} min` : 'Sin límite'))}</select></label>
      <label><span>Goles</span><select data-sel="goles" ${dis}>${opciones(OPC_GOLES, c.goles, (v) => (v ? `A ${v}` : 'Sin límite'))}</select></label>
    </div>
    <div class="hx-reglas">${reglas}</div>
    <small class="hx-nota">Comba: llevá la pelota dominada y se pone roja; cuanto más roja, más dobla al patear.</small></section>`;
}
function engancharModificadores(raiz, cambio) {
  raiz.querySelectorAll('[data-sel]').forEach((s) => (s.onchange = () => cambio({ [s.dataset.sel]: s.dataset.sel === 'estadio' ? s.value : Number(s.value) })));
  raiz.querySelectorAll('[data-regla]').forEach((b) => (b.onclick = () => { raiz.querySelectorAll(`[data-regla="${b.dataset.regla}"]`).forEach((x) => x.classList.toggle('on', x === b)); cambio({ [b.dataset.regla]: b.dataset.valor }); }));
}

// ---------------------------------------------------------------- online
function abrirSala(code) {
  document.title = `Haxball ${code} · cadalado`;
  document.body.classList.add('en-cancha');
  app.innerHTML = htmlCancha();
  const $ = (s) => app.querySelector(s);
  $('[data-chatbox]').classList.remove('hidden');
  const lienzo = $('[data-cancha]'), g = lienzo.getContext('2d');
  const soltar = medidor(lienzo);
  const tec = teclado(), joy = tactil(app);

  let est = null, fase = null, mundo = nuevoMundo('classic'), vista = null, golesLocales = 0, finGol = 0, cartel = null;
  let limpiarFestejo = () => {};
  const entradas = new Map(), caras = new Map();
  const acks = new Map(); // anfitrión: id → { seq: paso de su última tecla, pasos: jugados desde que llegó }
  // Quién simula el partido. Tiene que ser estable: si cambia por un parpadeo de "conectado", dos
  // simulan a la vez y el resto ve la cancha congelada. El que armó la sala simula siempre que juegue;
  // los demás lo siguen mientras les lleguen sus jugadas. Solo si deja de mandar (se fue) toma otro.
  const ultimoM = new Map(); // id → cuándo llegó su última foto del partido
  const mandaHace = (id) => performance.now() - (ultimoM.get(id) || -1e9);
  const idAnfitrion = () => {
    if (!est) return null;
    const juega = (id) => est.participantes.includes(id);
    if (juega(est.host) && (est.host === est.yo || mandaHace(est.host) < 3000 || est.jugadores.some((j) => j.id === est.host && j.online))) return est.host;
    // el anfitrión no está: sigue el que ya venía mandando el partido, o el primero conectado
    const reciente = [...ultimoM.keys()].filter((id) => juega(id) && mandaHace(id) < 1500).sort()[0];
    if (reciente) return reciente;
    const online = est.jugadores.filter((j) => j.online && juega(j.id)).map((j) => j.id).sort();
    return online[0] ?? est.host;
  };
  const soyAnfitrion = () => !!est && idAnfitrion() === est.yo;
  // reloj del partido (el mismo en todas las pantallas): lo usan los bots, así la predicción coincide
  const tPartido = () => (est && typeof sala !== 'undefined' ? (sala.ahora() - est.inicio) / 1000 : 0);
  // la cuenta regresiva termina con el reloj de la sala: no esperamos (hasta 1 s) a que el servidor diga "partida"
  const faseYa = () => (fase === 'cuenta' && est && sala.ahora() >= est.inicio ? 'partida' : fase);
  const nombreDe = (id) => (String(id).startsWith('bot') ? est?.botNombres?.[+String(id).slice(3)] : est?.jugadores.find((j) => j.id === id)?.nombre) || '—';
  const lookDe = (id) => (String(id).startsWith('bot') ? { ...POR_ID[est.botNpc[+String(id).slice(3)]]?.look } : lookDeJugador(est.jugadores.find((j) => j.id === id), id, '#7aa2ff'));
  function pedirCara(id) {
    if (caras.has(id) || !est) return;
    caras.set(id, null);
    const look = lookDe(id), src = fotoPersonaje(look);
    (src ? retrato(src, 96) : caraRedonda(look, 96)).then((c) => { caras.set(id, c); pintarPanel(true); }).catch(() => caraRedonda(look, 96).then((c) => { caras.set(id, c); pintarPanel(true); }).catch(() => {}));
  }
  const miEntrada = () => sumar(tec.solo(), joy);

  // ---------------- red
  const red = { actual: null };
  function recibir(id, s) {
    if (typeof s !== 'string') return;
    if (s[0] === 'M') {
      ultimoM.set(id, performance.now());
      if (id !== idAnfitrion() || soyAnfitrion()) return;
      const d = decodificar(s);
      if (d) { vista = { ...d, llego: performance.now() }; reconciliar(d); }
    } else if (s[0] === 'I' && soyAnfitrion()) {
      const [x, y, k, seq] = s.slice(1).split(',').map(Number);
      const a = acks.get(id);
      if (Number.isFinite(seq) && a && seq < a.seq) return; // llegó tarde (por WebRTC pueden llegar desordenadas)
      entradas.set(id, { x: Math.max(-1, Math.min(1, x || 0)), y: Math.max(-1, Math.min(1, y || 0)), patea: k === 1 });
      if (Number.isFinite(seq)) acks.set(id, { seq, pasos: 0 });
    }
  }
  // Esc: el que armó la sala puede reiniciar la partida (vuelve a la configuración, no larga directo)
  window.__reiniciar = { puede: () => !!est && est.host === est.yo && est.fase !== 'lobby', hacer: () => sala.enviar({ t: 'reiniciar' }) };
  limpiar.push(() => { delete window.__reiniciar; });
  const sala = new Sala('/api/haxball', code, {
    intervalo: (e) => (e?.fase === 'partida' ? 1000 : 900),
    onEstado: (e) => {
      const antes = est;
      est = e;
      red.actual ??= new Red({ sala, code, miId: e.yo, alRecibir: recibir, alMensaje: () => {}, ruta: '/api/haxball', accionPlanB: 'mensaje', cadaHttp: 300, cadaVivo: 40 });
      red.actual.sincronizar(e.jugadores.filter((j) => j.online && j.id !== e.yo).map((j) => j.id));
      if (antes && e.goles.length > (antes.goles?.length || 0)) golesLocales = Math.max(0, golesLocales - (e.goles.length - antes.goles.length));
      // gol en contra propio: alguien te susurra algo
      if (antes && e.goles.length > (antes.goles?.length || 0) && e.goles.slice(antes.goles?.length || 0).some((g) => g.contra && g.autor === e.yo)) setTimeout(() => susurro(3), 2800);
      for (const j of e.jugadores) pedirCara(j.id);
      e.botNpc.forEach((_, i) => pedirCara('bot' + i));
      if (e.fase !== fase) cambioDeFase(e.fase);
      pintarPanel();
      $('[data-marca]').textContent = `${e.marcador.rojo} - ${e.marcador.azul}`;
      $('[data-info]').textContent = `Sala ${code}${e.golesMax ? ` · a ${e.golesMax} goles` : ''}`;
    },
    onEvento: (ev) => {
      if (ev.k === 'senal') return red.actual?.senal(ev.de, ev.data);
      if (ev.k !== 'chat') return;
      const log = $('[data-log]');
      const d = document.createElement('div');
      if (ev.sistema) {
        d.className = 'sis'; d.textContent = ev.texto;
        const m = /^¡GOL del (rojo|azul)/.exec(ev.texto);
        if (m) { cartel = { texto: `¡Gol del ${NOMBRE_EQ[m[1]]}!`, color: COLOR[m[1]], desde: performance.now() }; sonar('gana'); }
      } else { if (ev.bot) d.className = 'bot'; d.innerHTML = `<b>${esc(ev.nombre)}:</b> ${esc(ev.texto)}`; }
      log.append(d);
      while (log.children.length > 30) log.firstChild.remove();
      log.scrollTop = log.scrollHeight;
    },
    onError: (m) => toast(m, true),
    onNoExiste: (d) => { toast(d?.cerrada ? 'La sala se cerró: estuvo 25 minutos sin actividad o se fueron todos.' : 'Esa sala no existe.', true); ir('/haxball/'); },
  });
  recordar('haxball', `/haxball/sala/${code}`, `Haxball ${code}`);
  $('[data-chat]').onsubmit = (e) => { e.preventDefault(); const i = e.target.querySelector('input'); if (i.value.trim()) sala.enviar({ t: 'chat', texto: i.value }); i.value = ''; i.blur(); };
  const abrirChat = (e) => { if (e.code === 'Enter' && !e.target.closest?.('input, select, textarea')) { e.preventDefault(); $('[data-chat] input').focus(); } };
  addEventListener('keydown', abrirChat);
  limpiar.push(() => removeEventListener('keydown', abrirChat));
  // menú de pausa: el común del sitio (Esc o el botón Menú), con terminar y volver a configurar
  window.__terminar = { puede: () => !!est && est.host === est.yo && est.fase === 'partida', hacer: () => sala.enviar({ t: 'terminar' }) };
  limpiar.push(() => { delete window.__terminar; });
  $('[data-menu]').onclick = (e) => { e.currentTarget.blur(); window.__menuEsc?.abrir(); }; // sin foco: si no, Espacio (patear) lo abría

  function armarMundo() {
    mundo = nuevoMundo(est.estadio, est.reglas);
    for (const id of est.participantes) mundo.jug.set(id, { x: 0, y: 0, vx: 0, vy: 0, equipo: est.equipos[id] || 'rojo' });
    est.botNpc.forEach((_, i) => mundo.jug.set('bot' + i, { x: 0, y: 0, vx: 0, vy: 0, equipo: est.botEquipo[i] || 'azul' }));
    acomodar(mundo, 'rojo');
    golesLocales = 0; finGol = 0;
  }
  function cambioDeFase(nueva) {
    fase = nueva;
    if (nueva === 'cuenta' || (nueva === 'partida' && !mundo.jug.size)) armarMundo();
    if (nueva === 'fin') cartel = { texto: est.ganador === 'empate' ? '¡Empate!' : `¡Ganó el ${NOMBRE_EQ[est.ganador]}!`, color: est.ganador === 'empate' ? '#fff' : COLOR[est.ganador], desde: performance.now() };
    if (nueva === 'lobby') { mundo = nuevoMundo(est.estadio); vista = null; }
    if (nueva !== 'fin') { limpiarFestejo(); limpiarFestejo = () => {}; }
    $('[data-panel]').classList.toggle('hidden', !(nueva === 'lobby' || nueva === 'fin'));
    $('[data-pie]').textContent = nueva === 'partida' || nueva === 'cuenta' ? 'Mover: WASD o flechas · Patear: Espacio, X, Shift o Ctrl · Chat: Enter · Menú: Esc' : '';
  }

  function pintarPanel(forzar = false) {
    if (!est || !(fase === 'lobby' || fase === 'fin')) return;
    const host = est.host === est.yo;
    const fila = (id) => { const c = caras.get(id); return `<li>${c ? `<img src="${c.toDataURL()}" alt="">` : '<span class="hx-sin"></span>'}<span>${esc(nombreDe(id))}${id === est.yo ? ' (vos)' : ''}${id === est.host ? ' ★' : ''}</span></li>`; };
    const de = (e) => est.jugadores.filter((j) => (est.equipos[j.id] || 'afuera') === e && j.online).map((j) => j.id);
    const bots = est.botNpc.map((_, i) => 'bot' + i);
    const lado = est.botLado || [];
    const botsDe = (e) => bots.map((b, i) => [b, i]).filter(([, i]) => lado[i] === e);
    const n = { rojo: de('rojo').length + botsDe('rojo').length, azul: de('azul').length + botsDe('azul').length };
    const ganadores=est.ganador==='empate'?[]:[...est.participantes.filter(id=>est.equipos[id]===est.ganador),...bots.filter((id,i)=>est.botEquipo[i]===est.ganador)];
    const filaBot = ([id, i]) => { const c = caras.get(id); return `<li class="hx-bot">${c ? `<img src="${c.toDataURL()}" alt="">` : '<span class="hx-sin"></span>'}<span>${esc(nombreDe(id))} <i>BOT</i></span>${host ? `<button class="hx-bot-x" data-bot-menos="${i}" title="Sacar bot" aria-label="Sacar a ${esc(nombreDe(id))}">&times;</button>` : ''}</li>`; };
    const html = `${fase==='fin'&&ganadores.length?`<div class="hx-festejo"><b>¡Festeja el equipo ${NOMBRE_EQ[est.ganador]}!</b><canvas></canvas><span>${ganadores.map(id=>esc(nombreDe(id))).join(' · ')}</span></div>`:''}<div class="hx-cabeza"><h2>${fase === 'fin' ? (est.ganador === 'empate' ? '¡Empate!' : `¡Ganó el ${NOMBRE_EQ[est.ganador]}!`) + ` ${est.marcador.rojo} - ${est.marcador.azul}` : `Sala ${code}`}</h2>
        <button class="btn btn-chico" data-copiar>Copiar link de invitación</button><a class="btn btn-chico btn-borde" href="/haxball/" data-ir>Salir</a></div>
      <div class="hx-equipos">
        ${['rojo', 'afuera', 'azul'].map((e) => e === 'afuera'
          ? `<div class="hx-eq afuera"><h3>Mirando <small>${de('afuera').length}</small></h3><ul>${de('afuera').map(fila).join('') || '<li class="hx-vacio">Nadie</li>'}</ul>
            ${est.equipos[est.yo] === 'afuera' ? '<span class="hx-aca">Estás mirando</span>' : '<button class="btn btn-chico btn-borde" data-eq="afuera">Mirar</button>'}</div>`
          : `<div class="hx-eq ${e}"><h3><span><i class="hx-pt ${e}"></i> ${NOMBRE_EQ[e]}</span><small>${n[e]}/10</small></h3><ul>${de(e).map(fila).join('')}${botsDe(e).map(filaBot).join('')}</ul>
          ${host && n[e] < 10 ? `<button class="hx-mas-bot" data-bot-mas="${e}"><span>+</span> Bot</button>` : ''}
          ${est.equipos[est.yo] === e ? `<span class="hx-aca">Estás en este equipo</span>` : `<button class="btn" data-eq="${e}">Jugar en ${NOMBRE_EQ[e]}</button>`}</div>`).join('')}
      </div>
      ${modificadores({ minutos: est.minutos, goles: est.golesMax, estadio: est.estadio, reglas: est.reglas }, host)}
      <div class="hx-pie-sala">${host ? `<button class="btn btn-lima btn-grande hx-iniciar" data-empezar>${fase === 'fin' ? 'Revancha' : 'Empezar partido'}</button>` : '<p class="hx-espera">Esperando que el anfitrión empiece el partido…</p>'}
        <span class="hx-vs"><i class="hx-pt rojo"></i> ${n.rojo} vs ${n.azul} <i class="hx-pt azul"></i></span></div>`;
    const p = $('[data-panel]');
    if (!forzar && p.dataset.firma === html) return;
    if (p.contains(document.activeElement) && document.activeElement.matches('input, select')) return; // no pisar lo que estás escribiendo
    limpiarFestejo(); limpiarFestejo=()=>{};
    p.dataset.firma = html; p.innerHTML = html;
    if(fase==='fin'&&ganadores.length)limpiarFestejo=festejo(p.querySelector('.hx-festejo'),ganadores.map(id=>({look:lookDe(id)})));
    p.querySelector('[data-copiar]').onclick = () => { navigator.clipboard?.writeText(location.href); toast('Link copiado'); };
    p.querySelectorAll('[data-eq]').forEach((b) => (b.onclick = () => sala.enviar({ t: 'equipo', e: b.dataset.eq })));
    p.querySelectorAll('[data-bot-mas]').forEach((b) => (b.onclick = () => elegirBot({ titulo: `Bot para el ${NOMBRE_EQ[b.dataset.botMas]}`, etiqueta: 'Elegí quién juega', color: COLOR[b.dataset.botMas], alElegir: (npc) => sala.enviar({ t: 'botMas', equipo: b.dataset.botMas, npc }) })));
    p.querySelectorAll('[data-bot-menos]').forEach((b) => (b.onclick = () => sala.enviar({ t: 'botMenos', i: Number(b.dataset.botMenos) })));
    if (host) engancharModificadores(p, (c) => sala.enviar({ t: 'config', ...c }));
    p.querySelector('[data-empezar]')?.addEventListener('click', () => sala.enviar({ t: 'empezar' }));
  }

  // simulación del anfitrión: aparte del dibujo, con reloj real
  let acum = 0, ultSim = performance.now(), envio = 0;
  function simular() {
    const ahora = performance.now();
    const dtS = Math.min(0.5, (ahora - ultSim) / 1000); ultSim = ahora;
    if (!est || !soyAnfitrion() || !(fase === 'partida' || fase === 'cuenta')) { acum = 0; return; }
    if (fase === 'cuenta' && faseYa() !== 'partida') acum = 0;
    if (!mundo.jug.size) armarMundo();
    entradas.set(est.yo, miEntrada());
    if (faseYa() !== 'partida') return;
    acum += dtS;
    while (acum >= 1 / 60) {
      acum -= 1 / 60;
      for (const id of mundo.jug.keys()) if (id.startsWith('bot')) entradas.set(id, pensarBot(mundo, id, tPartido()));
      const gol = paso(mundo, entradas);
      for (const a of acks.values()) a.pasos++;
      if (gol) {
        sala.enviar({ t: 'gol', e: gol, autor: mundo.ultimoToque || '', n: est.goles.length + golesLocales });
        golesLocales++;
        finGol = ahora + 2500; // como HaxBall: se sigue jugando 2,5 s con el cartel y después el saque
      }
      if (finGol && ahora > finGol) { finGol = 0; mundo.gol = null; acomodar(mundo, mundo.pelota.x < 0 ? 'rojo' : 'azul'); }
    }
    if (ahora - envio > 45) { envio = ahora; red.actual?.enviar(codificar(mundo, cabecera())); }
  }
  // En cada foto va, por persona: hasta qué paso suyo llegó su tecla, cuántos pasos se jugaron desde entonces
  // y qué está apretando (así cada uno rehace en su pantalla lo que todavía no le llegó al anfitrión).
  function cabecera() {
    const lista = [];
    for (const id of mundo.jug.keys()) {
      if (id.startsWith('bot')) continue;
      const e = entradas.get(id), a = acks.get(id);
      lista.push(`${id}~${a ? a.seq : -1}~${a ? a.pasos : 0}~${(e?.x || 0).toFixed(2)}~${(e?.y || 0).toFixed(2)}~${e?.patea ? 1 : 0}`);
    }
    return (mundo.saque ? mundo.saque[0] : '-') + lista.join('!');
  }
  const sim = cadaTanto(() => { simular(); if (soyAnfitrion()) { ultP = performance.now(); acumP = 0; } else predecir(); }, 1000 / 60);

  // ---------------- predicción (los que no son el anfitrión)
  // Tu jugador responde en el momento: tu pantalla corre la misma física con tus teclas, y cuando llega la foto
  // del anfitrión se vuelve a ella y se rehacen los pasos que él todavía no vio (como el HaxBall original).
  // Las diferencias se corrigen de a poco para que no salte.
  let pred = null, miPaso = 0, acumP = 0, ultP = performance.now(), enviado = 0, ultEntrada = '';
  const hist = new Map(); // paso → tu tecla en ese paso
  const ajustes = new Map(); // id | 'pelota' → corrección que se va apagando
  let entradasOtros = new Map(); // lo que aprieta cada persona (según la última foto)
  const juego = () => !!est && est.participantes.includes(est.yo);
  function avanzar(m, eMia, t) {
    const ent = new Map();
    for (const id of m.jug.keys()) {
      if (id.startsWith('bot')) ent.set(id, pensarBot(m, id, tPartido()));
      else if (id === est.yo) ent.set(id, eMia || { x: 0, y: 0, patea: false });
      else { ent.set(id, entradasOtros.get(id) || { x: 0, y: 0, patea: false }); m.jug.get(id).pateo = true; } // las patadas de los demás las decide el anfitrión
    }
    paso(m, ent);
  }
  function predecir() {
    const ahora = performance.now();
    const dtS = Math.min(0.25, (ahora - ultP) / 1000); ultP = ahora;
    if (!est || faseYa() !== 'partida') { acumP = 0; return; }
    acumP += dtS;
    while (acumP >= 1 / 60) {
      acumP -= 1 / 60;
      miPaso++;
      const e = juego() ? miEntrada() : null;
      if (e) { hist.set(miPaso, e); hist.delete(miPaso - 240); }
      if (pred) avanzar(pred, e, ahora / 1000);
    }
    // la tecla sale apenas cambia (y si no, cada 100 ms), con el número de paso
    if (juego()) {
      const e = miEntrada(), txt = `I${e.x.toFixed(2)},${e.y.toFixed(2)},${e.patea ? 1 : 0}`;
      if (txt !== ultEntrada || ahora - enviado > 100) { enviado = ahora; ultEntrada = txt; red.actual?.enviar(`${txt},${miPaso}`); }
    }
  }
  function reconciliar(d) {
    if (!est) return;
    const cab = d.extra || '', saque = cab[0] === 'r' ? 'rojo' : cab[0] === 'a' ? 'azul' : null;
    const acksFoto = new Map();
    entradasOtros = new Map();
    for (const t of cab.slice(1).split('!')) {
      const [id, seq, pasos, x, y, k] = t.split('~');
      if (!id) continue;
      acksFoto.set(id, { seq: +seq, pasos: +pasos });
      entradasOtros.set(id, { x: +x || 0, y: +y || 0, patea: k === '1' });
    }
    const m = { est: estadio(est.estadio), reglas: reglasDe(est.reglas), pelota: { ...d.pelota }, jug: new Map(), saque, gol: 'x', pausa: 0 };
    for (const [id, j] of d.jug) m.jug.set(id, { ...j, pateo: id === est.yo ? j.patea : true });
    // rehacer lo que el anfitrión todavía no vio de tus teclas
    const a = acksFoto.get(est.yo);
    if (juego() && a && a.seq >= 0) {
      const desde = a.seq + a.pasos, k = Math.max(0, Math.min(45, miPaso - desde));
      let ult = hist.get(desde) || { x: 0, y: 0, patea: false };
      for (let i = 1; i <= k; i++) { ult = hist.get(desde + i) || ult; avanzar(m, ult, performance.now() / 1000); }
    }
    // la diferencia con lo que se veía se corrige de a poco (si es mucha, se salta)
    if (pred) {
      const corr = (clave, viejo, nuevo) => {
        if (!viejo) return;
        const o = ajustes.get(clave) || { x: 0, y: 0 }, dx = viejo.x + o.x - nuevo.x, dy = viejo.y + o.y - nuevo.y;
        if (Math.hypot(dx, dy) < 90) ajustes.set(clave, { x: dx, y: dy }); else ajustes.delete(clave);
      };
      for (const [id, j] of m.jug) corr(id, pred.jug.get(id), j);
      corr('pelota', pred.pelota, m.pelota);
    }
    pred = m;
    // si el anfitrión se va, el que sigue arranca desde la última foto
    mundo = { ...nuevoMundo(est.estadio, est.reglas), pelota: { ...d.pelota }, jug: new Map([...d.jug].map(([id, j]) => [id, { ...j }])), saque };
  }
  // lo que se dibuja: la predicción más la corrección que se va apagando
  let ultCuadro = performance.now();
  function paraDibujar() {
    const ahora = performance.now(), f = Math.exp(-((ahora - ultCuadro) / 1000) * 14); ultCuadro = ahora;
    const m = { est: pred.est, reglas: pred.reglas, pelota: { ...pred.pelota }, jug: new Map(), saque: pred.saque };
    for (const [id, j] of pred.jug) m.jug.set(id, { ...j });
    for (const [clave, o] of ajustes) {
      o.x *= f; o.y *= f;
      const d = clave === 'pelota' ? m.pelota : m.jug.get(clave);
      if (d) { d.x += o.x; d.y += o.y; }
      if (Math.abs(o.x) + Math.abs(o.y) < 0.05) ajustes.delete(clave);
    }
    return m;
  }

  // Si entraste con el partido empezado (o elegiste mirar): lo ves en vivo y elegís equipo para el próximo.
  const mirandoEl = $('[data-mirando]');
  function pintarMirando(f) {
    const mirando = !!est && (f === 'partida' || f === 'cuenta') && !est.participantes.includes(est.yo);
    mirandoEl.classList.toggle('hidden', !mirando);
    $('[data-pie]').classList.toggle('hidden', mirando);
    if (!mirando) return;
    const eq = est.equipos[est.yo] || 'afuera';
    const html = `<b>Estás mirando el partido</b><span>${eq === 'afuera' ? 'Elegí un equipo para jugar el próximo:' : `Jugás el próximo en el <i class="hx-pt ${eq}"></i> Equipo ${NOMBRE_EQ[eq]}.`}</span><div>${['rojo', 'azul'].filter((e) => e !== eq).map((e) => `<button class="btn btn-chico" data-mirar-eq="${e}"><i class="hx-pt ${e}"></i> ${eq === 'afuera' ? '' : 'Pasarme al '}Equipo ${NOMBRE_EQ[e]}</button>`).join('')}${eq !== 'afuera' ? '<button class="btn btn-chico btn-borde" data-mirar-eq="afuera">Solo mirar</button>' : ''}</div>`;
    if (mirandoEl.dataset.firma !== html) { mirandoEl.dataset.firma = html; mirandoEl.innerHTML = html; }
  }
  mirandoEl.addEventListener('click', (e) => { const b = e.target.closest('[data-mirar-eq]'); if (b) { b.blur(); sala.enviar({ t: 'equipo', e: b.dataset.mirarEq }); } });

  let raf;
  function cuadro(ms) {
    raf = requestAnimationFrame(cuadro);
    if (!est) return;
    const t = (sala.ahora() - est.inicio) / 1000;
    const restante=Math.max(0,Math.ceil(-t));
    const f = faseYa();
    $('[data-cuenta-inicio]').classList.toggle('hidden',f!=='cuenta');
    if(f==='cuenta')$('[data-cuenta-inicio]').textContent=`El partido empieza en ${restante}`;
    pintarMirando(f);
    $('[data-tiempo]').textContent = fase === 'cuenta' ? `00:00` : f === 'partida' ? mmss(Math.max(0, t)) : '00:00';
    let m = mundo;
    if (!soyAnfitrion()) {
      if (pred && f === 'partida') m = paraDibujar();
      else if (fase !== 'partida' && fase !== 'cuenta') { m = { est: estadio(est.estadio), pelota: { x: 0, y: 0 }, jug: new Map() }; pred = null; }
    } else if (fase !== 'partida' && fase !== 'cuenta') m = { est: estadio(est.estadio), pelota: { x: 0, y: 0 }, jug: new Map() };
    dibujarCancha(g, lienzo, m, { yo: est.yo, nombre: nombreDe, cara: (id) => caras.get(id), cartel });
    const c = red.actual?.estadoConexiones?.();
    if (c) $('[data-info]').dataset.red = c.total ? `${c.directas}/${c.total} directas` : 'solo vos';
  }
  raf = requestAnimationFrame(cuadro);
  window.__haxball = { get estado() { return est; }, get mundo() { return mundo; }, get vista() { return vista; }, get pred() { return pred; }, get caras() { return caras; } };
  limpiar.push(() => { sala.cerrar(); red.actual?.cerrar(); cancelAnimationFrame(raf); sim(); limpiarFestejo(); tec.destruir(); soltar(); });
}

ruteo();
