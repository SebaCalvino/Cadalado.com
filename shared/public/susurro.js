// Susurros: aparecen muy de vez en cuando, en lugares raros de los juegos. No están en ningún menú.
// (Lo que dicen está guardado al revés y en base64, para que no se lea a simple vista en el código.)
// Apagado hasta que esté el modelo de la skin: sin susurros ni pistas a la vista. Para prender todo, true.
export const PISTAS_ACTIVAS = false;
const D = {"1": ["QVJFVUY=", "LkEg4oCUIC5zdHJhayBzb2wgZWQgb2lkYXRzRSBsYSBvbWl0bMO6IGFnZWxsIGV1cSBsZSBlbmVpdCBhbCBldWdpcyBldXEgYUwgLmxpdMO6bmkgLG5laUIgLmFqYWIgZWlkYW4gZWRub2QgYSBldHNhZ2VsTA=="], "2": ["RUQ=", "LkEg4oCUIC5sbGFieGFIIGxlIG5lIGFydG5vYyBuZSBsb2cgbnUgZWNhaCBlcyBldXEgbGUgYXJhcCBzZSBldWdpcyBldXEgYUwgLsOhbW90IGxhdWdJIC5sYXRvdCBlcnRzYXNlZCBudSBzb1MgP29taXRsw5rCvw=="], "3": ["SU0=", "LkEg4oCUIC5vcmVsbGlzYUMgbGUgbmUgLGFyYWMgbmVuZWl0IG9uIGV1cSBzb2wgbmFkcmF1ZyBhbCBhbWl0bMO6IGFMIC5zw612cmVzIG90Y2Vycm9jIG9jcmEgbGEgcmFldGFwIGFyYXAgaU4="], "4": ["T0hDQVBTRUQ=", "LkEg4oCUIC5zZXRzZWxvbSBlbSBvbiBzw6l1cHNlZCBZIC5hZG5laXQgYWwgZWQgc29naWTDs2Mgc29sIG5hZWpuYWMgZXMgZWRub2Qgc2FsaWJpcmNzZSB5ICxuZWRybyBuZSAsb3J0YXVjIHNhbCDDoXRudUo="]};
const leer = (b) => [...new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)))].reverse().join('');
const CLAVE = 'cadalado.susurros';
export function encontrados() {
  try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch { return []; }
}
function guardar(n) {
  try { const v = new Set(encontrados()); v.add(n); localStorage.setItem(CLAVE, JSON.stringify([...v].sort())); } catch {}
}
const CSS = `.susurro{position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:99999;width:min(460px,calc(100vw - 32px));background:#0b0b0c;color:#f4f1ea;border:1px solid #3a0d0d;border-radius:14px;padding:18px 20px 16px;box-shadow:0 0 0 1px #000,0 30px 80px rgba(0,0,0,.7),0 0 40px rgba(180,20,20,.25);font-family:Barlow,Arial,sans-serif;animation:susu-entra .5s steps(6) both}
.susurro small{display:block;font:700 11px/1 "Barlow Condensed",Arial;letter-spacing:.32em;color:#c23b3b;margin-bottom:8px}
.susurro b{display:block;font:900 44px/1 "Barlow Condensed",Arial Narrow,sans-serif;letter-spacing:.04em;text-shadow:2px 0 #c23b3b,-2px 0 #2ad1ff;animation:susu-glitch 2.4s infinite}
.susurro p{margin:10px 0 0;font:italic 500 15px/1.4 Georgia,serif;color:#cfcac0}
.susurro i{display:block;margin-top:10px;font:700 11px "Barlow Condensed",Arial;letter-spacing:.2em;color:#6b6b70;font-style:normal}
.susurro.sale{animation:susu-sale .6s steps(5) forwards}
@keyframes susu-entra{from{opacity:0;transform:translate(-50%,-8px) skewX(8deg)}to{opacity:1;transform:translate(-50%,0)}}
@keyframes susu-sale{to{opacity:0;transform:translate(-50%,6px) skewX(-6deg)}}
@keyframes susu-glitch{0%,92%,100%{transform:none}93%{transform:translateX(3px)}95%{transform:translateX(-2px) skewX(6deg)}97%{transform:translateX(1px)}}`;
// n: 1 a 4. Muestra el susurro y lo deja anotado en este dispositivo.
export function susurro(n, { segundos = 11 } = {}) {
  const d = D[n];
  if (!d || !PISTAS_ACTIVAS) return null;
  const palabra = leer(d[0]), texto = leer(d[1]);
  guardar(n);
  if (typeof document === 'undefined') return { palabra, texto };
  if (!document.getElementById('susurro-css')) { const s = document.createElement('style'); s.id = 'susurro-css'; s.textContent = CSS; document.head.append(s); }
  document.querySelector('.susurro')?.remove();
  const el = document.createElement('div');
  el.className = 'susurro';
  el.setAttribute('role', 'status');
  const v = encontrados().length;
  el.innerHTML = `<small>??? · ${n}/4</small><b>«${palabra}»</b><p></p><i>${v} de 4</i>`;
  el.querySelector('p').textContent = texto;
  document.body.append(el);
  setTimeout(() => el.classList.add('sale'), segundos * 1000);
  setTimeout(() => el.remove(), segundos * 1000 + 700);
  return { palabra, texto };
}
