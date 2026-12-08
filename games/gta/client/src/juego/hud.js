// HUD: plata, vida, chaleco, arma, búsqueda, objetivo de misión, velocímetro, minimapa y mapa grande.
// Sin subtítulos: los NPC no "hablan" en pantalla; la información va en textos cortos y marcadores.
import { EDIFICIOS, CALLES, LIMITE, COSTA, AGUA, CENTROS, MEDIA, BARRIOS, TIENDAS, DADORES, RAMPAS } from '../../../lib/mapa.js';
import { ARMAS } from '../../../lib/armas.js';
import { esc } from '/comun/sala.js';

const $ = (s) => document.querySelector(s);
const ESCALA = 2; // px por metro en el plano pre-dibujado
const LADO = (LIMITE + 24) * 2 * ESCALA;
const aPx = (v) => (v + LIMITE + 24) * ESCALA;

// Plano de la ciudad, dibujado una sola vez
function plano() {
  const c = document.createElement('canvas'); c.width = c.height = LADO; const g = c.getContext('2d');
  g.fillStyle = '#2f6f8a'; g.fillRect(0, 0, LADO, LADO);
  g.fillStyle = '#4b4f55'; g.fillRect(aPx(-LIMITE), aPx(-LIMITE), 2 * LIMITE * ESCALA, (COSTA + LIMITE) * ESCALA);
  g.fillStyle = '#d8c48f'; g.fillRect(aPx(-LIMITE), aPx(COSTA), 2 * LIMITE * ESCALA, (LIMITE - COSTA) * ESCALA);
  const color = { casas: '#5e6b4f', parque: '#4f8a43', cancha: '#3d7a46', industria: '#5c5a55', torres: '#5a5f6b', edificios: '#646670', comercio: '#6d6259', plaza: '#8a8170' };
  for (let bz = 0; bz < 5; bz++) for (let bx = 0; bx < 5; bx++) {
    const cx = CENTROS[bx], cz = CENTROS[bz];
    g.fillStyle = color[BARRIOS[bz][bx]] || '#666'; g.fillRect(aPx(cx - MEDIA), aPx(cz - MEDIA), MEDIA * 2 * ESCALA, MEDIA * 2 * ESCALA);
  }
  g.fillStyle = '#3c8fb0'; for (const a of AGUA) g.fillRect(aPx(a.x - a.w / 2), aPx(a.z - a.d / 2), a.w * ESCALA, a.d * ESCALA);
  for (const e of EDIFICIOS) { g.fillStyle = e.tienda ? '#e7c35a' : e.h > 30 ? '#9ea3ad' : '#8b8f96'; g.fillRect(aPx(e.x - e.w / 2), aPx(e.z - e.d / 2), e.w * ESCALA, e.d * ESCALA); }
  g.fillStyle = '#ffd21f'; for (const r of RAMPAS) g.fillRect(aPx(r.x - r.w / 2), aPx(r.z - r.d / 2), r.w * ESCALA, r.d * ESCALA);
  g.strokeStyle = '#ffffff22'; g.lineWidth = 1;
  for (const k of CALLES) { g.beginPath(); g.moveTo(aPx(k), aPx(-208)); g.lineTo(aPx(k), aPx(208)); g.moveTo(aPx(-208), aPx(k)); g.lineTo(aPx(208), aPx(k)); g.stroke(); }
  return c;
}

const ICONO_TIENDA = { armeria: 'A', farmacia: '+', pizzeria: 'P', taller: 'T', concesionaria: '$', bar: 'B' };

