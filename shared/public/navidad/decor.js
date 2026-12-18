// Decoración navideña de todo el sitio: guirnalda de pino con luces colgada de la barra de arriba,
// bolas que cuelgan, nieve que cae y nieve acumulada. Todo es decorado: no intercepta el puntero
// y respeta "reducir movimiento". En los juegos solo va la guirnalda (sin nieve encima del juego).
const COLORES = ['#ffd36e', '#ff4d5e', '#5cf08a', '#6ec8ff', '#fff3d1'];

function guirnaldaSvg(ancho) {
  const tramos = Math.max(3, Math.round(ancho / 240));
  const paso = ancho / tramos;
  let pino = '', luces = '', monios = '';
  for (let i = 0; i < tramos; i++) {
    const x0 = i * paso, x1 = x0 + paso, xm = x0 + paso / 2;
    pino += `<path d="M${x0},6 Q${xm},44 ${x1},6" />`;
    for (let k = 1; k < 6; k++) {
      const t = k / 6, x = x0 + paso * t, y = 6 + 2 * (1 - t) * t * 38 + 10;
      const c = COLORES[(i * 5 + k) % COLORES.length];
      luces += `<g class="nvd-luz" style="--c:${c};--d:${(-((i * 5 + k) * 0.29) % 1.6).toFixed(2)}s"><rect x="${x - 3}" y="${y - 6}" width="6" height="5" rx="1" fill="#2b3a2f"/><ellipse cx="${x}" cy="${y + 4}" rx="5" ry="7.5" fill="${c}"/></g>`;
    }
    monios += `<g transform="translate(${x0},4)"><path d="M0,4 C-14,-8 -18,10 -2,8 Z M0,4 C14,-8 18,10 2,8 Z" fill="#d8203a" stroke="#8d0f22" stroke-width="1.2"/><path d="M-2,7 L-9,22 M2,7 L9,22" stroke="#d8203a" stroke-width="4" stroke-linecap="round"/><circle r="4" cy="5" fill="#ffd36e"/></g>`;
  }
  return `<svg class="nvd-guirnalda-svg" viewBox="0 0 ${ancho} 60" width="${ancho}" height="60" aria-hidden="true">
    <g fill="none" stroke-linecap="round">
      <g stroke="#123d27" stroke-width="15">${pino}</g>
      <g stroke="#1f6a3f" stroke-width="9" stroke-dasharray="2 5">${pino}</g>
      <g stroke="#2f8a52" stroke-width="5" stroke-dasharray="1 7">${pino}</g>
    </g>${luces}${monios}</svg>`;
}

function colgarGuirnalda() {
  // la barra de arriba: primero la del club (.nb), después la de cada juego
  const barra = ['.nb', '.cabecera', '.cl-barra', 'body > header', 'header'].map((q) => document.querySelector(q)).find(Boolean);
  const g = document.createElement('div');
  g.className = 'nvd-guirnalda';
  g.setAttribute('aria-hidden', 'true');
  const pintar = () => { g.innerHTML = guirnaldaSvg(Math.max(360, innerWidth)); };
  pintar();
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(pintar, 200); });
  if (barra && barra.getBoundingClientRect().top < 40) {
    if (getComputedStyle(barra).position === 'static') barra.style.position = 'relative';
    barra.append(g);
  } else {
    g.classList.add('fija');
    document.body.append(g);
  }
}

function bolas() {
  const caja = document.createElement('div');
  caja.className = 'nvd-bolas';
  caja.setAttribute('aria-hidden', 'true');
  const lugares = [[2.5, 34, '#d8203a'], [6, 56, '#ffd36e'], [9.5, 26, '#1f8a4c'], [90.5, 30, '#6ec8ff'], [94, 52, '#d8203a'], [97.5, 24, '#ffd36e']];
  caja.innerHTML = lugares.map(([x, largo, c], k) => `<i style="left:${x}%;--l:${largo}px;--c:${c};--d:${-k * .7}s"><b></b></i>`).join('');
  document.body.append(caja);
}

function nieve(quieto) {
  if (quieto) return;
  const cv = document.createElement('canvas');
  cv.className = 'nvd-nieve';
  cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const g = cv.getContext('2d');
  const cuantos = innerWidth < 700 ? 55 : 110;
  let w = 0, h = 0, dpr = 1;
  const copos = Array.from({ length: cuantos }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: 18 + Math.random() * 40, f: Math.random() * 6.28, a: .45 + Math.random() * .5 }));
  const medir = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; };
  medir(); addEventListener('resize', medir);
  let ultimo = performance.now();
  const cuadro = (ms) => {
    requestAnimationFrame(cuadro);
    if (document.hidden) { ultimo = ms; return; }
    const dt = Math.min(.05, (ms - ultimo) / 1000); ultimo = ms;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const c of copos) {
      c.y += c.v * dt / h; c.f += dt * .8;
      if (c.y > 1.02) { c.y = -.02; c.x = Math.random(); }
      const x = c.x * w + Math.sin(c.f) * 14, y = c.y * h;
      g.globalAlpha = c.a; g.fillStyle = '#fff';
      g.beginPath(); g.arc(x, y, c.r, 0, 6.283); g.fill();
    }
  };
  requestAnimationFrame(cuadro);
}

export function decorar({ juego, enLobby, quieto }) {
  const ir = () => {
    colgarGuirnalda();
    if (juego) return;
    if (!enLobby) bolas();
    nieve(quieto);
  };
  // la barra del club se arma por JS (en #cabecera o [data-barra]): esperamos un toque a que exista
  const vaABarra = document.querySelector('#cabecera, [data-barra]');
  const hay = () => (vaABarra ? document.querySelector('.nb') : document.querySelector('.nb, .cabecera, header'));
  if (hay()) ir();
  else {
    let listo = false;
    const obs = new MutationObserver(() => { if (!listo && hay()) { listo = true; obs.disconnect(); ir(); } });
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { if (!listo) { listo = true; obs.disconnect(); ir(); } }, 1500);
  }
}
