import { navidadActiva, NPC_NAVIDAD } from '/comun/estilos-npc.js';
// Stanca Dash: cómo se ve todo. Estilo propio de cadalado: neón sobre fondos de color, bloques con borde brillante,
// las caras del club adentro de cada vehículo. Dibuja en un canvas 2D a partir del estado del motor.
import { B, TAM, TECHO } from './motor.js';
import { faces } from './caras.js';

export const LUZ = { f: 1 }; // 0 apaga los brillos (más liviano en celulares viejos)
export const ALTO_VISTA = 460; // unidades del mundo que entran de alto en la pantalla

const atlas = new Image();
atlas.src = './caras.webp';
const atlasBase = new Promise((r) => { atlas.onload = r; atlas.onerror = r; });
const carasNavidad = new Map();
export const atlasListo = Promise.all([atlasBase, ...(navidadActiva() ? NPC_NAVIDAD : []).map(async id => {
  const imagen = new Image();
  imagen.src = `/comun/navidad/${id}-cara.webp`;
  try { await imagen.decode(); carasNavidad.set(id, imagen); } catch { /* usar el atlas base */ }
})]);

export const COLORES = ['#39e4d4', '#c5f04a', '#ffd13d', '#ff8a00', '#ff3d3d', '#ff3dc8', '#9b5bff', '#3d7bff',
  '#00c2ff', '#00d17a', '#ffffff', '#9aa0b4', '#4a4f63', '#1b1d29', '#ff9db8', '#b0ff9d'];

const PORTALES = {
  cubo: '#38ff7a', nave: '#ff4fd8', bola: '#ff6a2b', ovni: '#ffb12b', onda: '#2bd9ff', robot: '#f2f2f2', arana: '#a35bff',
};
const ORBES = { amarillo: '#ffe23d', rosa: '#ff5ad3', azul: '#38c8ff', verde: '#4dff7c' };
const VELS = { 1: '#ffb13d', 2: '#38c8ff', 3: '#4dff7c', 4: '#ff4fd8', 5: '#ff3d3d' };

// --------------------------------------------------------------- colores
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export function mezclar(a, b, t) {
  const x = hex(a), y = hex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const alfa = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };

// la paleta del nivel en una posición (los colores cambian de a poco entre secciones)
export function paletaEn(nivel, x) {
  const pal = nivel.paleta, n = pal.length;
  const f = Math.max(0, Math.min(n - 1, (x / nivel.largo) * n - 0.5));
  const i = Math.floor(f), t = Math.min(1, Math.max(0, (f - i - 0.5) * 3 + 0.5));
  const a = pal[i], b = pal[Math.min(n - 1, i + 1)];
  return { color: mezclar(a[0], b[0], t), oscuro: mezclar(a[1], b[1], t), acento: mezclar(a[2], b[2], t) };
}

// --------------------------------------------------------------- cámara
export function camara(W, H) {
  const s = Math.min(H / ALTO_VISTA, W / 520);
  const piso = Math.min(H - 6, H / 2 + (TECHO / 2) * s + 25 * s);
  return { s, piso, W, H, x0: 0 };
}

