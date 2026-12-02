// Cómo se ve una persona en chiquito, en todo el sitio: su FOTO de perfil si subió una; si no, su personaje
// dibujado; y si tampoco, sus iniciales. También la insignia de verificado de los admins.
//   fotoDe({ usuario, foto, nombre, look })   → <span class="foto">…</span>
//   nombreCon({ nombre, admin })              → nombre + insignia si es admin
import { avatarSvg, lookDeNombre } from './avatar.js';
import { lookParaDibujo } from './look.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `
.foto{display:inline-grid;place-items:center;flex:none;width:36px;aspect-ratio:1;border-radius:50%;overflow:hidden;background:#2b3126;vertical-align:middle;position:relative}
.foto>img,.foto>svg{width:100%;height:100%;object-fit:cover;display:block}
.foto.con-estado{overflow:visible}
.foto.con-estado>img,.foto.con-estado>svg{border-radius:50%}
.foto.con-estado::after{content:'';position:absolute;right:-1px;bottom:-1px;width:28%;aspect-ratio:1;border-radius:50%;background:#6b7163;box-shadow:0 0 0 2.5px #171a16}
.foto.con-estado.en-linea::after{background:#4be36a;box-shadow:0 0 0 2.5px #171a16,0 0 8px #4be36a}
.insignia{display:inline-block;width:1em;height:1em;vertical-align:-.14em;margin-left:.28em;flex:none}.con-insignia{display:inline-flex;align-items:center;white-space:nowrap}.con-insignia .insignia{margin-left:.3em;vertical-align:0}
.con-color .nombre-color{color:var(--cn);text-shadow:0 0 10px color-mix(in srgb,var(--cn) 45%,transparent)}
.insignia.verde{filter:drop-shadow(0 0 4px #2fd46a88)}
`;
function estilos() {
  if (typeof document === 'undefined' || document.getElementById('foto-estilos')) return;
  const st = document.createElement('style');
  st.id = 'foto-estilos';
  st.textContent = CSS;
  document.head.append(st);
}

export const urlFoto = (usuario, version) => `/api/club/perfil/imagen?usuario=${encodeURIComponent(usuario)}&tipo=foto&v=${version}`;

// p: { usuario, foto (número de versión; 0 = no tiene) o perfil.foto, nombre, look }
// opciones: clase extra; estado: true/false para mostrar el puntito de conectado/desconectado
export function fotoDe(p = {}, { clase = '', estado = null } = {}) {
  estilos();
  const version = p.foto ?? p.perfil?.foto ?? 0;
  const cls = `foto ${clase}${estado == null ? '' : ` con-estado${estado ? ' en-linea' : ''}`}`;
  if (version && p.usuario) return `<span class="${cls}"><img src="${urlFoto(p.usuario, version)}" alt="" loading="lazy"></span>`;
  let dibujo = '';
  try {
    dibujo = avatarSvg(p.look ? lookParaDibujo(p.look) : lookDeNombre(p.nombre || '?'));
  } catch {}
  return `<span class="${cls}">${dibujo}</span>`;
}

// Insignia de verificado (los admins del club): un sello con tilde, como en las redes.
export const INSIGNIA = '<svg class="insignia" viewBox="0 0 24 24" role="img" aria-label="Admin verificado"><title>Admin del club</title><path fill="#0095f6" d="M12 1.6l2.6 1.9 3.2-.2 1 3 2.7 1.8-1 3.1 1 3.1-2.7 1.8-1 3-3.2-.2L12 22.4l-2.6-1.9-3.2.2-1-3-2.7-1.8 1-3.1-1-3.1 2.7-1.8 1-3 3.2.2z"/><path fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M7.8 12.3l2.8 2.8 5.6-6"/></svg>';
// Verificado verde: el que se gana en el podio de horas jugadas (por una semana o, la leyenda, por un mes).
export const INSIGNIA_VERDE = '<svg class="insignia verde" viewBox="0 0 24 24" role="img" aria-label="Verificado del podio"><title>Verificado del podio</title><path fill="#2fd46a" d="M12 1.6l2.6 1.9 3.2-.2 1 3 2.7 1.8-1 3.1 1 3.1-2.7 1.8-1 3-3.2-.2L12 22.4l-2.6-1.9-3.2.2-1-3-2.7-1.8 1-3.1-1-3.1 2.7-1.8 1-3 3.2.2z"/><path fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M7.8 12.3l2.8 2.8 5.6-6"/></svg>';
// la insignia que le toca (azul de los del club, verde del podio, o ninguna)
export const insigniaDe = (p = {}) => (p.admin ? INSIGNIA : p.verde ? INSIGNIA_VERDE : '');
// el color elegido para el nombre (solo lo mandan los verificados)
export const colorDe = (p = {}) => (/^#[0-9a-f]{6}$/i.test(p.colorNombre || '') ? p.colorNombre : '');
export const nombreCon = (p = {}) => {
  estilos();
  const ins = insigniaDe(p), color = colorDe(p);
  if (!ins && !color) return esc(p.nombre || '');
  return `<span class="con-insignia${color ? ' con-color' : ''}"${color ? ` style="--cn:${color}"` : ''}><span class="nombre-color">${esc(p.nombre || '')}</span>${ins}</span>`;
};
