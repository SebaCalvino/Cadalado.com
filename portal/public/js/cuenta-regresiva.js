// Cuenta regresiva de "Llegan 10 personajes nuevos": un panel holográfico flotando en la escena de la lobby
// y el arte de la novedad (el mismo reloj en grande). La parte pura (partir el tiempo y el estado) no toca el
// DOM, así se prueba con node:test (shared/test/cuenta-regresiva.test.js).

// ---- LA FECHA: cambiala acá y se mueve todo (panel, novedad, textos). Hora argentina (-03:00).
export const LLEGADA_PERSONAJES = '2026-12-11T00:00:00-03:00';

export const ID_NOVEDAD = 'llegan-10-personajes';
export const CANTIDAD = 10;
const SEG = 1000, MIN = 60 * SEG, HORA = 60 * MIN, DIA = 24 * HORA;
// el panel de la lobby se va solo 3 días después de la llegada (la novedad queda, con "¡Ya llegaron!")
export const OCULTAR_DESPUES_MS = 3 * DIA;
// en las últimas 24 h el panel se pone más intenso
export const URGENTE_MS = DIA;

export const llegada = (fecha = LLEGADA_PERSONAJES) => Date.parse(fecha);

// Parte lo que falta en días, horas, minutos y segundos. Redondea los segundos para arriba: el reloj marca
// 00:00:00:00 recién cuando llegó la hora (con medio segundo restante todavía muestra 00:00:00:01).
export function partirTiempo(ms) {
  const s = Math.max(0, Math.ceil((Number(ms) || 0) / SEG));
  return { dias: Math.floor(s / 86_400), horas: Math.floor((s % 86_400) / 3_600), min: Math.floor((s % 3_600) / 60), seg: s % 60 };
}

const dos = (n) => String(n).padStart(2, '0');
export const relojTexto = (p) => `${dos(p.dias)}:${dos(p.horas)}:${dos(p.min)}:${dos(p.seg)}`;

// antes: corre el reloj · llego: 00:00:00:00 y "¡Ya llegaron!" · terminado: pasaron 3 días, el panel ya no va
export function estadoCuenta(ahora = Date.now(), fecha = LLEGADA_PERSONAJES) {
  const hasta = llegada(fecha);
  const falta = Math.max(0, hasta - ahora);
  const estado = ahora < hasta ? 'antes' : ahora < hasta + OCULTAR_DESPUES_MS ? 'llego' : 'terminado';
  return { estado, faltaMs: falta, partes: partirTiempo(falta), urgente: estado === 'antes' && falta <= URGENTE_MS, mostrarPanel: estado !== 'terminado' };
}

