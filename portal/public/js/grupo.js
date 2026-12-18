// Lo social del club, en un panel al costado (se abre con el botón de la barra):
//   · Amigos: tu lobby, conectados, desconectados y sumar gente.
//   · Notificaciones: solicitudes de amistad, invitaciones a lobbys y mensajes sin leer. Cuando llega algo
//     nuevo salta un aviso grande con sonido (no pasa desapercibido).
//   · Lobbys: las abiertas y la configuración de la próxima partida.
// También el menú que aparece al tocar a una persona (ver perfil, chatear, agregar, invitar, expulsar).
// Habla con /api/club/grupo, /api/club/grupos, /api/club/amigos y /api/club/sugeridos.
import { ESTILOS_NAVIDAD, tieneEstilos, modeloVisual } from '/comun/estilos-npc.js';
import { api, esc, toast } from './comun.js';
import { fotoDe, nombreCon } from '/comun/foto.js';
import { conMenciones, instalarMenciones } from '/comun/menciones.js';
import { JUEGOS } from './datos.js';
import { pedirClub, clubEnVivo, alCambiarLobby } from '/comun/club-vivo.js';
import { SALAS } from '/comun/juegos-lobby.js';
import { estiloBanner } from '/comun/banners.js';
// confirmaciones con el estilo del sitio (no el cartel del navegador)
const pregunta = async (texto) => (await import('/comun/confirmar.js')).confirmar({ titulo: texto, si: 'Sí', peligro: /borrar|eliminar|quitar|denunciar/i.test(texto) });

const PID_KEY = 'cadalado.pid'; // el mismo que usan los juegos
function pid() {
  try {
    let p = localStorage.getItem(PID_KEY);
    if (!p || !/^[A-Za-z0-9_-]{8,64}$/.test(p)) {
      p = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('');
      localStorage.setItem(PID_KEY, p);
    }
    return p;
  } catch { return 'anon' + Math.random().toString(36).slice(2, 12); }
}
const pref = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardarPref = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const flecha = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const IC = {
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.200 2 8 6"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M2.500 21c.7-4 3.500-6 7.500-6 1.200 0 2.300.2 3.300.6M18 14v6M15 17h6"/></svg>',
  invitar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h13M12 6l6 6-6 6"/></svg>',
  echar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/></svg>',
  gente: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.600"/><path d="M2.500 20c.6-3.600 3.200-5.600 6.500-5.600s5.900 2 6.500 5.600"/><circle cx="17" cy="9" r="2.800"/><path d="M16.500 14.300c2.600.2 4.400 1.900 5 4.700"/></svg>',
  lobbys: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2.500"/><path d="M8 21h8M12 17v4"/><path d="M10 8.500v5l4-2.500z" fill="currentColor"/></svg>',
  lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/></svg>',
  evento: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.800l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.600l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.8z"/></svg>',
  tienda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1.200 12.500H6.200z"/><path d="M9 10V6.500a3 3 0 0 1 6 0V10" stroke-linecap="round"/></svg>',
  casillero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M8.500 3.500 4 6l1.500 4.500L7.500 10v10.500h9V10l2 .5L20 6l-4.500-2.500c-.6 1.600-1.900 2.500-3.500 2.500S9.100 5.100 8.500 3.500z"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.400 15a1.700 1.700 0 0 0 .3 1.800l.1.1a2 2 0 1 1-2.800 2.800l-.1-.1a1.700 1.700 0 0 0-1.800-.3 1.700 1.700 0 0 0-1 1.500V21a2 2 0 1 1-4 0v-.1a1.700 1.700 0 0 0-1.100-1.500 1.700 1.700 0 0 0-1.800.3l-.1.1a2 2 0 1 1-2.800-2.800l.1-.1a1.700 1.700 0 0 0 .3-1.800 1.700 1.700 0 0 0-1.500-1H3a2 2 0 1 1 0-4h.1a1.700 1.700 0 0 0 1.500-1.100 1.700 1.700 0 0 0-.3-1.800l-.1-.1a2 2 0 1 1 2.800-2.800l.1.1a1.700 1.700 0 0 0 1.800.3H9a1.700 1.700 0 0 0 1-1.500V3a2 2 0 1 1 4 0v.1a1.700 1.700 0 0 0 1 1.500 1.700 1.700 0 0 0 1.800-.3l.1-.1a2 2 0 1 1 2.800 2.800l-.1.1a1.700 1.700 0 0 0-.3 1.800V9a1.700 1.700 0 0 0 1.500 1H21a2 2 0 1 1 0 4h-.1a1.700 1.700 0 0 0-1.500 1z"/></svg>',
  salir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4.500A1.500 1.500 0 0 1 20 5.500v13a1.500 1.500 0 0 1-1.500 1.500H14"/><path d="M10 8l-4 4 4 4M6 12h10"/></svg>',
  ficha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><path d="M12 3.500v3M12 17.500v3M3.500 12h3M17.500 12h3" stroke-linecap="round"/></svg>',
  campana: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg>',
};

