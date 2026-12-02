// La pantalla del podio: a la izquierda, el salón de la fama (los que más jugaron en la historia); a la derecha,
// el podio de esta semana con sus premios y la cuenta regresiva. Todo entra en la pantalla, sin scroll.
import { iniciarPagina, api, esc } from './comun.js';
import { fotoDe, insigniaDe, colorDe } from '/comun/foto.js';
import { chispas, festejarPremios, horas, fmtFichas, PUESTO } from './premio-podio.js';

iniciarPagina();
const $ = (s) => document.querySelector(s);
chispas($('[data-chispas]'), { cuantas: 90 });

const perfil = (x) => (x.usuario ? `/perfil?u=${encodeURIComponent(x.usuario)}` : '#');
const nombre = (x) => `<span class="po-n"${colorDe(x) ? ` style="--cn:${colorDe(x)}"` : ''}>${esc(x.nombre)}</span>${insigniaDe(x)}`;

// los números suben de a poco (como un marcador)
function contarHoras(el, seg, ms = 1600) {
  const t0 = performance.now();
  const paso = (t) => { const k = Math.min(1, (t - t0) / ms); el.textContent = horas(seg * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(paso); };
  requestAnimationFrame(paso);
}

function lugar(x, puesto, leyenda) {
  if (!x) return `<div class="po-vacio"><span class="po-av-vacio">?</span><b>Lugar libre</b><small>Jugá y subí acá</small></div><div class="po-bloque"><span>${puesto}</span></div>`;
  return `<a class="po-persona${x.yo ? ' yo' : ''}" href="${perfil(x)}" style="--d:${[0, 0.55, 0.25, 0.85][puesto]}s">
      ${puesto === 1 ? '<span class="po-corona" aria-hidden="true"><svg viewBox="0 0 64 40"><path d="M4 36 8 8l14 14L32 2l10 20L56 8l4 28z" fill="url(#oro)" stroke="#7a4a00" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="2.5" r="3" fill="#fff6c4"/><defs><linearGradient id="oro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffd75e"/><stop offset="1" stop-color="#d68a00"/></linearGradient></defs></svg></span>' : ''}
      <span class="po-av">${fotoDe(x)}</span>
      <b class="po-nombre">${nombre(x)}</b>
      <small class="po-horas" data-horas="${x.seg}">0 min</small>
      ${puesto === 1 && leyenda ? '<em class="po-titulo">Leyenda del club</em>' : ''}
    </a>
    <div class="po-bloque"><span>${puesto}</span></div>`;
}

function pintar(d) {
  // salón de la fama
  const h = d.historico.lista;
  const ley = d.leyenda && h[0] && d.leyenda.usuario === h[0].usuario;
  $('.po-lugar.p1').innerHTML = lugar(h[0], 1, ley || !!h[0]);
  $('.po-lugar.p2').innerHTML = lugar(h[1], 2);
  $('.po-lugar.p3').innerHTML = lugar(h[2], 3);
  document.querySelectorAll('[data-horas]').forEach((el) => contarHoras(el, Number(el.dataset.horas)));
  $('[data-resto]').innerHTML = h.slice(3, 10).map((x) => `<li class="${x.yo ? 'yo' : ''}" style="--i:${x.puesto}"><span class="po-num">${x.puesto}</span><a href="${perfil(x)}">${fotoDe(x)}${nombre(x)}</a><span class="po-h">${horas(x.seg)}</span></li>`).join('')
    + (d.historico.yo && d.historico.yo.puesto > 10 ? `<li class="yo"><span class="po-num">${d.historico.yo.puesto}</span><a>Vos</a><span class="po-h">${horas(d.historico.yo.seg)}</span></li>` : '');
  $('[data-leyenda]').innerHTML = `<b>La leyenda del club</b><span>Los 3 primeros de la historia llevan el <em>verificado verde hasta el lunes</em>. El 1º además se corona cada mes: <em>verificado verde por ${d.reglas.leyendaDias} días</em>, color de nombre y <em>${fmtFichas(d.reglas.leyendaFichas)} fichas</em>.${d.leyenda ? ` Leyenda de ${new Date(d.leyenda.mes + '-15T12:00:00').toLocaleDateString('es-AR', { month: 'long' })}: <strong>${esc(d.leyenda.nombre)}</strong>.` : ''}</span>`;

  // esta semana
  const s = d.semana, max = s.lista[0]?.seg || 1;
  $('[data-semana]').innerHTML = s.premios.map((premio, i) => {
    const x = s.lista[i];
    return `<li class="${x?.yo ? 'yo' : ''} ${i < s.verdes ? 'verdea' : ''}" style="--i:${i}">
      <span class="po-sem-p">${PUESTO[i]}</span>
      ${x ? `<a href="${perfil(x)}">${fotoDe(x)}<span><b>${nombre(x)}</b><small>${horas(x.seg)}</small></span></a>` : '<span class="po-sem-libre">Libre: el lugar es tuyo</span>'}
      <span class="po-premio"><i></i>${fmtFichas(premio)}${i < s.verdes ? '<em title="Verificado verde por una semana">+ verificado</em>' : ''}</span>
      <i class="po-barra" style="--w:${x ? Math.max(4, (x.seg / max) * 100) : 0}%"></i></li>`;
  }).join('');
  const quinto = s.lista[4];
  $('[data-tuyo]').innerHTML = s.yo
    ? `<b>Tu lugar esta semana: ${s.yo.puesto}º</b><span>${horas(s.yo.seg)} jugadas${s.yo.puesto > 5 && quinto ? ` · te faltan ${horas(quinto.seg - s.yo.seg + 60)} para entrar al podio` : s.yo.puesto <= 5 ? ' · ¡estás en zona de premio!' : ''}</span>`
    : '<b>Todavía no jugaste esta semana</b><span>Cada minuto en cualquier juego suma. El lunes se reparten los premios.</span>';
  $('[data-reglas]').innerHTML = `<li><b>1º</b> ${fmtFichas(s.premios[0])} fichas + verificado verde</li><li><b>2º</b> ${fmtFichas(s.premios[1])} fichas + verificado verde</li><li><b>3º</b> ${fmtFichas(s.premios[2])} fichas + verificado verde</li><li><b>4º y 5º</b> ${fmtFichas(s.premios[3])} fichas</li><li class="nota">El verificado verde dura una semana y te deja elegir el color de tu nombre.</li>`;
  if (d.anterior?.ganadores?.length) {
    const a = $('[data-anterior]');
    a.hidden = false;
    a.innerHTML = `<b>Ganadores de la semana pasada</b><div>${d.anterior.ganadores.slice(0, 3).map((g) => `<a href="${perfil(g)}" title="${esc(g.nombre)}">${fotoDe(g)}<small>${PUESTO[g.puesto - 1]}</small></a>`).join('')}</div>`;
  }
  // reloj de cierre
  const reloj = $('[data-reloj]');
  const tic = () => {
    const ms = Math.max(0, s.hasta - Date.now()), dd = Math.floor(ms / 86_400_000), hh = Math.floor(ms / 3_600_000) % 24, mm = Math.floor(ms / 60_000) % 60, ss = Math.floor(ms / 1000) % 60;
    reloj.textContent = `${dd ? dd + 'd ' : ''}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    if (ms === 0) setTimeout(() => location.reload(), 3000);
  };
  tic(); setInterval(tic, 1000);
  document.querySelector('[data-podio]').classList.add('listo');
}

try {
  pintar(await api('/api/club/podio'));
} catch (e) {
  $('[data-escena]').innerHTML = '<p class="po-error">No se pudo cargar el podio. Probá de nuevo en un rato.</p>';
}
festejarPremios();
