// Texturas dibujadas en canvas: no se descarga ninguna imagen para la ciudad.
// El atlas de fachadas tiene 4x4 celdas de 256 px; cada cara de edificio repite una celda (ver ciudad.js).
import * as T from 'three';
import { azar } from '../../../lib/mapa.js';

export const CELDAS = {
  edificio: 0, torre: 1, casa: 2, galpon: 3, vidriera: 4, terraza: 5, tejas: 6, ladrillo: 7,
  ciego: 8, porton: 9, torre2: 10, oficina: 11,
};
// metros que ocupa una repetición de cada celda (ancho, alto)
export const TAMANO = {
  edificio: [4, 3.5], torre: [3, 3.6], casa: [4, 3], galpon: [3, 4], vidriera: [5, 4.5], terraza: [8, 8], tejas: [3, 3],
  ladrillo: [4, 3.5], ciego: [4, 3.5], porton: [8, 6], torre2: [3.2, 3.6], oficina: [4, 3.6],
};
const N = 4, S = 256;

function lienzo(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ruido(ctx, w, h, cantidad, alfa, r) {
  for (let i = 0; i < cantidad; i++) {
    const v = Math.floor(r() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alfa})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

// Atlas de fachadas (color) y su versión de noche (ventanas encendidas).
export function atlasFachadas() {
  const c = lienzo(S * N), e = lienzo(S * N), ctx = c.getContext('2d'), ex = e.getContext('2d');
  const r = azar(99);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, S * N, S * N);
  const celda = (i, fn) => { const x = (i % N) * S, y = Math.floor(i / N) * S; ctx.save(); ctx.translate(x, y); ex.save(); ex.translate(x, y); fn(ctx, ex); ctx.restore(); ex.restore(); };
  const pared = (g, tono = '#ece7df') => { g.fillStyle = tono; g.fillRect(0, 0, S, S); ruido(g, S, S, 900, .05, r); };
  const luz = (g, x, y, w, h) => { if (r() < .55) { const t = ['#ffd68a', '#ffe9b8', '#fff3d6', '#b9dcff'][Math.floor(r() * 4)]; g.fillStyle = t; g.fillRect(x, y, w, h); } };
  // 0 edificio: ventana con marco y alféizar
  celda(CELDAS.edificio, (g, l) => {
    pared(g);
    g.fillStyle = '#d6cfc5'; g.fillRect(0, S - 18, S, 18);
    g.fillStyle = '#f7f3ee'; g.fillRect(54, 44, 148, 160);
    g.fillStyle = '#2d3a4c'; g.fillRect(64, 54, 128, 140);
    g.fillStyle = '#4a6582'; g.fillRect(64, 54, 128, 46);
    g.fillStyle = '#f7f3ee'; g.fillRect(124, 54, 8, 140); g.fillRect(64, 118, 128, 6);
    g.fillStyle = '#bfb6aa'; g.fillRect(48, 196, 160, 12);
    luz(l, 64, 54, 128, 140); l.fillStyle = '#000'; l.fillRect(124, 54, 8, 140);
  });
  // 1 torre: muro cortina de vidrio
  celda(CELDAS.torre, (g, l) => {
    const grad = g.createLinearGradient(0, 0, S, S); grad.addColorStop(0, '#7fa7c9'); grad.addColorStop(.5, '#b8d4ea'); grad.addColorStop(1, '#5f86ab');
    g.fillStyle = grad; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(90, 0); g.lineTo(0, 150); g.fill();
    g.fillStyle = '#d9dee3'; g.fillRect(0, 0, 10, S); g.fillRect(0, S - 26, S, 26);
    for (const x of [10, 133]) luz(l, x + 4, 6, 115, 220);
  });
  // 2 casa: ventana con postigos
  celda(CELDAS.casa, (g, l) => {
    pared(g, '#f2ede6');
    g.fillStyle = '#6f4f3a'; g.fillRect(48, 70, 30, 110); g.fillRect(178, 70, 30, 110);
    g.fillStyle = '#fff'; g.fillRect(78, 66, 100, 118);
    g.fillStyle = '#3b4c5e'; g.fillRect(86, 74, 84, 102);
    g.fillStyle = '#fff'; g.fillRect(125, 74, 6, 102);
    luz(l, 86, 74, 84, 102);
  });
  // 3 galpón: chapa acanalada
  celda(CELDAS.galpon, (g) => {
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) { g.fillStyle = '#c2c2c2'; g.fillRect(x, 0, 6, S); g.fillStyle = '#efefef'; g.fillRect(x + 6, 0, 3, S); }
    g.fillStyle = 'rgba(120,80,50,.18)'; for (let i = 0; i < 12; i++) g.fillRect(r() * S, S - r() * 80, 4, 60);
  });
  // 4 vidriera de planta baja
  celda(CELDAS.vidriera, (g, l) => {
    pared(g, '#e4ddd2');
    g.fillStyle = '#26303a'; g.fillRect(14, 40, 228, 200);
    const grad = g.createLinearGradient(0, 40, 0, 240); grad.addColorStop(0, '#5f7f9c'); grad.addColorStop(1, '#2d3f50');
    g.fillStyle = grad; g.fillRect(22, 48, 212, 186);
    g.fillStyle = '#e4ddd2'; g.fillRect(124, 48, 8, 186);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(30, 56, 40, 170);
    l.fillStyle = '#ffe3a8'; l.fillRect(22, 48, 212, 186); l.fillStyle = '#000'; l.fillRect(124, 48, 8, 186);
  });
  // 5 terraza (techo plano)
  celda(CELDAS.terraza, (g) => { g.fillStyle = '#b9b4ab'; g.fillRect(0, 0, S, S); ruido(g, S, S, 3000, .12, r); g.strokeStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i <= S; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); } });
  // 6 tejas
  celda(CELDAS.tejas, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S); for (let y = 0; y < S; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < S; x += 32) { g.fillStyle = '#d8d8d8'; g.beginPath(); g.arc(x + 16, y + 30, 16, Math.PI, 0); g.fill(); g.fillStyle = '#b8b8b8'; g.fillRect(x, y + 28, 32, 4); } });
  // 7 ladrillo con ventana
  celda(CELDAS.ladrillo, (g, l) => {
    g.fillStyle = '#b5654a'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < S; x += 32) { g.fillStyle = `hsl(14,${40 + r() * 15}%,${40 + r() * 10}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
    g.fillStyle = '#efe7dc'; g.fillRect(60, 50, 136, 150);
    g.fillStyle = '#2b3646'; g.fillRect(68, 58, 120, 134);
    g.fillStyle = '#efe7dc'; g.fillRect(124, 58, 8, 134);
    luz(l, 68, 58, 120, 134); l.fillStyle = '#000'; l.fillRect(124, 58, 8, 134);
  });
  // 8 pared ciega (costados)
  celda(CELDAS.ciego, (g) => { pared(g); g.fillStyle = '#d6cfc5'; g.fillRect(0, S - 14, S, 14); });
  // 9 portón de galpón
  celda(CELDAS.porton, (g) => {
    g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#9aa1a8'; g.fillRect(28, 50, 200, 206);
    for (let y = 56; y < S; y += 14) { g.fillStyle = '#7f868d'; g.fillRect(28, y, 200, 3); }
    g.fillStyle = '#f2c230'; for (let x = 28; x < 228; x += 28) g.fillRect(x, 40, 14, 10);
  });
  // 10 torre oscura con franjas
  celda(CELDAS.torre2, (g, l) => {
    g.fillStyle = '#273848'; g.fillRect(0, 0, S, S);
    const grad = g.createLinearGradient(0, 0, 0, S); grad.addColorStop(0, '#41607e'); grad.addColorStop(1, '#1d2c3b');
    g.fillStyle = grad; g.fillRect(8, 8, 240, 196);
    g.fillStyle = '#c9cfd6'; g.fillRect(0, 206, S, 50);
    luz(l, 8, 8, 118, 196); luz(l, 130, 8, 118, 196);
  });
  // 11 oficina: ventanas corridas
  celda(CELDAS.oficina, (g, l) => {
    pared(g, '#e9e6e1');
    g.fillStyle = '#34495e'; g.fillRect(0, 60, S, 120);
    g.fillStyle = '#5d7b96'; g.fillRect(0, 60, S, 34);
    for (const x of [0, 85, 170]) { g.fillStyle = '#e9e6e1'; g.fillRect(x, 60, 6, 120); }
    for (const x of [6, 91, 176]) luz(l, x, 60, 79, 120);
  });
  const mapa = new T.CanvasTexture(c), noche = new T.CanvasTexture(e);
  for (const t of [mapa, noche]) { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; }
  return { mapa, noche };
}
// Desplazamiento y tamaño (en UV) de una celda, con un margen para que no se mezcle con la vecina
export function celdaUV(nombre) {
  const i = CELDAS[nombre], m = 2 / (S * N);
  return [(i % N) / N + m, 1 - (Math.floor(i / N) + 1) / N + m, 1 / N - 2 * m, 1 / N - 2 * m];
}

// Shader del atlas: repite la celda dentro de cada cara (fract) y suma las ventanas de noche.
export function materialAtlas(atlas, uniformes) {
  const m = new T.MeshLambertMaterial({ map: atlas.mapa, emissiveMap: atlas.noche, emissive: '#ffffff', vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNoche = uniformes.noche;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 celda;\nvarying vec4 vCelda;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCelda = celda;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCelda;\nuniform float uNoche;')
      .replace('#include <map_fragment>', `
        vec2 aUv = vCelda.xy + fract(vMapUv) * vCelda.zw;
        vec2 gx = dFdx(vMapUv) * vCelda.zw, gy = dFdy(vMapUv) * vCelda.zw;
        diffuseColor *= textureGrad(map, aUv, gx, gy);`)
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance *= textureGrad(emissiveMap, aUv, gx, gy).rgb * uNoche;`);
  };
  m.customProgramCacheKey = () => 'atlas-fachadas';
  return m;
}

