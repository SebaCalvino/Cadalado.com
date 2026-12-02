// En la lobby, arriba de Novedades: la vista previa del podio semanal (los 5 que más jugaron esta semana, con su
// premio y la cuenta regresiva). Al tocarla, se abre la pantalla del podio.
import { api, esc } from './comun.js';
import { fotoDe, insigniaDe, colorDe } from '/comun/foto.js';
import { horas, fmtFichas, PUESTO, festejarPremios, anunciarVerificados } from './premio-podio.js';

const CSS = `
.lb-podio[hidden]{display:none}
.lb-podio{position:relative;flex:none;display:grid;gap:8px;width:100%;padding:12px 12px 10px;border-radius:14px;text-decoration:none;color:#fff;background:linear-gradient(160deg,#3a2a05f2,#14100af2 55%,#0d0f0bf2);box-shadow:0 0 0 2px #ffd75e66,0 14px 40px #000a,inset 0 0 40px #ffb02018;overflow:hidden;pointer-events:auto;animation:lbp-entra .7s cubic-bezier(.2,1.4,.4,1) both;transition:transform .15s,box-shadow .15s}
.lb-podio:hover{transform:translateY(-2px);box-shadow:0 0 0 2px #ffd75e,0 0 34px #ffb02055,0 14px 40px #000a}
.lb-podio::before{content:'';position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,#fff3c033 48%,transparent 60%);transform:translateX(-120%);animation:lbp-reflejo 3.8s ease-in-out 1s infinite;pointer-events:none}
.lbp-cab{display:flex;justify-content:space-between;align-items:center;gap:8px}
.lbp-cab small{display:block;font:800 10.5px 'JetBrains Mono',monospace;letter-spacing:.18em;text-transform:uppercase;color:#ffd75e}
.lbp-cab b{display:block;font:italic 900 24px/1 'Barlow Condensed',sans-serif;text-transform:uppercase;background:linear-gradient(180deg,#fffbe0,#ffd75e 55%,#d68a00);-webkit-background-clip:text;background-clip:text;color:transparent}
.lbp-reloj{text-align:right;font:700 11px 'JetBrains Mono',monospace;color:#d8cfb4}.lbp-reloj em{display:block;font-style:normal;font-size:15px;color:#ffd75e}
.lbp-podio{display:grid;grid-template-columns:1fr 1.15fr 1fr;align-items:end;gap:6px}
.lbp-l{display:grid;justify-items:center;gap:3px;min-width:0}
.lbp-l .foto{width:42px;box-shadow:0 0 0 3px var(--c),0 6px 16px #000a}
.lbp-l.p1 .foto{width:54px;animation:lbp-flota 2.6s ease-in-out infinite}
.lbp-l .n{display:inline-flex;align-items:center;max-width:100%;font:800 12px Barlow,sans-serif;white-space:nowrap}
.lbp-l .n span{overflow:hidden;text-overflow:ellipsis;color:var(--cn,#fff)}
.lbp-l .n .insignia{width:.95em;height:.95em;margin-left:.2em}
.lbp-l i{display:grid;place-items:center;width:100%;height:var(--h);border-radius:7px 7px 0 0;background:var(--b);font:italic 900 20px 'Barlow Condensed',sans-serif;color:#0007;font-style:italic;transform-origin:bottom;animation:lbp-crece .8s cubic-bezier(.2,1.4,.4,1) both}
.lbp-l.p1{--c:#ffd75e;--h:40px;--b:linear-gradient(180deg,#ffe58a,#c98c0c)}
.lbp-l.p2{--c:#d9e2ea;--h:28px;--b:linear-gradient(180deg,#f3f7fa,#8795a2)}
.lbp-l.p3{--c:#f0a56b;--h:20px;--b:linear-gradient(180deg,#ffc79a,#a9572a)}
.lbp-l .vacia{width:42px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:#1a1712;color:#6b6250;font:900 18px 'Barlow Condensed',sans-serif;box-shadow:0 0 0 3px #3a3426}
.lbp-pie{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:#e8dfc4}
.lbp-pie b{color:#ffd75e;font:900 14px 'Barlow Condensed',sans-serif;letter-spacing:.04em}
.lbp-verde{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:6px;background:#2fd46a22;color:#7dff9f;font:800 10.5px 'JetBrains Mono',monospace;text-transform:uppercase}
@keyframes lbp-entra{from{opacity:0;transform:translateY(-20px) scale(.92)}}
@keyframes lbp-reflejo{0%{transform:translateX(-120%)}55%,100%{transform:translateX(120%)}}
@keyframes lbp-flota{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes lbp-crece{from{transform:scaleY(0)}}
@media (max-height:760px){.lbp-podio .n{display:none}.lb-podio{gap:6px;padding:9px 10px 8px}}
`;

export async function montarPodioMini() {
  const el = document.querySelector('[data-podio-mini]');
  if (!el) return;
  if (!document.getElementById('lbp-estilos')) { const st = document.createElement('style'); st.id = 'lbp-estilos'; st.textContent = CSS; document.head.append(st); }
  let d;
  try { d = await api('/api/club/podio'); } catch { return; }
  const s = d.semana, top = s.lista;
  const lugar = (i, cls) => {
    const x = top[i];
    return `<div class="lbp-l ${cls}">${x ? fotoDe(x) : '<span class="vacia">?</span>'}<span class="n">${x ? `<span${colorDe(x) ? ` style="--cn:${colorDe(x)}"` : ''}>${esc(x.nombre)}</span>${insigniaDe(x)}` : '<span>Libre</span>'}</span><i>${i + 1}</i></div>`;
  };
  el.innerHTML = `<div class="lbp-cab"><div><small>Podio semanal</small><b>Los que más juegan</b></div><div class="lbp-reloj">Cierra en<em data-lbp-reloj>—</em></div></div>
    <div class="lbp-podio">${lugar(1, 'p2')}${lugar(0, 'p1')}${lugar(2, 'p3')}</div>
    <div class="lbp-pie"><span>1º <b>${fmtFichas(s.premios[0])}</b> · 2º <b>${fmtFichas(s.premios[1])}</b> · 3º <b>${fmtFichas(s.premios[2])}</b></span><span class="lbp-verde">+ verificado</span></div>`;
  if (s.yo) el.querySelector('.lbp-cab small').textContent = `Podio semanal · vas ${PUESTO[s.yo.puesto - 1] || s.yo.puesto + 'º'}`;
  el.hidden = false;
  const reloj = el.querySelector('[data-lbp-reloj]');
  const tic = () => {
    const ms = Math.max(0, s.hasta - Date.now()), dd = Math.floor(ms / 86_400_000), hh = Math.floor(ms / 3_600_000) % 24, mm = Math.floor(ms / 60_000) % 60;
    reloj.textContent = dd ? `${dd}d ${hh}h` : `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };
  tic(); setInterval(tic, 30_000);
  // si ganaste algo, la fiesta; si no, el anuncio de los nuevos verificados
  await festejarPremios();
  anunciarVerificados(d);
}
