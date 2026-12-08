// Pantalla de carga de Ferchus City 6: ilustraciones de la ciudad a pantalla completa que van pasando (sin
// personajes recortados encima), el título, consejos y la barra. Dura al menos MINIMO ms aunque todo cargue antes.
import './juego.css';

const ESCENAS = [
  ['/img/gta/carga-vicky.webp', 'Vicky en la costanera'],
  ['/img/gta/carga-ferchus.webp', 'Ferchus sale a pasear'],
  ['/img/gta/carga-atardecer.webp', 'Atardecer en el puerto'],
  ['/img/gta/carga-picada.webp', 'Picada en la avenida'],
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
  const orden = ESCENAS.map((_, k) => k).sort(() => Math.random() - 0.5);
  boot.className = 'carga'; boot.style.display = 'block';
  boot.innerHTML = `${orden.map((k, j) => `<div class="carga-fondo${j === 0 ? ' activa' : ''}" style="background-image:url('${ESCENAS[k][0]}')"></div>`).join('')}
    <div class="carga-sombra"></div>
    <div class="carga-texto">
      <small>CADALADO PRESENTA</small>
      <h1>FERCHUS<br><em>CITY 6</em></h1>
      <span class="carga-escena" id="carga-escena">${ESCENAS[orden[0]][1]}</span>
      <p class="carga-tip" id="carga-tip">${TIPS[Math.floor(Math.random() * TIPS.length)]}</p>
      <p id="boot-msg" role="status">Preparando la ciudad…</p>
      <div id="boot-bar"><div id="boot-fill"></div></div>
    </div>`;
  inicio = performance.now(); i = 0; ultimo = 0;
  clearInterval(timer);
  timer = setInterval(() => {
    i++;
    const capas = boot.querySelectorAll('.carga-fondo');
    if (!capas.length) return;
    if (i % 3 === 0) {
      const j = (i / 3) % capas.length;
      capas.forEach((c, k) => c.classList.toggle('activa', k === j));
      const t = boot.querySelector('#carga-escena'); if (t) t.textContent = ESCENAS[orden[j]][1];
    }
    if (i % 3 === 1) boot.querySelector('#carga-tip').textContent = TIPS[Math.floor(i / 3) % TIPS.length];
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

export function fallarCarga() {
  clearInterval(timer);
  const boot = document.querySelector('#boot');
  const mensaje = boot.querySelector('#boot-msg');
  if (!mensaje || mensaje.querySelector('a')) return;
  if (!mensaje.textContent.startsWith('Tu navegador')) mensaje.textContent = 'No se pudo cargar la ciudad. ';
  const volver = document.createElement('a');
  volver.href = location.href;
  volver.textContent = 'Reintentar';
  const menu = document.createElement('a');
  menu.href = '/gta/';
  menu.textContent = 'Volver a la entrada';
  mensaje.append(' ', volver, ' · ', menu);
  boot.querySelector('#boot-bar')?.remove();
}