const CSS = `
.sc-fondo{position:fixed;inset:0;z-index:70;background:linear-gradient(90deg,rgba(6,8,6,.55),rgba(6,8,6,.25) 70%);backdrop-filter:blur(2px)}
.sc-panel{position:fixed;top:0;left:0;bottom:0;z-index:71;width:min(780px,100vw);display:flex;background:linear-gradient(160deg,rgba(28,33,24,.97),rgba(15,17,13,.98) 55%);border-right:1px solid #3a4234;color:#f4f1ea;font-family:Barlow,system-ui,sans-serif;box-shadow:30px 0 90px rgba(0,0,0,.65);animation:sc-entra .24s cubic-bezier(.2,.9,.3,1)}
.sc-panel[hidden],.sc-fondo[hidden]{display:none}
@keyframes sc-entra{from{transform:translateX(-60px);opacity:0}}
.sc-rail{flex:none;width:84px;display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px 0;background:rgba(0,0,0,.28);border-right:1px solid #2a3026}
.sc-rail button{position:relative;width:66px;padding:11px 0 9px;border:0;border-radius:14px;background:none;color:#8d9482;display:grid;justify-items:center;gap:6px;font:800 10.5px/1 Barlow,sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer;transition:background .15s,color .15s}
.sc-rail button svg{width:27px;height:27px}
.sc-rail button:hover{background:#20251c;color:#f4f1ea}
.sc-rail button.on{background:#c5f04a;color:#141413}
.sc-rail button i{position:absolute;top:4px;right:6px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#ff3b5c;color:#fff;font:800 11px/19px 'JetBrains Mono',monospace;font-style:normal}
.sc-rail button i.verde{background:#4be36a;color:#0d1a10}
.sc-rail{overflow-y:auto;scrollbar-width:none}
.sc-rail hr{width:44px;margin:4px 0;border:0;border-top:1px solid #2f352b}
.sc-rail .ir{padding:8px 0 7px;font-size:9.5px;gap:4px}
.sc-rail .ir svg{width:22px;height:22px}
.sc-rail .abajo{margin-top:auto}
.sc-rail .rojo:hover{background:rgba(255,80,100,.12);color:#ff8b9c}
.sc-rail .rojo.seguro{background:#ff3b5c;color:#fff}
.sc-evento{position:relative;display:flex;align-items:center;gap:14px;margin-bottom:12px;padding:14px;border-radius:16px;border:1px solid #5ae07a;background:linear-gradient(120deg,rgba(90,224,122,.2),rgba(20,30,22,.6) 55%),#161b15;overflow:hidden;box-shadow:0 0 30px rgba(90,224,122,.12)}
.sc-evento img{flex:none;width:74px;height:74px;border-radius:12px;object-fit:cover;background:#0e1a12}
.sc-evento .t{font:800 11px/1 'JetBrains Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:#5ae07a}
.sc-evento b{display:block;margin:4px 0 3px;font:800 25px/1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-evento small{color:#b9bfae;font-size:13px}
.sc-evento .bar{display:block;height:6px;margin-top:8px;border-radius:4px;background:#2a3328;overflow:hidden}
.sc-evento .bar i{display:block;height:100%;background:#5ae07a}
.sc-evento .sc-btn{margin-left:auto;padding:11px 14px}
.sc-evento.visto{border-color:#3a4a38;box-shadow:none}
/* casillero rápido */
.sc-cas-top{display:flex;gap:16px;align-items:stretch;margin-bottom:6px}
.sc-cas-foto{flex:none;width:150px;aspect-ratio:3/4;border-radius:16px;overflow:hidden;border:2px solid var(--r,#c5f04a);background:#10120e;display:grid;place-items:center}
.sc-cas-foto img{width:100%;height:100%;object-fit:cover}
.sc-cas-foto .av{width:80%}
.sc-cas-info{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px}
.sc-cas-info span{font:800 12px 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--r,#c5f04a)}
.sc-cas-info b{font:800 34px/.95 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-cas-info p{margin:0;color:#b9bfae;font-size:14px;font-style:italic}
.sc-skins{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
.sc-skin{position:relative;padding:0;border-radius:12px;overflow:hidden;border:2px solid #2f352b;background:#10120e;cursor:pointer;aspect-ratio:3/4;color:#f4f1ea}
.sc-skin img,.sc-skin .av{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sc-skin .av{display:grid;place-items:center;padding:12%}
.sc-skin b{position:absolute;left:0;right:0;bottom:0;padding:16px 5px 5px;background:linear-gradient(transparent,rgba(0,0,0,.85));font:800 12.5px/1 'Barlow Condensed',sans-serif;text-transform:uppercase;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-skin:hover{border-color:var(--r,#c5f04a);transform:translateY(-2px)}
.sc-skin.bloq img{filter:grayscale(.8) brightness(.65)}
.sc-skin.bloq.viendo{border-color:var(--r,#c5f04a)}.sc-skin.bloq.viendo img{filter:none}
.sc-candado{position:absolute;top:5px;left:5px;z-index:1;padding:2px 6px;border-radius:4px;background:#ffe03a;color:#141413;font:800 10px 'Barlow Condensed',sans-serif;font-style:normal;text-transform:uppercase}
.sc-bloq{font-style:normal;color:#ffe03a}
.sc-lock{position:absolute;left:50%;top:44%;z-index:1;width:34%;max-width:44px;aspect-ratio:1;transform:translate(-50%,-50%);display:grid;place-items:center;border-radius:50%;background:rgba(28,30,26,.88);border:1.5px solid rgba(255,255,255,.28);color:#c9ccc4;box-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none}
.sc-lock svg{width:58%;height:58%}
.sc-skin.bloq.viendo .sc-lock{opacity:0}
.sc-cas-top.previa .sc-cas-foto{outline:2px dashed #ffe03a;outline-offset:2px}
.sc-skin.on{border-color:var(--r,#c5f04a);box-shadow:0 0 0 2px var(--r,#c5f04a),0 0 22px color-mix(in srgb,var(--r,#c5f04a) 45%,transparent)}
.sc-gestos{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.sc-gesto{position:relative;display:grid;place-items:center;gap:4px;min-height:62px;padding:10px 6px;border-radius:12px;border:1px solid #2f352b;background:#1a1e17;color:#f4f1ea;font:700 13.5px Barlow,sans-serif;text-align:center;cursor:pointer}
.sc-gesto i{position:absolute;top:5px;left:7px;font:800 11px 'JetBrains Mono',monospace;font-style:normal;color:#7d8573}
.sc-gesto:hover{border-color:#6b7a4c}
.sc-gesto.on{border-color:#c5f04a;background:linear-gradient(180deg,rgba(197,240,74,.16),#1a1e17)}
.sc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;padding:12px;border-radius:14px;border:1px dashed #3a4234}
.sc-chips p{width:100%;margin:0 0 4px;color:#9aa18d;font-size:13px}
.sc-chip{padding:7px 11px;border-radius:99px;border:1px solid #3a4234;background:#12140f;color:#d6dacb;font:600 13px Barlow,sans-serif;cursor:pointer}
.sc-chip:hover{border-color:#c5f04a;color:#c5f04a}
.sc-chip.usado{opacity:.55}
.sc-chip.on{background:#c5f04a;border-color:#c5f04a;color:#141413}
/* chats */
.sc-chat{display:grid;grid-template-columns:200px 1fr;gap:12px;height:100%;min-height:0}
.sc-cuerpo.lleno{display:flex;flex-direction:column;overflow:hidden;padding-bottom:16px}
.sc-convs{overflow:auto;display:flex;flex-direction:column;gap:5px;min-height:0;scrollbar-width:thin}
.sc-conv{display:flex;align-items:center;gap:9px;padding:8px;border-radius:12px;border:1px solid transparent;background:none;color:inherit;text-align:left;cursor:pointer;font:inherit}
.sc-conv .foto{width:38px;flex:none}
.sc-conv > span:not(.sc-gen){min-width:0;flex:1;display:grid;gap:2px}
.sc-conv b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-conv small{font-size:12px;color:#9aa18d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-conv em{flex:none;width:9px;height:9px;border-radius:50%;background:#ff3b5c}
.sc-conv:hover{background:#1d211b}
.sc-conv.on{background:#22281d;border-color:#4d5a2c}
.sc-gen{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#c5f04a;color:#141413}
.sc-gen svg{width:20px;height:20px}
.sc-conversa{display:flex;flex-direction:column;min-height:0;border-radius:16px;border:1px solid #2f352b;background:#12140f}
.sc-conversa header{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #2a3026;font:800 19px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-conversa header .foto{width:32px}
.sc-msgs{flex:1;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:12px;min-height:0;scrollbar-width:thin}
.sc-msg{max-width:80%;align-self:flex-start;display:flex;gap:7px;align-items:flex-end}
.sc-msg .foto{width:26px;flex:none}
.sc-msg div{padding:8px 11px;border-radius:14px 14px 14px 4px;background:#23281f;font-size:14.5px;line-height:1.35;overflow-wrap:anywhere}
.sc-msg div small{display:block;font:700 11.5px Barlow,sans-serif;color:#c5f04a;margin-bottom:2px}
.sc-msg.mio{align-self:flex-end}
.sc-msg.mio div{background:#c5f04a;color:#141413;border-radius:14px 14px 4px 14px}
.sc-msg time{font:600 10.5px 'JetBrains Mono',monospace;color:#7d8573;flex:none}
.sc-escondidas{position:fixed;inset:0;z-index:400;display:grid;place-items:center;padding:16px;background:rgba(8,10,8,.7);backdrop-filter:blur(6px)}
.sc-esc-caja{width:min(560px,100%);background:#191c17;border:1px solid #3a4234;border-radius:18px;padding:16px;box-shadow:0 30px 90px #000b}
.sc-esc-caja header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px}
.sc-esc-caja header small{display:block;font:700 11px 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:#c5f04a}
.sc-esc-caja header b{font:900 26px/1.05 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-esc-caja header button{width:34px;height:34px;border-radius:10px;border:1px solid #3a4234;background:#22261f;color:#fff;font-size:20px;cursor:pointer}
.sc-esc-grilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px}
.sc-esc-grilla button{display:grid;justify-items:center;gap:6px;padding:10px 6px;border-radius:14px;border:2px solid #2f352b;background:#20241d;color:#f4f1ea;cursor:pointer;font:800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-esc-grilla button:hover{border-color:#c5f04a;transform:translateY(-2px)}
.sc-esc-grilla svg{width:62px;height:62px;border-radius:50%}
.sc-creditos{margin:4px 2px 10px;color:#8f9b89;font-size:12px;line-height:1.45}.sc-creditos a{color:inherit}
.sc-escribir{display:flex;align-items:flex-end;gap:8px;padding:10px;border-top:1px solid #2a3026}
.sc-escribir textarea{flex:1;min-width:0;resize:none;overflow:hidden;line-height:1.35;min-height:42px;box-sizing:border-box;max-height:140px;padding:11px 13px;border-radius:11px;border:1px solid #3a4234;background:#0d0f0b;color:#f4f1ea;font:500 15px Barlow,sans-serif}
.sc-escribir textarea:focus{outline:2px solid #c5f04a;outline-offset:1px}
/* perfil */
.sc-perfil{position:relative;border-radius:18px;overflow:hidden;border:1px solid #2f352b;background:#1a1e17}
.sc-perfil .portada{height:120px;background:linear-gradient(135deg,var(--c,#c5f04a),#1a1e17);background-size:cover;background-position:center}
.sc-perfil .cab{display:flex;align-items:flex-end;gap:14px;padding:0 16px 14px;margin-top:-44px}
.sc-perfil .cab .foto{width:96px;box-shadow:0 0 0 4px #1a1e17}
.sc-perfil .cab div{flex:1;min-width:0;padding-bottom:4px}
.sc-perfil .cab b{display:block;font:800 32px/1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-perfil .cab small{color:#9aa18d;font:600 12.5px 'JetBrains Mono',monospace}
.sc-perfil .bio{margin:0;padding:0 16px 16px;color:#d6dacb;font-size:14.5px;line-height:1.45;white-space:pre-line}
.sc-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.sc-stat{padding:12px 8px;border-radius:14px;border:1px solid #2f352b;background:#1a1e17;text-align:center}
.sc-stat b{display:block;font:800 30px/1 'Barlow Condensed',sans-serif;color:#c5f04a}
.sc-stat small{font:700 10.5px 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;color:#9aa18d}
.sc-partida{display:flex;align-items:center;gap:10px;padding:9px 12px;margin-bottom:6px;border-radius:12px;background:#1a1e17;border:1px solid #2a3026;font-size:14px}
.sc-partida b{flex:1}
.sc-partida em{font:800 11px 'JetBrains Mono',monospace;font-style:normal;padding:3px 7px;border-radius:5px;background:#2a3026;color:#c9cebf;text-transform:uppercase}
.sc-partida em.victoria{background:#c5f04a;color:#141413}
.sc-partida em.derrota{background:rgba(255,80,100,.15);color:#ff8b9c}
.sc-partida small{color:#7d8573;font:600 11.5px 'JetBrains Mono',monospace}
@media (max-width:620px){.sc-chat{grid-template-columns:1fr}.sc-chat.con-otro .sc-convs{display:none}.sc-chat:not(.con-otro) .sc-conversa{display:none}.sc-cas-foto{width:110px}.sc-gestos{grid-template-columns:repeat(2,1fr)}.sc-stats{grid-template-columns:repeat(2,1fr)}}
.sc-ajuste{display:flex;align-items:center;gap:14px;margin-bottom:8px;padding:14px;border-radius:14px;border:1px solid #2f352b;background:#1a1e17}
.sc-ajuste div{flex:1;min-width:0}
.sc-ajuste b{display:block;font-size:15.5px}
.sc-ajuste small{display:block;margin-top:2px;color:#9aa18d;font-size:13px;line-height:1.35}
.sc-llave{position:relative;flex:none;width:50px;height:28px;border-radius:20px;border:0;background:#3a4234;cursor:pointer;transition:background .15s}
.sc-llave::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#f4f1ea;transition:transform .18s}
.sc-llave[aria-checked=true]{background:#c5f04a}
.sc-llave[aria-checked=true]::after{transform:translateX(22px);background:#141413}
.sc-atajos{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;align-items:center;padding:14px;border-radius:14px;border:1px solid #2f352b;background:#1a1e17;font-size:14px;color:#c9cebf}
.sc-atajos kbd{justify-self:start;padding:3px 8px;border-radius:6px;border:1px solid #4a5143;border-bottom-width:3px;font:700 12px 'JetBrains Mono',monospace;color:#f4f1ea}
.sc-cuenta{display:flex;align-items:center;gap:14px;padding:14px;border-radius:14px;border:1px solid #2f352b;background:#1a1e17;margin-bottom:8px}
.sc-cuenta .foto{width:58px}
.sc-cuenta div{flex:1;min-width:0}
.sc-cuenta b{display:block;font:800 22px/1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-cuenta small{color:#9aa18d;font:600 12px 'JetBrains Mono',monospace}
.sc-main{flex:1;min-width:0;display:flex;flex-direction:column}
.sc-cabeza{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:22px 26px 14px;border-bottom:1px solid #2a3026}
.sc-cabeza h2{margin:0;font:800 44px/.9 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.01em}
.sc-cabeza small{display:block;margin-top:7px;font:700 12px 'JetBrains Mono',monospace;letter-spacing:.08em;color:#9aa18d;text-transform:uppercase}
.sc-cabeza small b{color:#4be36a}
.sc-x{flex:none;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:11px;border:1px solid #3a4234;background:#1b1f18;color:#d6dacb;font:800 13px/1 'Barlow Condensed',sans-serif;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
.sc-x:hover{border-color:#c5f04a;color:#c5f04a}
.sc-x kbd{padding:3px 6px;border-radius:5px;border:1px solid #4a5143;border-bottom-width:2px;font:700 11px 'JetBrains Mono',monospace;color:#f4f1ea}
.sc-buscar{position:relative;margin:4px 0 4px}
.sc-buscar svg{position:absolute;left:13px;top:50%;width:18px;height:18px;transform:translateY(-50%);color:#7d8573}
.sc-buscar input{width:100%;padding:12px 14px 12px 40px;border-radius:12px;border:1px solid #333a2e;background:#10120e;color:#f4f1ea;font:500 15px Barlow,sans-serif}
.sc-buscar input:focus{outline:2px solid #c5f04a;outline-offset:1px}
.sc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:9px}
.sc-card{position:relative;display:flex;align-items:center;gap:13px;min-width:0;padding:11px 12px;border-radius:15px;border:1px solid #2f352b;background:linear-gradient(135deg,#21261d,#1a1d17);cursor:pointer;transition:border-color .15s,transform .15s,background .15s}
.sc-card[hidden]{display:none}
.sc-card:hover{border-color:#6b7a4c;transform:translateY(-2px)}
.sc-card .foto{width:62px;flex:none}
.sc-card.en-mi{border-color:#4d5a2c;background:linear-gradient(135deg,rgba(197,240,74,.16),rgba(197,240,74,.03))}
.sc-card.off{background:#171a15}
.sc-card.off .foto{filter:grayscale(.85) brightness(.75)}
.sc-card.off .sc-txt b{color:#b9bfae}
.sc-card .sc-txt b{font:800 19px/1.05 'Barlow Condensed',sans-serif;letter-spacing:.02em}
.sc-card.con-banner{border-color:rgba(255,255,255,.22)}
.sc-card.con-banner .sc-txt small{color:#f1f1f1;text-shadow:0 1px 3px #000}
.sc-card.con-banner .sc-txt small.verde{color:#7dff95}
.sc-card.con-banner .foto{box-shadow:0 0 0 3px rgba(255,255,255,.85);border-radius:50%}
.sc-card.off.con-banner{filter:saturate(.35) brightness(.8)}
.sc-card.off.con-banner:hover{filter:none}
.sc-slot.con-banner{border-color:rgba(255,255,255,.3);text-shadow:0 1px 3px #000}
.sc-slot.con-banner b{color:#fff}
.sc-slot.con-banner small{color:#f1f1f1}
.sc-slot.yo.con-banner{box-shadow:0 0 0 2px #c5f04a}
.sc-card .acc{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.sc-fiesta{display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:9px;margin-bottom:11px}
.sc-slot{display:grid;justify-items:center;align-content:start;gap:7px;padding:13px 6px 11px;border-radius:15px;border:1px solid #3a4234;background:#1a1e17;color:inherit;font:inherit;cursor:pointer;text-align:center;min-width:0}
.sc-slot .foto{width:70px}
.sc-slot b{max-width:100%;font:800 16px/1 'Barlow Condensed',sans-serif;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-slot em{font:800 10px 'JetBrains Mono',monospace;font-style:normal;color:#141413;background:#c5f04a;border-radius:4px;padding:2px 6px}
.sc-slot small{font:700 10.5px 'JetBrains Mono',monospace;color:#9aa18d;letter-spacing:.08em;text-transform:uppercase}
.sc-slot.yo{border-color:#c5f04a;background:linear-gradient(180deg,rgba(197,240,74,.14),#1a1e17)}
.sc-slot.vacio{border-style:dashed;border-color:#3d4536;background:none;color:#7d8573;align-content:center;min-height:132px}
.sc-slot.vacio span{display:grid;place-items:center;width:52px;height:52px;border-radius:50%;border:2px dashed #4a5143;font:300 30px/1 Barlow,sans-serif}
.sc-slot.vacio:hover{border-color:#c5f04a;color:#c5f04a}
.sc-slot.vacio:hover span{border-color:#c5f04a}
@media (max-width:620px){.sc-rail{width:64px}.sc-rail button{width:54px;font-size:9px}.sc-cabeza{padding:16px 14px 12px}.sc-cabeza h2{font-size:34px}.sc-x span{display:none}.sc-grid{grid-template-columns:1fr}.sc-fiesta{grid-template-columns:repeat(4,1fr);gap:6px}.sc-slot{padding:9px 3px}.sc-slot .foto{width:46px}.sc-slot b{font-size:13px}.sc-slot.vacio{min-height:96px}.sc-slot.vacio span{width:38px;height:38px;font-size:22px}.sc-card .foto{width:52px}}
.sc-cuerpo{flex:1;overflow:auto;padding:16px 26px 30px;scrollbar-width:thin;scrollbar-color:#3a4034 transparent}
.sc-h{display:flex;align-items:center;justify-content:space-between;margin:24px 2px 10px;font:800 13px/1 Barlow,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#c5f04a}
.sc-h:first-child{margin-top:4px}
.sc-h.gris{color:#8d9482}
.sc-h span{font:700 12px 'JetBrains Mono',monospace;letter-spacing:.06em;color:#b9bfae}
.sc-fila{display:flex;align-items:center;gap:11px;width:100%;margin-bottom:7px;padding:9px 10px;border-radius:12px;border:1px solid #2f352b;background:#1d211b;color:inherit;text-align:left;cursor:pointer;transition:border-color .15s,transform .15s,background .15s}
.sc-fila:hover{border-color:#55604a;background:#22271f;transform:translateX(-2px)}
.sc-fila .foto{width:42px}
.sc-fila.off{opacity:.55}
.sc-fila.off:hover{opacity:.9}
.sc-txt{flex:1;min-width:0;display:grid;gap:3px}
.sc-txt b{font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-txt small{font-size:12px;color:#a7ad9e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sc-txt small.verde{color:#4be36a}
.sc-btn{flex:none;padding:8px 12px;border-radius:9px;border:1px solid #4a5143;background:#262b22;color:#f4f1ea;font:800 13px/1 'Barlow Condensed',sans-serif;letter-spacing:.07em;text-transform:uppercase;cursor:pointer}
.sc-btn:hover{border-color:#c5f04a}
.sc-btn:disabled{opacity:.55;cursor:default}
.sc-btn.lima{background:#c5f04a;border-color:#c5f04a;color:#141413}
.sc-btn.enviado,.sc-btn.enviado:disabled{opacity:1;background:rgba(90,224,122,.12);border-color:#5ae07a;color:#5ae07a}
.sc-btn.rojo{border-color:#7a2a35;color:#ff8b9c}
.sc-ir{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:#c5f04a;color:#141413;display:grid;place-items:center;cursor:pointer;transition:transform .15s}
.sc-ir svg{width:20px;height:20px}
.sc-ir:hover{transform:translateX(3px) scale(1.06)}
.sc-ir:disabled{opacity:.4;cursor:default}
.sc-lobby{padding:13px;border-radius:14px;border:1px solid #4d5a2c;background:linear-gradient(135deg,rgba(197,240,74,.13),rgba(197,240,74,.03))}
.sc-lobby-m{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:11px}
.sc-miembro{display:flex;align-items:center;gap:7px;padding:4px 10px 4px 4px;border-radius:99px;border:1px solid #3a4234;background:#191c17;color:inherit;font:600 13.5px Barlow,sans-serif;cursor:pointer}
.sc-miembro:hover{border-color:#c5f04a}
.sc-miembro .foto{width:28px}
.sc-miembro em{font:800 10px 'JetBrains Mono',monospace;font-style:normal;color:#141413;background:#c5f04a;border-radius:4px;padding:2px 5px}
.sc-lobby-a{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.sc-switch{display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;margin-right:auto}
.sc-switch input{accent-color:#c5f04a;width:17px;height:17px}
.sc-agregar{display:flex;gap:8px;margin-bottom:6px}
.sc-agregar input,.sc-select{flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid #3a4234;background:#12140f;color:#f4f1ea;font:500 14px Barlow,sans-serif}
.sc-agregar input:focus,.sc-select:focus{outline:2px solid #c5f04a;outline-offset:1px}
.sc-vacio{margin:6px 4px;color:#9aa18d;font-size:14px;line-height:1.5}
.sc-vacio a{color:#c5f04a}
.sc-noti{display:flex;gap:11px;margin-bottom:9px;padding:12px;border-radius:14px;border:1px solid #2f352b;background:#1d211b}
.sc-noti.nueva{border-color:#c5f04a;box-shadow:0 0 0 1px rgba(197,240,74,.25),0 0 26px rgba(197,240,74,.12)}
.sc-noti .foto{width:46px}
.sc-noti p{margin:0 0 9px;font-size:14.5px;line-height:1.4}
.sc-noti p small{display:block;color:#9aa18d;font-size:12px;margin-top:2px}
.sc-noti div div{display:flex;flex-wrap:wrap;gap:7px}
.sc-config{display:grid;gap:9px;margin-top:6px}
.sc-config label{display:grid;gap:5px;font:700 11px/1 Barlow,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#a7ad9e}
/* aviso grande: llega una solicitud, una invitación o un mensaje */
.sc-avisos{position:fixed;top:76px;right:16px;z-index:90;display:grid;gap:10px;width:min(380px,calc(100vw - 32px));pointer-events:none}
.sc-aviso{pointer-events:auto;display:flex;gap:12px;padding:14px;border-radius:16px;border:2px solid #c5f04a;background:linear-gradient(135deg,#232a18,#191c17 60%);color:#f4f1ea;font-family:Barlow,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 40px rgba(197,240,74,.28);animation:sc-llega .55s cubic-bezier(.2,1.5,.35,1),sc-brilla 1.4s ease-in-out 3 .55s}
.sc-aviso.fuera{animation:sc-sale .25s ease-in forwards}
@keyframes sc-llega{from{opacity:0;transform:translateX(120%) scale(.9)}}
@keyframes sc-sale{to{opacity:0;transform:translateX(120%)}}
@keyframes sc-brilla{50%{box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 70px rgba(197,240,74,.6)}}
.sc-aviso .foto{width:54px;height:54px;align-self:flex-start;box-shadow:0 0 0 2px #c5f04a}
.sc-noti .foto,.sc-fila .foto,.sc-menu header .foto{align-self:center}
.sc-aviso .t{font:800 12px/1 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:#c5f04a;margin-bottom:5px;display:flex;align-items:center;gap:6px}
.sc-aviso .t svg{width:15px;height:15px}
.sc-aviso p{margin:0 0 10px;font-size:16px;line-height:1.35}
.sc-aviso .b{display:flex;flex-wrap:wrap;gap:8px}
.sc-aviso .sc-btn{padding:10px 14px;font-size:14px}
.sc-aviso .x{align-self:flex-start;margin-left:auto;background:none;border:0;color:#9aa18d;font-size:20px;cursor:pointer;line-height:1}
/* menú de una persona */
.sc-menu{position:fixed;z-index:95;width:262px;padding:8px;border-radius:16px;border:1px solid #3a4234;background:#191c17;color:#f4f1ea;font-family:Barlow,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.65);animation:sc-pop .16s cubic-bezier(.2,1.4,.4,1)}
@keyframes sc-pop{from{opacity:0;transform:scale(.92)}}
.sc-menu header{display:flex;align-items:center;gap:11px;padding:10px 10px 12px;margin-bottom:6px;border-bottom:1px solid #2f352b}
.sc-menu header .foto{width:50px}
.sc-menu header b{display:block;font:800 20px/1.1 'Barlow Condensed',sans-serif;text-transform:uppercase}
.sc-menu header small{color:#9aa18d;font:600 12px 'JetBrains Mono',monospace}
.sc-menu header small.verde{color:#4be36a}
.sc-menu button,.sc-menu a{display:flex;align-items:center;gap:11px;width:100%;padding:11px 12px;border:0;border-radius:10px;background:none;color:#f4f1ea;font:600 15px Barlow,sans-serif;text-align:left;text-decoration:none;cursor:pointer}
.sc-menu button:hover,.sc-menu a:hover{background:#262b22;color:#c5f04a}
.sc-menu button:disabled{opacity:.5;cursor:default}
.sc-fichas{display:grid;gap:8px;padding:4px 6px 6px}
.sc-fichas-rapido{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
.sc-menu .sc-fichas-rapido button{justify-content:center;padding:8px 2px;border:1px solid #3a4234;border-radius:8px;font:700 13px 'JetBrains Mono',monospace}
.sc-fichas input{padding:10px 12px;border-radius:10px;border:1px solid #3a4234;background:#0d0f0b;color:#f4f1ea;font:600 15px Barlow,sans-serif}
.sc-fichas input:focus{outline:2px solid #c5f04a;outline-offset:1px}
.sc-fichas small{color:#9aa18d;font-size:12px}
.sc-menu .sc-fichas .sc-btn{justify-content:center}
.sc-menu button.rojo{color:#ff8b9c}
.sc-menu button.rojo:hover{background:#3a1c22;color:#ffb3bf}
.sc-menu svg{width:19px;height:19px;flex:none}
[data-persona]{cursor:pointer}
.sc-quien{display:inline-flex;align-items:center;gap:8px;min-width:0}.sc-conversa header .sc-quien:hover{color:#c5f04a}
@media (max-width:560px){.sc-avisos{top:66px;right:8px;width:calc(100vw - 16px)}}
@media (prefers-reduced-motion:reduce){.sc-panel,.sc-aviso,.sc-menu{animation:none}}
`;

