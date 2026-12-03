// Pantalla de carga: arte de la ciudad de fondo y los personajes del club pasando uno por uno, como en los
// juegos grandes. Dura al menos MINIMO ms aunque todo cargue antes (así se llegan a ver).
import './juego.css';

const FONDOS = ['/img/gta/carga-atardecer.webp', '/img/gta/carga-picada.webp', '/img/gta/portada.webp'];
const ELENCO = [
  ['ferchus', 'Ferchus', 'Protagonista. Corre picadas por la costanera.'],
  ['vicky', 'Vicky', 'Protagonista. No le gusta perder ni a las cartas.'],
  ['bigjeff', 'Big Jeff', 'Atiende la armería. Hay práctica de tiro en el fondo.'],
  ['batata', 'Batata', 'Tiene la pizzería y siempre necesita un delivery.'],
  ['milei', 'Milei', 'Maneja una flota de taxis truchos.'],
  ['paloma', 'Paloma', 'Farmacia: vida y chalecos, sin receta.'],
  ['volcho', 'Volcho', 'El taller. Pinta autos y no pregunta.'],
  ['trump', 'Trump', 'Vende autos en la concesionaria. Todos son "los mejores".'],
  ['olcho', 'Olcho', 'El bar, la pista de baile y la pelea clandestina.'],
  ['glinsky', 'Glinsky', 'Tiene cuentas pendientes en la costanera.'],
  ['netanyahu', 'Netanyahu', 'Si la policía te busca, él te ayuda a perderla.'],
  ['mati', 'Mati', 'Quiere caos en la plaza. Mucho caos.'],
  ['trosman', 'La Parca', 'Primer rival de la pelea clandestina.'],
  ['guardian', 'El Guardián', 'Segundo rival. Defiende el labo a las piñas.'],
  ['cyborg', 'Cyborg', 'El último rival. Nadie le ganó todavía.'],
  ['dobro', 'Dobro', 'Dicen que es buchón.'],
  ['angie', 'Angie', 'Vecina de la plaza.'],
  ['maica', 'Maica', 'Pasea por el parque.'],
  ['teo', 'Teo', 'Siempre está en la cancha.'],
  ['sandra', 'Sandra', 'Conoce todos los atajos de la ciudad.'],
  ['franba', 'Franba', 'No se está quedando pelado. Es la luz.'],
  ['esteban', 'Esteban', 'Camina la ciudad a su manera.'],
  ['pedro', 'Pedro', '¡La paloma es la palabra!'],
  ['julo', 'Julo', 'Hizo un deploy en la heladera. Anda.'],
  ['faur', 'Faur', 'Uno más y se va. Mentira, se queda.'],
  ['marti', 'Marti', 'Da clases en el colegio de la vuelta.'],
  ['angeles', 'Ángeles', 'Baila en la plaza cuando nadie mira.'],
  ['poppy', 'Poppy', 'La leyenda del inframundo anda suelta.'],
];
const TIPS = [
  'Atropellar gente sube la búsqueda. Pintar el auto en el taller la baja.',
  'Las fichas doradas están escondidas en cada manzana. Juntalas todas: hay premio.',
  'Saltá con un auto desde las rampas amarillas para ganar plata.',
  'Click derecho para apuntar. Los tiros a la cabeza hacen el doble.',
  'Con el freno de mano (Espacio) el auto derrapa. Shift es el nitro.',
  'La farmacia vende chalecos: absorben gran parte del daño.',
  'En el bar se baila por plata. En la armería, tiro al blanco.',
  'Si te bajan, perdés algo de plata. La ciudad siempre da revancha.',
  'Los círculos amarillos en el piso son misiones: acercate y apretá E.',
  'M abre el mapa grande. Esc, el menú con la calidad gráfica.',
];
export const MINIMO = 9000;
let timer, inicio = 0, i = 0;

export function iniciarCarga() {
  const boot = document.querySelector('#boot');
  boot.className = 'carga'; boot.style.display = 'block';
  boot.innerHTML = `<div class="carga-fondo" style="background-image:url('${FONDOS[0]}')"></div>
    <div class="carga-personaje"><img alt="" src="/img/personajes/${ELENCO[0][0]}.webp"></div>
    <div class="carga-texto">
      <small>CADALADO PRESENTA</small>
      <h1>GTA<br><em>GAYS CITY</em></h1>
      <div class="carga-ficha"><b id="carga-nombre">${ELENCO[0][1]}</b><span id="carga-desc">${ELENCO[0][2]}</span></div>
      <p class="carga-tip" id="carga-tip">${TIPS[Math.floor(Math.random() * TIPS.length)]}</p>
      <p id="boot-msg" role="status">Preparando la ciudad…</p>
      <div id="boot-bar"><div id="boot-fill"></div></div>
    </div>`;
  inicio = performance.now(); i = 0;
  // precarga de los retratos para que el cambio no parpadee
  for (const [id] of ELENCO) { const im = new Image(); im.src = `/img/personajes/${id}.webp`; }
  clearInterval(timer);
  timer = setInterval(() => {
    i++;
    const [id, nombre, desc] = ELENCO[i % ELENCO.length];
    const caja = boot.querySelector('.carga-personaje'), img = caja?.querySelector('img');
    if (!img) return;
    caja.classList.remove('entra'); void caja.offsetWidth; caja.classList.add('entra');
    img.src = `/img/personajes/${id}.webp`;
    boot.querySelector('#carga-nombre').textContent = nombre;
    boot.querySelector('#carga-desc').textContent = desc;
    if (i % 3 === 0) boot.querySelector('#carga-tip').textContent = TIPS[Math.floor(i / 3) % TIPS.length];
    if (i % 4 === 0) boot.querySelector('.carga-fondo').style.backgroundImage = `url('${FONDOS[Math.floor(i / 4) % FONDOS.length]}')`;
  }, 1500);
}
let ultimo = 0;
export function progreso(n, msg) {
  // la barra nunca va más rápido que el tiempo mínimo (así no queda clavada en 100%)
  const tope = Math.min(100, 8 + (performance.now() - inicio) / MINIMO * 92);
  ultimo = Math.max(ultimo, Math.min(n, tope));
  const fill = document.querySelector('#boot-fill'); if (fill) fill.style.width = ultimo + '%';
  const text = document.querySelector('#boot-msg'); if (text && msg) text.textContent = msg;
}
export async function terminarCarga() {
  const msgs = ['Despertando a los vecinos…', 'Cargando la policía…', 'Llenando los tanques de nafta…', 'Abriendo los locales…'];
  let k = 0;
  while (performance.now() - inicio < MINIMO) { progreso(100, msgs[k++ % msgs.length]); await new Promise((r) => setTimeout(r, 700)); }
  clearInterval(timer);
  ultimo = 100; progreso(100, '¡La ciudad está lista!');
  const boot = document.querySelector('#boot');
  boot.classList.add('done');
  setTimeout(() => { boot.style.display = 'none'; boot.innerHTML = ''; }, 650);
}