// "viernes 11 de diciembre a las 00:00", siempre en hora argentina
export function fechaLarga(fecha = LLEGADA_PERSONAJES) {
  const f = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(llegada(fecha))).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} de ${p.month} a las ${p.hour}:${p.minute}`;
}

// Las siluetas son genéricas (no son personajes del club: no se sabe quiénes llegan). El borde lleva los
// colores de rareza de la tienda (shared/tienda.js, RAREZAS); el test controla que coincidan.
export const SILUETAS = ['comun', 'rara', 'epica', 'legendaria', 'mitica', 'rara', 'epica', 'legendaria', 'comun', 'mitica'];
export const COLOR_RAREZA = { comun: '#9aa4ad', rara: '#3f8cff', epica: '#a45cff', legendaria: '#ffb020', mitica: '#ff3b8a' };

// La novedad (va primera en la pantalla de Novedades). Se arma según el momento.
export function novedadCuenta(ahora = Date.now()) {
  const llego = estadoCuenta(ahora).estado !== 'antes';
  return {
    id: ID_NOVEDAD, etiqueta: llego ? '10 personajes nuevos' : 'Cuenta regresiva', color: '#5ef2ff',
    titulo: llego ? '¡Ya llegaron!' : 'Llegan 10 personajes nuevos',
    puntos: llego
      ? ['Los 10 personajes nuevos ya están en la tienda', 'Entrá y elegí el tuyo']
      : [`Llegan el ${fechaLarga()} (hora argentina)`, 'Diez personajes que nunca se vieron en el club', 'Van a estar en la tienda'],
    cuenta: true, imagenes: [], accion: llego ? { texto: 'Ir a la tienda', href: '/tienda' } : null,
  };
}

// ---------------------------------------------------------------- dibujo (solo en el navegador)
const UNIDADES = [['dias', 'días'], ['horas', 'horas'], ['min', 'min'], ['seg', 'seg']];
const SILUETA_SVG = '<svg viewBox="0 0 40 48" aria-hidden="true"><circle cx="20" cy="15" r="9"/><path d="M3 48c0-12 7-19 17-19s17 7 17 19z"/></svg>';

const htmlReloj = (p) => `<div class="cr-reloj" data-cr-reloj role="timer" aria-live="off">${UNIDADES.map(([k, nombre], i) =>
  `${i ? '<i class="cr-dos">:</i>' : ''}<span class="cr-u"><b data-u="${k}">${dos(p[k])}</b><small>${nombre}</small></span>`).join('')}</div>`;
const htmlSiluetas = (n = CANTIDAD) => `<div class="cr-siluetas" aria-label="Diez personajes misteriosos">${SILUETAS.slice(0, n).map((r, k) =>
  `<span class="cr-sil" style="--r:${COLOR_RAREZA[r]};--k:${k}">${SILUETA_SVG}<em>?</em></span>`).join('')}</div>`;

// el arte de la novedad: grande (el póster) o chico (la lista de novedades y la tarjeta de la lobby)
export function arteCuenta(chico = false, ahora = Date.now()) {
  const e = estadoCuenta(ahora);
  if (chico) return `<span class="cr-mini" data-cr="mini">${htmlSiluetas(3)}<span class="cr-mini-reloj" data-cr-reloj>${UNIDADES.map(([k], i) => `${i ? ':' : ''}<b data-u="${k}">${dos(e.partes[k])}</b>`).join('')}</span></span>`;
  return `<div class="cr-nv${e.urgente ? ' cr-urgente' : ''}" data-cr="nv"><i class="cr-nv-piso" aria-hidden="true"></i>
    <div class="cr-nv-holo"><div class="cr-panel"><i class="cr-scan" aria-hidden="true"></i>
      <span class="cr-tag"><i></i>${e.estado === 'antes' ? 'Llegan en' : '¡Ya llegaron!'}</span>
      ${htmlReloj(e.partes)}${htmlSiluetas()}</div><i class="cr-haz" aria-hidden="true"></i></div></div>`;
}

function htmlPanel(e) {
  const antes = e.estado === 'antes';
  return `<i class="cr-haz" aria-hidden="true"></i><div class="cr-panel"><i class="cr-scan" aria-hidden="true"></i>
    <span class="cr-tag"><i></i>${antes ? 'Evento · ' + fechaLarga().replace(/ a las.*/, '') : '10 personajes nuevos'}</span>
    <b class="cr-titulo">${antes ? 'Llegan 10 personajes nuevos' : '¡Ya llegaron!'}</b>
    ${htmlReloj(e.partes)}${htmlSiluetas()}
    ${antes ? '' : '<a class="cr-tienda" href="/tienda">Ir a la tienda</a>'}</div>`;
}

// El panel holográfico de la lobby. Al tocarlo se abren las Novedades en esta novedad.
// `cuerpo` es la columna del escenario (.lb-centro): el panel se acomoda a su ancho.
export function montarPanelLobby(cuerpo, { alAbrir } = {}) {
  if (!cuerpo) return null;
  cuerpo.querySelector('[data-cuenta-regresiva]')?.remove();
  const e = estadoCuenta();
  if (!e.mostrarPanel) return null;
  const el = document.createElement('div');
  el.className = 'cr cr-lobby';
  el.dataset.cuentaRegresiva = '';
  el.dataset.cr = 'lobby';
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.setAttribute('aria-label', e.estado === 'antes' ? `Llegan 10 personajes nuevos el ${fechaLarga()}. Ver la novedad` : 'Ya llegaron los 10 personajes nuevos. Ver la novedad');
  el.innerHTML = htmlPanel(e);
  el.classList.toggle('cr-urgente', e.urgente);
  const abrir = (ev) => { if (ev.target.closest('a')) return; alAbrir?.(ID_NOVEDAD); };
  el.addEventListener('click', abrir);
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(ev); } });
  cuerpo.append(el);
  arrancarReloj();
  return el;
}
export const quitarPanelLobby = () => document.querySelectorAll('[data-cuenta-regresiva]').forEach((x) => x.remove());

// Un solo reloj para todo lo que esté a la vista (panel, póster, miniaturas). Cada dígito que cambia hace "pop".
let reloj = 0, ultimo = '';
export function arrancarReloj() {
  if (reloj || typeof window === 'undefined') return;
  const tic = () => {
    const e = estadoCuenta();
    const clave = relojTexto(e.partes) + e.estado;
    if (clave === ultimo) return;
    ultimo = clave;
    document.querySelectorAll('[data-cr]').forEach((raiz) => {
      const tipo = raiz.dataset.cr;
      const estadoAntes = raiz.dataset.crEstado;
      raiz.dataset.crEstado = e.estado;
      if (tipo === 'lobby' && !e.mostrarPanel) return raiz.remove();
      if (estadoAntes && estadoAntes !== e.estado) {
        // cambió de "antes" a "llegó": se vuelve a dibujar con el texto nuevo
        if (tipo === 'lobby') raiz.innerHTML = htmlPanel(e);
        else if (tipo === 'nv') raiz.outerHTML = arteCuenta(false);
        return;
      }
      raiz.classList.toggle('cr-urgente', e.urgente);
      raiz.querySelectorAll('[data-u]').forEach((b) => {
        const v = dos(e.partes[b.dataset.u]);
        if (b.textContent === v) return;
        b.textContent = v;
        b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      });
    });
  };
  tic();
  reloj = setInterval(tic, 250);
}