// --------------------------------------------------------------- piezas sueltas
export function cara(ctx, id, x, y, lado) {
  if (carasNavidad.has(id)) {
    ctx.drawImage(carasNavidad.get(id), x, y, lado, lado);
    return;
  }
  const i = Math.max(0, faces.indexOf(id));
  if (!atlas.complete || !atlas.naturalWidth) { ctx.fillStyle = '#f3c9a8'; ctx.fillRect(x, y, lado, lado); return; }
  ctx.drawImage(atlas, (i % 6) * 96 + 6, Math.floor(i / 6) * 96 + 4, 84, 84, x, y, lado, lado);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// El cubo base (con la cara adentro). Centrado en 0,0 y de lado `l`.
function cubo(ctx, l, aspecto) {
  const { c1, c2, cara: id } = aspecto;
  rr(ctx, -l / 2, -l / 2, l, l, l * 0.14);
  ctx.fillStyle = c2; ctx.fill();
  ctx.lineWidth = l * 0.07; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
  rr(ctx, -l * 0.38, -l * 0.38, l * 0.76, l * 0.76, l * 0.1);
  ctx.fillStyle = c1; ctx.fill();
  ctx.save(); rr(ctx, -l * 0.31, -l * 0.31, l * 0.62, l * 0.62, l * 0.08); ctx.clip();
  cara(ctx, id, -l * 0.31, -l * 0.31, l * 0.62); ctx.restore();
  rr(ctx, -l * 0.31, -l * 0.31, l * 0.62, l * 0.62, l * 0.08);
  ctx.lineWidth = l * 0.045; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
}

// Dibuja el ícono del jugador en un modo, centrado en (0,0), con lado l (un bloque en el juego).
export function icono(ctx, modo, l, aspecto, t = 0, extra = {}) {
  const { c1, c2 } = aspecto;
  ctx.lineJoin = 'round';
  if (modo === 'cubo') return cubo(ctx, l, aspecto);
  if (modo === 'nave') {
    // casco
    ctx.beginPath();
    ctx.moveTo(-l * 0.62, l * 0.05); ctx.lineTo(l * 0.66, l * 0.16); ctx.lineTo(l * 0.4, l * 0.42); ctx.lineTo(-l * 0.5, l * 0.42); ctx.closePath();
    ctx.fillStyle = c1; ctx.fill(); ctx.lineWidth = l * 0.07; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-l * 0.66, l * 0.18); ctx.lineTo(-l * 0.1, l * 0.24); ctx.lineTo(-l * 0.28, l * 0.42); ctx.lineTo(-l * 0.6, l * 0.42); ctx.closePath();
    ctx.fillStyle = c2; ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(-l * 0.04, -l * 0.16); cubo(ctx, l * 0.5, aspecto); ctx.restore();
    return;
  }
  if (modo === 'bola') {
    ctx.beginPath(); ctx.arc(0, 0, l * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = c2; ctx.fill(); ctx.lineWidth = l * 0.07; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
    ctx.fillStyle = c1;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(0, 0, l * 0.46, k * Math.PI / 2, k * Math.PI / 2 + 0.7); ctx.arc(0, 0, l * 0.3, k * Math.PI / 2 + 0.7, k * Math.PI / 2, true); ctx.fill(); }
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, l * 0.29, 0, Math.PI * 2); ctx.clip();
    cara(ctx, aspecto.cara, -l * 0.3, -l * 0.3, l * 0.6); ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, l * 0.29, 0, Math.PI * 2); ctx.lineWidth = l * 0.05; ctx.stroke();
    return;
  }
  if (modo === 'ovni') {
    ctx.save(); ctx.beginPath(); ctx.arc(0, -l * 0.02, l * 0.3, Math.PI, 0); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#bfefff'; ctx.fillRect(-l, -l, 2 * l, 2 * l);
    cara(ctx, aspecto.cara, -l * 0.24, -l * 0.3, l * 0.48); ctx.restore();
    ctx.beginPath(); ctx.arc(0, -l * 0.02, l * 0.3, Math.PI, 0); ctx.lineWidth = l * 0.06; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, l * 0.06, l * 0.6, l * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = c1; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, l * 0.22, l * 0.34, l * 0.1, 0, 0, Math.PI);
    ctx.fillStyle = c2; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(k * l * 0.2, l * 0.07, l * 0.04, 0, 7); ctx.fill(); }
    return;
  }
  if (modo === 'onda') {
    ctx.beginPath(); ctx.moveTo(l * 0.5, 0); ctx.lineTo(-l * 0.38, -l * 0.36); ctx.lineTo(-l * 0.2, 0); ctx.lineTo(-l * 0.38, l * 0.36); ctx.closePath();
    ctx.fillStyle = c1; ctx.fill(); ctx.lineWidth = l * 0.08; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(l * 0.24, 0); ctx.lineTo(-l * 0.2, -l * 0.17); ctx.lineTo(-l * 0.1, 0); ctx.lineTo(-l * 0.2, l * 0.17); ctx.closePath();
    ctx.fillStyle = c2; ctx.fill();
    return;
  }
  if (modo === 'robot' || modo === 'arana') {
    const paso = Math.sin(t * 22) * (extra.enPiso ? 1 : 0.2);
    ctx.strokeStyle = '#0b0b12'; ctx.lineWidth = l * 0.09; ctx.lineCap = 'round';
    const piernas = modo === 'robot' ? [[-0.18, paso], [0.18, -paso]] : [[-0.4, paso], [-0.18, -paso], [0.18, paso], [0.4, -paso]];
    for (const [px, ph] of piernas) {
      ctx.beginPath();
      if (modo === 'robot') { ctx.moveTo(px * l, l * 0.1); ctx.lineTo(px * l + ph * l * 0.12, l * 0.3); ctx.lineTo(px * l + ph * l * 0.12 + l * 0.1, l * 0.48); }
      else { ctx.moveTo(px * l * 0.6, l * 0.1); ctx.quadraticCurveTo(px * l * 1.3, l * 0.05 + ph * l * 0.08, px * l * 1.35, l * 0.5); }
      ctx.stroke();
    }
    ctx.strokeStyle = c2; ctx.lineWidth = l * 0.045;
    for (const [px, ph] of piernas) {
      ctx.beginPath();
      if (modo === 'robot') { ctx.moveTo(px * l, l * 0.1); ctx.lineTo(px * l + ph * l * 0.12, l * 0.3); ctx.lineTo(px * l + ph * l * 0.12 + l * 0.1, l * 0.48); }
      else { ctx.moveTo(px * l * 0.6, l * 0.1); ctx.quadraticCurveTo(px * l * 1.3, l * 0.05 + ph * l * 0.08, px * l * 1.35, l * 0.5); }
      ctx.stroke();
    }
    ctx.save(); ctx.translate(0, -l * 0.12); cubo(ctx, l * (modo === 'robot' ? 0.72 : 0.62), aspecto); ctx.restore();
  }
}

