// Paneles: menú de pausa (con la calidad gráfica en vivo), tiendas atendidas por NPC, misiones,
// pantalla de "wasted" y los dos minijuegos (tiro al blanco y baile).
import { modeloVisual } from '/comun/estilos-npc.js';
import { esc } from '/comun/sala.js';
import { ARMAS, BLINDAJE } from '../../../lib/armas.js';
import { PRECIO_AUTO, COLORES_AUTO } from '../../../lib/precios.js';
import { MISIONES } from '../../../lib/misiones.js';
import { PRESETS, NOMBRES, guardarGraficos } from './graficos.js';
import { ponerVolumen, volumenActual, sonar } from './audio.js';

const NOMBRE_AUTO = { kart: 'Kart', sedan: 'Sedán', taxi: 'Taxi', camioneta: 'Camioneta', deportivo: 'Deportivo' };
const plata = (n) => '$' + Number(n).toLocaleString('es-AR');
const RETRATO = (id) => `<img class="p-retrato" src="/img/personajes/${esc(modeloVisual(id))}.webp" alt="" onerror="this.style.visibility='hidden'">`;

export class Paneles {
  constructor(raiz, o) {
    this.o = o; // { graficos, aplicarGraficos, enviar, estado(), yo(), salir }
    this.raiz = document.createElement('div'); this.raiz.className = 'p-capa'; raiz.append(this.raiz);
    this.actual = null;
  }
  abierto() { return !!this.actual; }
  cerrar() { this.detenerMini(); this.raiz.innerHTML = ''; this.raiz.classList.remove('ver'); const era = this.actual; this.actual = null; this.o.alCerrar?.(era); }
  mostrar(tipo, html) {
    this.detenerMini();
    this.actual = tipo; this.raiz.classList.add('ver');
    this.raiz.innerHTML = `<section class="p-panel p-${tipo}" role="dialog" aria-modal="true">${html}</section>`;
    this.raiz.querySelectorAll('[data-cerrar]').forEach((b) => (b.onclick = () => this.cerrar()));
    return this.raiz.querySelector('.p-panel');
  }

