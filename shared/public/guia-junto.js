// La guía que acompaña al juego (<section class="gj">) vive en el HTML, afuera de lo que arma el juego. Acá solo se
// decide cuándo se ve: en el menú, sí; adentro de una partida, no (para no estirar la página ni robar teclas).
//   data-raiz: la dirección del menú (/picada/). data-menu: qué tiene que haber en la página para estar en el menú.
//   data-pantalla: el menú ocupa toda la pantalla, así que la guía va justo debajo y se llega bajando.
(() => {
  const g = document.querySelector('.gj');
  if (!g) return;
  const raiz = document.documentElement, { menu, raiz: base } = g.dataset;
  const pantalla = 'pantalla' in g.dataset;
  const enMenu = () => {
    const p = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
    return p === base && (!menu || !!document.querySelector(menu));
  };
  // Leyendo se puede agrandar la página con los dedos; jugando no, porque dos pulgares en los controles la agrandarían.
  const vista = document.querySelector('meta[name=viewport]'), suelta = vista?.content;
  let antes = null;
  function mirar() {
    const si = enMenu();
    if (si !== antes) {
      // el juego todavía está cargando: la guía queda como está hasta que haya un menú o una partida
      if (antes === null && !si && location.pathname === base && document.readyState !== 'complete') return;
      antes = si;
      raiz.classList.toggle('gj-jugando', !si);
      if (pantalla) raiz.classList.toggle('gj-menu', si);
      if (vista && !/viewport-fit/.test(suelta)) vista.content = si ? suelta : suelta + ', maximum-scale=1, user-scalable=no';
      if (!si) scrollTo(0, 0);
    }
    if (si && pantalla) {
      g.style.marginTop = '0px';
      const falta = innerHeight - (g.getBoundingClientRect().top + scrollY);
      g.style.marginTop = Math.max(0, Math.round(falta)) + 'px';
    }
  }
  addEventListener('scroll', () => raiz.classList.toggle('gj-bajo', scrollY > 60), { passive: true });
  addEventListener('resize', mirar);
  // leer la guía no puede disparar nada del juego (saltar con un clic, por ejemplo)
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'wheel']) g.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  mirar();
  setInterval(mirar, 400);
})();