function pincho(ctx, o, col, chico) {
  const h = chico ? B * 0.5 : B, x = o.x, base = o.arriba ? o.y : o.y + B;
  const punta = o.arriba ? base + h : base - h;
  ctx.beginPath(); ctx.moveTo(x + 1, base); ctx.lineTo(x + B / 2, punta); ctx.lineTo(x + B - 1, base); ctx.closePath();
  const g = ctx.createLinearGradient(0, base, 0, punta);
  g.addColorStop(0, '#050508'); g.addColorStop(1, '#2a2b3a');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.stroke();
}

function sierra(ctx, o, t, col) {
  ctx.save(); ctx.translate(o.cx, o.cy); ctx.rotate(-t * 6);
  const R = B * 0.62;
  ctx.beginPath();
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, r = k % 2 ? R * 0.78 : R; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fillStyle = '#101018'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * 0.45, 0, 7); ctx.strokeStyle = alfa(col, 0.7); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * 0.14, 0, 7); ctx.fillStyle = col; ctx.fill();
  ctx.restore();
}

function anillo(ctx, x, y, r, color, ancho, brillo = 14) {
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = (brillo) * LUZ.f;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = ancho; ctx.strokeStyle = color; ctx.stroke(); ctx.restore();
}

function portal(ctx, o, t) {
  let color, alto = B * 3, etiqueta = null;
  if (o.modo) color = PORTALES[o.modo];
  else if (o.grav) { color = o.grav === -1 ? '#ffe23d' : '#38c8ff'; etiqueta = o.grav === -1 ? '⇅' : '⇵'; }
  else { color = VELS[o.vel]; alto = B * 2.2; }
  // el portal entero queda entre el piso y el techo
  const cx = o.x + B / 2, cy = Math.max(alto / 2 + 2, Math.min(TECHO - alto / 2 - 2, o.cy));
  ctx.save();
  if (o.vel) {
    // flechas de velocidad: más flechas = más rápido
    const n = Math.max(1, o.vel - 1);
    ctx.lineWidth = 4; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 12 * LUZ.f; ctx.lineJoin = 'round';
    for (let k = 0; k < n; k++) {
      const dx = (k - (n - 1) / 2) * 11 + (o.vel === 1 ? -4 : 0);
      ctx.beginPath(); ctx.moveTo(cx + dx - 6, cy + alto / 2.6); ctx.lineTo(cx + dx + (o.vel === 1 ? -6 : 6), cy); ctx.lineTo(cx + dx - 6, cy - alto / 2.6); ctx.stroke();
    }
    ctx.restore(); return;
  }
  // un solo aro ovalado, un poco inclinado, con la banda rayada (como un anillo de luz visto de costado)
  const rx = B * 0.62, ry = alto / 2, inc = -0.12;
  ctx.translate(cx, cy); ctx.rotate(inc);
  // adentro: un velo del color que late
  const v = ctx.createRadialGradient(0, 0, 2, 0, 0, ry);
  v.addColorStop(0, alfa(color, 0.32 + 0.12 * Math.sin(t * 6))); v.addColorStop(1, alfa(color, 0.04));
  ctx.fillStyle = v; ctx.beginPath(); ctx.ellipse(0, 0, rx - 5, ry - 5, 0, 0, 7); ctx.fill();
  // la banda: gruesa, oscura por dentro y con borde de neón
  ctx.shadowColor = color; ctx.shadowBlur = 22 * LUZ.f;
  ctx.lineWidth = 11; ctx.strokeStyle = mezclar(color, '#0a0614', 0.72);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  // rayas de la banda, que corren despacio alrededor del aro
  ctx.lineWidth = 2; ctx.strokeStyle = alfa(mezclar(color, '#ffffff', 0.25), 0.85);
  const rayas = 22, corre = (t * 0.6) % (1 / rayas);
  for (let k = 0; k < rayas; k++) {
    const a = (k / rayas + corre) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(ca * (rx - 4.5), sa * (ry - 4.5)); ctx.lineTo(ca * (rx + 4.5), sa * (ry + 4.5)); ctx.stroke();
  }
  // bordes claros de la banda
  ctx.shadowColor = color; ctx.shadowBlur = 10 * LUZ.f;
  ctx.lineWidth = 2.2; ctx.strokeStyle = mezclar(color, '#ffffff', 0.55);
  ctx.beginPath(); ctx.ellipse(0, 0, rx + 5.5, ry + 5.5, 0, 0, 7); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.strokeStyle = alfa(mezclar(color, '#ffffff', 0.4), 0.8);
  ctx.beginPath(); ctx.ellipse(0, 0, rx - 5.5, ry - 5.5, 0, 0, 7); ctx.stroke();
  // un brillo que da la vuelta
  const b = t * 2.2;
  ctx.lineWidth = 3.5; ctx.strokeStyle = alfa('#ffffff', 0.9); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(0, 0, rx + 5.5, ry + 5.5, 0, b, b + 0.5); ctx.stroke();
  ctx.shadowBlur = 0;
  if (etiqueta) {
    ctx.rotate(-inc); ctx.scale(1, -1);
    ctx.fillStyle = '#fff'; ctx.font = '900 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(etiqueta, 0, 0);
  }
  ctx.restore();
}