// Juegos donde el líder puede armar la sala para todos (los demás se suman con el link).
// /royale/sala/ABC → /royale/?sala=ABC: esa dirección siempre la sirve el hosting (el juego acomoda la URL solo)
const aIndice = (url) => String(url).replace(/^\/([a-z]{3,12})\/(sala|mesa)\/([A-Za-z0-9-]{3,24})\/?$/, '/$1/?$2=$3');

function sonarAviso() {
  try {
    if (localStorage.getItem('cadalado.audio') === 'silencio') return;
    const ctx = (sonarAviso.ctx ??= new (window.AudioContext || window.webkitAudioContext)());
    const t = ctx.currentTime;
    [[784, 0], [1047, 0.13], [1319, 0.26]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.16, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(t + d);
      o.stop(t + d + 0.3);
    });
  } catch {}
}

let unico = null;
export function montarGrupo(opciones = {}) {
  instalarMenciones(); // @menciones en el chat del club
  if (unico) {
    if (opciones.alCambiar) { unico.oyentes.add(opciones.alCambiar); opciones.alCambiar(unico.api.grupo); }
    if (opciones.irA) unico.irA = opciones.irA;
    return unico.api;
  }
  const { usuario = null, nombre = () => localStorage.getItem('cadalado.nombre') || 'Invitado' } = opciones;
  import('/comun/voz.js').then((m) => m.montarVoz()).catch(() => {}); // chat de voz de la lobby
  const estado = { oyentes: new Set(), irA: opciones.irA || ((url) => (location.href = url)) };
  if (opciones.alCambiar) estado.oyentes.add(opciones.alCambiar);
  const avisar = () => estado.oyentes.forEach((f) => { try { f(grupo); } catch {} });
  if (!document.getElementById('sc-estilos')) {
    const st = document.createElement('style');
    st.id = 'sc-estilos';
    st.textContent = CSS;
    document.head.append(st);
  }
  const yo = () => ({ pid: pid(), nombre: usuario?.nombre || nombre(), look: usuario?.look || leer('cadalado.look', null) });
  const q = () => { const y = yo(); return `pid=${encodeURIComponent(y.pid)}&nombre=${encodeURIComponent(y.nombre)}${y.look ? '&look=' + encodeURIComponent(JSON.stringify(y.look)) : ''}`; };
  let grupo = null, listas = { abiertos: [], amigos: [] }, social = { amigos: [], recibidas: [], enviadas: [] };
  // muro: publicaciones de amigos y comentarios en lo tuyo (las que ya viste quedan guardadas por fecha)
  let notisMuro = [];
  const MURO_VISTO = 'cadalado.muro.visto';
  const muroVisto = () => { try { return Number(localStorage.getItem(MURO_VISTO)) || 0; } catch { return 0; } };
  const marcarMuroVisto = () => { const t = notisMuro[0]?.ts || 0; if (t > muroVisto()) { try { localStorage.setItem(MURO_VISTO, String(t)); } catch {} } };
  const irAlPost = (id) => { const destino = '/#post-' + id; if (location.pathname === '/') { location.hash = 'post-' + id; } else location.href = destino; };
  const veces = (n) => (n.veces > 1 ? ` ${n.veces} veces` : '');
  const textoNotiMuro = (n) => n.tipo === 'mencion' ? `<b>${esc(n.de)}</b> te mencionó${n.con ? ' en el chat' : ''}: “${esc(n.texto)}”` : n.tipo === 'mod' ? esc(n.texto) : n.tipo === 'respcom' ? `<b>${esc(n.de)}</b> respondió${veces(n)} tu comentario: “${esc(n.texto)}”` : n.tipo === 'fichas' ? `<b>${esc(n.de)}</b> te regaló <b>${Number(n.monto || 0).toLocaleString('es-AR')} fichas</b>.` : n.tipo === 'post' ? `<b>${esc(n.de)}</b> hizo una publicación: “${esc(n.texto)}”` : n.tipo === 'resp' ? `<b>${esc(n.de)}</b> comentó${veces(n)} tu publicación: “${esc(n.texto)}”` : `<b>${esc(n.de)}</b> respondió${veces(n)} en una publicación donde comentaste: “${esc(n.texto)}”`;
  const tituloNotiMuro = (n) => n.tipo === 'mencion' ? 'Te mencionaron' : n.tipo === 'mod' ? (n.titulo || 'Moderación') : n.tipo === 'respcom' ? 'Te respondieron' : n.tipo === 'fichas' ? 'Te regalaron fichas' : n.tipo === 'post' ? 'Nueva publicación' : n.tipo === 'resp' ? 'Te comentaron' : 'Te respondieron';
  // las invitaciones de los últimos 10 minutos (las que ya viste en esta pestaña no se repiten)
  let desde = Math.max(Date.now() - 10 * 60_000, Number(sessionStorage.getItem('cadalado.inv.desde')) || 0), irVisto = Number(sessionStorage.getItem('cadalado.grupo.ir')) || 0, abierto = false, pestana = 'amigos';
  const invitaciones = []; // { ts, de, grupo, ... } que todavía no contestaste
  const vistas = new Set();
  const aceptadasPorMi = new Set(); // las que acepté yo (ahí no hace falta avisarme)
  let conocidas = null; // solicitudes y mensajes que ya se avisaron (para no repetir el aviso)
  let revision = 0, consultando = false, accionesPendientes = 0;

  window.__grupoLobby = true; // el portal sigue al grupo con su propio panel
  // ---------- piezas
  const fondo = document.createElement('div');
  fondo.className = 'sc-fondo'; fondo.hidden = true;
  const panel = document.createElement('aside');
  panel.className = 'sc-panel'; panel.hidden = true;
  panel.setAttribute('aria-label', 'Social: amigos, notificaciones y lobbys');
  const avisos = document.createElement('div');
  avisos.className = 'sc-avisos'; avisos.setAttribute('aria-live', 'assertive');
  document.body.append(fondo, panel, avisos);
  fondo.onclick = () => mostrar(false);
  function mostrar(v = !abierto, cual = null) {
    abierto = v === true || (v !== false && !abierto);
    if (cual) pestana = cual;
    panel.hidden = fondo.hidden = !abierto;
    if (abierto) { cargarListas(); cargarSocial(); cargarEvento(); if (pestana === 'casillero') cargarCasillero(); if (pestana === 'perfil') cargarPerfil(); if (pestana === 'chats' && chatCon) abrirChat(chatCon); pintar(); }
  }
  // Esc abre y cierra el panel. No lo abre si estás escribiendo o si hay otra ventana encima (tienda, novedades,
  // una foto…): esa se cierra primero con su propio Esc. Se mira antes que nadie (captura) para saber qué había abierto.
  const editando = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  function otraCapa() {
    if (document.querySelector('dialog[open]')) return true;
    const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.classList?.contains('sc-avisos')) return false;
      const cs = getComputedStyle(n);
      if (cs.position === 'fixed' && (Number(cs.zIndex) || 0) >= 20) return true;
    }
    return false;
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat || e.defaultPrevented) return;
    if (menu) { cerrarMenu(); e.stopImmediatePropagation(); return; }
    if (abierto) { e.preventDefault(); e.stopImmediatePropagation(); mostrar(false); return; }
    if (editando(document.activeElement) || otraCapa()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    mostrar(true, pendientes() ? 'notis' : null);
  }, true);

  async function accion(datos) {
    revision++; accionesPendientes++;
    try {
      const r = await pedirClub('/api/club/grupo', { b: { ...yo(), ...datos } });
      grupo = r.grupo; if (grupo) grupo.relojOffset = (r.now || Date.now()) - Date.now(); pintar(); avisar();
      return grupo;
    } catch (e) { toast(e.message, true); return null; } finally { revision++; accionesPendientes--; }
  }
  async function refrescar() {
    if (consultando || accionesPendientes) return;
    consultando = true;
    const rev = revision;
    try {
      const r = await pedirClub('/api/club/grupo', { q: { ...Object.fromEntries(new URLSearchParams(q())), desde } });
      if (rev !== revision) return;
      const antes = grupo;
      grupo = r.grupo; if (grupo) grupo.relojOffset = (r.now || Date.now()) - Date.now();
      for (const inv of r.invitaciones || []) {
        desde = Math.max(desde, inv.ts);
        sessionStorage.setItem('cadalado.inv.desde', String(desde));
        if (vistas.has(inv.ts)) continue;
        vistas.add(inv.ts);
        invitaciones.unshift(inv);
        avisoGrande({
          clave: 'inv' + inv.ts, persona: { nombre: inv.de, usuario: inv.usuario, foto: inv.foto, look: inv.look }, titulo: 'Invitación a una lobby',
          texto: `<b>${esc(inv.de)}</b> te invitó a su lobby.`,
          botones: [['Unirme', 'lima', () => unirse(inv)], ['Ahora no', '', () => descartarInvitacion(inv)]],
        });
      }
      // el líder arrancó: se van todos
      if (grupo?.ir && grupo.ir.ts > irVisto && (r.now || Date.now()) - grupo.ir.ts < 60000 && !grupo.soyLider && location.pathname !== grupo.ir.url) {
        irVisto = grupo.ir.ts;
        sessionStorage.setItem('cadalado.grupo.ir', String(irVisto));
        toast('¡Arranca el juego! Te llevamos con tu lobby…');
        setTimeout(() => (location.href = aIndice(grupo.ir.url)), 900);
      }
      if (JSON.stringify(antes) !== JSON.stringify(grupo)) { pintar(); avisar(); }
      pintarBarra();
    } catch {} finally { consultando = false; }
  }
  const unirse = async (inv) => { descartarInvitacion(inv); if (await accion({ accion: 'unirse', id: inv.grupo })) toast('¡Entraste a la lobby!'); };
  function descartarInvitacion(inv) {
    const i = invitaciones.indexOf(inv);
    if (i >= 0) invitaciones.splice(i, 1);
    pintar(); pintarBarra();
  }
  async function cargarListas() {
    try {
      const [l, sug] = await Promise.all([api('/api/club/grupos?' + q()), usuario ? api('/api/club/sugeridos').catch(() => null) : null]);
      listas = { ...l, sugeridos: sug };
      if (!panel.contains(document.activeElement) || !document.activeElement.matches('input')) pintar();
      pintarBarra();
    } catch {}
  }
  // amigos, solicitudes y mensajes sin leer: lo que cambia dispara un aviso grande
  async function cargarSocial() {
    if (!usuario) return;
    try {
      const r = await pedirClub('/api/club/amigos', { q: {} });
      social = { amigos: r.amigos || [], recibidas: r.recibidas || [], enviadas: r.enviadas || [] };
      const previas = new Set(notisMuro.map((n) => n.tipo + n.ts));
      const primera = !notisMuro.length && conocidas == null;
      notisMuro = r.muro || [];
      // aviso grande por cada novedad del muro que no viste (la primera carga no avisa lo viejo)
      if (!primera) for (const n of notisMuro.filter((x) => x.ts > muroVisto() && !previas.has(x.tipo + x.ts)).slice(0, 3).reverse()) avisoGrande({
        clave: 'muro:' + n.tipo + n.usuario + n.post, persona: { nombre: n.de, usuario: n.usuario, foto: n.foto, look: n.look }, titulo: tituloNotiMuro(n),
        texto: textoNotiMuro(n),
        botones: n.tipo === 'mencion' && n.con ? [['Ver el chat', 'lima', () => { marcarMuroVisto(); chatCon = n.con; mostrar(true, 'chats'); }]] : n.tipo === 'mod' && !n.post ? [['Entendido', 'lima', () => marcarMuroVisto()]] : n.tipo === 'fichas' ? [['Genial', 'lima', () => { marcarMuroVisto(); dispatchEvent(new Event('focus')); }], ['Devolverle el favor', '', () => menuPersona({ usuario: n.usuario, nombre: n.de, foto: n.foto, look: n.look }, null, 'fichas')]] : [['Ver', 'lima', () => { marcarMuroVisto(); irAlPost(n.post); }]],
      });
      const claves = new Set([
        ...social.recibidas.map((p) => 'sol:' + p.usuario),
        ...social.amigos.filter((a) => a.sinLeer).map((a) => 'msg:' + a.usuario + ':' + a.ultimo?.ts),
        ...social.amigos.map((a) => 'ami:' + a.usuario),
      ]);
      if (conocidas) {
        for (const p of social.recibidas) if (!conocidas.has('sol:' + p.usuario)) avisoGrande({
          clave: 'sol:' + p.usuario, persona: p, titulo: 'Solicitud de amistad',
          texto: `<b>${nombreCon(p)}</b> quiere ser tu amigo.`,
          botones: [['Aceptar', 'lima', () => amistad('aceptar', p.usuario)], ['Rechazar', '', () => amistad('rechazar', p.usuario)], ['Ver perfil', '', () => (location.href = '/perfil?u=' + encodeURIComponent(p.usuario))]],
        });
        for (const a of social.amigos) {
          if (a.sinLeer && !conocidas.has('msg:' + a.usuario + ':' + a.ultimo?.ts) && !location.hash.startsWith('#chats')) avisoGrande({
            clave: 'msg:' + a.usuario, persona: a, titulo: 'Mensaje nuevo',
            texto: `<b>${nombreCon(a)}</b>: ${esc(String(a.ultimo?.texto || '').slice(0, 90))}`,
            botones: [['Responder', 'lima', () => (location.href = '/perfil#chats:' + encodeURIComponent(a.usuario))]],
          });
          // alguien aceptó tu solicitud
          if (!conocidas.has('ami:' + a.usuario) && !aceptadasPorMi.has(a.usuario)) avisoGrande({
            clave: 'ami:' + a.usuario, persona: a, titulo: '¡Nuevo amigo!',
            texto: `<b>${nombreCon(a)}</b> aceptó tu solicitud. Ya son amigos.`,
            botones: [['Invitar a mi lobby', 'lima', () => invitar(a.usuario)], ['Chatear', '', () => (location.href = '/perfil#chats:' + encodeURIComponent(a.usuario))]],
          });
        }
      }
      conocidas = claves;
      pintarBarra();
      if (abierto && (!panel.contains(document.activeElement) || !document.activeElement.matches('input'))) pintar();
    } catch {}
  }

  // ---------- aviso grande (arriba a la derecha, con sonido)
  function avisoGrande({ clave, persona, titulo, texto, botones = [] }) {
    if (pref('cadalado.avisos') === 'no') { pintarBarra(); return; } // apagados en Ajustes: quedan en Avisos
    avisos.querySelector(`[data-clave="${window.CSS.escape(clave)}"]`)?.remove();
    const el = document.createElement('div');
    el.className = 'sc-aviso';
    el.dataset.clave = clave;
    el.innerHTML = `${fotoDe(persona)}<div><div class="t">${IC.campana}${esc(titulo)}</div><p>${texto}</p><div class="b">${botones.map(([t, c], i) => `<button class="sc-btn ${c}" data-b="${i}">${esc(t)}</button>`).join('')}</div></div><button class="x" aria-label="Cerrar">×</button>`;
    const cerrar = () => { el.classList.add('fuera'); setTimeout(() => el.remove(), 260); };
    el.querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { cerrar(); botones[+b.dataset.b][2]?.(); }));
    el.querySelector('.x').onclick = cerrar;
    avisos.prepend(el);
    while (avisos.children.length > 4) avisos.lastChild.remove();
    setTimeout(cerrar, 25_000);
    sonarAviso();
    // el título de la pestaña titila hasta que mires
    if (document.hidden && !avisoGrande.titulo) {
      avisoGrande.titulo = document.title;
      let on = false;
      const t = setInterval(() => {
        if (!document.hidden) { clearInterval(t); document.title = avisoGrande.titulo; avisoGrande.titulo = null; return; }
        document.title = (on = !on) ? '● ' + titulo : avisoGrande.titulo;
      }, 900);
    }
  }
  const eventoNuevo = () => !!evento && evento.evento.activo && !evento.hecha && pref('cadalado.evento.visto') !== evento.evento.id;
  const pendientes = () => (eventoNuevo() ? 1 : 0) + social.recibidas.length + invitaciones.length + social.amigos.filter((a) => a.sinLeer).length + notisMuro.filter((n) => n.ts > muroVisto()).length;
  function pintarBarra() {
    const n = document.querySelector('[data-social-n]'), b = document.querySelector('[data-social-badge]'), boton = document.querySelector('[data-social-abrir]');
    const enLinea = (listas.amigos || []).filter((a) => a.enLinea).length;
    const enLobby = grupo?.miembros.length || 1;
    if (n) n.textContent = enLobby > 1 ? enLobby : enLinea;
    if (boton) { boton.classList.toggle('con-gente', enLobby > 1); boton.title = (enLobby > 1 ? `Tu lobby: ${enLobby} personas` : `${enLinea} ${enLinea === 1 ? 'amigo conectado' : 'amigos conectados'}`) + ' (Esc)'; }
    if (b) { const p = pendientes(); b.hidden = !p; b.textContent = p > 9 ? '9+' : p; }
  }

  async function amistad(accionA, usuarioOtro) {
    if (accionA === 'aceptar') aceptadasPorMi.add(usuarioOtro);
    try {
      const r = await api('/api/club/amigos', { accion: accionA, usuario: usuarioOtro });
      toast(accionA === 'rechazar' ? 'Solicitud rechazada' : accionA === 'eliminar' ? 'Listo' : r.estado === 'amigo' ? '¡Ahora son amigos!' : 'Solicitud enviada');
      await Promise.all([cargarSocial(), cargarListas()]);
      return true;
    } catch (e) { toast(e.message, true); return false; }
  }
  // a quién ya invité (para que el botón quede en "Enviado" aunque el panel se vuelva a dibujar)
  const invitados = new Map();
  async function invitar(usuarioOtro) {
    if (await accion({ accion: 'invitar', usuario: usuarioOtro })) { invitados.set(usuarioOtro, Date.now()); toast('Invitación enviada'); return true; }
    return false;
  }

  // ---------- menú de una persona (ver perfil, chatear, agregar, invitar, expulsar)
  let menu = null;
  const cerrarMenu = () => { menu?.remove(); menu = null; };
  document.addEventListener('pointerdown', (e) => { if (menu && !e.target.closest('.sc-menu')) cerrarMenu(); }, true);
  addEventListener('scroll', cerrarMenu, true);
  function menuPersona(p, ev, modo = null) {
    cerrarMenu();
    if (!p || (!p.usuario && !p.nombre)) return;
    const esYo = usuario && p.usuario && p.usuario === usuario.usuario;
    const amigo = p.usuario && social.amigos.find((a) => a.usuario === p.usuario);
    const recibida = p.usuario && social.recibidas.some((a) => a.usuario === p.usuario);
    const enviada = p.usuario && social.enviadas.some((a) => a.usuario === p.usuario);
    const enMiLobby = grupo?.miembros.find((m) => !m.yo && ((p.usuario && m.usuario === p.usuario) || (!p.usuario && m.nombre === p.nombre)));
    const deLista = p.usuario && (listas.amigos || []).find((a) => a.usuario === p.usuario);
    const enLinea = p.enLinea ?? deLista?.enLinea ?? amigo?.enLinea;
    const suLobby = deLista?.grupo && deLista.grupo.id !== grupo?.id ? deLista.grupo : null;
    const op = [];
    if (p.usuario) op.push(`<a href="/perfil?u=${encodeURIComponent(p.usuario)}">${IC.perfil}Ver perfil</a>`);
    if (esYo) op.push(`<a href="/perfil#cuenta">${IC.perfil}Mi cuenta</a>`);
    else if (p.usuario && usuario) {
      if (amigo) op.push(`<a href="/perfil#chats:${encodeURIComponent(p.usuario)}">${IC.chat}Chatear</a>`);
      if (amigo && !enMiLobby) op.push(`<button data-op="invitar">${IC.invitar}Invitar a mi lobby</button>`);
      if (amigo) op.push(`<button data-op="fichas">${IC.ficha}Regalar fichas</button>`);
      if (suLobby) op.push(`<button data-op="unirse">${IC.invitar}Unirme a su lobby</button>`);
      if (recibida) op.push(`<button data-op="aceptar">${IC.mas}Aceptar solicitud</button>`);
      else if (enviada) op.push(`<button disabled>${IC.mas}Solicitud enviada</button>`);
      else if (!amigo) op.push(`<button data-op="pedir">${IC.mas}Agregar amigo</button>`);
    } else if (p.usuario && !usuario) op.push(`<a href="/entrar?volver=${encodeURIComponent(location.pathname)}">${IC.mas}Entrá para agregarlo</a>`);
    if (enMiLobby && grupo.soyLider) op.push(`<button class="rojo" data-op="echar">${IC.echar}Expulsar de la lobby</button>`);
    if (amigo && !esYo) op.push(`<button class="rojo" data-op="eliminar">${IC.echar}Eliminar amigo</button>`);
    // la cuenta del creador: ponerle a alguien una de las skins escondidas
    if (p.usuario && !esYo && usuario?.usuario === 'elcreador') op.push(`<button data-op="escondida">${IC.perfil}Ponerle una skin escondida</button>`);
    menu = document.createElement('div');
    menu.className = 'sc-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = `<header>${fotoDe(p, { estado: enLinea ?? null })}<div><b>${nombreCon(p)}</b>${p.usuario ? `<small>@${esc(p.usuario)}</small>` : '<small>Sin cuenta</small>'}${enLinea != null ? `<small class="${enLinea ? 'verde' : ''}"> · ${enLinea ? 'en línea' : 'desconectado'}</small>` : ''}</div></header>${op.join('') || '<p class="sc-vacio">Juega sin cuenta: no tiene perfil.</p>'}`;
    document.body.append(menu);
    const x = ev?.clientX ?? innerWidth / 2, y = ev?.clientY ?? innerHeight / 2;
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - 20)) + 'px';
    menu.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, y + 10)) + 'px';
    if (modo === 'fichas') { formFichas(p); }
    menu.querySelectorAll('[data-op]').forEach((b) => (b.onclick = async () => {
      const que = b.dataset.op;
      if (que === 'fichas') return formFichas(p);
      if (que === 'escondida') {
        cerrarMenu();
        const { RETIRADOS } = await import('/comun/npcs-retirados.js');
        if (!RETIRADOS.length) return toast('No hay skins escondidas: están todas de vuelta en la tienda.');
        const { avatarSvg } = await import('/comun/avatar.js');
        const capa = document.createElement('div');
        capa.className = 'sc-escondidas';
        capa.innerHTML = `<div class="sc-esc-caja"><header><div><small>Solo el creador</small><b>Skin escondida para ${esc(p.nombre)}</b></div><button data-cerrar aria-label="Cerrar">&times;</button></header>
          <div class="sc-esc-grilla">${RETIRADOS.map((n) => `<button data-skin="${esc(n.id)}">${avatarSvg({ ...n.look })}<span>${esc(n.nombre)}</span></button>`).join('')}</div></div>`;
        const fuera = () => capa.remove();
        capa.onclick = async (e) => {
          const b = e.target.closest('[data-skin]');
          if (b) {
            try { await api('/api/club/creador/skin', { usuario: p.usuario, skin: b.dataset.skin }); toast(`Listo: ${p.nombre} ahora juega con ${b.querySelector('span').textContent}.`); fuera(); }
            catch (err) { toast(err.message, true); }
          } else if (e.target === capa || e.target.closest('[data-cerrar]')) fuera();
        };
        document.body.append(capa);
        return;
      }
      cerrarMenu();
      if (que === 'invitar') invitar(p.usuario);
      else if (que === 'unirse') { if (await accion({ accion: 'unirse', id: suLobby.id })) toast('¡Entraste a la lobby!'); }
      else if (que === 'echar') accion({ accion: 'echar', nombre: enMiLobby.nombre });
      else if (que === 'eliminar') { if (await pregunta(`¿Eliminar a ${p.nombre} de tus amigos?`)) amistad('eliminar', p.usuario); }
      else amistad(que, p.usuario);
    }));
  }
  // regalar fichas a un amigo, en el mismo menú
  async function formFichas(p) {
    if (!menu) return;
    menu.innerHTML = `<header>${fotoDe(p)}<div><b>Regalar fichas</b><small>a ${nombreCon(p)}</small></div></header>
      <form class="sc-fichas" data-fichas-form>
        <div class="sc-fichas-rapido">${[500, 1000, 5000, 10000].map((n) => `<button type="button" data-monto="${n}">${n.toLocaleString('es-AR')}</button>`).join('')}</div>
        <input name="monto" type="number" min="100" max="50000" step="100" placeholder="Cuántas fichas" required>
        <small>Entre 100 y 50.000 por regalo, hasta 100.000 por día.</small>
        <button class="sc-btn lima" style="width:100%;padding:11px">Regalar</button>
      </form>`;
    const f = menu.querySelector('[data-fichas-form]');
    f.querySelectorAll('[data-monto]').forEach((b) => (b.onclick = () => { f.monto.value = b.dataset.monto; f.monto.focus(); }));
    f.onsubmit = async (e) => {
      e.preventDefault();
      const boton = f.querySelector('.sc-btn'); boton.disabled = true;
      try {
        const r = await api('/api/club/fichas/regalar', { pid: pid(), para: p.usuario, monto: Number(f.monto.value) });
        cerrarMenu();
        toast(`Le regalaste ${r.monto.toLocaleString('es-AR')} fichas a ${r.para}. Te quedan ${r.saldo.toLocaleString('es-AR')}.`);
        dispatchEvent(new Event('focus')); // la barra actualiza tus fichas
      } catch (err) { toast(err.message, true); boton.disabled = false; }
    };
    setTimeout(() => f.monto.focus(), 30);
  }
  // cualquier cosa marcada con data-persona='{"usuario":…,"nombre":…}' abre el menú al tocarla
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-persona]');
    if (!el || e.target.closest('button:not([data-persona]), a:not([data-persona])')) return;
    let p = null;
    try { p = JSON.parse(el.dataset.persona); } catch {}
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    menuPersona(p, e);
  });
  const dato = (p) => `data-persona='${esc(JSON.stringify({ usuario: p.usuario || null, nombre: p.nombre, foto: p.foto ?? p.perfil?.foto ?? 0, admin: !!p.admin, verde: !!p.verde, colorNombre: p.colorNombre || '', look: p.look || null, enLinea: p.enLinea }))}'`;

  // ---------- panel
  const hace = (ts) => { const m = Math.round((Date.now() - ts) / 60000); return m < 60 ? `hace ${Math.max(1, m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
  const vistoHace = (ts) => { if (!ts) return 'Desconectado'; const m = Math.round((Date.now() - ts) / 60000); return m < 60 ? `Visto hace ${Math.max(1, m)} min` : m < 1440 ? `Visto hace ${Math.round(m / 60)} h` : m < 43200 ? `Visto hace ${Math.round(m / 1440)} d` : 'Desconectado'; };
  function filaAmigo(a) {
    const enMi = a.grupo && a.grupo.id === grupo.id;
    const donde = a.grupo ? (enMi ? 'En tu lobby' : `En una lobby de ${a.grupo.miembros.length}${a.grupo.juego ? ' · ' + esc(JUEGOS.find((j) => j.id === a.grupo.juego)?.nombre || '') : ''}`) : a.enLinea ? 'En línea' : vistoHace(a.visto);
    const enviado = Date.now() - (invitados.get(a.usuario) || 0) < 120000;
    return `<div class="sc-card ${a.enLinea ? '' : 'off'} ${enMi ? 'en-mi' : ''} ${a.banner ? 'con-banner' : ''}" style="${estiloBanner(a)}" data-buscar="${esc((a.nombre + ' ' + (a.usuario || '')).toLowerCase())}" ${dato(a)}>${fotoDe(a, { estado: !!a.enLinea })}
      <div class="sc-txt"><b>${nombreCon(a)}</b><small class="${a.enLinea ? 'verde' : ''}">${donde}</small></div>
      <div class="acc">${a.grupo && !enMi ? `<button class="sc-ir" data-unirse="${a.grupo.id}" ${a.grupo.lleno ? 'disabled' : ''} title="Meterme a su lobby" aria-label="Meterme a la lobby de ${esc(a.nombre)}">${flecha}</button>` : ''}
      ${!enMi && a.enLinea ? (enviado ? '<button class="sc-btn enviado" disabled>Enviado</button>' : `<button class="sc-btn" data-invitar="${esc(a.usuario)}">Invitar</button>`) : ''}</div></div>`;
  }
  const botonAmigo = (p) => p.estado === 'enviada' ? '<button class="sc-btn enviado" disabled>Enviada</button>'
    : p.estado === 'recibida' ? `<button class="sc-btn lima" data-amigo="aceptar" data-u="${esc(p.usuario)}">Aceptar</button>`
    : `<button class="sc-btn" data-amigo="pedir" data-u="${esc(p.usuario)}">Agregar</button>`;
  const filaSugerido = (p, detalle) => `<div class="sc-fila" ${dato(p)}>${fotoDe(p, { estado: !!p.enLinea })}<div class="sc-txt"><b>${nombreCon(p)}</b><small>@${esc(p.usuario)} · ${detalle}</small></div>${botonAmigo(p)}</div>`;

  function vistaAmigos() {
    const amigos = listas.amigos || [];
    const on = amigos.filter((a) => a.enLinea), off = amigos.filter((a) => !a.enLinea);
    const sug = { recientes: [], conocidos: [], enLinea: [], ...(listas.sugeridos || {}) };
    const link = `${location.origin}/?lobby=${grupo.id}`;
    return `
      <div class="sc-h" style="margin-top:2px">Tu lobby <span>${grupo.id} · ${grupo.miembros.length}/16</span></div>
      <div class="sc-lobby">
        <div class="sc-fiesta">${grupo.miembros.map((m) => `<button class="sc-slot ${m.yo ? 'yo' : ''} ${m.banner ? 'con-banner' : ''}" style="${estiloBanner(m, { sombra: false })}" ${dato(m)}>${fotoDe(m)}<b>${nombreCon(m)}</b>${m.lider ? '<em>LÍDER</em>' : m.yo ? '<small>Vos</small>' : '<small>En la lobby</small>'}</button>`).join('')}
          ${Array.from({ length: Math.max(1, 4 - grupo.miembros.length) }, () => `<button class="sc-slot vacio" data-hueco title="${usuario ? 'Invitá a un amigo de la lista' : 'Copiá la invitación y mandala'}"><span>+</span><small>Invitar</small></button>`).join('')}</div>
        <div class="sc-lobby-a">
          ${grupo.soyLider ? `<label class="sc-switch"><input type="checkbox" data-abierto ${grupo.abierto ? 'checked' : ''}>Abierta a cualquiera</label>` : ''}
          <button class="sc-btn" data-link data-url="${esc(link)}">Copiar invitación</button>
          ${grupo.miembros.length > 1 ? '<button class="sc-btn rojo" data-salir>Salir</button>' : ''}
        </div>
      </div>
      ${usuario ? `
      ${amigos.length > 3 ? `<div class="sc-buscar" style="margin-top:20px">${IC.lupa}<input data-buscar-amigo placeholder="Buscar entre tus ${amigos.length} amigos" autocomplete="off" spellcheck="false" value="${esc(filtro)}"></div>` : ''}
      <div class="sc-h" data-amigos-on>En línea <span>${on.length + sug.enLinea.length}</span></div>
      ${on.length ? `<div class="sc-grid">${on.map(filaAmigo).join('')}</div>` : ''}
      ${sug.enLinea.length ? sug.enLinea.map((p) => filaSugerido(p, 'en línea · todavía no es tu amigo')).join('') : ''}
      ${on.length || sug.enLinea.length ? '' : '<p class="sc-vacio">Ahora no hay nadie conectado.</p>'}
      <div class="sc-h gris">Desconectados <span>${off.length}</span></div>
      ${off.length ? `<div class="sc-grid">${off.map(filaAmigo).join('')}</div>` : `<p class="sc-vacio">${amigos.length ? 'Están todos conectados.' : 'Todavía no sumaste amigos. Agregalos acá abajo.'}</p>`}
      <div class="sc-h">Agregar amigos</div>
      <form class="sc-agregar" data-agregar><input name="usuario" placeholder="Usuario de tu amigo" autocomplete="off" maxlength="24" spellcheck="false"><button class="sc-btn lima">Agregar</button></form>
      ${sug.recientes.length ? `<div class="sc-h gris">Jugaste hace poco</div>${sug.recientes.map((p) => filaSugerido(p, hace(p.cuando))).join('')}` : ''}
      ${sug.conocidos.length ? `<div class="sc-h gris">Quizás los conozcas</div>${sug.conocidos.map((p) => filaSugerido(p, `${p.comunes} ${p.comunes === 1 ? 'amigo' : 'amigos'} en común`)).join('')}` : ''}
`
      : '<p class="sc-vacio" style="margin-top:16px"><a href="/entrar">Entrá con tu cuenta</a> para ver a tus amigos e invitarlos. Mientras tanto, mandales la invitación.</p>'}`;
  }
  function vistaNotis() {
    const items = [];
    if (evento && (evento.evento.activo || evento.hecha)) {
      const hechas = evento.pasos.filter((p) => p.estado === 'hecho').length, quedan = evento.evento.hasta - Date.now();
      const d = Math.floor(quedan / 86_400_000), h = Math.floor((quedan % 86_400_000) / 3_600_000);
      items.push(`<div class="sc-evento ${eventoNuevo() ? '' : 'visto'}"><img src="/img/tienda/${esc(evento.evento.premio)}.webp" alt="">
        <div><span class="t">Evento${evento.evento.activo ? ` · quedan ${d ? d + ' d ' : ''}${h} h` : ''}</span><b>${esc(evento.evento.nombre)}</b>
        <small>${evento.hecha ? 'Completaste todas las misiones. La skin ya es tuya.' : `${hechas}/${evento.pasos.length} misiones · premio: skin mítica`}</small>
        <span class="bar"><i style="width:${(hechas / evento.pasos.length) * 100}%"></i></span></div>
        <button class="sc-btn lima" data-evento-ver>Ver misiones</button></div>`);
    }
    for (const inv of invitaciones) items.push(`<div class="sc-noti nueva">${fotoDe({ nombre: inv.de, usuario: inv.usuario, foto: inv.foto, look: inv.look })}<div><p><b>${esc(inv.de)}</b> te invitó a su lobby.<small>${hace(inv.ts)}</small></p><div><button class="sc-btn lima" data-inv-si="${inv.ts}">Unirme</button><button class="sc-btn" data-inv-no="${inv.ts}">Ahora no</button></div></div></div>`);
    for (const p of social.recibidas) items.push(`<div class="sc-noti nueva">${fotoDe(p)}<div><p><b>${nombreCon(p)}</b> quiere ser tu amigo.<small>@${esc(p.usuario)}</small></p><div><button class="sc-btn lima" data-amigo="aceptar" data-u="${esc(p.usuario)}">Aceptar</button><button class="sc-btn" data-amigo="rechazar" data-u="${esc(p.usuario)}">Rechazar</button><a class="sc-btn" href="/perfil?u=${encodeURIComponent(p.usuario)}" style="text-decoration:none">Ver perfil</a></div></div></div>`);
    for (const a of social.amigos.filter((x) => x.sinLeer)) items.push(`<div class="sc-noti nueva">${fotoDe(a)}<div><p><b>${nombreCon(a)}</b> te escribió: ${esc(String(a.ultimo?.texto || '').slice(0, 80))}<small>${hace(a.ultimo?.ts || Date.now())}</small></p><div><a class="sc-btn lima" href="/perfil#chats:${encodeURIComponent(a.usuario)}" style="text-decoration:none">Responder</a></div></div></div>`);
    for (const n of notisMuro.slice(0, 12)) items.push(`<div class="sc-noti ${n.ts > muroVisto() ? 'nueva' : ''}">${fotoDe({ nombre: n.de, usuario: n.usuario, foto: n.foto, look: n.look })}<div><p>${textoNotiMuro(n)}<small>${hace(n.ts)}</small></p>${n.tipo === 'fichas' || !n.post ? '' : `<div><button class="sc-btn ${n.ts > muroVisto() ? 'lima' : ''}" data-muro-ver="${esc(n.post)}">Ver</button></div>`}</div></div>`);
    for (const p of social.enviadas) items.push(`<div class="sc-noti">${fotoDe(p)}<div><p>Le mandaste una solicitud a <b>${nombreCon(p)}</b>.<small>Esperando que la acepte</small></p></div></div>`);
    return items.length ? items.join('') : `<p class="sc-vacio" style="text-align:center;margin-top:40px">${usuario ? 'No tenés notificaciones.<br>Cuando te manden una solicitud, te inviten a una lobby o te comenten una publicación, aparece acá y te avisamos fuerte.' : '<a href="/entrar">Entrá con tu cuenta</a> para recibir solicitudes e invitaciones.'}</p>`;
  }
  // ---------- casillero rápido: la skin y los 8 gestos de la rueda, sin salir del panel
  const cas = { listo: false, cargando: false, look: null, tienda: null, m: null };
  const CANDADO_CAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="15.3" r="1.6" fill="#2a2d27"/></svg>';
  let casLugar = null, casPrevia = null; // casPrevia: skin bloqueada que estás mirando (no se equipa)
  async function cargarCasillero() {
    if (cas.cargando) return;
    cas.cargando = true;
    try {
      const [npcs, gestos, lookM, avatar, t] = await Promise.all([import('/comun/npcs.js'), import('/comun/gestos.js'), import('/comun/look.js'), import('/comun/avatar.js'), api('/api/club/tienda?pid=' + encodeURIComponent(pid())).catch(() => ({ mias: [], skins: [], rarezas: {}, deEvento: ['paloma'] }))]);
      cas.m = { ...npcs, ...gestos, ...lookM, ...avatar };
      cas.tienda = t;
      cas.look = lookM.limpiarLook(usuario?.look || leer('cadalado.look', null) || lookM.LOOK_BASE);
      if (!cas.look.npc) cas.look = { ...cas.look, npc: 'chapa' }; // sin skin elegida sos Chapa Max
      cas.listo = true;
    } catch {} finally { cas.cargando = false; }
    if (abierto && pestana === 'casillero') pintar();
  }
  const casTuya = (id) => !id || cas.tienda.mias.includes(id) || (!cas.tienda.skins.find((x) => x.id === id) && ![...(cas.tienda.deEvento || []), ...(cas.tienda.retiradas || ['capitan', 'chapa', 'claude'])].includes(id));
  function casInfo(id) {
    if (!id) return { nombre: usuario?.nombre || 'Tu personaje', rareza: 'Tu personaje', color: '#c5f04a', frase: 'El que armaste vos.' };
    const x = cas.tienda.skins.find((k) => k.id === id), r = cas.tienda.rarezas?.[x?.rareza];
    return { nombre: cas.m.POR_ID[id]?.nombre || id, rareza: r?.nombre || 'Del elenco', color: r?.color || '#9aa4ad', frase: x?.frase || '', orden: ['secreta', 'mitica', 'legendaria', 'epica', 'rara', 'comun'].indexOf(x?.rareza) };
  }
  const casFoto = (id) => (id ? `<img src="/img/tienda/${esc(modeloVisual(id, id === cas.look.npc ? cas.look.estiloNpc : ''))}.webp" alt="" loading="lazy">` : `<span class="av">${cas.m.avatarSvg(cas.m.lookParaDibujo({ ...cas.look, npc: '' }))}</span>`);
  function vistaCasillero() {
    if (!cas.listo) { cargarCasillero(); return '<p class="sc-vacio" style="text-align:center;margin-top:40px">Abriendo el casillero…</p>'; }
    const L = cas.look, verId = casPrevia || L.npc, i = casInfo(verId);
    const ids = [...cas.m.NPCS.map((n) => n.id), ...cas.m.SECRETOS.map((n) => n.id)].filter((id) => cas.tienda.mias.includes(id) || (casTuya(id) && !cas.m.SECRETOS.some((n) => n.id === id)));
    ids.sort((a, b) => casInfo(a).orden - casInfo(b).orden);
    // las bloqueadas (no las secretas ni las retiradas) también aparecen, en gris, para verlas
    const retiradas = cas.tienda.retiradas || ['capitan', 'chapa', 'claude'];
    const bloqueadas = cas.m.NPCS.map((n) => n.id).filter((id) => !ids.includes(id) && !retiradas.includes(id)).sort((a, b) => casInfo(a).orden - casInfo(b).orden);
    const deEvento = (id) => (cas.tienda.deEvento || []).includes(id);
    const gesto = (id) => cas.m.POR_GESTO[id]?.nombre || id;
    return `
      <div class="sc-cas-top ${casPrevia ? 'previa' : ''}" style="--r:${i.color}"><div class="sc-cas-foto">${casFoto(verId)}</div>
        <div class="sc-cas-info"><span>${esc(i.rareza)}${casPrevia ? ' · <em class="sc-bloq">Bloqueada</em>' : ''}</span><b>${esc(i.nombre)}</b>${i.frase ? `<p>“${esc(i.frase)}”</p>` : ''}${casPrevia
          ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${deEvento(casPrevia) ? `<span class="sc-vacio" style="margin:0;font-size:13px">${esc(cas.tienda.skins.find((x) => x.id === casPrevia)?.mision || 'Se gana con las misiones del evento.')}</span>` : '<a class="sc-btn lima" href="/tienda" style="text-decoration:none">Conseguila en la tienda</a>'}<button class="sc-btn" data-cas-dejar>Volver a la mía</button></div>`
          : '<a class="sc-btn" href="/personaje" style="align-self:flex-start;text-decoration:none;margin-top:6px">Casillero completo en 3D</a>'}</div></div>
      ${!casPrevia && tieneEstilos(L.npc) && casTuya(L.npc) ? `<label class="sc-h">Estilo de ${esc(i.nombre)}
        <select class="sc-select" data-cas-estilo>${ESTILOS_NAVIDAD.map(([id, nombre]) => `<option value="${id}" ${id === (L.estiloNpc || '') ? 'selected' : ''}>${nombre}</option>`).join('')}</select>
      </label>` : ''}
      <div class="sc-h">Personaje <span>${ids.length} tuyos</span></div>
      <div class="sc-skins">
        ${ids.map((id) => { const k = casInfo(id); return `<button class="sc-skin ${L.npc === id && !casPrevia ? 'on' : ''}" style="--r:${k.color}" data-cas-skin="${esc(id)}" title="${esc(k.rareza)}">${casFoto(id)}<b>${esc(k.nombre)}</b></button>`; }).join('')}
      </div>
      ${bloqueadas.length ? `<div class="sc-h">Bloqueadas <span>tocalas para verlas</span></div>
      <div class="sc-skins">${bloqueadas.map((id) => { const k = casInfo(id); return `<button class="sc-skin bloq ${casPrevia === id ? 'viendo' : ''}" style="--r:${k.color}" data-cas-previa="${esc(id)}" title="Bloqueada: tocala para verla">${casFoto(id)}<span class="sc-lock">${CANDADO_CAS}</span><i class="sc-candado">${deEvento(id) ? 'Evento' : 'Tienda'}</i><b>${esc(k.nombre)}</b></button>`; }).join('')}</div>` : ''}
      <div class="sc-h">Gestos <span>rueda de la B · 1 a 8</span></div>
      <div class="sc-gestos">${L.gestos.map((id, k) => `<button class="sc-gesto ${casLugar === k ? 'on' : ''}" data-cas-lugar="${k}"><i>${k + 1}</i>${esc(gesto(id))}</button>`).join('')}</div>
      ${casLugar != null ? `<div class="sc-chips"><p>Elegí el gesto para el lugar ${casLugar + 1}. Si ya está en otro lugar, se intercambian.</p>${cas.m.GESTOS.map((g) => `<button class="sc-chip ${L.gestos[casLugar] === g.id ? 'on' : L.gestos.includes(g.id) ? 'usado' : ''}" data-cas-gesto="${esc(g.id)}">${esc(g.nombre)}</button>`).join('')}</div>` : '<p class="sc-vacio">Tocá un lugar para cambiar el gesto.</p>'}
      <p class="sc-vacio" style="font-size:13px">${usuario ? 'Se guarda solo en tu cuenta y tu lobby te ve con el cambio.' : 'Se guarda en este navegador. <a href="/entrar">Entrá</a> para tenerlo en todos lados.'}</p>`;
  }
  let tLook = 0;
  function cambiarLook(cambio) {
    if (cambio.npc !== undefined && !casTuya(cambio.npc)) return toast('Esa skin no es tuya todavía.', true);
    const antes = cas.look.npc;
    if (cambio.npc && cambio.npc !== antes) cambio.estiloNpc = undefined;
    cas.look = cas.m.limpiarLook({ ...cas.look, ...cambio });
    try { localStorage.setItem('cadalado.look', JSON.stringify(cas.look)); } catch {}
    if (usuario) usuario.look = cas.look;
    if (cambio.npc !== undefined && cambio.npc !== antes) toast(`Ahora jugás como ${casInfo(cas.look.npc).nombre}`);
    pintar();
    clearTimeout(tLook);
    tLook = setTimeout(async () => {
      if (usuario) await api('/api/club/look', { look: cas.look }).catch((e) => toast(e.message, true));
      refrescar(); // la lobby te ve con el cambio
      dispatchEvent(new CustomEvent('cadalado:look', { detail: cas.look }));
    }, 350);
  }

  // ---------- chats: con tus amigos y el general, sin salir del panel
  let chatCon = null, chatMsgs = [], borrador = '', tChat = 0, mandando = false;
  const IC_GEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.600 3 2.600 15 0 18M12 3c-2.600 3-2.600 15 0 18"/></svg>';
  const horaMsg = (ts) => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  async function abrirChat(con) {
    if (chatCon !== con) { chatMsgs = []; borrador = ''; }
    chatCon = con;
    pintar();
    await leerMsgs();
    clearInterval(tChat);
    tChat = setInterval(() => { if (!abierto || pestana !== 'chats' || !chatCon || document.hidden) return clearInterval(tChat); leerMsgs(); }, 4000);
  }
  async function leerMsgs() {
    const con = chatCon;
    try {
      const { mensajes } = await api('/api/club/chat?con=' + encodeURIComponent(con));
      if (con !== chatCon) return;
      const antes = JSON.stringify(chatMsgs);
      chatMsgs = mensajes || [];
      const a = social.amigos.find((x) => x.usuario === con);
      if (a?.sinLeer) { a.sinLeer = false; pintarBarra(); }
      if (antes !== JSON.stringify(chatMsgs) && abierto && pestana === 'chats') pintar();
    } catch (e) { toast(e.message, true); }
  }
  async function mandarChat() {
    const texto = borrador.trim();
    if (!texto || mandando || !chatCon) return;
    mandando = true;
    try {
      const { mensaje } = await api('/api/club/chat', { con: chatCon, texto });
      borrador = '';
      if (mensaje) chatMsgs = [...chatMsgs, { ...mensaje, mio: true }];
      const t = panel.querySelector('[data-chat-texto]');
      if (t) t.value = '';
      pintar();
      panel.querySelector('[data-chat-texto]')?.focus();
      leerMsgs();
    } catch (e) { toast(e.message, true); } finally { mandando = false; }
  }
  function vistaChats() {
    const amigos = [...social.amigos].sort((a, b) => !!b.sinLeer - !!a.sinLeer || (b.ultimo?.ts || 0) - (a.ultimo?.ts || 0) || (b.enLinea ? 1 : 0) - (a.enLinea ? 1 : 0));
    const lista = `<div class="sc-convs">
      <button class="sc-conv ${chatCon === 'general' ? 'on' : ''}" data-conv="general"><span class="sc-gen">${IC_GEN}</span><span><b>Chat general</b><small>Todo el club</small></span></button>
      ${amigos.map((a) => `<button class="sc-conv ${chatCon === a.usuario ? 'on' : ''}" data-conv="${esc(a.usuario)}">${fotoDe(a, { estado: !!a.enLinea })}<span><b>${nombreCon(a)}</b><small>${a.ultimo ? esc(String(a.ultimo.texto || '').slice(0, 40)) : a.enLinea ? 'En línea' : 'Sin mensajes'}</small></span>${a.sinLeer ? '<em></em>' : ''}</button>`).join('')}
      ${amigos.length ? '' : '<p class="sc-vacio">Sumá amigos para chatear con ellos.</p>'}</div>`;
    if (!chatCon) return `<div class="sc-chat">${lista}<div class="sc-conversa"><p class="sc-vacio" style="margin:auto;text-align:center">Elegí una conversación.</p></div></div>`;
    const otro = social.amigos.find((a) => a.usuario === chatCon);
    const general = chatCon === 'general';
    return `<div class="sc-chat con-otro">${lista}
      <div class="sc-conversa">
        <header><button class="sc-btn" data-chat-volver style="padding:6px 9px">‹</button>${general ? `<span class="sc-gen" style="width:32px;height:32px">${IC_GEN}</span>Chat general` : `<span class="sc-quien" ${dato(otro || { usuario: chatCon, nombre: chatCon })} title="Ver perfil">${fotoDe(otro || { usuario: chatCon, nombre: chatCon })}${nombreCon(otro || { nombre: chatCon })}</span>`}</header>
        <div class="sc-msgs">${chatMsgs.length ? chatMsgs.map((m) => `<div class="sc-msg ${m.mio ? 'mio' : ''}">${m.mio ? `<time>${horaMsg(m.ts)}</time>` : `<span class="sc-quien" ${dato(m)}>${fotoDe(m)}</span>`}<div>${!m.mio && general ? `<small>${nombreCon(m)}</small>` : ''}${conMenciones(esc(m.texto))}</div>${m.mio ? '' : `<time>${horaMsg(m.ts)}</time>`}</div>`).join('') : '<p class="sc-vacio" style="margin:auto">Todavía no hay mensajes. Escribí el primero.</p>'}</div>
        <form class="sc-escribir" data-chat-form><textarea data-chat-texto rows="1" maxlength="500" placeholder="Escribí un mensaje…" autocomplete="off">${esc(borrador)}</textarea><button class="sc-btn lima">Enviar</button></form>
      </div></div>`;
  }

  // ---------- tu perfil, en chiquito
  let perfilDatos = null, perfilTs = 0;
  async function cargarPerfil() {
    if (!usuario || Date.now() - perfilTs < 30_000) return;
    perfilTs = Date.now();
    try { perfilDatos = await api('/api/club/perfil?usuario=' + encodeURIComponent(usuario.usuario)); if (abierto && pestana === 'perfil') pintar(); } catch {}
  }
  function vistaPerfil() {
    if (!usuario) return '<p class="sc-vacio"><a href="/entrar">Entrá con tu cuenta</a> para tener perfil.</p>';
    if (!perfilDatos) { cargarPerfil(); return '<p class="sc-vacio" style="text-align:center;margin-top:40px">Cargando tu perfil…</p>'; }
    const u = perfilDatos.usuario, p = u.perfil || {}, r = perfilDatos.resumen || {};
    const nombreJuego = (id) => JUEGOS.find((j) => j.id === id)?.nombre || id;
    const favorito = Object.entries(r.porJuego || {}).sort((a, b) => b[1] - a[1])[0];
    const portada = p.portada ? `background-image:url('/api/club/perfil/imagen?usuario=${encodeURIComponent(u.usuario)}&tipo=portada&v=${p.portada}')` : '';
    return `
      <div class="sc-perfil" style="--c:${esc(p.color || '#c5f04a')}"><div class="portada" style="${portada}"></div>
        <div class="cab">${fotoDe(u)}<div><b>${nombreCon({ ...u, admin: usuario.admin })}</b><small>@${esc(u.usuario)} · ${perfilDatos.amigos} ${perfilDatos.amigos === 1 ? 'amigo' : 'amigos'}</small></div></div>
        ${p.frase || p.bio ? `<p class="bio">${p.frase ? `<b>“${esc(p.frase)}”</b>\n` : ''}${esc(p.bio || '')}</p>` : ''}
      </div>
      <div class="sc-stats">
        <div class="sc-stat"><b>${r.jugadas || 0}</b><small>Partidas</small></div>
        <div class="sc-stat"><b>${r.victorias || 0}</b><small>Victorias</small></div>
        <div class="sc-stat"><b>${r.jugadas ? Math.round(((r.victorias || 0) / r.jugadas) * 100) : 0}%</b><small>Ganadas</small></div>
        <div class="sc-stat"><b style="font-size:19px;line-height:1.6">${favorito ? esc(nombreJuego(favorito[0])) : '—'}</b><small>Más jugado</small></div>
      </div>
      <div class="sc-h">Últimas partidas</div>
      ${(perfilDatos.ultimas || []).length ? perfilDatos.ultimas.slice(0, 6).map((h) => `<div class="sc-partida"><b>${esc(nombreJuego(h.juego))}</b><em class="${esc(h.resultado)}">${esc(h.resultado || '')}</em><small>${hace(h.fecha || Date.now())}</small></div>`).join('') : '<p class="sc-vacio">Todavía no jugaste partidas con tu cuenta.</p>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><a class="sc-btn lima" href="/perfil#cuenta" style="text-decoration:none">Editar perfil</a><a class="sc-btn" href="/perfil" style="text-decoration:none">Ver perfil completo</a></div>`;
  }

  function vistaAjustes() {
    const llave = (clave, on, titulo, detalle) => `<div class="sc-ajuste"><div><b>${titulo}</b><small>${detalle}</small></div><button class="sc-llave" role="switch" aria-checked="${on}" aria-label="${titulo}" data-llave="${clave}"></button></div>`;
    return `
      <div class="sc-h" style="margin-top:2px">Tu cuenta</div>
      ${usuario ? `<div class="sc-cuenta">${fotoDe(usuario)}<div><b>${nombreCon(usuario)}</b><small>@${esc(usuario.usuario)}</small></div><a class="sc-btn" href="/perfil#cuenta" style="text-decoration:none">Editar cuenta</a></div>
        <button class="sc-btn rojo" data-salir-cuenta style="width:100%;padding:13px">Cerrar sesión</button>`
      : `<div class="sc-cuenta">${fotoDe(yo())}<div><b>${esc(yo().nombre)}</b><small>Jugando sin cuenta</small></div><a class="sc-btn lima" href="/entrar?volver=${encodeURIComponent(location.pathname)}" style="text-decoration:none">Entrar</a></div>`}
      <div class="sc-h">Sonido y avisos</div>
      ${llave('audio', pref('cadalado.audio') !== 'silencio', 'Sonidos', 'Los sonidos de los avisos y de los juegos.')}
      ${llave('avisos', pref('cadalado.avisos') !== 'no', 'Avisos emergentes', 'El cartel grande arriba a la derecha cuando te invitan, te escriben o te comentan. Apagado, igual te quedan en Avisos.')}
      ${llave('novedades', pref('cadalado.novedades.auto') !== 'no', 'Novedades al entrar', 'Mostrar la pantalla de novedades cuando hay algo nuevo en el club.')}
      <div class="sc-h">Atajos</div>
      <div class="sc-atajos"><kbd>Esc</kbd><span>Abrir y cerrar este panel (en los juegos, el menú de pausa)</span><kbd>B</kbd><span>Rueda de gestos</span></div>
      <div class="sc-h gris">Créditos</div>
      <p class="sc-creditos">Piezas de ajedrez: “Cburnett”, Wikimedia Commons, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Naipes: “Naipes Libres” de Basquetteur, CC BY-SA 3.0. Plantillas de memes: imgflip.com. 3D: three.js (MIT). Hecho entre amigos · © ${new Date().getFullYear()} cadalado.com</p>`;
  }
  function vistaLobbys() {
    const fila = (g) => `<div class="sc-fila"><div style="display:flex">${g.miembros.slice(0, 4).map((m) => fotoDe(m, { clase: 'apilada' })).join('')}</div>
      <div class="sc-txt"><b>Lobby de ${esc(g.lider)}</b><small>${g.miembros.length} ${g.miembros.length === 1 ? 'persona' : 'personas'} · ${esc(JUEGOS.find((j) => j.id === g.juego)?.nombre || g.juego || '')}${g.lleno ? ' · llena' : ''}</small></div>
      <button class="sc-ir" data-unirse="${g.id}" ${g.lleno ? 'disabled' : ''} title="Meterme a esta lobby" aria-label="Meterme a la lobby de ${esc(g.lider)}">${flecha}</button></div>`;
    const deAmigos = (listas.amigos || []).filter((a) => a.grupo && a.grupo.id !== grupo.id).map((a) => a.grupo).filter((g, i, l) => l.findIndex((x) => x.id === g.id) === i);
    const abiertos = (listas.abiertos || []).filter((g) => !g.mia && !deAmigos.some((x) => x.id === g.id));
    const soy = grupo.soyLider, varios = grupo.miembros.length > 1;
    return `
      ${varios ? `<div class="sc-h">Próxima partida</div><div class="sc-lobby"><p class="sc-vacio" style="margin:0 0 6px">${soy ? 'Elegí el juego y prepará la sala para toda tu lobby.' : 'El líder elige el juego y arma la sala. Entrás con el grupo.'}</p>
        <div class="sc-config">
          <label>Juego<select class="sc-select" data-gr-juego ${soy ? '' : 'disabled'}>${JUEGOS.filter((j) => j.estado === 'disponible').map((j) => `<option value="${j.id}" ${grupo.juego === j.id ? 'selected' : ''}>${esc(j.nombre)}</option>`).join('')}</select></label>
          ${grupo.juego === 'casino' ? `<label>Mesa<select class="sc-select" data-gr-config="tipo" ${soy ? '' : 'disabled'}>${[['blackjack', 'Blackjack'], ['ruleta', 'Ruleta'], ['slots', 'Tragamonedas']].map(([id, n]) => `<option value="${id}" ${grupo.config?.tipo === id ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
          ${['royale', 'carrera', 'memes', 'haxball', 'picada'].includes(grupo.juego) ? `<label>Bots<input class="sc-select" type="number" min="0" max="${grupo.juego === 'picada' ? 11 : grupo.juego === 'haxball' ? 8 : 15}" value="${grupo.config?.bots ?? 0}" data-gr-config="bots" ${soy ? '' : 'disabled'}></label>` : ''}
          ${grupo.juego === 'haxball' ? `<label>Minutos<input class="sc-select" type="number" min="0" max="30" value="${grupo.config?.minutos ?? 3}" data-gr-config="minutos" ${soy ? '' : 'disabled'}></label><label>Goles para ganar<input class="sc-select" type="number" min="0" max="30" value="${grupo.config?.goles ?? 3}" data-gr-config="goles" ${soy ? '' : 'disabled'}></label>` : ''}
          ${soy ? '<button class="sc-btn lima" data-gr-jugar style="padding:12px">Armar sala y entrar todos</button>' : '<span class="sc-vacio">Esperando al líder…</span>'}
        </div></div>` : ''}
      <div class="sc-h">Lobbys de tus amigos</div>
      ${deAmigos.length ? deAmigos.map(fila).join('') : '<p class="sc-vacio">Ningún amigo está en una lobby ahora.</p>'}
      <div class="sc-h">Lobbys abiertas</div>
      ${abiertos.length ? abiertos.map(fila).join('') : '<p class="sc-vacio">No hay lobbys abiertas ahora. Abrí la tuya (en Amigos) y que se sume gente.</p>'}`;
  }

  let filtro = '';
  const filtrar = () => {
    const q = filtro.trim().toLowerCase();
    panel.querySelectorAll('.sc-card[data-buscar]').forEach((c) => (c.hidden = !!q && !c.dataset.buscar.includes(q)));
  };
  function pintar() {
    if (!abierto || !grupo) return;
    const n = pendientes();
    const amigos = listas.amigos || [], enLinea = amigos.filter((a) => a.enLinea).length;
    // si estabas escribiendo en el buscador, se mantiene el foco al redibujar
const foco = document.activeElement?.matches?.('[data-buscar-amigo]') ? document.activeElement.selectionStart : null;
    const focoChat = document.activeElement?.matches?.('[data-chat-texto]') ? document.activeElement.selectionStart : null;
    const msgs = panel.querySelector('.sc-msgs'), alFondo = !msgs || msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 40, scrollMsgs = msgs?.scrollTop || 0;
    const scroll = panel.querySelector('.sc-cuerpo')?.scrollTop || 0;
    const sinLeer = social.amigos.filter((a) => a.sinLeer).length;
    const titulos = { casillero: ['Casillero', 'Cambiá tu personaje y tus gestos al toque'], chats: ['Chats', chatCon ? (chatCon === 'general' ? 'Chat general del club' : 'Con ' + esc(social.amigos.find((a) => a.usuario === chatCon)?.nombre || chatCon)) : 'Tus conversaciones'], perfil: ['Perfil', usuario ? '@' + esc(usuario.usuario) : ''], ajustes: ['Ajustes', usuario ? '@' + esc(usuario.usuario) : 'Jugando sin cuenta'], amigos: ['Amigos', usuario ? `<b>${enLinea}</b> en línea · ${amigos.length} en total` : 'Tu lobby'], notis: ['Notificaciones', n ? `<b>${n}</b> sin ver` : 'Estás al día'], lobbys: ['Lobbys', 'Sumate a una o armá la próxima partida'] };
    const [titulo, sub] = titulos[pestana] || titulos.amigos;
    const boton = (id, icono, texto, badge) => `<button role="tab" aria-selected="${pestana === id}" data-pestana="${id}" class="${pestana === id ? 'on' : ''}">${icono}${texto}${badge || ''}</button>`;
    panel.innerHTML = `
      <nav class="sc-rail" role="tablist" aria-label="Secciones">
        ${boton('amigos', IC.gente, 'Amigos', usuario && enLinea ? `<i class="verde">${enLinea}</i>` : '')}
        ${boton('notis', IC.campana, 'Avisos', n ? `<i>${n > 9 ? '9+' : n}</i>` : '')}
        ${boton('lobbys', IC.lobbys, 'Lobbys')}
        <hr>
        ${evento && evento.evento.activo ? `<button class="ir" data-ir-evento title="${esc(evento.evento.nombre)}">${IC.evento}Evento${eventoNuevo() ? '<i>1</i>' : ''}</button>` : ''}
        ${boton('casillero', IC.casillero, 'Casillero')}
        ${usuario ? `${boton('chats', IC.chat, 'Chats', sinLeer ? `<i>${sinLeer > 9 ? '9+' : sinLeer}</i>` : '')}${boton('perfil', IC.perfil, 'Perfil')}` : ''}
        <div class="abajo"></div>
        ${boton('ajustes', IC.ajustes, 'Ajustes')}
        ${usuario ? `<button class="ir rojo" data-salir-cuenta title="Cerrar sesión">${IC.salir}Salir</button>` : `<button class="ir" data-ir="/entrar?volver=${encodeURIComponent(location.pathname)}">${IC.perfil}Entrar</button>`}
      </nav>
      <div class="sc-main">
        <div class="sc-cabeza"><div><h2>${titulo}</h2><small>${sub}</small></div><button class="sc-x" data-cerrar aria-label="Cerrar (Esc)"><kbd>Esc</kbd><span>Cerrar</span></button></div>
        <div class="sc-cuerpo ${pestana === 'chats' ? 'lleno' : ''}">${pestana === 'casillero' ? vistaCasillero() : pestana === 'chats' ? vistaChats() : pestana === 'perfil' ? vistaPerfil() : pestana === 'ajustes' ? vistaAjustes() : pestana === 'notis' ? vistaNotis() : pestana === 'lobbys' ? vistaLobbys() : vistaAmigos()}</div>
      </div>`;
    panel.querySelector('.sc-cuerpo').scrollTop = scroll;
    filtrar();
    const caja = panel.querySelector('.sc-msgs');
    if (caja) caja.scrollTop = alFondo ? caja.scrollHeight : scrollMsgs;
    const txt = panel.querySelector('[data-chat-texto]');
    if (txt) {
      import('/comun/crece.js').then((m) => m.crecer(txt, { max: 140 }));
      txt.oninput = () => (borrador = txt.value);
      if (focoChat != null) { txt.focus(); txt.setSelectionRange(focoChat, focoChat); }
    }
    panel.querySelector('[data-chat-form]')?.addEventListener('submit', (e) => { e.preventDefault(); mandarChat(); });
    panel.querySelectorAll('[data-conv]').forEach((b) => (b.onclick = () => abrirChat(b.dataset.conv)));
    panel.querySelector('[data-chat-volver]')?.addEventListener('click', () => { chatCon = null; pintar(); });
    panel.querySelectorAll('[data-cas-skin]').forEach((b) => (b.onclick = () => { const ver = !!casPrevia; casPrevia = null; if (ver && cas.look.npc === b.dataset.casSkin) return pintar(); cambiarLook({ npc: b.dataset.casSkin }); }));
    panel.querySelector('[data-cas-estilo]')?.addEventListener('change', (e) => cambiarLook({ estiloNpc: e.target.value }));
    panel.querySelectorAll('[data-cas-previa]').forEach((b) => (b.onclick = () => { casPrevia = b.dataset.casPrevia; pintar(); panel.querySelector('.sc-cas-top')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }));
    panel.querySelector('[data-cas-dejar]')?.addEventListener('click', () => { casPrevia = null; pintar(); });
    panel.querySelectorAll('[data-cas-lugar]').forEach((b) => (b.onclick = () => { casLugar = casLugar === +b.dataset.casLugar ? null : +b.dataset.casLugar; pintar(); }));
    panel.querySelectorAll('[data-cas-gesto]').forEach((b) => (b.onclick = () => {
      const gestos = [...cas.look.gestos], id = b.dataset.casGesto, otro = gestos.indexOf(id);
      if (otro >= 0 && otro !== casLugar) gestos[otro] = gestos[casLugar]; // si ya estaba en otro lugar, se intercambian
      gestos[casLugar] = id;
      cambiarLook({ gestos });
    }));
    const buscador = panel.querySelector('[data-buscar-amigo]');
    if (buscador) {
      buscador.oninput = () => { filtro = buscador.value; filtrar(); };
      if (foco != null) { buscador.focus(); buscador.setSelectionRange(foco, foco); }
    }
    panel.querySelectorAll('[data-hueco]').forEach((b) => (b.onclick = () => {
      if (!usuario || !(listas.amigos || []).length) return panel.querySelector('[data-link]')?.click();
      (buscador || panel.querySelector('[data-amigos-on]'))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      buscador?.focus({ preventScroll: true });
    }));
    panel.querySelector('[data-cerrar]').onclick = () => mostrar(false);
    panel.querySelectorAll('[data-ir]').forEach((b) => (b.onclick = () => { const u = b.dataset.ir; mostrar(false); if (location.pathname + location.hash === u) return; if (u.startsWith('/perfil#') && location.pathname === '/perfil') location.hash = u.split('#')[1]; else location.href = u; }));
    panel.querySelectorAll('[data-ir-evento], [data-evento-ver]').forEach((b) => (b.onclick = verEvento));
    panel.querySelectorAll('[data-salir-cuenta]').forEach((b) => (b.onclick = () => salirCuenta(b)));
    panel.querySelectorAll('[data-llave]').forEach((b) => (b.onclick = () => {
      const on = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', on);
      const k = b.dataset.llave;
      guardarPref(k === 'audio' ? 'cadalado.audio' : k === 'avisos' ? 'cadalado.avisos' : 'cadalado.novedades.auto', k === 'audio' ? (on ? 'activo' : 'silencio') : on ? 'si' : 'no');
      if (k === 'audio' && on) sonarAviso();
    }));
    // mirar las notificaciones las da por vistas (se siguen viendo resaltadas hasta la próxima vez)
    if (abierto && pestana === 'notis' && notisMuro[0]?.ts > muroVisto()) setTimeout(() => { marcarMuroVisto(); pintarBarra(); }, 1500);
    panel.querySelectorAll('[data-pestana]').forEach((b) => (b.onclick = () => { if (b.dataset.pestana === 'casillero') cargarCasillero(); if (b.dataset.pestana === 'perfil') cargarPerfil(); if (b.dataset.pestana === 'chats' && chatCon) abrirChat(chatCon); if (pestana !== b.dataset.pestana) { pestana = b.dataset.pestana; panel.querySelector('.sc-cuerpo').scrollTop = 0; } pintar(); panel.querySelector('.sc-cuerpo').scrollTop = 0; }));
    panel.querySelector('[data-agregar]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = e.currentTarget.usuario.value.trim().replace(/^@/, '');
      if (v && (await amistad('pedir', v))) e.currentTarget.usuario.value = '';
    });
    panel.querySelectorAll('[data-amigo]').forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); b.disabled = true; if (!(await amistad(b.dataset.amigo, b.dataset.u))) b.disabled = false; }));
    panel.querySelector('[data-abierto]')?.addEventListener('change', (e) => accion({ accion: 'abierto', valor: e.target.checked }));
    panel.querySelector('[data-gr-juego]')?.addEventListener('change', (e) => accion({ accion: 'juego', juego: e.target.value }));
    panel.querySelectorAll('[data-gr-config]').forEach((el) => el.addEventListener('change', () => accion({ accion: 'config', [el.dataset.grConfig]: el.type === 'number' ? Number(el.value) : el.value })));
    panel.querySelector('[data-gr-jugar]')?.addEventListener('click', () => jugar(grupo.juego, JUEGOS.find((j) => j.id === grupo.juego)?.url || '/'));
    const lk = panel.querySelector('[data-link]');
    if (lk) lk.onclick = () => { navigator.clipboard?.writeText(lk.dataset.url); toast('Invitación copiada: el que abra ese link entra a tu lobby.'); };
    panel.querySelector('[data-salir]')?.addEventListener('click', () => accion({ accion: 'salir' }));
    panel.querySelectorAll('[data-unirse]').forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); if (await accion({ accion: 'unirse', id: b.dataset.unirse })) { toast('¡Entraste a la lobby!'); cargarListas(); } }));
    panel.querySelectorAll('[data-invitar]').forEach((b) => (b.onclick = async (e) => { e.stopPropagation(); if (await invitar(b.dataset.invitar)) { b.textContent = 'Enviado'; b.classList.add('enviado'); b.disabled = true; } }));
    panel.querySelectorAll('[data-muro-ver]').forEach((b) => (b.onclick = () => { marcarMuroVisto(); pintarBarra(); irAlPost(b.dataset.muroVer); }));
    panel.querySelectorAll('[data-inv-si]').forEach((b) => (b.onclick = () => { const inv = invitaciones.find((i) => String(i.ts) === b.dataset.invSi); if (inv) unirse(inv); }));
    panel.querySelectorAll('[data-inv-no]').forEach((b) => (b.onclick = () => { const inv = invitaciones.find((i) => String(i.ts) === b.dataset.invNo); if (inv) descartarInvitacion(inv); }));
  }

  // ---------- evento (misiones), preferencias y cerrar sesión
  let evento = null, eventoTs = 0;
  async function cargarEvento() {
    if (Date.now() - eventoTs < 60_000) return;
    eventoTs = Date.now();
    try { evento = await api('/api/club/misiones'); pintarBarra(); if (abierto) pintar(); } catch {}
  }
  async function verEvento() {
    if (evento) guardarPref('cadalado.evento.visto', evento.evento.id);
    mostrar(false);
    pintarBarra();
    try { (await import('./novedades.js')).abrirMisiones(); } catch { location.href = '/'; }
  }
  let salirArmado = 0;
  async function salirCuenta(b) {
    // dos toques para no salir sin querer
    if (Date.now() - salirArmado > 3000) {
      salirArmado = Date.now();
      panel.querySelectorAll('[data-salir-cuenta]').forEach((x) => { x.classList.add('seguro'); if (!x.classList.contains('ir')) x.textContent = 'Tocá de nuevo para cerrar sesión'; });
      setTimeout(() => { if (Date.now() - salirArmado >= 3000) pintar(); }, 3100);
      return;
    }
    b.disabled = true;
    await api('/api/club/salir', {}).catch(() => {});
    location.href = '/';
  }

  // JUGAR: el líder arma la sala (si el juego lo permite) y se van todos
  async function jugar(juego, urlBase) {
    if (!grupo || grupo.miembros.length < 2) return estado.irA(urlBase);
    if (!grupo.soyLider) return toast('Arranca el líder de la lobby.', true);
    if (grupo.juego !== juego && !(await accion({ accion: 'juego', juego }))) return;
    let url = urlBase;
    const s = SALAS[juego]?.(grupo.config || {});
    if (s) {
      try {
        const creada = await api(s.api, { pid: pid(), nombre: yo().nombre, name: yo().nombre, ...(s.directo ? s.opciones : { opciones: s.opciones }) });
        const code = creada.code || creada.id;
        if (!code) throw new Error('No se pudo confirmar la creación de la sala.');
        url = s.url + code;
      } catch (e) { return toast(e.message, true); }
    }
    const listo = await accion({ accion: 'jugar', url });
    if (listo) { sessionStorage.setItem('cadalado.grupo.ir', String(listo.ir.ts)); estado.irA(aIndice(url)); }
  }

  // entrar con un link de invitación (?lobby=CODIGO)
  const porLink = new URLSearchParams(location.search).get('lobby');
  (async () => {
    if (porLink) {
      history.replaceState(null, '', location.pathname + location.hash);
      if (await accion({ accion: 'unirse', id: porLink })) toast('¡Entraste a la lobby!');
    } else await refrescar();
    avisar();
    cargarListas();
    cargarSocial();
    cargarEvento();
  })();
  // Cada consulta cuesta: con amigos en la lobby, cada 3 s; solo, cada 6 s.
  // En vivo (Cloudflare) el club avisa cuando la lobby cambia: alcanza con un "sigo acá" cada 15 s.
  let proxima = 0;
  setInterval(() => {
    if (document.hidden || Date.now() < proxima) return;
    proxima = Date.now() + (clubEnVivo() ? 15000 : (grupo?.miembros?.length || 1) > 1 || abierto ? 3000 : 6000);
    refrescar();
  }, 250);
  alCambiarLobby(() => { if (!document.hidden) refrescar(); });
  setInterval(() => { if (!document.hidden) cargarListas(); }, abierto ? 8000 : 25000);
  setInterval(() => { if (!document.hidden) cargarSocial(); }, 12000);
  addEventListener('focus', () => { cargarSocial(); cargarListas(); });
  // el botón de la barra
  document.addEventListener('click', (e) => { if (e.target.closest('[data-social-abrir]')) mostrar(true, pendientes() ? 'notis' : null); });

  const apiPublica = {
    mostrar, jugar, menuPersona,
    get grupo() { return grupo; },
    get social() { return social; },
    amistad, invitar,
    gesto: (id) => grupo?.miembros.length > 1 && accion({ accion: 'gesto', gesto: id }),
    elegirJuego: (id) => grupo?.soyLider && grupo.miembros.length > 1 && accion({ accion: 'juego', juego: id }),
  };
  estado.api = apiPublica;
  unico = estado;
  window.__social = apiPublica;
  return apiPublica;
}
