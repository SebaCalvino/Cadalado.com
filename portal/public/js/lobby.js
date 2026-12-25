// Lobby de la portada: un escenario de noche con todo el elenco en semicírculo y vos adelante,
// el muro a la izquierda, los juegos como entradas a la derecha y una cinta con el chat del club.
import * as THREE from '/comun/vendor/three.module.min.js';
import { crearPersona } from '/comun/persona3d.js';
import { NPCS } from '/comun/npcs.js';
import { lookParaDibujo, LOOK_BASE } from '/comun/look.js';
import { ruedaGestos } from '/comun/rueda-gestos.js';
import { GESTOS } from '/comun/gestos.js';
import { frase } from '/comun/npcs.js';
import { JUEGOS, salasAbiertas, RENDIMIENTO } from './datos.js';
import { yo, esc, api, toast } from './comun.js';
import { montarGrupo } from './grupo.js';
import { lookDeNombre } from '/comun/avatar.js';

const $ = (s, r = document) => r.querySelector(s);
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

export async function montarLobby(raiz) {
  const u = await yo().catch(() => null);
  const miNombre = u?.nombre || localStorage.getItem('cadalado.nombre') || 'Vos';
  const guardado = u?.look || leer('cadalado.look', null) || LOOK_BASE;
  const miLook = lookParaDibujo(guardado);

  // ---------------- modo de juego: a la derecha se ve el juego elegido y el botón JUGAR.
  // Flujo: tocás el modo de juego → elegís uno (solo se elige, no se entra) → JUGAR te mete directo a ese juego.
  // El primer juego que se le ofrece a quien entra por primera vez es para todo público (el casino es para mayores).
  let modo = Math.max(0, JUEGOS.findIndex((j) => j.id === (localStorage.getItem('cadalado.modo') || 'saco')));
  let grupoApi = null;
  const conteo = {}; // salas abiertas por juego
  const sigoAlLider = () => grupoApi?.grupo?.miembros.length > 1 && !grupoApi.grupo.soyLider;
  const elegir = (i, desdeGrupo = false) => {
    if (!desdeGrupo && sigoAlLider()) { toast('El líder elige el juego para toda la lobby.'); return false; }
    modo = i; localStorage.setItem('cadalado.modo', JUEGOS[i].id);
    if (!desdeGrupo) grupoApi?.elegirJuego(JUEGOS[i].id);
    const j = JUEGOS[i];
    $('[data-jugar-nombre]', raiz).textContent = j.nombre;
    const sub = $('[data-jugar] small', raiz);
    if (sub && !$('[data-jugar]', raiz).classList.contains('esperando')) sub.textContent = `Entrar a ${j.nombre}`;
    $('[data-modo-linea]', raiz).textContent = (j.datos?.[0]?.[1] || '').replace(/^1$/, '1 jugador');
    $('[data-modo-img]', raiz).src = j.captura;
    $('[data-modo-caja]', raiz).style.setProperty('--c', j.color);
    // vista previa: el póster del juego de fondo, detrás de los personajes
    const fondo = $('[data-fondo]', raiz);
    if (fondo && j.poster) {
      const capa = document.createElement('div');
      capa.className = 'lb-fondo-capa'; capa.style.backgroundImage = `url(${j.poster})`;
      fondo.append(capa); requestAnimationFrame(() => capa.classList.add('ver'));
      while (fondo.children.length > 2) fondo.firstChild.remove();
    }
    return true;
  };
  elegir(modo, true);
  // pantalla de elegir juego (se abre con JUGAR o con "Cambiar")
  // adornos de la carta dorada del casino: borde que gira, brillo que pasa, chispas y fichas que caen
  const ORO = `<span class="oro-brillo" aria-hidden="true"></span>
    <span class="oro-chispas" aria-hidden="true">${'<b></b>'.repeat(14)}</span><span class="oro-fichas" aria-hidden="true">${'<u></u>'.repeat(10)}</span>
    <span class="oro-titulo">El casino <b>de Dobro</b><small>Ruleta · Blackjack · Tragamonedas</small><span class="oro-cinta">★ Destacado · Jugá por fichas ★</span></span>`;
  let pantalla = null;
  const cerrarElegir = () => { pantalla?.remove(); pantalla = null; };
  function abrirElegir() {
    if (pantalla) return;
    if (sigoAlLider()) { toast('El líder elige el juego para toda la lobby.'); return; }
    const n = grupoApi?.grupo?.miembros.length || 1;
    // el casino de Dobro va primero y ocupa una fila entera, el lugar de cuatro (la carta dorada)
    const orden = JUEGOS.map((j, i) => i).filter((i) => JUEGOS[i].estado === 'disponible').sort((a, b) => (JUEGOS[b].id === 'casino') - (JUEGOS[a].id === 'casino'));
    pantalla = document.createElement('div');
    pantalla.className = 'lb-elegir';
    pantalla.innerHTML = `<div class="lb-elegir-c" role="dialog" aria-modal="true" aria-label="Elegí el juego">
      <header><div><small>${n > 1 ? `Tu lobby · ${n} personas` : 'Jugás solo o armás sala'}</small><h2>¿A qué jugamos?</h2></div><button class="lb-elegir-x" data-x aria-label="Cerrar">×</button></header>
      <div class="lb-elegir-g">${orden.map((i, k) => { const j = JUEGOS[i]; const r = RENDIMIENTO[j.rendimiento]; return `<button class="lb-carta solo-portada ${i === modo ? 'on' : ''} ${j.id === 'casino' ? 'oro' : ''}" data-carta="${i}" style="--c:${j.color};--k:${k}" aria-label="${esc(j.nombre)}" title="${esc(j.nombre)}${r ? ' · ' + esc(r.texto) : ''}">
        <span class="lb-carta-img"><img src="${j.id === 'casino' ? '/img/casino-salon.webp?v=2' : j.poster || j.captura}" alt="${esc(j.nombre)}" loading="lazy">${j.id === 'casino' ? ORO : ''}${conteo[j.id] ? `<i>${conteo[j.id]} ${conteo[j.id] === 1 ? 'sala abierta' : 'salas abiertas'}</i>` : ''}${j.nuevo ? '<em>Nuevo</em>' : ''}</span>
        </button>`; }).join('')}</div></div>`;
    document.body.append(pantalla);
    pantalla.addEventListener('click', (e) => {
      if (e.target === pantalla || e.target.closest('[data-x]')) return cerrarElegir();
      const c = e.target.closest('[data-carta]');
      if (!c) return;
      const i = +c.dataset.carta;
      if (!elegir(i)) return;
      cerrarElegir(); // solo se elige: para entrar, el botón grande de JUGAR
    });
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && pantalla) { e.stopPropagation(); cerrarElegir(); } }, true);
  // volviste porque estuviste 8 minutos sin jugar (AFK): se avisa una vez
  try {
    const afk = Number(sessionStorage.getItem('cadalado.afk'));
    if (afk) { sessionStorage.removeItem('cadalado.afk'); if (Date.now() - afk < 60_000) setTimeout(() => toast('Te sacamos de la sala por estar 8 minutos sin jugar.'), 600); }
  } catch {}

  // ---------------- salas abiertas y cinta con el chat del club
  async function salas() {
    let total = 0;
    const todas = await salasAbiertas();
    await Promise.all(JUEGOS.map(async (j) => {
      try {
        const d = todas[j.id];
        if (!d) return;
        const n = (d.salas || d.open || []).length; total += n;
        conteo[j.id] = n;
      } catch {}
    }));
    const salasEl = $('[data-salas]', raiz);
    if (salasEl) { salasEl.parentElement.hidden = false; salasEl.textContent = total ? `${total} ${total === 1 ? 'sala abierta' : 'salas abiertas'}` : 'Sin salas: armá una'; }
  }
  async function cinta() {
    let items = [];
    try { items = (await api('/api/club/chat?con=general')).mensajes.slice(-8).map((m) => `<b>${esc(m.nombre || 'Club')}</b> ${esc(m.texto)}`); } catch {}
    items.push(...NPCS.slice(0, 6).map((n) => `<b>${esc(n.nombre)}</b> ${esc(frase(n.id))}`));
    const html = items.map((t) => `<span>${t}</span>`).join('<i>✦</i>');
    $('[data-cinta]', raiz).innerHTML = `<div>${html}<i>✦</i>${html}<i>✦</i></div>`;
  }
  salas(); cinta();
  setInterval(() => { if (!document.hidden) salas(); }, 30000);

  // ---------------- escenario 3D
  const canvas = $('[data-escena]', raiz);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene();
  
  escena.add(new THREE.HemisphereLight('#e9f2d6', '#20241c', 1.6));
  const foco = new THREE.SpotLight('#fff6e0', 60, 20, .55, .6, 1.4); foco.position.set(0, 7, -3.5); foco.target.position.set(0, 0, .6); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); escena.add(foco, foco.target);
  const lima = new THREE.PointLight('#c5f04a', .7, 2.5); lima.position.set(0, .15, -1.3); escena.add(lima);
  const contra = new THREE.DirectionalLight('#9ec3ff', .8); contra.position.set(3, 4, 6); escena.add(contra);
  // piso: oscuro, con anillos finos y un círculo lima para vos
  const piso = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: '#1b1f19', roughness: .9, transparent: true, opacity: .55 }));
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; escena.add(piso);
  const anillos = [];
  for (const r of [1.6, 3.2, 4.8]) {
    const a = new THREE.Mesh(new THREE.RingGeometry(r, r + .012, 96), new THREE.MeshBasicMaterial({ color: '#c5f04a', transparent: true, opacity: .16 }));
    a.rotation.x = -Math.PI / 2; a.position.set(0, .002, 1.2); escena.add(a); anillos.push(a);
  }
  const aro = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 64), new THREE.MeshBasicMaterial({ color: '#c5f04a' }));
  aro.rotation.x = -Math.PI / 2; aro.position.set(0, .004, -.9); escena.add(aro);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(.95, 48), new THREE.MeshBasicMaterial({ color: '#c5f04a', transparent: true, opacity: .14, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.set(0, .003, -.9); escena.add(halo);
  const camara = new THREE.PerspectiveCamera(30, 1, .1, 60);
  // en Navidad: pinos, regalos, muñeco de nieve y nieve que cae (los colores lima pasan a dorado y rojo)
  let navidad3d = null;
  if (document.documentElement.dataset.temporada === 'navidad') {
    import('/comun/navidad/lobby3d.js').then((m) => {
      navidad3d = m.montarNavidadLobby(THREE, escena, { chico: innerWidth < 860 });
      aro.material.color.set('#ffd36e'); halo.material.color.set('#ff4d5e'); lima.color.set('#ffd36e');
      anillos.forEach((a, k) => { a.material.color.set(k % 2 ? '#d8203a' : '#ffd36e'); a.material.opacity = .5; });
    }).catch(() => {});
  }

  // el elenco en semicírculo detrás tuyo; vos adelante, en el aro
  // en el celular, menos personajes y sin sombras (para que ande liviano)
  const chico = innerWidth < 860;
  if (chico) { renderer.shadowMap.enabled = false; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); }
  const elenco = []; // el escenario es para vos y tu lobby (sin el elenco de fondo)
  const personas = [];
  elenco.forEach((n, i) => {
    const k = elenco.length === 1 ? .5 : i / (elenco.length - 1);
    const ang = (k - .5) * 2.3;
    const p = crearPersona(THREE, { ...n.look }, { sombras: !chico, tamGlobo: .32 });
    p.grupo.position.set(Math.sin(ang) * 2.9, 0, Math.cos(ang) * 2.2 + .9);
    p.grupo.rotation.y = -ang * .35; // miran a cámara, un poco hacia el centro
    p.npc = n; escena.add(p.grupo); personas.push(p);
  });
  const yoP = crearPersona(THREE, { ...miLook, travesuras: {} }, { sombras: true, tamGlobo: .4, animacionesSincronizadas: true });
  yoP.grupo.position.set(0, 0, -.9); yoP.grupo.rotation.y = 0; escena.add(yoP.grupo);
  $('[data-yo-nombre]', raiz).textContent = miNombre;
  // con tu insignia (azul o verde) y el color de tu nombre si sos verificado
  yo().then((u) => { if (u && (u.admin || u.verde)) import('/comun/foto.js').then((f) => { $('[data-yo-nombre]', raiz).innerHTML = f.nombreCon({ ...u, nombre: miNombre }); }); }).catch(() => {});
  $('[data-yo-como]', raiz).textContent = guardado?.npc ? `Jugás como ${NPCS.find((n) => n.id === guardado.npc)?.nombre || ''}` : 'Tu personaje';

  // cada tanto alguien del elenco dice algo
  setInterval(() => {
    if (document.hidden || !personas.length) return;
    const p = personas[Math.floor(Math.random() * personas.length)];
    p.decir(frase(p.npc.id, Math.random, miNombre), 4);
  }, 6500);

  // tocar a alguien: dice algo; arrastrar: girar tu personaje
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let giro = 0, arr = null, movio = false;
  canvas.addEventListener('pointerdown', (e) => { arr = e.clientX; movio = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (arr == null) return; if (Math.abs(e.clientX - arr) > 2) movio = true; giro += (e.clientX - arr) * .012; arr = e.clientX; });
  canvas.addEventListener('pointerup', (e) => {
    arr = null;
    if (movio) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camara);
    // alguien de tu lobby: su menú (ver perfil, chatear, agregar, expulsar)
    const tocCompa = ray.intersectObjects([...compas.values()].map((p) => p.grupo), true)[0];
    if (tocCompa) {
      const c = [...compas.values()].find((x) => { let o = tocCompa.object; while (o) { if (o === x.grupo) return true; o = o.parent; } return false; });
      if (c?.miembro) return grupoApi?.menuPersona(c.miembro, e);
    }
    const toc = ray.intersectObjects(personas.map((p) => p.grupo), true)[0];
    if (!toc) return;
    const p = personas.find((x) => { let o = toc.object; while (o) { if (o === x.grupo) return true; o = o.parent; } return false; });
    if (p) { p.decir(frase(p.npc.id, Math.random, miNombre), 4); p.gesto?.(['saluda', 'festeja', 'baila'][Math.floor(Math.random() * 3)]); }
  });
  const QUE_HACE = Object.fromEntries(GESTOS.map((g) => [g.id, g.que]));
  ruedaGestos({ alElegir: (id) => { if (grupoApi?.grupo?.miembros.length > 1) grupoApi.gesto(id); else yoP.gesto?.(id); } });

  // ---------------- lobby compartida: los del grupo aparecen al lado tuyo
  const compas = new Map(); // nombre → persona
  // Los lugares se aprietan lo necesario para entrar en el escenario (entre el muro y los juegos,
  // o en el ancho del celular): antes el tercero quedaba tapado por el muro o fuera de la pantalla.
  let aprieta = 1, cuadros = 0;
  const centroEl = $('.lb-centro', raiz);
  // Hasta 16 por lobby, en filas de a 4: adelante vos y 3 más; atrás, filas de 4.
  const LUGARES = [
    [1.3, -.45], [-1.3, -.45], [2.6, .05],
    [-1.95, 1.5], [-.65, 1.5], [.65, 1.5], [1.95, 1.5],
    [-2.55, 2.9], [-.85, 2.9], [.85, 2.9], [2.55, 2.9],
    [-3.15, 4.3], [-1.05, 4.3], [1.05, 4.3], [3.15, 4.3],
  ];
  function ponerCompas(g) {
    const propio = g?.miembros.find(m => m.yo);
    if (propio?.gesto) yoP.gestoPendiente = propio.gesto;
    const otros = (g?.miembros || []).filter((m) => !m.yo);
    const nombres = new Set(otros.map((m) => m.id || m.nombre));
    for (const [n, p] of compas) if (!nombres.has(n)) { escena.remove(p.grupo); p.dispose(); compas.delete(n); }
    otros.forEach((m, i) => {
      let p = compas.get(m.id || m.nombre);
      const firmaLook = JSON.stringify(m.look);
      if (p && p.firmaLook !== firmaLook) { escena.remove(p.grupo); p.dispose(); compas.delete(m.id || m.nombre); p = null; }
      if (!p) {
        p = crearPersona(THREE, { ...(m.look ? lookParaDibujo(m.look) : lookDeNombre(m.nombre)), travesuras: {} }, { animacionesSincronizadas: true, sombras: !chico, nombre: m.nombre + (m.lider ? ' ★' : ''), colorNombre: '#c5f04a', tamCartel: .32, tamGlobo: .32 });
        p.firmaLook = firmaLook; escena.add(p.grupo); compas.set(m.id || m.nombre, p);
        p.decir('¡Llegué!', 2.5);
      }
      // si hizo un gesto, se ve acá también (y qué está haciendo)
      if (m.gesto) p.gestoPendiente = m.gesto;
      p.miembro = m;
      p.lugar = i % LUGARES.length;
      const [x, z] = LUGARES[p.lugar];
      p.grupo.position.set(x * aprieta, 0, z); p.grupo.rotation.y = -x * .12;
    });
    // el elenco se corre para atrás cuando hay gente
    personas.forEach((p) => (p.grupo.visible = otros.length < 3));
  }
  // lugares libres al lado tuyo con la flechita para sumar gente (abre las lobbys para invitar)
  const lugaresEl = $('[data-invitar-lugares]', raiz);
  let libres = [];
  function pintarLibres(g) {
    // los lugares para invitar completan la fila de 4 (y si está llena, aparece la siguiente)
    const ocupados = (g?.miembros || []).filter((m) => !m.yo).length, total = ocupados + 1;
    const faltan = total >= 16 ? 0 : total % 4 === 0 ? 4 : 4 - (total % 4);
    libres = LUGARES.slice(ocupados, ocupados + faltan);
    lugaresEl.innerHTML = libres.map((_, k) => `<button class="lb-mas" data-mas="${k}" title="Sumar a alguien a tu lobby"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg></span><small>Invitar</small></button>`).join('');
    lugaresEl.querySelectorAll('[data-mas]').forEach((b) => (b.onclick = () => grupoApi.mostrar(true, 'amigos')));
  }
  const proyectar = new THREE.Vector3();
  const jugarBtn = $('[data-jugar]', raiz);
  grupoApi = montarGrupo({
    usuario: u, nombre: () => miNombre,
    irA: (url) => (location.href = url),
    alCambiar: (g) => {
      ponerCompas(g);
      pintarLibres(g);
      const n = g?.miembros.length || 1;
      const lider = g?.miembros.find((m) => m.lider);
      const sigo = n > 1 && !g.soyLider;
      if (n > 1 && g.juego) { const i = JUEGOS.findIndex((j) => j.id === g.juego); if (i >= 0 && i !== modo) elegir(i, true); }
      jugarBtn.classList.toggle('esperando', sigo);
      jugarBtn.querySelector('span').textContent = sigo ? 'Esperando' : 'Jugar';
      jugarBtn.querySelector('small').textContent = sigo ? `Elige ${lider?.nombre || 'el líder'}` : n > 1 ? `Con tu lobby (${n}) · ${JUEGOS[modo].nombre}` : `Entrar a ${JUEGOS[modo].nombre}`;
    },
  });
  // JUGAR: te mete directo al juego elegido (no vuelve a la pantalla de elegir)
  jugarBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (sigoAlLider()) return toast('Arranca el líder de la lobby.');
    const j = JUEGOS[modo];
    if (grupoApi) grupoApi.jugar(j.id, j.url); else location.href = j.url;
  });
  // el link "Juegos" de la barra (/#juegos) abre el selector de juegos de la lobby
  const irAJuegos = () => { if (location.hash === '#juegos') { history.replaceState(null, '', location.pathname + location.search); abrirElegir(); } };
  addEventListener('hashchange', irAJuegos);
  setTimeout(irAJuegos, 700);
  $('[data-modo-caja]', raiz).addEventListener('click', abrirElegir);

  let ultimo = performance.now();
  function cuadro(ms) {
    requestAnimationFrame(cuadro);
    const dt = Math.min(.05, (ms - ultimo) / 1000); ultimo = ms;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
    }
    const angosto = w / h < 1.05;
    const t = ms / 1000;
    // la cámara respira despacito alrededor del escenario
    camara.position.set(Math.sin(t * .08) * .6, angosto ? 2.6 : 2.2, angosto ? -10.5 : -8.4);
    camara.lookAt(0, angosto ? 1.05 : 1.15, .7);
    yoP.grupo.rotation.y += (giro - yoP.grupo.rotation.y) * Math.min(1, dt * 8);
    halo.material.opacity = .12 + Math.sin(t * 2) * .04;
    for (const p of [yoP, ...compas.values()]) { const g = p.gestoPendiente; if (g && g.ts !== p.ultimoGesto && (Date.now() + (grupoApi?.grupo?.relojOffset || 0)) >= g.ts) { p.ultimoGesto = g.ts; if ((Date.now() + (grupoApi?.grupo?.relojOffset || 0)) - g.ts < 1800) p.gesto?.(g.id); } }
    yoP.animar('quieto', dt);
    for (const p of personas) p.animar('quieto', dt);
    for (const p of compas.values()) p.animar('quieto', dt);
    navidad3d?.animar(t, dt);
    renderer.render(escena, camara);
    const usados = compas.size + libres.length;
    if (usados && centroEl && cuadros++ % 20 === 0) {
      const maxX = Math.max(...LUGARES.slice(0, usados).map(([x]) => Math.abs(x)));
      proyectar.set(1, .95, 0).project(camara); const x1 = proyectar.x;
      proyectar.set(0, .95, 0).project(camara);
      const px = Math.abs(x1 - proyectar.x) * w / 2;
      const c0 = canvas.getBoundingClientRect(), r = centroEl.getBoundingClientRect();
      const lugar = Math.min(w / 2 - (r.left - c0.left), r.right - c0.left - w / 2) - 44;
      const nuevo = Math.max(.5, Math.min(1, lugar / (px * maxX)));
      if (Math.abs(nuevo - aprieta) > .01) {
        aprieta = nuevo;
        for (const p of compas.values()) if (p.lugar != null) p.grupo.position.x = LUGARES[p.lugar][0] * aprieta;
      }
    }
    libres.forEach(([x, z], k) => {
      const b = lugaresEl.children[k];
      if (!b) return;
      proyectar.set(x * aprieta, .95, z).project(camara);
      b.style.transform = `translate(${((proyectar.x + 1) / 2) * w}px, ${((1 - proyectar.y) / 2) * h}px) translate(-50%, -50%)`;
    });
  }
  requestAnimationFrame(cuadro);
}