// moneda dorada con una estrella en relieve; gira despacito sobre su eje
function estrella(ctx, r, ri) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? ri : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  ctx.closePath();
}
function moneda(ctx, o, t) {
  const cx = o.x + B / 2, cy = o.y + B / 2, a = 0.55 + 0.45 * Math.abs(Math.cos(t * 1.8));
  const R = B * 0.62;
  ctx.save(); ctx.translate(cx, cy + Math.sin(t * 3) * 2); ctx.scale(a, 1);
  ctx.shadowColor = '#ffd13d'; ctx.shadowBlur = 18 * LUZ.f;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = '#1a1000'; ctx.fill();
  ctx.shadowBlur = 0;
  const g = ctx.createLinearGradient(0, R, 0, -R);
  g.addColorStop(0, '#ffe36a'); g.addColorStop(0.55, '#ffbf1a'); g.addColorStop(1, '#e08a00');
  ctx.beginPath(); ctx.arc(0, 0, R - 2.5, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#a85f00'; ctx.beginPath(); ctx.arc(0, 0, R - 6, 0, 7); ctx.stroke();
  const h = ctx.createLinearGradient(0, R, 0, -R);
  h.addColorStop(0, '#ffcf3a'); h.addColorStop(1, '#f0a000');
  ctx.beginPath(); ctx.arc(0, 0, R - 7, 0, 7); ctx.fillStyle = h; ctx.fill();
  // estrella hundida: sombra abajo y luz arriba
  ctx.save(); ctx.translate(0, -0.8); estrella(ctx, R * 0.62, R * 0.27); ctx.fillStyle = '#7a4200'; ctx.fill(); ctx.restore();
  estrella(ctx, R * 0.58, R * 0.25); ctx.fillStyle = '#c07800'; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = alfa('#ffe9a0', 0.7); ctx.stroke();
  // brillo
  ctx.fillStyle = alfa('#ffffff', 0.55);
  ctx.beginPath(); ctx.ellipse(-R * 0.35, R * 0.45, R * 0.28, R * 0.1, -0.5, 0, 7); ctx.fill();
  ctx.restore();
}

// orbe plano: aro de afuera, disco de color y centro blanco. Late siempre (también después de usarlo).
function orbe(ctx, o, t, usado, pulso) {
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2, col = ORBES[o.color];
  const R = B * 0.5;
  ctx.save();
  // onda que sale del orbe todo el tiempo
  for (let k = 0; k < 2; k++) {
    const f = (t * 1.2 + k / 2) % 1;
    ctx.globalAlpha = (1 - f) * 0.55;
    ctx.lineWidth = 2; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(cx, cy, R + 2 + f * 14, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // aro de afuera, grueso y claro
  ctx.shadowColor = col; ctx.shadowBlur = 16 * LUZ.f;
  ctx.lineWidth = 3.5; ctx.strokeStyle = mezclar(col, '#ffffff', 0.55);
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  // marquitas que giran sobre el aro
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) { const a = t * 2.5 + (k * Math.PI * 2) / 3; ctx.beginPath(); ctx.arc(cx, cy, R + 4.5, a, a + 0.55); ctx.stroke(); }
  // disco y centro
  const r = R * 0.62 * (1 + pulso * 0.08);
  ctx.beginPath(); ctx.arc(cx, cy, R - 3, 0, 7); ctx.fillStyle = alfa('#05030c', 0.55); ctx.fill();
  ctx.shadowColor = col; ctx.shadowBlur = 14 * LUZ.f;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = col; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, 7); ctx.fillStyle = mezclar(col, '#ffffff', 0.8); ctx.fill();
  // recién usado: un destello extra (no se apaga)
  if (usado) { ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 10); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, 7); ctx.stroke(); }
  ctx.restore();
}

// cadena colgante (adorno): eslabones alternados
function cadena(ctx, o, col) {
  ctx.save(); ctx.lineWidth = 2.2; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 6 * LUZ.f;
  const cx = o.x + B / 2;
  for (let k = 0; k < 3; k++) {
    const y = o.y + 5 + k * 10;
    ctx.beginPath();
    if (k % 2) { ctx.moveTo(cx, y - 4); ctx.lineTo(cx, y + 4); }
    else ctx.ellipse(cx, y, 3.2, 5.5, 0, 0, 7);
    ctx.stroke();
  }
  ctx.restore();
}

