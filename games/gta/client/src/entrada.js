import {Sala,api,pid,nombreGuardado,cuenta,esc} from '/comun/sala.js';
import {seguirGrupo} from '/comun/seguir-grupo.js';
import './identidad.css';
import './lobby.css';
import {iniciarCarga} from './carga.js';
const ui=document.createElement('section');ui.id='cd-lobby';document.body.append(ui);
const status=document.createElement('div');status.id='cd-status';status.setAttribute('role','status');document.body.append(status);
const aviso=t=>{status.textContent=t;};
let sala,estado,cargando=false;
window.ciudad={get sala(){return sala;},get estado(){return estado;},aviso};
const code=location.pathname.match(/\/sala\/([A-Za-z0-9-]+)/)?.[1]||new URLSearchParams(location.search).get('sala');
async function abrir(c){history.replaceState({},'',`/gta/sala/${c}${location.search}`);sala=new Sala('/api/gta',c,{onEstado:pintar,onEvento:ev=>window.ciudad.evento?.(ev),onError:m=>window.ciudad.error?window.ciudad.error(m):aviso(m),onNoExiste:()=>{location.replace('/gta/');},onConexion:ok=>aviso(ok?'Conectado':'Reconectando…'),intervalo:()=>250});seguirGrupo();}
function pintar(e){estado=e;
 if(e.mapa!=='gays-v3'){ui.innerHTML='<h1>La ciudad se renovó.</h1><p>Esta sala usa el mapa anterior. Creá una nueva para jugar la ciudad nueva.</p><a href="/gta/">Crear otra sala</a>';sala?.cerrar();return;}
 if(!e.jugadores.some(j=>j.id===e.yo)) { ui.innerHTML='<h1>La ciudad está llena.</h1><p>Esta sala admite hasta 8 jugadores.</p><a href="/gta/">Buscar otra sala</a>';sala?.cerrar();return; }
 window.ciudad.actualizar?.(e);if(cargando)return;
 ui.innerHTML=`<img class="cd-cover" src="/img/gta/portada.webp" alt=""><a class="cd-home" href="/">cadalado / juegos</a><small>CIUDAD ABIERTA · MULTIJUGADOR</small><h1>GTA<br><em>Gays City.</em></h1><p>La ciudad del club: ocho misiones, seis locales atendidos por personajes, armas, autos, policía y minijuegos. Elegí a Ferchus o Vicky y salí con tus amigos.</p><div class="cd-room"><b>Sala ${esc(e.code)}</b><button id="cd-copy">Copiar invitación</button></div><div class="cd-players">${e.jugadores.map(j=>`<span>${esc(j.nombre)}${j.id===e.host?' · anfitrión':''}${!j.online?' · desconectado':''}</span>`).join('')}</div><div class="cd-protagonists">${['ferchus','vicky','cuenta'].map(id=>`<button data-personaje="${id}" class="${(e.personajes?.[e.yo]||'ferchus')===id?'selected':''}" aria-pressed="${(e.personajes?.[e.yo]||'ferchus')===id}">${id!=='cuenta'?`<img src="/img/personajes/${id}.webp" alt="">`:''}<span>${id==='cuenta'?'Mi personaje':id==='ferchus'?'Ferchus':'Vicky'}<small>${id==='cuenta'?'Skin del casillero':'Protagonista'}</small></span></button>`).join('')}</div><p class="cd-controls">WASD mover · Shift correr · Espacio saltar · Click pegar o disparar · F autos · E hablar y comprar · Esc menú</p><button class="cd-primary" id="cd-start" ${e.yo!==e.host?'disabled':''}>${e.yo===e.host?'Abrir la ciudad':'Esperando al anfitrión'}</button><a href="/personaje">Cambiar mi skin en el casillero</a><p class="cd-small">Hasta 8 jugadores. Autos, peatones y policía compartidos. Los personajes se defienden si los atacás.</p><a class="cd-small" href="/gta/creditos.html">Créditos del proyecto original</a>`;
 ui.querySelectorAll('[data-personaje]').forEach(b=>b.onclick=()=>sala.enviar({t:'personaje',id:b.dataset.personaje}));
 ui.querySelector('#cd-start').onclick=()=>sala.enviar({t:'empezar'});ui.querySelector('#cd-copy').onclick=()=>navigator.clipboard.writeText(location.href).then(()=>aviso('Invitación copiada')).catch(()=>aviso(location.href));
 if(e.fase==='jugando'){cargando=true;ui.remove();iniciarCarga();import('./juego/index.js').catch(err=>{aviso('No se pudo cargar la ciudad. Recargá para reintentar.');console.error(err);});}
}
async function inicio(){document.querySelector('#boot').style.display='none';if(code)return abrir(code);
 const u=await cuenta();ui.innerHTML=`<img class="cd-cover" src="/img/gta/portada.webp" alt=""><a class="cd-home" href="/">cadalado / juegos</a><small>CIUDAD ABIERTA · MULTIJUGADOR</small><h1>GTA<br><em>Gays City.</em></h1><p>Ferchus y Vicky toman la ciudad. Misiones, autos, armas, tiendas y caos multijugador con los personajes del club.</p><button class="cd-primary" id="cd-create">Crear sala</button><form id="cd-join"><input aria-label="Código de sala" placeholder="Código de sala" maxlength="16" required><button>Entrar</button></form><div id="cd-open">Buscando salas…</div><p class="cd-small">Teclado y mouse · hasta 8 jugadores · recomendado para PC</p>`;
 ui.querySelector('#cd-create').onclick=async()=>{try{const d=await api('/api/gta/crear',{pid:pid(),nombre:u?.nombre||nombreGuardado()||'Invitado',opciones:{publica:true}});await abrir(d.code);}catch(e){aviso(e.message);}};
 ui.querySelector('#cd-join').onsubmit=e=>{e.preventDefault();const c=e.target.querySelector('input').value.trim().toUpperCase();if(/^[A-Z0-9-]{3,16}$/.test(c))abrir(c);};
 try{const d=await api('/api/gta/lobby');ui.querySelector('#cd-open').innerHTML=(d.salas||[]).map(s=>`<a href="/gta/?sala=${esc(s.code)}">${esc(s.titulo)} · ${s.jugadores}/8</a>`).join('')||'Todavía no hay salas abiertas. Armá la primera.';}catch{ui.querySelector('#cd-open').textContent='No se pudo consultar las salas.';}
}
inicio().catch(e=>aviso(e.message));
