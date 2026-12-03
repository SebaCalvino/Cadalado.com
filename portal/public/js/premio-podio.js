// El podio en todos lados: formatos, las chispas doradas de fondo y la FIESTA cuando ganás algo.
//   festejarPremios()       → si tenés premios sin festejar (del podio semanal o de la leyenda), los muestra
//   anunciarVerificados(d)  → a todos: "¡nuevos verificados de la semana!" (una vez por semana cerrada)
//   chispas(canvas)         → partículas doradas que suben, para el fondo
import { api, esc, yo } from './comun.js';
import { fotoDe, INSIGNIA_VERDE } from '/comun/foto.js';

export const fmtFichas = (n) => Number(n || 0).toLocaleString('es-AR');
export function horas(seg) {
  const m = Math.floor((Number(seg) || 0) / 60), h = Math.floor(m / 60);
  return h ? `${h.toLocaleString('es-AR')} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}
export const PUESTO = ['1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º', '10º'];
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- chispas de fondo
export function chispas(canvas, { cuantas = 70, colores = ['#ffd75e', '#fff1b0', '#c5f04a', '#ffb020'] } = {}) {
  const g = canvas.getContext('2d');
  let w = 0, h = 0, raf = 0;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const nueva = (arriba = false) => ({ x: Math.random() * w, y: arriba ? Math.random() * h : h + 10, r: 0.6 + Math.random() * 2.2, v: 0.25 + Math.random() * 0.9, f: Math.random() * 6.28, c: colores[(Math.random() * colores.length) | 0] });
  const medir = () => { w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); };
  medir();
  const ps = Array.from({ length: cuantas }, () => nueva(true));
  const cuadro = (t) => {
    raf = requestAnimationFrame(cuadro);
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) medir();
    g.clearRect(0, 0, w, h);
    for (const p of ps) {
      p.y -= p.v; p.x += Math.sin(t / 900 + p.f) * 0.35;
      if (p.y < -10) Object.assign(p, nueva());
      const brillo = 0.45 + 0.55 * Math.abs(Math.sin(t / 400 + p.f));
      g.globalAlpha = brillo; g.fillStyle = p.c; g.shadowColor = p.c; g.shadowBlur = 8;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
  };
  if (!quieto()) raf = requestAnimationFrame(cuadro);
  return () => cancelAnimationFrame(raf);
}

// ---------------------------------------------------------------- confeti (para las explosiones)
function confeti(canvas) {
  const g = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w = canvas.width = innerWidth * dpr, h = canvas.height = innerHeight * dpr;
  g.scale(dpr, dpr); w /= dpr; h /= dpr;
  const COL = ['#ffd75e', '#c5f04a', '#2fd46a', '#ff4fa3', '#4fd1c5', '#ffffff', '#ffb020'];
  let ps = [], raf = 0;
  const tiro = (x, y, n = 160, fuerza = 15, monedas = false) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = fuerza * (0.35 + Math.random());
      ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fuerza * 0.55, r: monedas ? 7 + Math.random() * 5 : 4 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5, c: monedas ? '#ffcf3a' : COL[(Math.random() * COL.length) | 0], vida: 1, moneda: monedas });
    }
  };
  const lluvia = (n = 90) => { for (let i = 0; i < n; i++) ps.push({ x: Math.random() * w, y: -20 - Math.random() * h * 0.6, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 4, r: 7 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: '#ffcf3a', vida: 1, moneda: true }); };
  const cuadro = () => {
    raf = requestAnimationFrame(cuadro);
    g.clearRect(0, 0, w, h);
    ps = ps.filter((p) => p.y < h + 40 && p.vida > 0);
    for (const p of ps) {
      p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vida -= 0.0025;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, p.vida * 2);
      if (p.moneda) {
        const ancho = Math.abs(Math.cos(p.rot * 2)) * p.r;
        g.fillStyle = '#ffcf3a'; g.beginPath(); g.ellipse(0, 0, Math.max(1, ancho), p.r, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#a7740c'; g.lineWidth = 1.5; g.stroke();
      } else { g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); }
      g.restore();
    }
  };
  raf = requestAnimationFrame(cuadro);
  return { tiro, lluvia, parar: () => cancelAnimationFrame(raf) };
}

// ---------------------------------------------------------------- la fiesta
const CSS = `
.pz{position:fixed;inset:0;z-index:3000;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at center,#1d2a12f0,#050605fa 70%);font-family:Barlow,system-ui,sans-serif;color:#fff;animation:pz-entra .35s}
.pz.temblor{animation:pz-tiembla .55s cubic-bezier(.36,.07,.19,.97)}
.pz-rayos{position:absolute;left:50%;top:50%;width:220vmax;height:220vmax;margin:-110vmax;background:repeating-conic-gradient(from 0deg,#ffd75e2e 0 7deg,transparent 7deg 18deg);animation:pz-gira 14s linear infinite;mask:radial-gradient(circle,#000 0,#000 25%,transparent 60%)}
.pz.verde .pz-rayos{background:repeating-conic-gradient(from 0deg,#2fd46a33 0 7deg,transparent 7deg 18deg)}
.pz-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.pz-flash.ya{animation:pz-flash .7s ease-out}
.pz canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pz-caja{position:relative;display:grid;justify-items:center;gap:8px;text-align:center;padding:20px;max-width:min(760px,94vw)}
.pz-tag{font:900 15px 'Barlow Condensed',sans-serif;letter-spacing:.32em;text-transform:uppercase;color:#ffd75e;opacity:0;animation:pz-sube .5s .15s forwards}
.pz-puesto{font:italic 900 clamp(80px,17vw,190px)/.85 'Barlow Condensed',sans-serif;text-transform:uppercase;background:linear-gradient(180deg,#fff7c9,#ffd75e 45%,#d68a00);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 8px 0 #6b4300) drop-shadow(0 0 40px #ffb02099);opacity:0;transform:scale(5) rotate(-8deg)}
.pz-puesto.ya{animation:pz-golpe .55s cubic-bezier(.2,1.6,.4,1) forwards}
.pz-sub{font:900 clamp(22px,3.4vw,36px)/1 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.04em;opacity:0}
.pz-sub.ya{animation:pz-sube .45s forwards}
.pz-fichas{display:flex;align-items:center;gap:12px;margin-top:6px;padding:10px 22px;border-radius:999px;background:#1a1405;box-shadow:inset 0 0 0 3px #ffd75e,0 0 40px #ffb02066;font:900 clamp(30px,5vw,52px) 'Barlow Condensed',sans-serif;color:#ffd75e;opacity:0;transform:scale(.4)}
.pz-fichas.ya{animation:pz-pop .5s cubic-bezier(.2,1.8,.4,1) forwards}
.pz-fichas i{width:.85em;height:.85em;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#ffcf3a 45%,#b47a06);box-shadow:inset 0 0 0 3px #a7740c}
.pz-verif{display:grid;justify-items:center;gap:10px;margin-top:14px;opacity:0}
.pz-verif.ya{opacity:1}
.pz-sello{position:relative;width:clamp(110px,16vw,150px);aspect-ratio:1;transform:scale(0) rotate(-540deg)}
.pz-verif.ya .pz-sello{animation:pz-sello 1s cubic-bezier(.2,1.4,.4,1) forwards}
.pz-sello svg{width:100%;height:100%;margin:0;filter:drop-shadow(0 0 30px #2fd46a) drop-shadow(0 0 70px #2fd46a88)}
.pz-onda{position:absolute;inset:0;border-radius:50%;border:6px solid #2fd46a;opacity:0}
.pz-verif.ya .pz-onda{animation:pz-onda 1.1s .55s ease-out}
.pz-verif.ya .pz-onda.b{animation-delay:.8s}
.pz-anuncio{font:900 clamp(26px,4.2vw,46px)/1 'Barlow Condensed',sans-serif;text-transform:uppercase;color:#7dff9f;text-shadow:0 0 24px #2fd46a,0 4px 0 #0b3b18;opacity:0}
.pz-verif.ya .pz-anuncio{animation:pz-sube .5s .7s forwards}
.pz-nombre{display:inline-flex;align-items:center;gap:8px;padding:8px 18px;border-radius:12px;background:#0d1a10;box-shadow:inset 0 0 0 2px #2fd46a88;font:800 24px Barlow,sans-serif;opacity:0}
.pz-nombre .insignia{width:1.05em;height:1.05em}
.pz-verif.ya .pz-nombre{animation:pz-sube .5s 1s forwards}
.pz-dura{color:#cfe8d2;font-size:15px;opacity:0}.pz-verif.ya .pz-dura{animation:pz-sube .5s 1.2s forwards}
.pz-bts{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:16px;opacity:0}
.pz-bts.ya{animation:pz-sube .4s forwards}
.pz-bts a,.pz-bts button{padding:14px 26px;border-radius:12px;border:0;background:#c5f04a;color:#141413;font:900 20px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.04em;cursor:pointer;text-decoration:none;box-shadow:0 6px 0 #6e8a1c}
.pz-bts a.sec{background:#1d2a12;color:#c5f04a;box-shadow:inset 0 0 0 2px #c5f04a,0 6px 0 #0c1206}
.pz-bts button:hover,.pz-bts a:hover{filter:brightness(1.1);transform:translateY(-2px)}
.pz-gente{display:flex;gap:18px;justify-content:center;flex-wrap:wrap;margin-top:6px}
.pz-gente>div{display:grid;justify-items:center;gap:6px;opacity:0;transform:translateY(40px) scale(.6)}
.pz-gente>div.ya{animation:pz-pop .55s cubic-bezier(.2,1.6,.4,1) forwards}
.pz-gente .foto{width:clamp(70px,10vw,104px);box-shadow:0 0 0 4px #2fd46a,0 0 34px #2fd46a99}
.pz-gente b{display:inline-flex;align-items:center;gap:5px;font:800 18px Barlow,sans-serif}
.pz-gente small{font:900 14px 'Barlow Condensed',sans-serif;letter-spacing:.14em;color:#ffd75e}
@keyframes pz-entra{from{opacity:0}}
@keyframes pz-gira{to{transform:rotate(360deg)}}
@keyframes pz-flash{0%{opacity:.9}100%{opacity:0}}
@keyframes pz-golpe{0%{opacity:0;transform:scale(5) rotate(-8deg)}60%{opacity:1;transform:scale(.88) rotate(2deg)}100%{opacity:1;transform:scale(1) rotate(-2deg)}}
@keyframes pz-sube{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes pz-pop{to{opacity:1;transform:none}}
@keyframes pz-sello{0%{transform:scale(0) rotate(-540deg)}70%{transform:scale(1.25) rotate(10deg)}100%{transform:scale(1) rotate(0)}}
@keyframes pz-onda{0%{opacity:.9;transform:scale(.8)}100%{opacity:0;transform:scale(3.2)}}
@keyframes pz-tiembla{10%,90%{transform:translate(-3px,1px)}20%,80%{transform:translate(6px,-3px)}30%,50%,70%{transform:translate(-10px,4px)}40%,60%{transform:translate(10px,-4px)}}
/* con "reducir animaciones" el sitio apaga todas: igual se ve todo (sin movimiento) */
@media (prefers-reduced-motion:reduce){.pz .ya,.pz-verif.ya *,.pz-gente>div.ya{opacity:1!important;transform:none!important}}
`;
function estilos() {
  if (document.getElementById('pz-estilos')) return;
  const st = document.createElement('style'); st.id = 'pz-estilos'; st.textContent = CSS; document.head.append(st);
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
function contar(el, hasta, ms = 1400) {
  const t0 = performance.now();
  const paso = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = '+' + fmtFichas(Math.round(hasta * e)); if (k < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}
function sonido(tipo) {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(), t = ac.currentTime;
    const notas = tipo === 'sello' ? [523, 659, 784, 1047, 1319] : [392, 523, 659, 784];
    notas.forEach((f, i) => {
      const o = ac.createOscillator(), gn = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f; o.connect(gn); gn.connect(ac.destination);
      gn.gain.setValueAtTime(0, t + i * 0.09); gn.gain.linearRampToValueAtTime(0.12, t + i * 0.09 + 0.02); gn.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.5);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.55);
    });
    setTimeout(() => ac.close(), 1600);
  } catch {}
}

// Un premio con toda la fiesta. Devuelve una promesa que se resuelve al cerrarlo.
export function festejo(premio, u) {
  estilos();
  return new Promise((listo) => {
    const leyenda = premio.tipo === 'leyenda', salon = premio.tipo === 'salon';
    const capa = document.createElement('div');
    capa.className = 'pz' + (premio.verde ? ' verde' : '');
    capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Ganaste un premio del podio');
    const titulo = leyenda ? 'Leyenda' : PUESTO[premio.puesto - 1] || `${premio.puesto}º`;
    const sub = leyenda ? 'Sos el que más jugó en la historia del club' : salon ? `Estás ${titulo} en el salón de la fama · ${horas(premio.seg)} jugadas` : `Saliste ${titulo} de la semana · ${horas(premio.seg)} jugadas`;
    const dura = leyenda ? 'por un mes' : salon ? 'hasta el lunes (aunque pierdas el puesto)' : 'por una semana';
    capa.innerHTML = `<i class="pz-rayos"></i><canvas></canvas><i class="pz-flash"></i>
      <div class="pz-caja">
        <span class="pz-tag">${leyenda || salon ? 'Salón de la fama · cadalado' : 'Podio semanal · cadalado'}</span>
        <div class="pz-puesto">${esc(titulo)}</div>
        <div class="pz-sub">${esc(sub)}</div>
        ${premio.fichas ? `<div class="pz-fichas"><i></i><span data-monto>+0</span> fichas</div>` : ''}
        ${premio.verde ? `<div class="pz-verif"><div class="pz-sello"><i class="pz-onda"></i><i class="pz-onda b"></i>${INSIGNIA_VERDE}</div>
          <div class="pz-anuncio">¡Tu nombre pasa a verificado!</div>
          <div class="pz-nombre">${esc(u?.nombre || 'Vos')}${INSIGNIA_VERDE}</div>
          <div class="pz-dura">Verificado verde ${dura}. Ya podés elegir el color de tu nombre en tu perfil.</div></div>` : ''}
        <div class="pz-bts">${premio.verde ? '<a class="sec" href="/perfil#color-nombre">Elegir el color de mi nombre</a>' : ''}<button data-ok>¡Vamos!</button></div>
      </div>`;
    document.body.append(capa);
    const fx = confeti(capa.querySelector('canvas'));
    const flash = () => { const f = capa.querySelector('.pz-flash'); f.classList.remove('ya'); void f.offsetWidth; f.classList.add('ya'); };
    const temblar = () => { capa.classList.remove('temblor'); void capa.offsetWidth; capa.classList.add('temblor'); };
    const cx = innerWidth / 2, cy = innerHeight / 2;
    (async () => {
      await espera(350);
      capa.querySelector('.pz-puesto').classList.add('ya'); flash(); temblar(); sonido('golpe');
      fx.tiro(cx, cy * 0.8, 220, 17); fx.tiro(0, innerHeight, 90, 20); fx.tiro(innerWidth, innerHeight, 90, 20);
      await espera(500);
      capa.querySelector('.pz-sub').classList.add('ya');
      const fichas = capa.querySelector('.pz-fichas');
      if (fichas) { await espera(350); fichas.classList.add('ya'); contar(fichas.querySelector('[data-monto]'), premio.fichas); fx.lluvia(140); }
      if (premio.verde) {
        await espera(1300);
        capa.querySelector('.pz-verif').classList.add('ya');
        await espera(650); flash(); temblar(); sonido('sello');
        fx.tiro(cx, cy * 1.15, 260, 19);
        await espera(500); fx.tiro(cx * 0.4, cy, 120, 15); fx.tiro(cx * 1.6, cy, 120, 15);
      }
      await espera(premio.verde ? 900 : 600);
      capa.querySelector('.pz-bts').classList.add('ya');
    })();
    const cerrar = () => { fx.parar(); capa.remove(); removeEventListener('keydown', tecla); listo(); };
    const tecla = (e) => { if (e.key === 'Escape' || e.key === 'Enter') cerrar(); };
    capa.querySelector('[data-ok]').onclick = cerrar;
    addEventListener('keydown', tecla);
  });
}

export async function festejarPremios() {
  const u = await yo().catch(() => null);
  if (!u) return;
  const { premios } = await api('/api/club/podio/premios').catch(() => ({ premios: [] }));
  for (const p of premios || []) await festejo(p, u);
}

// A todos (una vez por semana cerrada): quiénes son los nuevos verificados
export async function anunciarVerificados(datos) {
  const ant = datos?.anterior;
  if (!ant?.ganadores?.length || !ant.sem) return;
  const verdes = ant.ganadores.filter((g) => g.verde);
  if (!verdes.length || verdes.some((g) => g.yo)) return; // al que ganó ya le llega su propia fiesta
  const clave = 'cadalado.podio.anuncio';
  try { if (localStorage.getItem(clave) === ant.sem) return; localStorage.setItem(clave, ant.sem); } catch { return; }
  // solo los primeros días de la semana nueva
  if (Date.now() - datos.semana.desde > 3 * 86_400_000) return;
  estilos();
  const capa = document.createElement('div');
  capa.className = 'pz verde';
  capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-label', 'Nuevos verificados de la semana');
  capa.innerHTML = `<i class="pz-rayos"></i><canvas></canvas><i class="pz-flash"></i><div class="pz-caja">
    <span class="pz-tag">Cerró el podio semanal</span>
    <div class="pz-puesto" style="font-size:clamp(54px,9vw,110px)">Nuevos verificados</div>
    <div class="pz-sub">Los que más jugaron la semana pasada</div>
    <div class="pz-gente">${verdes.map((g) => `<div>${fotoDe(g)}<b>${esc(g.nombre)}${INSIGNIA_VERDE}</b><small>${PUESTO[g.puesto - 1]} · ${fmtFichas(g.fichas)} fichas</small></div>`).join('')}</div>
    <div class="pz-bts"><a class="sec" href="/podio">Ver el podio</a><button data-ok>¡Grande!</button></div></div>`;
  document.body.append(capa);
  const fx = confeti(capa.querySelector('canvas'));
  (async () => {
    await espera(300);
    capa.querySelector('.pz-puesto').classList.add('ya'); capa.querySelector('.pz-flash').classList.add('ya'); capa.classList.add('temblor'); sonido('golpe');
    fx.tiro(innerWidth / 2, innerHeight * 0.4, 200, 17);
    await espera(450); capa.querySelector('.pz-sub').classList.add('ya');
    for (const el of capa.querySelectorAll('.pz-gente>div')) { await espera(260); el.classList.add('ya'); fx.tiro(el.getBoundingClientRect().left + 50, el.getBoundingClientRect().top + 40, 80, 11); }
    await espera(400); capa.querySelector('.pz-bts').classList.add('ya');
  })();
  const cerrar = () => { fx.parar(); capa.remove(); };
  capa.querySelector('[data-ok]').onclick = cerrar;
  capa.querySelector('a').onclick = cerrar;
}