function pad(ctx, o, t, usado) {
  const col = ORBES[o.color], cx = o.x + o.w / 2;
  const arriba = true;
  ctx.save(); ctx.globalAlpha = usado ? 0.5 : 1;
  ctx.shadowColor = col; ctx.shadowBlur = 16 * LUZ.f;
  ctx.beginPath(); ctx.ellipse(cx, o.y, o.w / 2, 7, 0, 0, Math.PI, !arriba); ctx.fillStyle = col; ctx.fill();
  ctx.shadowBlur = 0;
  for (let k = 0; k < 3; k++) {
    const f = (t * 1.6 + k / 3) % 1;
    ctx.globalAlpha = (1 - f) * 0.5; ctx.fillStyle = col;
    ctx.fillRect(cx - 4 + (k - 1) * 8, o.y + 6 + f * 26, 2.5, 4);
  }
  ctx.restore();
}

// bloque de neón: relleno oscuro, una baldosa por casillero con su cuadrado adentro y el borde que brilla
function bloque(ctx, o, relleno, borde, color) {
  const g = ctx.createLinearGradient(0, o.y + o.h, 0, o.y);
  g.addColorStop(0, mezclar(relleno, color, 0.2)); g.addColorStop(1, relleno);
  ctx.fillStyle = g; ctx.fillRect(o.x, o.y, o.w, o.h);
  ctx.lineWidth = 1.2; ctx.strokeStyle = alfa(borde, 0.3);
  for (let x = o.x + B; x < o.x + o.w - 1; x += B) { ctx.beginPath(); ctx.moveTo(x, o.y + 2); ctx.lineTo(x, o.y + o.h - 2); ctx.stroke(); }
  if (o.h >= B) {
    ctx.strokeStyle = alfa(borde, 0.38); ctx.lineWidth = 1.5;
    for (let x = o.x; x < o.x + o.w - 1; x += B) {
      ctx.strokeRect(x + 6, o.y + 6, B - 12, o.h - 12);
      ctx.fillStyle = alfa(color, 0.1); ctx.fillRect(x + 6, o.y + 6, B - 12, o.h - 12);
    }
  }
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 10 * LUZ.f;
  ctx.lineWidth = 2.4; ctx.strokeStyle = borde; ctx.strokeRect(o.x + 1.2, o.y + 1.2, o.w - 2.4, o.h - 2.4); ctx.restore();
}

// --------------------------------------------------------------- fondo
function fondo(ctx, cam, pal, camX, pulso, t) {
  const { W, H } = cam;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  const navidad = navidadActiva();
  g.addColorStop(0, navidad ? '#102e23' : mezclar(pal.oscuro, '#000000', 0.25));
  g.addColorStop(1, navidad ? mezclar(pal.oscuro, '#703342', .65) : mezclar(pal.color, pal.oscuro, 0.35));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // capa lejana: cuadrados grandes con borde, como baldosas de un pizarrón gigante
  const s = cam.s, lado = 150 * s, off = -(camX * s * 0.12) % lado;
  ctx.save();
  ctx.globalAlpha = 0.16 + pulso * 0.06;
  ctx.strokeStyle = pal.acento; ctx.lineWidth = 2;
  for (let x = off - lado; x < W + lado; x += lado) for (let y = -lado * 0.3; y < H; y += lado) {
    rr(ctx, x + 8 * s, y + 8 * s, lado - 16 * s, lado - 16 * s, 10 * s); ctx.stroke();
  }
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = pal.acento;
  const k0 = Math.floor((camX * 0.12) / 150);
  for (let k = k0 - 1; k < k0 + W / lado + 2; k++) {
    const h = ((k * 7919) % 13) / 13;
    if (h < 0.35) { const x = k * lado - camX * s * 0.12, y = (h * 3) * lado * 0.6; rr(ctx, x + 8 * s, y + 8 * s, lado - 16 * s, lado - 16 * s, 10 * s); ctx.fill(); }
  }
  ctx.restore();
  // capa media: siluetas de edificios del colegio
  ctx.save();
  const base = cam.piso, par = 0.35;
  ctx.fillStyle = alfa(mezclar(pal.oscuro, '#000000', 0.3), 0.7);
  const ancho = 90;
  const i0 = Math.floor((camX * par) / ancho) - 1;
  for (let i = i0; i < i0 + W / (ancho * s) + 3; i++) {
    const h = 60 + (((i * 2654435761) >>> 0) % 120);
    const x = (i * ancho - camX * par) * s;
    ctx.fillRect(x, base - h * s, (ancho - 6) * s, h * s);
    if (((i * 31) >>> 0) % 4 === 0) { ctx.fillRect(x + 30 * s, base - (h + 30) * s, 10 * s, 30 * s); }
  }
  ctx.fillStyle = alfa(pal.acento, 0.12);
  for (let i = i0; i < i0 + W / (ancho * s) + 3; i++) {
    const h = 60 + (((i * 2654435761) >>> 0) % 120), x = (i * ancho - camX * par) * s;
    for (let y = 16; y < h - 10; y += 22) for (let wx = 12; wx < ancho - 20; wx += 20) if ((((i * 13 + y * 7 + wx) * 2654435761) >>> 0) % 3 === 0) ctx.fillRect(x + wx * s, base - (h - y) * s, 9 * s, 6 * s);
  }
  ctx.restore();
  if (navidad) {
    const colores = ['#ffe3a6', '#ce7885', '#9edbb2'];
    ctx.globalAlpha = .77;
    for (let i = 0; i <= 27; i++) {
      const x = W * i / 27, y = H * .095 + Math.sin(i * .61) * 6;
      ctx.fillStyle = colores[i % 3];
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  void t;
}

// piso o techo: una franja con baldosas que se mueven con la cámara y una línea brillante
function suelo(ctx, cam, pal, camX, pulso, yPantalla, haciaAbajo) {
  const { W, H, s } = cam;
  const alto = haciaAbajo ? H - yPantalla : yPantalla;
  if (alto <= 0) return;
  const y0 = haciaAbajo ? yPantalla : 0;
  const g = ctx.createLinearGradient(0, yPantalla, 0, haciaAbajo ? H : 0);
  g.addColorStop(0, mezclar(pal.color, pal.oscuro, 0.45)); g.addColorStop(1, mezclar(pal.oscuro, '#000000', 0.5));
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, alto);
  const lado = 4 * B * s, off = -(camX * s) % lado;
  ctx.strokeStyle = alfa('#000000', 0.25); ctx.lineWidth = 2;
  for (let x = off; x < W + lado; x += lado) {
    ctx.strokeRect(x + 4, haciaAbajo ? yPantalla + 6 : yPantalla - lado + 2, lado - 8, lado - 8);
  }
  ctx.save();
  const lg = ctx.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, alfa('#ffffff', 0)); lg.addColorStop(0.5, alfa('#ffffff', 0.95)); lg.addColorStop(1, alfa('#ffffff', 0));
  ctx.shadowColor = pal.acento; ctx.shadowBlur = (10 + pulso * 14) * LUZ.f;
  ctx.fillStyle = lg; ctx.fillRect(0, yPantalla - 1.5, W, 3);
  ctx.restore();
}

