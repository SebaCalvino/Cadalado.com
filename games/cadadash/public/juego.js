// Stanca Dash: las pantallas (menú, niveles, garaje, ajustes), el bucle del juego, la práctica y el guardado.
import { NPCS } from '/comun/npcs.js';
import { OCULTOS } from '/comun/npcs-retirados.js';
import { B, TAM, PASO, TECHO, MODOS, nuevoJugador, copiar, paso, porcentaje, tiempoEn } from './motor.js';
import { NIVELES } from './niveles.js';
import { nivelDemo, demoDecide } from './demo.js';
import { Musica } from './musica.js';
import { faces } from './caras.js';
import { LUZ, COLORES, META_DX, camara, dibujar, icono, chispas, moverParticulas, dificultad, paletaEn, atlasListo } from './pintura.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const lienzo = $('#lienzo'), ctx = lienzo.getContext('2d');
const musica = new Musica();

// ---------------------------------------------------------------- guardado
const CLAVE = 'cadadash3.datos';
const datos = (() => {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch {}
  return {
    progreso: d.progreso || {},
    aspecto: { cara: 'ferchus', c1: '#c5f04a', c2: '#39e4d4', ...d.aspecto },
    ajustes: { musica: 0.7, efectos: 0.8, pct: true, barra: true, luz: true, mudo: false, ...d.ajustes },
    nivel: d.nivel || 0,
  };
})();
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch {} };
const prog = (id) => (datos.progreso[id] ||= { normal: 0, practica: 0, monedas: 0, intentos: 0, saltos: 0, completo: false });
const contar = (bits) => [1, 2, 4].filter((b) => bits & b).length;
if (!faces.includes(datos.aspecto.cara) || OCULTOS.has(datos.aspecto.cara)) datos.aspecto.cara = 'ferchus';

function aplicarAjustes() {
  const a = datos.ajustes;
  musica.volumen(a.mudo ? 0 : a.musica, a.mudo ? 0 : a.efectos);
  musica.prendida = !a.mudo && a.efectos > 0;
  document.body.classList.toggle('mudo', a.mudo);
  for (const b of $$('[data-sonido]')) { b.setAttribute('aria-pressed', String(a.mudo)); b.setAttribute('aria-label', a.mudo ? 'Prender el sonido' : 'Silenciar todo'); b.title = a.mudo ? 'Prender el sonido (M)' : 'Silenciar todo (M)'; }
  for (const el of $$('[data-vol]')) el.value = a[el.dataset.vol] * 100;
  const t = $('#pa-mudo'); if (t) t.textContent = a.mudo ? 'Prender el sonido' : 'Silenciar todo';
  LUZ.f = a.luz ? 1 : 0;
  document.body.classList.toggle('sin-pct', !a.pct);
  document.body.classList.toggle('sin-barra', !a.barra);
}

// ---------------------------------------------------------------- pantallas
let pantalla = 'menu';
function mostrar(nombre) {
  pantalla = nombre;
  for (const s of $$('.pantalla')) s.hidden = s.id !== 'p-' + nombre;
  const jugando = nombre === 'juego';
  document.body.classList.toggle('jugando', jugando);
  $('#hud').hidden = !jugando;
  $('#practica').hidden = !(jugando && partida?.practica);
  if (!jugando && pantalla !== 'pausa') arrancarMenuMusica();
  if (nombre === 'niveles') pintarNivel();
  if (nombre === 'garaje') pintarGaraje();
  if (nombre === 'menu') pintarMiniCubo();
  const foco = $(`#p-${nombre} [data-foco]`);
  if (foco) foco.focus({ preventScroll: true });
}
let menuSonando = false;
function arrancarMenuMusica() {
  if (menuSonando || !musica.ctx || datos.ajustes.musica <= 0 || datos.ajustes.mudo) return;
  musica.tocar({ tono: 2, escala: 'dorica', semilla: 7, estilo: 'menu' }, 112);
  menuSonando = true;
}

