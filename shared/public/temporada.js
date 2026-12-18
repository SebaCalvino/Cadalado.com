// La portada y los juegos comparten esta bandera. Del 1 de diciembre al 6 de enero el sitio se viste de
// Navidad solo; ?tema=normal o ?tema=navidad lo cambian para esa pestaña.
(() => {
  const hoy = new Date();
  const mes = hoy.getMonth(), dia = hoy.getDate();
  const temporadaPredeterminada = mes === 11 || (mes === 0 && dia <= 6) ? 'navidad' : 'normal';
  const clave = 'cadalado.temporada';
  const tema = new URLSearchParams(location.search).get('tema');
  const elegido = tema === 'navidad' || tema === 'normal' ? tema : null;
  let temporada = elegido ?? temporadaPredeterminada;

  try {
    if (elegido) sessionStorage.setItem(clave, elegido);
    else temporada = sessionStorage.getItem(clave) ?? temporadaPredeterminada;
  } catch {
    // El parámetro sigue funcionando cuando el navegador bloquea el almacenamiento.
  }

  if (temporada !== 'navidad') return;
  document.documentElement.dataset.temporada = temporada;
  for (const texto of document.querySelectorAll('[data-texto-navidad]')) {
    texto.textContent = texto.dataset.textoNavidad;
  }
  for (const imagen of document.querySelectorAll('[data-img-navidad]')) {
    imagen.src = imagen.dataset.imgNavidad;
  }
  const estilo = document.createElement('link');
  estilo.rel = 'stylesheet';
  estilo.href = '/comun/navidad/tema.css?v=2';
  document.head.append(estilo);

  // Pantalla de carga navideña: siempre al entrar a un juego y la primera vez por pestaña en la lobby.
  // Se va sola cuando la página terminó de cargar (y como mínimo se ve un ratito, para que no parpadee).
  const JUEGOS = {
    gta: 'Ferchus City 6', cadadash: 'Stanca Dash', despacho: 'El escape del colegio', royale: 'Battle Shmitz',
    carrera: 'Fall Pibes', casino: 'El casino de Dobro', picada: 'La Carrera de Elidiprimio', saco: 'El robo del saco', futbol: 'La Canchita',
    basket: 'El basket del club', pelea: 'Cada Lado Kombat', haxball: 'Haxball', memes: 'Make it Meme',
    truco: 'Trukeados', ajedrez: 'Chessort',
  };
  const ruta = location.pathname.split('/')[1] || '';
  const juego = JUEGOS[ruta];
  const enLobby = location.pathname === '/' || location.pathname === '/index.html';
  let primeraLobby = false;
  try { primeraLobby = enLobby && !sessionStorage.getItem('cadalado.carga-navidad'); sessionStorage.setItem('cadalado.carga-navidad', '1'); } catch {}
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ((juego || primeraLobby) && !new URLSearchParams(location.search).has('sincarga')) {
    const CONSEJOS = [
      'Papá Noel también juega: buscá a Ferchus vestido de rojo.',
      'Elidiprimio se disfrazó de duende. No le prestes el saco.',
      'En Navidad las fichas brillan más. O eso dice Dobro.',
      'Invitá a alguien a tu lobby: los regalos se abren de a varios.',
      'Mantené la B en la lobby para hacer gestos navideños.',
      'Hasta el 6 de enero el club está de fiesta.',
    ];
    const capa = document.createElement('div');
    capa.className = 'nvc';
    capa.setAttribute('role', 'status');
    capa.setAttribute('aria-label', 'Cargando');
    capa.innerHTML = `<style>
.nvc{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;color:#fff8e9;font-family:'Barlow Condensed','Barlow',system-ui,sans-serif;
background:radial-gradient(ellipse at 50% 120%,#7a1020 0%,transparent 55%),radial-gradient(ellipse at 50% -20%,#1d5a3a 0%,transparent 60%),repeating-conic-gradient(from 0deg at 50% 60%,#ffffff07 0 6deg,transparent 6deg 18deg),#0b1914;transition:opacity .45s,visibility .45s}
.nvc.fuera{opacity:0;visibility:hidden}
.nvc-luces{position:absolute;left:0;right:0;top:0;height:46px;display:flex;justify-content:space-around;padding:0 2vw;border-top:4px solid #0f3a24}
.nvc-luces i{width:12px;height:18px;margin-top:10px;border-radius:50% 50% 45% 45%;background:var(--c);box-shadow:0 0 14px 3px var(--c);animation:nvc-tit 1.2s ease-in-out infinite alternate;animation-delay:var(--d)}
.nvc-luces i::before{content:'';display:block;width:8px;height:5px;margin:-5px auto 0;background:#2b3a2f;border-radius:2px}
@keyframes nvc-tit{to{opacity:.35;box-shadow:0 0 4px 1px var(--c)}}
.nvc-c{position:relative;display:grid;justify-items:center;gap:14px;padding:24px;text-align:center}
.nvc-caras{position:relative;display:flex;gap:6px;align-items:flex-end;height:150px}
.nvc-caras img{width:150px;height:150px;object-fit:contain;filter:drop-shadow(0 10px 18px #000a);animation:nvc-salta 1.1s cubic-bezier(.3,0,.4,1) infinite alternate}
.nvc-caras img+img{width:128px;height:128px;animation-delay:-.55s}
@keyframes nvc-salta{to{transform:translateY(-14px) rotate(-3deg)}}
.nvc h1{position:relative;margin:0;font:italic 900 clamp(54px,9vw,120px)/.86 'Barlow Condensed',system-ui,sans-serif;text-transform:uppercase;letter-spacing:-.01em;color:#fff;text-shadow:0 .05em 0 #c8203a,0 .1em 0 #7a1020,0 .18em .3em #000c,0 0 40px #ffd36e55}
.nvc h2{margin:0;padding:6px 16px;border-radius:999px;background:#c8203a;box-shadow:0 0 0 3px #ffd36e,0 8px 24px #000a;font:italic 900 clamp(20px,3vw,30px)/1.1 'Barlow Condensed',system-ui,sans-serif;text-transform:uppercase;letter-spacing:.02em}
.nvc-barra{position:relative;width:min(460px,78vw);height:22px;margin-top:8px;border-radius:999px;background:#0006;box-shadow:inset 0 0 0 2px #ffffff30,0 6px 18px #0008;overflow:hidden}
.nvc-barra b{position:absolute;inset:0;width:var(--p,8%);border-radius:999px;background:repeating-linear-gradient(-45deg,#fff 0 12px,#e0283c 12px 24px);background-size:34px 34px;box-shadow:0 0 18px #ff5a6a88;transition:width .35s;animation:nvc-baston .7s linear infinite}
@keyframes nvc-baston{to{background-position:34px 0}}
.nvc p{max-width:520px;margin:4px 0 0;font:600 17px/1.35 'Barlow',system-ui,sans-serif;color:#fff8e9d9}
.nvc p small{display:block;margin-bottom:2px;font:800 12px 'JetBrains Mono',monospace;letter-spacing:2px;color:#ffd36e;text-transform:uppercase}
.nvc-nieve{position:absolute;inset:-20px 0 0;pointer-events:none;background-image:radial-gradient(3px 3px at 20px 30px,#fff,transparent),radial-gradient(2px 2px at 80px 120px,#fffc,transparent),radial-gradient(4px 4px at 160px 60px,#fff,transparent),radial-gradient(2px 2px at 230px 170px,#fffb,transparent),radial-gradient(3px 3px at 300px 90px,#fff,transparent);background-size:320px 220px;animation:nvc-cae 6s linear infinite;opacity:.85}
.nvc-nieve+.nvc-nieve{background-size:220px 160px;animation-duration:9s;opacity:.5}
@keyframes nvc-cae{to{background-position:40px 220px}}
.nvc-piso{position:absolute;left:-5%;right:-5%;bottom:-40px;height:120px;border-radius:50% 50% 0 0/100% 100% 0 0;background:#eef5fb;box-shadow:0 -10px 40px #fff4}
@media (prefers-reduced-motion:reduce){.nvc *{animation:none!important}}
</style><div class="nvc-nieve"></div><div class="nvc-nieve"></div><div class="nvc-luces">${Array.from({ length: 18 }, (_, k) => `<i style="--c:${['#ffd36e', '#ff4d5e', '#5cf08a', '#6ec8ff'][k % 4]};--d:${-(k * 0.37) % 1.2}s"></i>`).join('')}</div>
<div class="nvc-piso"></div>
<div class="nvc-c"><div class="nvc-caras"><img src="/comun/navidad/ferchus-cara.webp" alt=""><img src="/comun/navidad/elidiprimio-cara.webp" alt=""></div>
<h1>Cadalado</h1>${juego ? `<h2></h2>` : '<h2>Navidad en el club</h2>'}
<div class="nvc-barra"><b></b></div><p><small>Consejo navideño</small><span></span></p></div>`;
    if (juego) capa.querySelector('h2').textContent = juego;
    capa.querySelector('p span').textContent = CONSEJOS[Math.floor(Math.random() * CONSEJOS.length)];
    document.body.append(capa);
    const barra = capa.querySelector('.nvc-barra b');
    const desde = performance.now();
    let p = 8, hecho = false;
    const avanzar = setInterval(() => { p += (92 - p) * 0.12; barra.style.setProperty('--p', `${p}%`); }, 180);
    const sacar = () => {
      if (hecho) return; hecho = true;
      clearInterval(avanzar); barra.style.setProperty('--p', '100%');
      setTimeout(() => { capa.classList.add('fuera'); setTimeout(() => capa.remove(), 500); }, Math.max(250, (quieto ? 300 : 1100) - (performance.now() - desde)));
    };
    if (document.readyState === 'complete') sacar(); else addEventListener('load', sacar, { once: true });
    setTimeout(sacar, 9000); // nunca tapa el juego más de unos segundos
  }

  // Decoración de todo el sitio (guirnaldas, nieve, adornos). En los juegos solo en los menús.
  import('/comun/navidad/decor.js').then((m) => m.decorar({ juego: !!juego, enLobby, quieto })).catch(() => {});
})();