// --------------------------------------------------------------- la meta
// Pared de luz al final del nivel: columna blanca, rayos que suben y un remolino en el medio. `fuerza` (0 a 1)
// crece mientras se traga al jugador.
export const META_DX = 45;
function meta(ctx, x, t, fuerza, pal) {
  const cx = x + META_DX, cy = TECHO / 2;
  ctx.save();
  // resplandor que avisa desde lejos
  // (solo hasta el borde: del otro lado no hay ninguna pared blanca, sigue el fondo del nivel)
  const g = ctx.createLinearGradient(x - 160, 0, cx, 0);
  g.addColorStop(0, alfa(pal.acento, 0)); g.addColorStop(1, alfa(pal.acento, 0.22 + 0.25 * fuerza));
  ctx.fillStyle = g; ctx.fillRect(x - 160, -60, cx - x + 160, TECHO + 120);
  // rayos de luz que suben
  for (let k = 0; k < 14; k++) {
    const f = (t * (0.5 + (k % 5) * 0.13) + k * 0.37) % 1;
    const rx = x - 120 + ((k * 53) % 150), ry = -40 + f * (TECHO + 80);
    ctx.fillStyle = alfa(k % 2 ? '#ffffff' : pal.acento, 0.5 * (1 - Math.abs(f - 0.5) * 2));
    ctx.fillRect(rx, ry, 3 + (k % 3), 30 + (k % 4) * 14);
  }
  // borde con brillo
  ctx.shadowColor = pal.acento; ctx.shadowBlur = (30 + 30 * fuerza) * LUZ.f;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 3, -60, 6, TECHO + 120);
  // remolino
  const radio = 46 + 30 * fuerza;
  ctx.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const rr = radio * (0.25 + k * 0.13), giro = t * (2.4 + fuerza * 9) * (k % 2 ? -1 : 1) + k;
    ctx.lineWidth = 3 + fuerza * 2; ctx.strokeStyle = alfa(k % 2 ? pal.acento : '#ffffff', 0.35 + 0.5 * fuerza);
    ctx.beginPath(); ctx.arc(cx, cy, rr, giro, giro + Math.PI * (0.7 + 0.15 * k)); ctx.stroke();
  }
  const n = ctx.createRadialGradient(cx, cy, 0, cx, cy, radio);
  n.addColorStop(0, alfa('#ffffff', 0.95)); n.addColorStop(0.4, alfa(pal.acento, 0.35 + 0.4 * fuerza)); n.addColorStop(1, alfa(pal.acento, 0));
  ctx.shadowBlur = 0; ctx.fillStyle = n; ctx.beginPath(); ctx.arc(cx, cy, radio, 0, 7); ctx.fill();
  ctx.restore();
}