// Texturas de piso (se repiten)
function repetida(c, rep = 1) {
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(rep, rep); return t;
}
export function asfalto() {
  const c = lienzo(256), g = c.getContext('2d'), r = azar(5);
  g.fillStyle = '#4a4d55'; g.fillRect(0, 0, 256, 256); ruido(g, 256, 256, 6000, .1, r);
  for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(20,20,25,.35)'; g.lineWidth = 1; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 40; y += (r() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
  return repetida(c);
}
export function vereda() {
  const c = lienzo(128), g = c.getContext('2d'), r = azar(6);
  g.fillStyle = '#cfc8bc'; g.fillRect(0, 0, 128, 128); ruido(g, 128, 128, 1200, .08, r);
  g.strokeStyle = 'rgba(80,70,60,.25)'; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  return repetida(c);
}
export function pasto() {
  const c = lienzo(128), g = c.getContext('2d'), r = azar(7);
  g.fillStyle = '#6fae63'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `hsl(${95 + r() * 30},${35 + r() * 20}%,${32 + r() * 18}%)`; g.fillRect(r() * 128, r() * 128, 1, 2 + r() * 3); }
  return repetida(c);
}
export function arena() {
  const c = lienzo(128), g = c.getContext('2d'), r = azar(8);
  g.fillStyle = '#ecd8a8'; g.fillRect(0, 0, 128, 128); ruido(g, 128, 128, 3000, .12, r);
  return repetida(c);
}
export function baldosas() {
  const c = lienzo(128), g = c.getContext('2d'), r = azar(9);
  for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) { g.fillStyle = (x + y) / 16 % 2 ? '#e6d2b5' : '#d4b995'; g.fillRect(x, y, 16, 16); }
  ruido(g, 128, 128, 800, .08, r);
  return repetida(c);
}
export function cancha() {
  const c = lienzo(512, 352), g = c.getContext('2d');
  g.fillStyle = '#3f9a52'; g.fillRect(0, 0, 512, 352);
  for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 32, 352); }
  g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(16, 16, 480, 320); g.beginPath(); g.moveTo(256, 16); g.lineTo(256, 336); g.stroke();
  g.beginPath(); g.arc(256, 176, 48, 0, Math.PI * 2); g.stroke(); g.strokeRect(16, 110, 60, 132); g.strokeRect(436, 110, 60, 132);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// Cartel de un local (de día pintado, de noche brilla)
export function cartel(texto, color, sub = '') {
  const c = lienzo(512, 128), g = c.getContext('2d');
  g.fillStyle = '#16181c'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
  g.fillStyle = color; g.font = '900 54px system-ui, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 16; g.fillText(texto.toUpperCase(), 256, sub ? 52 : 66, 480);
  if (sub) { g.shadowBlur = 0; g.fillStyle = '#f4f1ea'; g.font = '700 24px system-ui, Arial'; g.fillText(sub, 256, 100, 480); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
// Textura circular suave (partículas, brillos, sombras falsas)
export function disco(colorCentro = 'rgba(255,255,255,1)', colorBorde = 'rgba(255,255,255,0)') {
  const c = lienzo(64), g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, colorCentro); grad.addColorStop(1, colorBorde); g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