// --------- menú principal
function pintarMiniCubo() {
  const c = $('#mini-cubo').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 96, 96);
  c.translate(48, 48); icono(c, 'cubo', 70, datos.aspecto);
  const g = $('#logo-cubo').getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 220, 220);
  g.translate(110, 110); g.rotate(-0.12); icono(g, 'cubo', 168, datos.aspecto);
}
$('#b-jugar').onclick = () => { musica.efecto('click'); mostrar('niveles'); };
$('#b-garaje').onclick = () => { musica.efecto('click'); mostrar('garaje'); };
$('#b-ajustes').onclick = () => { musica.efecto('click'); mostrar('ajustes'); };
for (const b of $$('[data-volver]')) b.onclick = () => { musica.efecto('click'); mostrar(b.dataset.volver); };

// --------- selector de niveles
let elegido = Math.min(NIVELES.length - 1, Math.max(0, datos.nivel | 0));
const puntos = $('#nv-puntos');
puntos.innerHTML = NIVELES.map((n, i) => `<button aria-label="${n.nombre}" data-i="${i}"></button>`).join('');
for (const b of puntos.children) b.onclick = () => { elegido = Number(b.dataset.i); pintarNivel(); };
function pintarNivel() {
  const n = NIVELES[elegido], pr = prog(n.id);
  datos.nivel = elegido; guardar();
  $('#nv-nombre').textContent = n.nombre;
  $('#nv-info').innerHTML = `${n.dificultad} <span class="estrella">★ ${n.estrellas}</span>${pr.completo ? ' <span class="ok">Completo</span>' : ''}`;
  $('#nv-monedas').innerHTML = [1, 2, 4].map((b) => `<i class="${pr.monedas & b ? 'si' : ''}"></i>`).join('');
  barra($('#nv-normal'), pr.normal);
  barra($('#nv-practica'), pr.practica);
  $('#nv-intentos').textContent = pr.intentos ? `${pr.intentos} intentos · ${pr.saltos} saltos` : 'Todavía no lo jugaste';
  const c = $('#nv-dif').getContext('2d');
  c.clearRect(0, 0, 120, 120); dificultad(c, n.estrellas, 120);
  const pal = n.paleta[0];
  document.body.style.setProperty('--nv', pal[0]);
  document.body.style.setProperty('--nv-osc', pal[1]);
  [...puntos.children].forEach((b, i) => b.classList.toggle('activo', i === elegido));
  demo.nivel = null; // el fondo cambia de color con el nivel
}
function barra(el, pct) { el.querySelector('i').style.width = pct + '%'; el.querySelector('b').textContent = pct + '%'; }
const mover = (d) => { elegido = (elegido + d + NIVELES.length) % NIVELES.length; musica.efecto('click'); pintarNivel(); };
$('#nv-izq').onclick = () => mover(-1);
$('#nv-der').onclick = () => mover(1);
$('#nv-tarjeta').onclick = () => empezar(NIVELES[elegido], false);
$('#nv-jugar').onclick = () => empezar(NIVELES[elegido], false);
$('#nv-practicar').onclick = () => empezar(NIVELES[elegido], true);