// --------------------------------------------------------------- escena completa
// estado: { nivel, p (jugador), camX, camY, aspecto, t, pulso, particulas, estela, checkpoints, techo, intento, ... }
export function dibujar(ctx, cam, e) {
  const { nivel, p, aspecto, t } = e;
  const pal = paletaEn(nivel, e.camX + 200);
  const s = cam.s, pulso = e.pulso || 0;
  const aPantallaX = (x) => (x - e.camX) * s;
  const aPantallaY = (y) => cam.piso - (y - e.camY) * s;
  fondo(ctx, cam, pal, e.camX, pulso, t);

  // mundo: y para arriba
  ctx.save();
  ctx.translate(-e.camX * s, cam.piso + e.camY * s);
  ctx.scale(s, -s);
  const xMin = e.camX - 2 * B, xMax = e.camX + cam.W / s + 2 * B;

  const borde = mezclar(pal.color, '#ffffff', 0.45);
  const relleno = mezclar(pal.oscuro, '#000000', 0.35);
  const c0 = Math.max(0, Math.floor(xMin / B) - 6);
  const desde = c0 < nivel.porColumna.length ? nivel.porColumna[c0] : nivel.objetos.length;
  const flotantes = [];
  // primero los bloques (con borde de neón y la grilla adentro)
  for (let i = desde; i < nivel.objetos.length; i++) {
    const o = nivel.objetos[i];
    if (o.x > xMax) break;
    if (o.x + o.w < xMin) continue;
    if (o.tipo !== 'bloque') { flotantes.push(o); continue; }
    bloque(ctx, o, relleno, borde, pal.color);
  }
  const usados = p ? p.usados : new Set();
  for (const o of flotantes) if (o.tipo === 'cadena') cadena(ctx, o, borde);
  for (const o of flotantes) {
    if (o.tipo === 'pincho') pincho(ctx, o, borde, o.chico);
    else if (o.tipo === 'sierra') sierra(ctx, o, t, borde);
    else if (o.tipo === 'moneda') { if (!(p && p.monedas & o.bit)) moneda(ctx, o, t); }
    else if (o.tipo === 'orbe') orbe(ctx, o, t, usados.has(o.i), pulso);
    else if (o.tipo === 'pad') pad(ctx, o, t, usados.has(o.i));
    else if (o.tipo === 'portal') portal(ctx, o, t);
  }
  // los bloques falsos van encima de todo: esconden las monedas (se ven casi iguales a uno de verdad)
  for (const o of flotantes) if (o.tipo === 'falso') { ctx.save(); ctx.globalAlpha = 0.94; bloque(ctx, o, relleno, borde, pal.color); ctx.restore(); }
  // fin del nivel: la pared de luz que se traga al jugador
  if (nivel.largo - 170 < xMax && !nivel.sinMeta) meta(ctx, nivel.largo, t, e.succion || 0, pal);
  // puntos de práctica
  for (const c of e.checkpoints || []) {
    ctx.save(); ctx.translate(c.x + TAM / 2, c.y + TAM / 2); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#4dff7c'; ctx.strokeStyle = '#0b0b12'; ctx.lineWidth = 2;
    ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14); ctx.restore();
  }
  // texto del intento, escrito en el mundo al principio (como un cartel)
  if (e.intento && e.inicioIntentoX != null) {
    ctx.save(); ctx.scale(1, -1);
    ctx.font = '900 34px system-ui'; ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = '#ffffff';
    const tx = e.inicioIntentoX + 430, ty = -(TECHO * 0.62);
    ctx.strokeText(`Intento ${e.intento}`, tx, ty); ctx.fillText(`Intento ${e.intento}`, tx, ty);
    ctx.restore();
  }
  // estela de la onda y partículas
  if (e.estela && e.estela.length > 1) {
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.shadowColor = aspecto.c2; ctx.shadowBlur = 10 * LUZ.f;
    ctx.strokeStyle = alfa(aspecto.c2, 0.9); ctx.lineWidth = 7;
    ctx.beginPath(); e.estela.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }
  for (const q of e.particulas || []) {
    ctx.globalAlpha = Math.max(0, q.vida / q.max);
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x - q.t / 2, q.y - q.t / 2, q.t, q.t);
  }
  ctx.globalAlpha = 1;
  // el rayo de la araña
  const dSalto = p && p.salto ? p.t - p.salto.t : 9;
  if (p && !p.muerto && dSalto < 0.24) {
    const k = 1 - dSalto / 0.24;
    const y0 = Math.min(p.salto.desde, p.y), y1 = Math.max(p.salto.desde, p.y) + TAM;
    ctx.save();
    // el rayo: ancho al principio y se afina
    const g = ctx.createLinearGradient(p.x, 0, p.x + TAM, 0);
    g.addColorStop(0, alfa(aspecto.c2, 0)); g.addColorStop(0.5, alfa('#ffffff', 0.95 * k)); g.addColorStop(1, alfa(aspecto.c2, 0));
    ctx.shadowColor = aspecto.c2; ctx.shadowBlur = 22 * LUZ.f;
    const ancho = TAM * (0.35 + 0.65 * k);
    ctx.fillStyle = g; ctx.fillRect(p.x + TAM / 2 - ancho / 2 - 6, y0, ancho + 12, y1 - y0);
    ctx.fillStyle = alfa(aspecto.c2, 0.55 * k); ctx.fillRect(p.x + TAM / 2 - 2, y0, 4, y1 - y0);
    // fantasmas a lo largo del camino
    for (let j = 1; j <= 3; j++) {
      const fy = p.salto.desde + (p.y - p.salto.desde) * (j / 4);
      ctx.globalAlpha = 0.35 * k * (1 - j / 5);
      ctx.save(); ctx.translate(p.x + TAM / 2, fy + TAM / 2); ctx.scale(1, p.grav === 1 ? -1 : 1);
      icono(ctx, p.modo, TAM, aspecto, t, { enPiso: false }); ctx.restore();
    }
    ctx.restore();
  }
  // el jugador
  if (p && !p.muerto && !e.oculto) {
    ctx.save();
    ctx.translate(p.x + TAM / 2, p.y + TAM / 2);
    // la nave, la onda y el OVNI apuntan para donde van; el resto gira como rueda
    ctx.rotate((['nave', 'onda', 'ovni'].includes(p.modo) ? 1 : -1) * p.rot);
    if (e.escala != null) ctx.scale(e.escala, e.escala);
    // la araña llega aplastada y rebota
    const ap = p.modo === 'arana' && dSalto < 0.16 ? Math.sin((dSalto / 0.16) * Math.PI) * 0.35 : 0;
    ctx.scale(1 + ap, 1 - ap);
    ctx.scale(1, p.grav === -1 && p.modo !== 'bola' ? 1 : -1);
    icono(ctx, p.modo, TAM, aspecto, t, { enPiso: p.enPiso });
    ctx.restore();
  }
  ctx.restore();

  // piso y techo (encima de todo lo del mundo, para tapar lo que sale)
  const yPiso = aPantallaY(0), yTecho = aPantallaY(TECHO);
  suelo(ctx, cam, pal, e.camX, pulso, yPiso, true);
  if (e.techo > 0.01) {
    ctx.save(); ctx.globalAlpha = Math.min(1, e.techo);
    suelo(ctx, cam, pal, e.camX, pulso, yTecho, false);
    ctx.restore();
  }
  // fogonazo al morir o al cruzar un portal
  if (e.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${e.flash * 0.5})`; ctx.fillRect(0, 0, cam.W, cam.H); }
  void aPantallaX;
}

// --------------------------------------------------------------- partículas
export function chispas(lista, x, y, color, n, fuerza = 260, vida = 0.6, tam = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = fuerza * (0.3 + Math.random());
    lista.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: vida * (0.5 + Math.random() * 0.5), max: vida, color, t: tam * (0.5 + Math.random()) });
  }
}
export function moverParticulas(lista, dt) {
  for (const q of lista) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 600 * dt * (q.g ?? 1); q.vida -= dt; }
  for (let i = lista.length - 1; i >= 0; i--) if (lista[i].vida <= 0) lista.splice(i, 1);
}

// --------------------------------------------------------------- distintivo de dificultad (para el selector)
export function dificultad(ctx, estrellas, l) {
  const colores = { 2: '#38c8ff', 4: '#4dff7c', 6: '#ffd13d', 8: '#ff6a2b', 10: '#ff3d6a' };
  const col = colores[estrellas] || '#ffffff';
  ctx.save(); ctx.translate(l / 2, l / 2);
  ctx.shadowColor = col; ctx.shadowBlur = 16 * LUZ.f;
  ctx.beginPath();
  const puntas = 4 + estrellas / 2;
  for (let k = 0; k < puntas * 2; k++) { const a = (k / (puntas * 2)) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? l * 0.36 : l * 0.47; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#0b0b12'; ctx.stroke();
  // carita según la dificultad
  ctx.beginPath(); ctx.arc(0, 0, l * 0.28, 0, 7); ctx.fillStyle = mezclar(col, '#ffffff', 0.35); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0b0b12';
  const enojo = (estrellas - 2) / 8;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * l * 0.1, -l * 0.04, l * 0.035, 0, 7); ctx.fill();
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx * l * 0.16, -l * 0.12 - enojo * l * 0.04 * -1); ctx.lineTo(sx * l * 0.05, -l * 0.12 + enojo * l * 0.06); ctx.stroke();
  }
  ctx.beginPath();
  if (enojo < 0.3) ctx.arc(0, l * 0.06, l * 0.1, 0.2, Math.PI - 0.2);
  else if (enojo < 0.6) { ctx.moveTo(-l * 0.09, l * 0.12); ctx.lineTo(l * 0.09, l * 0.12); }
  else ctx.arc(0, l * 0.18, l * 0.1, Math.PI + 0.3, -0.3);
  ctx.stroke();
  ctx.restore();
}