  // ------------------------------------------------------------------ pausa
  pausa(tab = 'jugar') {
    const e = this.o.estado(), yo = e.yo, g = this.o.graficos, host = e.host === yo;
    const tabs = [['jugar', 'Partida'], ['graficos', 'Gráficos'], ['sonido', 'Sonido'], ['controles', 'Controles']];
    const deslizador = (k, txt, min, max, paso, fmt = (v) => v) => `<label class="p-fila"><span>${txt}</span><input type="range" data-g="${k}" min="${min}" max="${max}" step="${paso}" value="${g[k]}"><output>${fmt(g[k])}</output></label>`;
    const cuerpo = {
      jugar: `<p class="p-sub">Sala <b>${esc(e.code)}</b> · ${e.jugadores.filter((j) => j.online).length} en la ciudad</p>
        <div class="p-elegir">${['ferchus', 'vicky', 'cuenta'].map((id) => `<button data-personaje="${id}" class="${(e.personajes?.[yo] || 'ferchus') === id ? 'sel' : ''}">${id !== 'cuenta' ? RETRATO(id) : '<span class="p-yo">TU<br>SKIN</span>'}<span>${id === 'cuenta' ? 'Mi skin' : id === 'ferchus' ? 'Ferchus' : 'Vicky'}</span></button>`).join('')}</div>
        <div class="p-botones"><button id="p-invitar">Copiar invitación</button>${host ? `<button id="p-fuego">Fuego amigo: ${e.fuegoAmigo ? 'sí' : 'no'}</button>` : ''}</div>
        <div class="p-hechas">${Object.entries(MISIONES).map(([id, m]) => `<span class="${e.hechas?.[yo]?.[id] ? 'ok' : ''}">${esc(m.nombre)}</span>`).join('')}</div>
        <p class="p-sub">Fichas doradas: <b>${(e.fichas?.[yo] || []).length}/16</b> · Saltos únicos: <b>${(e.saltos?.[yo] || []).length}</b></p>
        <div class="p-botones"><a href="/gta/">Cambiar de sala</a><a href="/">Volver a cadalado</a></div>`,
      graficos: `<div class="p-presets">${Object.keys(PRESETS).map((k) => `<button data-preset="${k}" class="${g.preset === k ? 'sel' : ''}">${NOMBRES[k]}</button>`).join('')}${g.preset === 'propio' ? '<button class="sel" disabled>Personalizado</button>' : ''}</div>
        <div class="p-ajustes">
        ${deslizador('res', 'Resolución', .5, 1.5, .05, (v) => Math.round(v * 100) + '%')}
        ${deslizador('distancia', 'Distancia de dibujo', 90, 360, 10, (v) => v + ' m')}
        ${deslizador('peatones', 'Peatones visibles', 6, 40, 1)}
        ${deslizador('transito', 'Tránsito', 0, 24, 1)}
        ${deslizador('deco', 'Decoración', .2, 1, .05, (v) => Math.round(v * 100) + '%')}
        ${deslizador('particulas', 'Partículas', .2, 1, .1, (v) => Math.round(v * 100) + '%')}
        <label class="p-fila"><span>Sombras</span><select data-g="sombras"><option value="0">No</option><option value="1">Sí</option><option value="2">Finas</option></select><output></output></label>
        <label class="p-fila"><span>Antialias</span><select data-g="aa"><option value="false">No</option><option value="true">Sí (al recargar)</option></select><output></output></label>
        <label class="p-check"><input type="checkbox" data-b="auto" ${g.auto ? 'checked' : ''}> Bajar la calidad solo si el juego va lento</label>
        <label class="p-check"><input type="checkbox" data-b="ciclo" ${g.ciclo ? 'checked' : ''}> Día y noche (si no, siempre atardecer)</label>
        <label class="p-check"><input type="checkbox" data-b="fps" ${g.fps ? 'checked' : ''}> Mostrar cuadros por segundo</label>
        </div>`,
      sonido: `<label class="p-fila"><span>Volumen</span><input type="range" data-vol min="0" max="1" step=".05" value="${volumenActual()}"><output>${Math.round(volumenActual() * 100)}%</output></label>`,
      controles: `<dl class="p-teclas">
        <dt>WASD</dt><dd>Moverte / manejar</dd><dt>Mouse</dt><dd>Mirar (click en la pantalla para capturarlo)</dd>
        <dt>Shift</dt><dd>Correr / nitro</dd><dt>Espacio</dt><dd>Saltar / freno de mano</dd>
        <dt>Click</dt><dd>Pegar o disparar</dd><dt>Click derecho</dt><dd>Apuntar</dd>
        <dt>1 a 7 · rueda</dt><dd>Cambiar de arma</dd><dt>F</dt><dd>Subir, bajar o robar un auto</dd>
        <dt>E</dt><dd>Hablar, comprar, aceptar misiones</dd><dt>H</dt><dd>Bocina</dd>
        <dt>C</dt><dd>Cambiar la cámara</dd><dt>M</dt><dd>Mapa</dd><dt>T</dt><dd>Chat</dd><dt>Q</dt><dd>Abandonar la misión</dd><dt>Esc</dt><dd>Este menú</dd></dl>`,
    }[tab];
    const p = this.mostrar('pausa', `<header><small>CADALADO · FERCHUS CITY 6</small><h2>Pausa</h2><p class="p-sub">La ciudad sigue andando mientras mirás esto.</p></header>
      <nav class="p-tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'sel' : ''}">${t}</button>`).join('')}</nav>
      <div class="p-cuerpo">${cuerpo}</div>
      <button class="p-primario" data-cerrar>Volver a jugar</button>`);
    p.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => this.pausa(b.dataset.tab)));
    p.querySelectorAll('[data-personaje]').forEach((b) => (b.onclick = () => { this.o.enviar({ t: 'personaje', id: b.dataset.personaje }); setTimeout(() => this.actual === 'pausa' && this.pausa('jugar'), 400); }));
    p.querySelector('#p-invitar')?.addEventListener('click', () => navigator.clipboard?.writeText(location.origin + '/gta/sala/' + e.code).then(() => this.o.aviso?.('Invitación copiada')).catch(() => {}));
    p.querySelector('#p-fuego')?.addEventListener('click', () => { this.o.enviar({ t: 'fuegoAmigo', si: !e.fuegoAmigo }); setTimeout(() => this.actual === 'pausa' && this.pausa('jugar'), 400); });
    p.querySelectorAll('[data-preset]').forEach((b) => (b.onclick = () => { Object.assign(g, PRESETS[b.dataset.preset], { preset: b.dataset.preset }); this.o.aplicarGraficos(); guardarGraficos(g); this.pausa('graficos'); }));
    p.querySelectorAll('select[data-g]').forEach((s) => { s.value = String(g[s.dataset.g]); });
    p.querySelectorAll('[data-g]').forEach((inp) => (inp.oninput = () => {
      const k = inp.dataset.g, v = k === 'aa' ? inp.value === 'true' : Number(inp.value);
      g[k] = v; g.preset = 'propio';
      const out = inp.parentElement.querySelector('output');
      if (out && inp.type === 'range') out.textContent = k === 'res' || k === 'deco' || k === 'particulas' ? Math.round(v * 100) + '%' : k === 'distancia' ? v + ' m' : v;
      this.o.aplicarGraficos(); guardarGraficos(g);
      p.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('sel'));
    }));
    p.querySelectorAll('[data-b]').forEach((c) => (c.onchange = () => { g[c.dataset.b] = c.checked; this.o.aplicarGraficos(); guardarGraficos(g); }));
    p.querySelector('[data-vol]')?.addEventListener('input', (ev) => { ponerVolumen(Number(ev.target.value)); ev.target.parentElement.querySelector('output').textContent = Math.round(ev.target.value * 100) + '%'; sonar.clic(); });
  }

  // ------------------------------------------------------------------ tiendas
  tienda(t) {
    const e = this.o.estado(), yo = e.yo, inv = e.armas?.[yo] || {}, auto = this.o.miAuto?.();
    let items = [];
    if (t.id === 'armeria') {
      for (const [id, a] of Object.entries(ARMAS)) if (a.precio) {
        if (Object.hasOwn(inv, id) && a.tipo !== 'lanzar') { if (a.tipo === 'bala') items.push({ item: 'balas:' + id, nombre: `Balas de ${a.nombre.toLowerCase()}`, det: `+${a.municion} · tenés ${inv[id]}`, precio: a.precioBalas }); }
        else items.push({ item: id, nombre: a.nombre, det: a.tipo === 'cuerpo' ? `Daño ${a.dano}` : a.tipo === 'lanzar' ? `${a.municion} granadas · tenés ${inv[id] || 0}` : `Daño ${a.dano}${a.perdigones ? ' ×' + a.perdigones : ''} · ${a.municion} balas`, precio: a.precio });
      }
    }
    if (t.id === 'farmacia') items = [{ item: 'vida', nombre: 'Botiquín', det: 'Vida al máximo', precio: 300 }, { item: 'chaleco', nombre: 'Chaleco antibalas', det: 'Absorbe gran parte del daño', precio: BLINDAJE.precio }];
    if (t.id === 'pizzeria') items = [{ item: 'porcion', nombre: 'Porción de muzza', det: '+35 de vida', precio: 60 }];
    if (t.id === 'bar') items = [{ item: 'trago', nombre: 'Un trago', det: '+10 de vida (y un poco de mareo)', precio: 40 }];
    if (t.id === 'taller') items = auto ? [{ item: 'reparar', nombre: 'Arreglar el auto', det: `Ahora: ${Math.round(auto.hp ?? 100)}%`, precio: 400 }, ...COLORES_AUTO.map((c, i) => ({ item: 'pintar:' + i, nombre: 'Pintar', det: 'Baja la búsqueda policial', precio: 250, color: c }))] : [];
    if (t.id === 'concesionaria') items = Object.entries(PRECIO_AUTO).map(([k, p]) => ({ item: k, nombre: NOMBRE_AUTO[k], det: 'Aparece en la puerta', precio: p }));
    const juego = t.id === 'armeria' ? '<button id="p-mini" data-mini="tiro">Práctica de tiro · hasta $1.500</button>' : t.id === 'bar' ? '<button id="p-mini" data-mini="baile">Pista de baile · hasta $1.000</button>' : '';
    const vacio = t.id === 'taller' && !auto ? '<p class="p-sub">Entrá con un auto al portón para arreglarlo o pintarlo.</p>' : '';
    const p = this.mostrar('tienda', `<div class="p-tienda-top">${RETRATO(t.npc)}<div><small style="color:${t.color}">${esc(t.nombre.toUpperCase())}</small><h2>${esc(t.nombre)}</h2><p class="p-sub">Tenés <b id="p-plata">${plata(e.plata?.[yo] ?? 0)}</b></p></div></div>
      ${vacio}<div class="p-items">${items.map((it) => `<button data-item="${esc(it.item)}" ${it.color ? `style="--muestra:${it.color}"` : ''} class="${it.color ? 'p-color' : ''}"><span><b>${esc(it.nombre)}</b><small>${esc(it.det)}</small></span><em>${plata(it.precio)}</em></button>`).join('')}</div>
      ${juego}<button class="p-primario" data-cerrar>Salir del local</button>`);
    p.querySelectorAll('[data-item]').forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      const r = await this.o.enviar({ t: 'comprar', tienda: t.id, item: b.dataset.item });
      if (r && !r.error) { sonar.plata(); this.o.alComprar?.(t, b.dataset.item); }
      else sonar.error();
      if (this.actual === 'tienda') this.tienda(t);
    }));
    p.querySelector('#p-mini')?.addEventListener('click', (ev) => (ev.currentTarget.dataset.mini === 'tiro' ? this.tiro() : this.baile()));
  }

  // ------------------------------------------------------------------ misiones
  mision(dd, { hecha = 0, ocupado = false } = {}) {
    const m = MISIONES[dd.id];
    const req = m.requiere === 'auto' ? 'Necesitás venir en auto.' : m.requiere === 'taxi' ? 'Necesitás un taxi.' : '';
    const p = this.mostrar('mision', `<div class="p-tienda-top">${RETRATO(dd.npc)}<div><small>MISIÓN DE ${esc(m.dador.toUpperCase())}</small><h2>${esc(m.nombre)}</h2></div></div>
      <p class="p-resumen">${esc(m.resumen)}</p>
      <ul class="p-datos">${m.pago ? `<li>Paga <b>${plata(m.pago)}</b></li>` : '<li>Paga por viaje</li>'}${m.tiempo ? `<li>Tiempo <b>${Math.floor(m.tiempo / 60)}:${String(m.tiempo % 60).padStart(2, '0')}</b></li>` : ''}${req ? `<li>${req}</li>` : ''}${hecha ? `<li>Ya la hiciste ${hecha} ${hecha === 1 ? 'vez' : 'veces'}</li>` : ''}</ul>
      ${ocupado ? '<p class="p-sub">Primero terminá (o abandoná con Q) la misión que tenés.</p>' : ''}
      <div class="p-botones"><button class="p-primario" id="p-aceptar" ${ocupado ? 'disabled' : ''}>Aceptar</button><button data-cerrar>Ahora no</button></div>`);
    p.querySelector('#p-aceptar').onclick = async () => {
      const r = await this.o.enviar({ t: 'misionEmpezar', id: dd.id });
      if (r && !r.error) { this.cerrar(); this.o.alEmpezarMision?.(dd.id); } else sonar.error();
    };
  }

  // ------------------------------------------------------------------ muerte
  muerte(pierde, alReaparecer) {
    const p = this.mostrar('muerte', `<h2>WASTED</h2><p>${pierde ? `Perdiste ${plata(pierde)} en el hospital.` : 'La ciudad siempre da revancha.'}</p><button class="p-primario" id="p-volver">Volver a la calle</button>`);
    p.querySelector('#p-volver').onclick = async ({ currentTarget }) => {
      currentTarget.disabled = true;
      try { await alReaparecer(); }
      finally { if (currentTarget.isConnected) currentTarget.disabled = false; }
    };
  }

  // ------------------------------------------------------------------ minijuegos
  detenerMini() {
    this.miniFin?.();
    this.miniFin = null;
  }
  async terminarMini(tipo, puntos) {
    this.detenerMini();
    const nombre = tipo === 'tiro' ? 'PRÁCTICA DE TIRO' : 'PISTA DE BAILE';
    const panel = this.mostrar('fin', `<small>${nombre}</small><h2>Calculando premio…</h2><p class="p-sub" role="status"></p><button class="p-primario" data-cerrar>Seguir</button>`);
    const resultado = await this.o.enviar({ t: 'minijuego', tipo, puntos });
    if (!panel.isConnected) return;
    const premio = resultado?.premio || 0;
    panel.querySelector('h2').textContent = premio ? plata(premio) : 'Sin premio';
    panel.querySelector('[role=status]').textContent = premio ? 'Premio acreditado.' : resultado?.error || 'No se acreditó un premio.';
    if (premio) sonar.mision(); else sonar.fallo();
  }
  tiro() {
    const p = this.mostrar('mini', `<header class="p-mini-top"><b>PRÁCTICA DE TIRO</b><span id="m-pts">0</span><span id="m-t">20</span></header><canvas id="m-cv" aria-label="Blancos: hacé click en cada uno antes de que se achique"></canvas><p class="p-sub">Click en los blancos antes de que desaparezcan. Más chico, más puntos.</p>`);
    const cv = p.querySelector('#m-cv'), g = cv.getContext('2d');
    const W = cv.width = Math.min(720, innerWidth * .8), H = cv.height = Math.min(400, innerHeight * .5);
    let pts = 0, fin = performance.now() + 20000, blancos = [], prox = 0, raf, vivo = true;
    cv.onpointerdown = (ev) => {
      const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width, y = (ev.clientY - r.top) * H / r.height;
      sonar.disparo('pistola');
      const b = blancos.find((b) => Math.hypot(b.x - x, b.y - y) < b.r);
      if (b) { pts += Math.round(40 + (1 - b.r / 34) * 60); blancos.splice(blancos.indexOf(b), 1); }
      else pts = Math.max(0, pts - 10);
    };
    const paso = (t) => {
      if (!vivo) return;
      const falta = fin - t;
      if (t > prox) { blancos.push({ x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80), r: 34, nace: t }); prox = t + 650 - Math.min(350, (20000 - falta) / 40); }
      g.fillStyle = '#20221c'; g.fillRect(0, 0, W, H);
      for (let i = blancos.length - 1; i >= 0; i--) {
        const b = blancos[i]; b.r = 34 - (t - b.nace) / 1800 * 26;
        if (b.r < 8) { blancos.splice(i, 1); continue; }
        for (const [k, c] of [[1, '#f5f1e7'], [.7, '#e04848'], [.4, '#f5f1e7'], [.15, '#e04848']]) { g.fillStyle = c; g.beginPath(); g.arc(b.x, b.y, b.r * k, 0, Math.PI * 2); g.fill(); }
      }
      p.querySelector('#m-pts').textContent = pts + ' pts'; p.querySelector('#m-t').textContent = Math.max(0, Math.ceil(falta / 1000)) + ' s';
      if (falta <= 0) { vivo = false; this.terminarMini('tiro', pts); return; }
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    this.miniFin = () => { vivo = false; cancelAnimationFrame(raf); };
  }
  baile() {
    const p = this.mostrar('mini', `<header class="p-mini-top"><b>PISTA DE BAILE</b><span id="m-pts">0</span><span id="m-t">25</span></header><canvas id="m-cv" aria-label="Apretá las flechas cuando llegan a la línea"></canvas><p class="p-sub">Apretá ← ↓ ↑ → (o A S W D) cuando cada flecha toca la línea.</p>`);
    const cv = p.querySelector('#m-cv'), g = cv.getContext('2d');
    this.o.alBailar?.(true);
    const W = cv.width = 360, H = cv.height = Math.min(420, innerHeight * .55), LINEA = H - 60;
    const TECLAS = { ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, ArrowRight: 3, KeyD: 3 };
    const FLECHA = ['←', '↓', '↑', '→'], COL = ['#ed62a6', '#51cbd2', '#c8f449', '#ffc76e'];
    let pts = 0, racha = 0, notas = [], vivo = true, raf, msg = '', msgT = 0;
    const t0 = performance.now() + 1200, DUR = 25000, VEL = .32; // px por ms
    for (let t = 0; t < DUR - 1500; t += 380 + Math.floor(Math.random() * 3) * 190) notas.push({ t, c: Math.floor(Math.random() * 4) });
    const tecla = (ev) => {
      const c = TECLAS[ev.code]; if (c == null) return;
      ev.preventDefault(); ev.stopPropagation();
      if (ev.repeat || !vivo) return;
      const ahora = performance.now() - t0;
      const n = notas.filter((x) => !x.ok && x.c === c).sort((a, b) => Math.abs(a.t - ahora) - Math.abs(b.t - ahora))[0];
      const err = n ? Math.abs(n.t - ahora) : 999;
      if (err < 90) { n.ok = true; racha++; pts += 25 + Math.min(racha, 10) * 2; msg = '¡Perfecto!'; sonar.clic(); }
      else if (err < 170) { n.ok = true; racha++; pts += 12; msg = 'Bien'; }
      else { racha = 0; msg = 'Fuera de tiempo'; }
      msgT = performance.now();
    };
    addEventListener('keydown', tecla, true);
    const paso = (now) => {
      if (!vivo) return;
      const ahora = now - t0;
      g.fillStyle = '#1b1530'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) { g.fillStyle = '#ffffff10'; g.fillRect(i * 90 + 8, 0, 74, H); g.fillStyle = COL[i]; g.globalAlpha = .4; g.font = '900 34px system-ui'; g.textAlign = 'center'; g.fillText(FLECHA[i], i * 90 + 45, LINEA + 12); g.globalAlpha = 1; }
      g.fillStyle = '#ffffff55'; g.fillRect(0, LINEA - 2, W, 4);
      for (const n of notas) {
        if (n.ok) continue;
        const y = LINEA - (n.t - ahora) * VEL;
        if (y < -40) continue;
        if (y > H + 40) { if (!n.perdida) { n.perdida = true; racha = 0; } continue; }
        g.fillStyle = COL[n.c]; g.font = '900 38px system-ui'; g.textAlign = 'center'; g.fillText(FLECHA[n.c], n.c * 90 + 45, y + 13);
      }
      if (now - msgT < 600) { g.fillStyle = '#fff'; g.font = '800 20px system-ui'; g.fillText(msg, W / 2, 40); }
      p.querySelector('#m-pts').textContent = pts + ' pts'; p.querySelector('#m-t').textContent = Math.max(0, Math.ceil((DUR - ahora) / 1000)) + ' s';
      if (ahora >= DUR) { this.terminarMini('baile', pts); return; }
      raf = requestAnimationFrame(paso);
    };
    const fin = () => { vivo = false; cancelAnimationFrame(raf); removeEventListener('keydown', tecla, true); this.o.alBailar?.(false); };
    raf = requestAnimationFrame(paso);
    this.miniFin = fin;
  }
}