export class Hud {
  constructor(raiz) {
    this.raiz = raiz;
    raiz.innerHTML = `
      <div class="g-mapa"><canvas id="g-mini" width="180" height="180" aria-label="Minimapa"></canvas><span class="g-norte">N</span><b id="g-hora"></b></div>
      <div class="g-estado">
        <div id="g-plata" class="g-plata">$0</div>
        <div class="g-arma"><span id="g-arma-nombre">Puños</span><b id="g-balas"></b></div>
        <div class="g-barras"><i class="g-vida"><b id="g-vida"></b></i><i class="g-chaleco"><b id="g-chaleco"></b></i></div>
        <div id="g-calor" class="g-calor" aria-label="Nivel de búsqueda">${'<i></i>'.repeat(5)}</div>
      </div>
      <div id="g-objetivo" class="g-objetivo" hidden></div>
      <div id="g-mira" class="g-mira" hidden><i></i><i></i><i></i><i></i></div>
      <div id="g-acierto" class="g-acierto"></div>
      <div id="g-accion" class="g-accion" hidden></div>
      <div id="g-aviso" class="g-aviso" role="status"></div>
      <div id="g-grande" class="g-grande" hidden></div>
      <div id="g-sumas" class="g-sumas"></div>
      <div id="g-velo" class="g-velo" hidden><b id="g-kmh">0</b><small>KM/H</small><i class="g-nitro"><b id="g-nitro"></b></i><i class="g-dano"><b id="g-dano"></b></i></div>
      <div class="g-chat"><div id="g-msgs" aria-live="polite"></div><form id="g-chat" hidden><input maxlength="280" aria-label="Mensaje al grupo" placeholder="Escribí al grupo y apretá Enter"></form></div>
      <div id="g-fps" class="g-fps" hidden></div>
      <div id="g-dolor" class="g-dolor"></div>
      <section id="g-mapa-grande" class="g-mapa-grande" hidden><canvas id="g-mapa-canvas" aria-label="Mapa de la ciudad"></canvas><p>Amarillo: misiones · letras: locales · rosa: jugadores · M para cerrar</p></section>`;
    this.mini = $('#g-mini').getContext('2d');
    this.plano = plano();
    this.ultimo = {};
    this.sumasT = 0;
  }
  // ---- textos
  aviso(t, ms = 2600) { const n = $('#g-aviso'); n.textContent = t; n.classList.add('ver'); clearTimeout(this.avisoT); this.avisoT = setTimeout(() => { n.textContent = ''; n.classList.remove('ver'); }, ms); }
  grande(titulo, sub = '', color = '#c8f449', ms = 3200) {
    const n = $('#g-grande'); n.hidden = false; n.style.setProperty('--c', color);
    n.innerHTML = `<b>${esc(titulo)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    clearTimeout(this.grandeT); this.grandeT = setTimeout(() => (n.hidden = true), ms);
  }
  suma(texto, color = '#7dff8a') {
    const n = document.createElement('b'); n.textContent = texto; n.style.color = color; $('#g-sumas').append(n);
    setTimeout(() => n.remove(), 2200);
  }
  accion(t) { const n = $('#g-accion'); if (this.ultimo.accion === t) return; this.ultimo.accion = t; n.hidden = !t; n.innerHTML = t || ''; }
  objetivo(t) { const n = $('#g-objetivo'); if (this.ultimo.obj === t) return; this.ultimo.obj = t; n.hidden = !t; n.innerHTML = t || ''; }
  acierto(cabeza = false) { const n = $('#g-acierto'); n.className = 'g-acierto ver' + (cabeza ? ' cabeza' : ''); clearTimeout(this.aciertoT); this.aciertoT = setTimeout(() => (n.className = 'g-acierto'), 160); }
  dolor(k = 1) { const n = $('#g-dolor'); n.style.opacity = Math.min(.8, k); clearTimeout(this.dolorT); this.dolorT = setTimeout(() => (n.style.opacity = 0), 220); }
  chat(nombre, texto) {
    const row = document.createElement('p'); const b = document.createElement('b'); b.textContent = nombre + ': ';
    row.append(b, document.createTextNode(texto)); $('#g-msgs').append(row);
    while ($('#g-msgs').children.length > 5) $('#g-msgs').firstChild.remove();
    setTimeout(() => row.remove(), 12000);
  }
  // ---- valores
  estado({ plata, vida, chaleco, arma, balas, calor, hora, mira, auto, fps }) {
    const u = this.ultimo;
    if (u.plata !== plata) { $('#g-plata').textContent = '$' + Math.round(plata).toLocaleString('es-AR'); u.plata = plata; }
    if (u.vida !== vida) { $('#g-vida').style.width = Math.max(0, vida) + '%'; u.vida = vida; $('.g-vida').classList.toggle('baja', vida < 30); }
    if (u.chaleco !== chaleco) { $('#g-chaleco').style.width = chaleco + '%'; $('.g-chaleco').hidden = !chaleco; u.chaleco = chaleco; }
    const a = arma + ':' + balas;
    if (u.arma !== a) { $('#g-arma-nombre').textContent = ARMAS[arma]?.nombre || arma; $('#g-balas').textContent = ARMAS[arma]?.tipo === 'cuerpo' ? '' : balas; u.arma = a; }
    const c = Math.ceil(calor || 0);
    if (u.calor !== c) { [...$('#g-calor').children].forEach((n, i) => n.classList.toggle('on', i < c)); $('#g-calor').classList.toggle('activo', c > 0); u.calor = c; }
    const h = Math.floor(hora), m = Math.floor((hora % 1) * 60 / 10) * 10, hs = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    if (u.hora !== hs) { $('#g-hora').textContent = hs; u.hora = hs; }
    if (u.mira !== mira) { $('#g-mira').hidden = !mira; u.mira = mira; }
    const velo = $('#g-velo');
    if (auto) {
      velo.hidden = false;
      const k = Math.round(Math.abs(auto.speed) * 3.6);
      if (u.kmh !== k) { $('#g-kmh').textContent = k; u.kmh = k; }
      const nitro = Math.round(auto.nitro * 100), dano = Math.max(0, auto.hp ?? 100);
      if (u.nitro !== nitro) { $('#g-nitro').style.width = nitro + '%'; u.nitro = nitro; }
      if (u.dano !== dano) { $('#g-dano').style.width = dano + '%'; u.dano = dano; }
    } else velo.hidden = true;
    if (u.fps !== fps) {
      const f = $('#g-fps');
      f.hidden = fps == null;
      if (fps != null) f.textContent = fps + ' FPS';
      u.fps = fps;
    }
  }
  // ---- minimapa (gira con la cámara) · puntos: [{x,z,c,r,forma}]
  minimapa(yo, yaw, puntos, metas) {
    const g = this.mini, W = 180, zoom = yo.auto ? .8 : 1.15;
    g.save(); g.clearRect(0, 0, W, W);
    g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2); g.clip();
    g.translate(W / 2, W / 2); g.rotate(yaw - Math.PI); g.scale(zoom, zoom);
    g.drawImage(this.plano, -aPx(yo.x), -aPx(yo.z));
    const P = (x) => x * ESCALA;
    for (const p of puntos) {
      const x = P(p.x - yo.x), z = P(p.z - yo.z);
      g.fillStyle = p.c;
      if (p.letra) { g.save(); g.translate(x, z); g.rotate(-(yaw - Math.PI)); g.scale(1 / zoom, 1 / zoom); g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = '#151512'; g.font = '900 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.letra, 0, 1); g.restore(); continue; }
      g.beginPath(); g.arc(x, z, (p.r || 2.5) / zoom * 1.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // metas de misión: si están fuera, una flecha en el borde
    for (const m of metas) {
      const dx = m.x - yo.x, dz = m.z - yo.z, ang = Math.atan2(dx, dz) - yaw + Math.PI;
      const d = Math.hypot(dx, dz) * ESCALA * zoom, r = Math.min(d, W / 2 - 10);
      const x = W / 2 + Math.sin(ang) * r, y = W / 2 + Math.cos(ang) * r;
      g.fillStyle = m.c || '#ffd21f'; g.strokeStyle = '#151512'; g.lineWidth = 2;
      g.beginPath();
      if (d > W / 2 - 10) {
        g.save();
        g.translate(x, y);
        g.rotate(-ang);
        g.moveTo(0, 8); g.lineTo(-5, -4); g.lineTo(5, -4); g.closePath();
        g.restore();
      } else g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill(); g.stroke();
    }
    // yo: flecha
    g.save(); g.translate(W / 2, W / 2); g.rotate(-(yo.yaw - yaw));
    g.fillStyle = '#fff'; g.strokeStyle = '#151512'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  abrirMapa(si) { $('#g-mapa-grande').hidden = !si; this.mapaAbierto = si; }
  mapaGrande(yo, puntos, metas) {
    if (!this.mapaAbierto) return;
    const cv = $('#g-mapa-canvas'), lado = Math.min(innerWidth, innerHeight) * .82;
    if (cv.width !== Math.round(lado)) { cv.width = cv.height = Math.round(lado); }
    const g = cv.getContext('2d'), k = lado / LADO;
    g.drawImage(this.plano, 0, 0, lado, lado);
    const P = (v) => aPx(v) * k;
    for (const t of TIENDAS) { g.fillStyle = t.color; g.beginPath(); g.arc(P(t.puerta.x), P(t.puerta.z), 9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#151512'; g.font = '900 11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ICONO_TIENDA[t.id], P(t.puerta.x), P(t.puerta.z) + 1); }
    for (const d of DADORES) { g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(P(d.x), P(d.z), 6, 0, Math.PI * 2); g.fill(); }
    for (const p of puntos) if (p.jugador) { g.fillStyle = p.c; g.beginPath(); g.arc(P(p.x), P(p.z), 5, 0, Math.PI * 2); g.fill(); }
    for (const m of metas) { g.strokeStyle = '#ffd21f'; g.lineWidth = 3; g.beginPath(); g.arc(P(m.x), P(m.z), 9, 0, Math.PI * 2); g.stroke(); }
    g.save(); g.translate(P(yo.x), P(yo.z)); g.rotate(-yo.yaw + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#151512'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
export { ICONO_TIENDA };