// --------- garaje
const MODOS_VISTA = ['cubo', 'nave', 'bola', 'ovni', 'onda', 'robot', 'arana'];
$('#ga-vista').innerHTML = MODOS_VISTA.map((m) => `<figure><canvas width="120" height="120" data-modo="${m}"></canvas><figcaption>${MODOS[m].nombre}</figcaption></figure>`).join('');
const nombreDe = Object.fromEntries(NPCS.map((n) => [n.id, n.nombre]));
$('#ga-caras').innerHTML = faces.map((id, i) => {
  if (OCULTOS.has(id)) return '';
  const k = 60 / 84;
  return `<button data-cara="${id}" title="${nombreDe[id] || id}" aria-label="${nombreDe[id] || id}" style="background-size:${576 * k}px;background-position:-${((i % 6) * 96 + 6) * k}px -${(Math.floor(i / 6) * 96 + 4) * k}px"></button>`;
}).join('');
for (const cual of ['c1', 'c2']) $('#ga-' + cual).innerHTML = COLORES.map((c) => `<button data-${cual}="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('');
$('#p-garaje').addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  const a = datos.aspecto;
  if (b.dataset.cara) a.cara = b.dataset.cara;
  else if (b.dataset.c1) a.c1 = b.dataset.c1;
  else if (b.dataset.c2) a.c2 = b.dataset.c2;
  else return;
  musica.efecto('click'); guardar(); pintarGaraje();
});
function pintarGaraje() {
  for (const c of $$('#ga-vista canvas')) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 120, 120);
    g.translate(60, 62); icono(g, c.dataset.modo, 66, datos.aspecto, performance.now() / 1000, { enPiso: true });
  }
  const a = datos.aspecto;
  for (const b of $$('#ga-caras button')) b.classList.toggle('activo', b.dataset.cara === a.cara);
  for (const b of $$('#ga-c1 button')) b.classList.toggle('activo', b.dataset.c1 === a.c1);
  for (const b of $$('#ga-c2 button')) b.classList.toggle('activo', b.dataset.c2 === a.c2);
  $('#ga-nombre').textContent = nombreDe[a.cara] || a.cara;
}

// --------- ajustes
const aj = datos.ajustes;
$('#aj-pct').checked = aj.pct;
$('#aj-barra').checked = aj.barra;
$('#aj-luz').checked = aj.luz;
for (const el of $$('[data-vol]')) {
  el.addEventListener('input', () => {
    aj[el.dataset.vol] = el.value / 100;
    if (el.value > 0) aj.mudo = false; // subir un volumen prende el sonido
    aplicarAjustes(); guardar();
    if (el.dataset.vol === 'musica' && aj.musica > 0 && !partida) arrancarMenuMusica();
  });
  if (el.dataset.vol === 'efectos') el.addEventListener('change', () => musica.efecto('moneda'));
}
function alternarSonido() {
  aj.mudo = !aj.mudo;
  aplicarAjustes(); guardar();
  if (!aj.mudo) { musica.asegurar(); if (!partida) arrancarMenuMusica(); musica.efecto('click'); }
}
for (const b of $$('[data-sonido]')) {
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.onclick = (e) => { e.stopPropagation(); alternarSonido(); };
}
for (const k of ['pct', 'barra', 'luz']) $('#aj-' + k).onchange = (e) => { aj[k] = e.target.checked; aplicarAjustes(); guardar(); };
$('#aj-borrar').onclick = () => {
  if (!confirm('¿Borrar todo tu progreso de Stanca Dash? Se pierden los porcentajes, las monedas y los intentos.')) return;
  datos.progreso = {}; guardar(); pintarNivel(); mostrar('menu');
};

// ---------------------------------------------------------------- la partida
let partida = null;
const teclas = { mantiene: false, toco: false };

function empezar(nivel, practica) {
  musica.efecto('click');
  menuSonando = false;
  partida = {
    nivel, practica, intento: 0, checkpoints: [], particulas: [], estela: [], techo: 0, flash: 0,
    fase: 'corriendo', espera: 0, camX: 0, saltosAntes: 0, mejorAntes: prog(nivel.id)[practica ? 'practica' : 'normal'],
  };
  $('#hud-nombre').textContent = nivel.nombre;
  document.body.classList.toggle('modo-practica', practica);
  mostrar('juego');
  nuevoIntento();
}

function nuevoIntento() {
  const pa = partida, n = pa.nivel;
  const cp = pa.practica && pa.checkpoints.at(-1);
  pa.p = cp ? copiar(cp.p) : nuevoJugador(n);
  pa.intento++;
  pa.inicioX = pa.p.x;
  pa.fase = 'corriendo';
  pa.estela = []; pa.particulas = [];
  pa.flash = 0; pa.acc = 0; pa.fin = null; pa.escala = null; pa.succion = 0;
  // los toques de esta partida (solo en modo normal): el servidor la repite para pagar las fichas
  pa.toques = pa.practica ? null : []; pa.pasos = 0; pa.mantenia = false; pa.premio = null;
  pa.techo = techoDe(pa.p.modo);
  pa.ultimo = { monedas: pa.p.monedas, usados: pa.p.usados.size, portal: pa.p.ultimoPortal, modo: pa.p.modo, salto: pa.p.salto?.t };
  teclas.toco = false;
  if (!pa.practica) { const pr = prog(n.id); pr.intentos++; guardar(); }
  $('#hud-intento').textContent = `Intento ${pa.intento}`;
  musica.tocar(n.cancion, n.bpm, Math.max(0, tiempoEn(n, pa.p.x)));
}
const techoDe = (modo) => (modo === 'cubo' || modo === 'robot' ? 0.35 : 1);

function apretar() {
  if (!partida || pantalla !== 'juego') return;
  if (partida.fase === 'corriendo') { teclas.toco = true; teclas.mantiene = true; }
}
function soltar() { teclas.mantiene = false; }

function pausar() {
  if (!partida || pantalla !== 'juego' || partida.fase === 'fin' || partida.fase === 'pausa') return;
  partida.antesDePausa = partida.fase;
  partida.fase = 'pausa';
  musica.ctx?.suspend();
  const n = partida.nivel, pr = prog(n.id);
  $('#pa-nombre').textContent = n.nombre;
  barra($('#pa-normal'), pr.normal);
  barra($('#pa-practica'), pr.practica);
  $('#pa-practica-b').textContent = partida.practica ? 'Salir de práctica' : 'Modo práctica';
  $('#p-pausa').hidden = false;
  $('#pa-seguir').focus({ preventScroll: true });
}
function seguir() {
  if (partida?.fase !== 'pausa') return;
  $('#p-pausa').hidden = true;
  partida.fase = partida.antesDePausa && partida.antesDePausa !== 'pausa' ? partida.antesDePausa : 'corriendo';
  musica.ctx?.resume();
  teclas.mantiene = false;
}
$('#b-pausa').onclick = (e) => { e.stopPropagation(); pausar(); };
$('#pa-seguir').onclick = seguir;
$('#pa-reiniciar').onclick = () => { $('#p-pausa').hidden = true; musica.ctx?.resume(); partida.checkpoints = []; partida.intento = 0; nuevoIntento(); };
$('#pa-practica-b').onclick = () => { $('#p-pausa').hidden = true; musica.ctx?.resume(); empezar(partida.nivel, !partida.practica); };
$('#pa-salir').onclick = salir;
$('#pa-mudo').onclick = alternarSonido;
function salir() {
  $('#p-pausa').hidden = true; $('#p-fin').hidden = true;
  musica.ctx?.resume(); musica.parar(); menuSonando = false;
  partida = null; document.body.classList.remove('modo-practica');
  mostrar('niveles');
}

function ponerPunto() {
  const pa = partida;
  if (!pa?.practica || pa.fase !== 'corriendo' || pa.p.muerto) return;
  pa.checkpoints.push({ p: copiar(pa.p), x: pa.p.x, y: pa.p.y });
  musica.efecto('bandera');
}
function sacarPunto() { if (partida?.practica) { partida.checkpoints.pop(); musica.efecto('click'); } }
$('#b-punto').onclick = (e) => { e.stopPropagation(); ponerPunto(); };
$('#b-sacar').onclick = (e) => { e.stopPropagation(); sacarPunto(); };
for (const b of [$('#b-punto'), $('#b-sacar'), $('#b-pausa')]) b.addEventListener('pointerdown', (e) => e.stopPropagation());

function morir() {
  const pa = partida, p = pa.p, n = pa.nivel;
  pa.fase = 'muerto'; pa.espera = 1.0;
  musica.parar(); musica.efecto('muerte');
  const a = datos.aspecto;
  chispas(pa.particulas, p.x + TAM / 2, p.y + TAM / 2, a.c1, 26, 320, 0.8, 6);
  chispas(pa.particulas, p.x + TAM / 2, p.y + TAM / 2, a.c2, 18, 220, 0.7, 5);
  pa.anillo = { x: p.x + TAM / 2, y: p.y + TAM / 2, t: 0 };
  pa.flash = 0.6;
  const pr = prog(n.id), pct = porcentaje(p, n);
  pr.saltos += p.saltos - (pa.saltosAntes || 0);
  const campo = pa.practica ? 'practica' : 'normal';
  if (pct > pr[campo]) {
    pr[campo] = pct;
    if (!pa.practica) record(`${pct}%`, 'Nuevo récord');
  }
  guardar();
  actualizarHud();
}
function ganar() {
  const pa = partida, p = pa.p, n = pa.nivel, pr = prog(n.id);
  // la meta se lo traga: ver actualizarFinal
  pa.fase = 'fin'; pa.espera = 2.3;
  pa.fin = { t: 0, x0: p.x, y0: p.y, rot0: p.rot, estallo: false };
  musica.efecto('gano');
  pr.saltos += p.saltos;
  pr.practica = 100;
  if (!pa.practica) {
    pr.normal = 100;
    pr.monedas |= p.monedas;
    pr.completo = true;
    cobrar(pa);
  }
  guardar();
}
// fichas por pasar el nivel y por las monedas (una sola vez cada cosa). El servidor comprueba la partida.
async function cobrar(pa) {
  pa.premio = { estado: 'cobrando' };
  try {
    const { api, pid } = await import('/comun/sala.js');
    const r = await api('/api/club/dash/premio', { pid: pid(), nivel: pa.nivel.id, eventos: pa.toques });
    pa.premio = { estado: 'listo', ...r };
  } catch { pa.premio = { estado: 'error' }; }
  if (partida === pa && !$('#p-fin').hidden) pintarPremio(pa);
}
function pintarPremio(pa) {
  const el = $('#fi-fichas'), r = pa.premio;
  if (!el) return;
  el.hidden = pa.practica || !r;
  if (el.hidden) return;
  if (r.estado === 'cobrando') el.innerHTML = '<span>Contando tus fichas…</span>';
  else if (r.estado === 'error') el.innerHTML = '<span>No se pudieron cobrar las fichas esta vez.</span>';
  else if (r.fichas > 0) {
    const partes = [r.primeraVez ? 'nivel nuevo' : '', r.monedas ? `${r.monedas} moneda${r.monedas > 1 ? 's' : ''} nueva${r.monedas > 1 ? 's' : ''}` : ''].filter(Boolean).join(' + ');
    el.innerHTML = `<b>+${r.fichas.toLocaleString('es-AR')} fichas</b><span>${partes}</span>`;
    window.dispatchEvent(new Event('cadalado:fichas'));
  } else el.innerHTML = '<span>Ya cobraste este nivel y estas monedas. Buscá las que te faltan.</span>';
}
// La animación del final: el jugador sigue un arco hacia el centro del remolino girando cada vez más rápido y
// achicándose; las partículas se arremolinan hacia adentro; al llegar, un fogonazo y una explosión de luz.
const SUCCION = 1.15;
function actualizarFinal(pa, dt) {
  const f = pa.fin, p = pa.p, n = pa.nivel, a = datos.aspecto;
  f.t += dt;
  const gx = n.largo + META_DX, gy = TECHO / 2;
  const k = Math.min(1, f.t / SUCCION), e = k * k * (3 - 2 * k);
  // arco: avanza y sube/baja hacia el centro, con un rulo al final
  const rulo = Math.sin(k * Math.PI) * 38 * (1 - k);
  p.x = f.x0 + (gx - TAM / 2 - f.x0) * e;
  p.y = f.y0 + (gy - TAM / 2 - f.y0) * e + rulo;
  p.rot = f.rot0 + k * k * 28;
  pa.escala = Math.max(0, 1 - Math.pow(k, 2.2));
  pa.succion = Math.min(1, f.t / SUCCION);
  // partículas que entran en espiral
  const nuevas = f.t < SUCCION + 0.25 ? 5 : 1;
  for (let i = 0; i < nuevas; i++) {
    const ang = Math.random() * Math.PI * 2, d = 140 + Math.random() * 220, vida = 0.45 + Math.random() * 0.35;
    const x = gx + Math.cos(ang) * d, y = gy + Math.sin(ang) * d;
    const tang = ang + Math.PI / 2;
    pa.particulas.push({ x, y, vx: (gx - x) / vida + Math.cos(tang) * 90, vy: (gy - y) / vida + Math.sin(tang) * 90, vida, max: vida, color: [a.c1, a.c2, '#ffffff'][i % 3], t: 3 + Math.random() * 4, g: 0 });
  }
  if (f.t < SUCCION && Math.random() < 0.9) pa.particulas.push({ x: p.x + TAM / 2, y: p.y + TAM / 2, vx: -40, vy: 0, vida: 0.3, max: 0.3, color: a.c2, t: 5 * pa.escala + 2, g: 0 });
  if (!f.estallo && f.t >= SUCCION) {
    f.estallo = true;
    pa.flash = 1;
    pa.anillo = { x: gx, y: gy, t: 0, grande: true };
    for (const c of ['#ffffff', a.c1, a.c2, '#ffd13d']) chispas(pa.particulas, gx, gy, c, 26, 460, 1.1, 6);
  }
}
function pantallaFin() {
  const pa = partida, p = pa.p, n = pa.nivel;
  $('#fi-titulo').textContent = pa.practica ? 'Práctica completa' : '¡Nivel completo!';
  $('#fi-nombre').textContent = n.nombre;
  $('#fi-datos').innerHTML = `<div><b>${pa.intento}</b><span>Intentos</span></div><div><b>${p.saltos}</b><span>Saltos</span></div><div><b>${Math.floor(p.t / 60)}:${String(Math.floor(p.t % 60)).padStart(2, '0')}</b><span>Tiempo</span></div>`;
  $('#fi-monedas').innerHTML = pa.practica ? '<small>En práctica las monedas no cuentan.</small>' : [1, 2, 4].map((b) => `<i class="${p.monedas & b ? 'si' : ''}"></i>`).join('');
  pintarPremio(pa);
  musica.parar();
  $('#p-fin').hidden = false;
  $('#fi-repetir').focus({ preventScroll: true });
}
$('#fi-repetir').onclick = () => { $('#p-fin').hidden = true; empezar(partida.nivel, partida.practica); };
$('#fi-menu').onclick = salir;

let recordTimer;
function record(grande, chico) {
  const r = $('#record');
  r.innerHTML = `<b>${grande}</b><span>${chico}</span>`;
  r.hidden = false; r.classList.remove('sale'); void r.offsetWidth; r.classList.add('sale');
  clearTimeout(recordTimer); recordTimer = setTimeout(() => (r.hidden = true), 1400);
}

function actualizarHud() {
  const pa = partida;
  const pct = porcentaje(pa.p, pa.nivel);
  $('#hud-barra i').style.width = pct + '%';
  $('#hud-pct').textContent = pct + '%';
  $('#practica-n').textContent = pa.checkpoints.length ? `${pa.checkpoints.length} punto${pa.checkpoints.length > 1 ? 's' : ''}` : 'Sin puntos';
}

// Avanza la simulación y los efectos de la partida.
function actualizarPartida(dt) {
  const pa = partida, n = pa.nivel;
  if (pa.fase === 'pausa') return;
  moverParticulas(pa.particulas, dt);
  pa.flash = Math.max(0, pa.flash - dt * 3);
  if (pa.anillo) pa.anillo.t += dt;
  if (pa.fase === 'muerto') {
    pa.espera -= dt;
    if (pa.espera <= 0) { pa.anillo = null; nuevoIntento(); }
    return;
  }
  if (pa.fase === 'fin') {
    pa.espera -= dt;
    actualizarFinal(pa, dt);
    $('#hud-barra i').style.width = '100%'; $('#hud-pct').textContent = '100%';
    if (pa.espera <= 0 && $('#p-fin').hidden) pantallaFin();
    return;
  }
  pa.acc += dt;
  const p = pa.p;
  while (pa.acc >= PASO) {
    pa.acc -= PASO;
    if (pa.toques && (teclas.toco || teclas.mantiene !== pa.mantenia)) pa.toques.push([pa.pasos, (teclas.mantiene ? 1 : 0) | (teclas.toco ? 2 : 0)]);
    pa.mantenia = teclas.mantiene; pa.pasos++;
    paso(p, n, teclas.mantiene, teclas.toco);
    teclas.toco = false;
    eventos(pa);
    if (p.muerto) return morir();
    if (p.gano) return ganar();
  }
  // estela y partículas según el modo
  const cx = p.x + TAM / 2, cy = p.y + TAM / 2, a = datos.aspecto;
  if (p.modo === 'onda') {
    pa.estela.push({ x: cx - 6, y: cy });
    while (pa.estela.length > 2 && pa.estela[0].x < p.x - 420) pa.estela.shift();
  } else if (pa.estela.length) pa.estela = [];
  if ((p.modo === 'nave' || p.modo === 'ovni') && Math.random() < 0.8) {
    pa.particulas.push({ x: p.x + 2, y: cy - p.grav * (p.modo === 'nave' ? 6 : 10), vx: -80 - Math.random() * 60, vy: (Math.random() - 0.5) * 40, vida: 0.35, max: 0.35, color: teclas.mantiene || p.modo === 'ovni' ? a.c2 : a.c1, t: 4 + Math.random() * 3, g: 0 });
  }
  if (p.enPiso && (p.modo === 'cubo' || p.modo === 'robot' || p.modo === 'bola') && Math.random() < 0.35) {
    pa.particulas.push({ x: p.x + 2, y: p.grav === 1 ? p.y + 2 : p.y + TAM - 2, vx: -60 - Math.random() * 40, vy: p.grav * (40 + Math.random() * 50), vida: 0.3, max: 0.3, color: '#ffffff', t: 3, g: 0.5 * p.grav });
  }
  pa.techo += (techoDe(p.modo) - pa.techo) * Math.min(1, dt * 5);
  actualizarHud();
}

// lo que pasó en el último paso: monedas, orbes, portales (para los efectos)
function eventos(pa) {
  const p = pa.p, u = pa.ultimo, a = datos.aspecto;
  if (p.monedas !== u.monedas) {
    musica.efecto('moneda');
    chispas(pa.particulas, p.x + TAM / 2, p.y + TAM / 2, '#ffd13d', 22, 240, 0.7, 5);
  }
  if (p.usados.size !== u.usados) {
    const o = pa.nivel.objetos[[...p.usados].at(-1)];
    if (o?.tipo === 'orbe' || o?.tipo === 'pad') chispas(pa.particulas, o.x + o.w / 2, o.y + (o.tipo === 'pad' ? 4 : o.h / 2), { amarillo: '#ffe23d', rosa: '#ff5ad3', azul: '#38c8ff', verde: '#4dff7c' }[o.color], 14, 180, 0.4, 4);
  }
  if (p.ultimoPortal !== u.portal) {
    const o = pa.nivel.objetos[p.ultimoPortal];
    if (o && (o.modo || o.grav)) { pa.flash = Math.max(pa.flash, 0.25); chispas(pa.particulas, o.x + B / 2, o.cy, a.c2, 16, 200, 0.5, 4); }
  }
  if (p.modo !== u.modo) pa.estela = [];
  // la araña cruza: chispas donde estaba y donde llega
  if (p.salto && p.salto.t !== u.salto) {
    chispas(pa.particulas, p.x + TAM / 2, p.salto.desde + TAM / 2, a.c2, 10, 160, 0.35, 4);
    chispas(pa.particulas, p.x + TAM / 2, p.y + (p.grav === 1 ? 0 : TAM), '#ffffff', 12, 200, 0.35, 4);
    pa.flash = Math.max(pa.flash, 0.12);
  }
  u.monedas = p.monedas; u.usados = p.usados.size; u.portal = p.ultimoPortal; u.modo = p.modo; u.salto = p.salto?.t;
}

// ---------------------------------------------------------------- fondo del menú (una demo que se juega sola)
const demo = { nivel: null, p: null, camX: 0, t: 0, techo: 0.35, particulas: [] };
const demoNivel = () => nivelDemo(NIVELES[elegido].paleta);
function actualizarDemo(dt) {
  if (!demo.nivel) { demo.nivel = demoNivel(); demo.p = nuevoJugador(demo.nivel); demo.acc = 0; }
  demo.t += dt;
  demo.acc += dt;
  while (demo.acc >= PASO) {
    demo.acc -= PASO;
    paso(demo.p, demo.nivel, false, demoDecide(demo.nivel, demo.p));
    if (demo.p.muerto || demo.p.gano) { demo.p = nuevoJugador(demo.nivel); }
  }
  moverParticulas(demo.particulas, dt);
}

// ---------------------------------------------------------------- bucle
let W = 0, H = 0, dpr = 1;
function medir() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
}
addEventListener('resize', medir);
medir();

let antes = performance.now(), t = 0;
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - antes) / 1000);
  antes = ahora; t += dt;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cam = camara(W, H);
  const verAncho = W / cam.s;
  if (partida) {
    actualizarPartida(dt);
    const pa = partida, p = pa.p;
    if (pa.fase !== 'fin') pa.camX = Math.min(p.x - verAncho * 0.32, pa.nivel.largo + META_DX - verAncho * 0.7);
    dibujar(ctx, cam, {
      nivel: pa.nivel, p: pa.fase === 'muerto' ? { ...p, muerto: true } : p, aspecto: datos.aspecto, t, camX: pa.camX, camY: 0,
      pulso: musica.pulso(), particulas: pa.particulas, estela: pa.estela, checkpoints: pa.practica ? pa.checkpoints : [],
      techo: pa.techo, flash: pa.flash, intento: pa.practica ? 0 : pa.intento, inicioIntentoX: pa.inicioX,
      escala: pa.escala, succion: pa.succion, oculto: pa.fin && pa.escala <= 0.01,
    });
    if (pa.anillo) anilloMuerte(cam, pa);
  } else {
    actualizarDemo(dt);
    demo.camX = demo.p.x - verAncho * 0.3;
    dibujar(ctx, cam, { nivel: demo.nivel, p: demo.p, aspecto: datos.aspecto, t, camX: demo.camX, camY: 0, pulso: musica.pulso(), particulas: demo.particulas, techo: 0.35, flash: 0 });
    ctx.fillStyle = 'rgba(5,6,20,.28)'; ctx.fillRect(0, 0, W, H);
    if (pantalla === 'garaje' && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) pintarGaraje();
  }
  requestAnimationFrame(cuadro);
}
function anilloMuerte(cam, pa) {
  const a = pa.anillo, x = (a.x - pa.camX) * cam.s, y = cam.piso - a.y * cam.s;
  const r = (20 + a.t * (a.grande ? 700 : 260)) * cam.s;
  ctx.save(); ctx.globalAlpha = Math.max(0, 1 - a.t * (a.grande ? 1.3 : 2.2));
  ctx.lineWidth = (a.grande ? 12 : 6) * cam.s; ctx.strokeStyle = a.grande ? '#ffffff' : datos.aspecto.c2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- controles
const SALTO = new Set(['Space', 'ArrowUp', 'KeyW']);
addEventListener('keydown', (e) => {
  musica.asegurar(); arrancarMenuMusica();
  if (e.code === 'KeyM' && !e.repeat && !e.target.closest?.('input')) { alternarSonido(); return; }
  if (pantalla === 'juego' && partida) {
    if (SALTO.has(e.code)) { e.preventDefault(); if (!e.repeat) apretar(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); partida.fase === 'pausa' ? seguir() : pausar(); return; }
    if (e.code === 'KeyZ') return ponerPunto();
    if (e.code === 'KeyX') return sacarPunto();
    if (e.code === 'KeyR' && partida.fase !== 'pausa') { partida.checkpoints = []; partida.intento = 0; return nuevoIntento(); }
    return;
  }
  if (e.target.closest?.('input')) return;
  if (pantalla === 'niveles') {
    if (e.code === 'ArrowLeft') mover(-1);
    else if (e.code === 'ArrowRight') mover(1);
    else if (e.code === 'Escape') mostrar('menu');
    else if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button')) { e.preventDefault(); empezar(NIVELES[elegido], false); }
  } else if (pantalla === 'menu' && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button')) { e.preventDefault(); mostrar('niveles'); }
  else if (e.code === 'Escape' && pantalla !== 'menu') mostrar('menu');
});
addEventListener('keyup', (e) => { if (SALTO.has(e.code)) soltar(); });
lienzo.addEventListener('pointerdown', (e) => { e.preventDefault(); musica.asegurar(); apretar(); });
addEventListener('pointerup', soltar);
addEventListener('pointercancel', soltar);
addEventListener('blur', () => { soltar(); pausar(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
addEventListener('pointerdown', () => { musica.asegurar(); arrancarMenuMusica(); }, { capture: true });
lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- arranque
aplicarAjustes();
mostrar('menu');
pintarNivel();
atlasListo.then(() => { pintarMiniCubo(); if (pantalla === 'garaje') pintarGaraje(); });
requestAnimationFrame(cuadro);
window.__cadadash = { NIVELES, datos, empezar, partida: () => partida, mostrar, PASO, TECHO };
