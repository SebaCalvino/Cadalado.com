import { modeloVisual } from '/comun/estilos-npc.js';
import {Sala,api,pid,nombreGuardado,guardarNombre,cuenta,esc} from '/comun/sala.js';
import {seguirGrupo} from '/comun/seguir-grupo.js';
import './identidad.css';
import './lobby.css';
import {iniciarCarga,fallarCarga} from './carga.js';
// arcade.css es compartida y vive fuera del bundle: se agrega en tiempo de ejecución para que vite no la convierta en import
if(!document.querySelector('link[href="/comun/arcade.css"]')){const l=document.createElement('link');l.rel='stylesheet';l.href='/comun/arcade.css';document.head.prepend(l);}
// Ferchus City 6: la entrada (crear sala, entrar, sala de espera) con el mismo formato que el resto de los juegos
// del club: barra de cadalado arriba, título grande, paneles a la izquierda y el arte de la ciudad atrás.
const NOMBRE='Ferchus City 6',COLOR='#c8f449';
const ui=document.createElement('section');ui.id='cd-lobby';document.body.append(ui);
const status=document.createElement('div');status.id='cd-status';status.setAttribute('role','status');document.body.append(status);
const aviso=t=>{status.textContent=t;};
let sala,estado,cargando=false,usuario=null,firmaLobby='',creando=false;
window.ciudad={get sala(){return sala;},get estado(){return estado;},aviso};
const code=location.pathname.match(/\/sala\/([A-Za-z0-9-]+)/)?.[1]||new URLSearchParams(location.search).get('sala');
const FONDOS=['/img/gta/carga-atardecer.webp','/img/gta/carga-vicky.webp','/img/gta/carga-ferchus.webp','/img/gta/carga-picada.webp'];
const fondo=FONDOS[Math.floor(Math.random()*FONDOS.length)];
const barra=()=>`<header class="cl-barra" style="--juego:${COLOR}"><a class="cl-logo" href="/" title="Volver a cadalado"><img src="/comun/marca.svg" alt=""><span>cadalado</span></a><span class="cl-sep"></span><a class="cl-juego" href="/gta/">${NOMBRE}</a><span class="cl-espacio"></span><span class="cl-cuenta">${usuario?`<a href="/perfil" class="cl-chip">${esc(usuario.nombre)}</a>`:`<a href="/entrar?volver=${encodeURIComponent(location.pathname)}" class="cl-chip">Entrar</a>`}</span></header>`;
const marco=(cuerpo)=>`${barra()}<div class="menu sobre-juego" style="--juego:${COLOR}"><div class="menu-fondo"><img src="${fondo}" alt=""></div>${cuerpo}</div>`;
const hero=(p)=>`<div class="menu-hero"><div><span class="etq">Ciudad abierta · multijugador · hasta 8</span><h1>Ferchus <em>City 6.</em></h1><p>${p}</p></div></div>`;

function abrir(c){if(sala)return;history.replaceState({},'',`/gta/sala/${c}${location.search}`);sala=new Sala('/api/gta',c,{onEstado:pintar,onEvento:ev=>window.ciudad.evento?.(ev),onError:m=>window.ciudad.error?window.ciudad.error(m):aviso(m),onNoExiste:()=>{location.replace('/gta/');},onConexion:ok=>aviso(ok?'Conectado':'Reconectando…'),intervalo:()=>250});seguirGrupo();}
function pintar(e){estado=e;
 if(e.mapa!=='gays-v3'){ui.innerHTML=marco(`${hero('Esta sala usa el mapa anterior. Creá una nueva para jugar la ciudad nueva.')}<section class="panel"><a class="btn btn-lima btn-grande" href="/gta/">Crear otra sala</a></section>`);sala?.cerrar();return;}
 if(!e.jugadores.some(j=>j.id===e.yo)) { ui.innerHTML=marco(`${hero('Esta sala admite hasta 8 jugadores y ya está llena.')}<section class="panel"><a class="btn btn-lima btn-grande" href="/gta/">Buscar otra sala</a></section>`);sala?.cerrar();return; }
 window.ciudad.actualizar?.(e);if(cargando)return;
 if(e.fase==='jugando'){
  cargando=true;ui.remove();iniciarCarga();
  import('./juego/index.js').catch(err=>{fallarCarga();console.error(err);});
  return;
 }
 const mio=e.personajes?.[e.yo]||'ferchus',host=e.yo===e.host;
 const firma=JSON.stringify([e.code,e.host,mio,e.jugadores.map(j=>[j.id,j.nombre,j.online])]);
 if(firma===firmaLobby)return;
 firmaLobby=firma;
 ui.innerHTML=marco(`${hero('Ocho misiones, seis locales atendidos por personajes, armas, autos, policía y minijuegos. Elegí con quién salir y esperá a tus amigos.')}
 <section class="panel"><h2>Sala ${esc(e.code)}</h2>
  <div class="fila-form"><input class="entrada" readonly value="${esc(location.href)}" aria-label="Invitación"><button class="btn" id="cd-copy">Copiar</button></div>
  <span class="etq cd-etq">Jugadores (${e.jugadores.length}/8)</span>
  <div class="salas">${e.jugadores.map(j=>`<div class="sala-fila"><span class="avatar" style="--av:${COLOR}">${esc((j.nombre||'?')[0].toUpperCase())}</span><span class="q"><b>${esc(j.nombre)}</b><small>${j.id===e.host?'Anfitrión':'Invitado'}${!j.online?' · desconectado':''}</small></span></div>`).join('')}</div>
 </section>
 <section class="panel"><h2>Con quién salís</h2>
  <div class="cd-protagonists">${['ferchus','vicky','cuenta'].map(id=>`<button data-personaje="${id}" class="${mio===id?'selected':''}" aria-pressed="${mio===id}">${id!=='cuenta'?`<img src="/img/personajes/${modeloVisual(id)}.webp" alt="">`:'<i class="cd-yo">Yo</i>'}<span>${id==='cuenta'?'Mi personaje':id==='ferchus'?'Ferchus':'Vicky'}<small>${id==='cuenta'?'Tu skin del casillero':'Protagonista'}</small></span></button>`).join('')}</div>
  <a class="cd-link" href="/personaje">Cambiar mi skin en el casillero</a>
  <button class="btn btn-lima btn-grande" id="cd-start" ${host?'':'disabled'}>${host?'Abrir la ciudad':'Esperando al anfitrión'}</button>
  <p class="cd-chico">WASD mover · Shift correr · Espacio saltar · Click pegar o disparar · F autos · E hablar y comprar · Esc menú</p>
  <a class="cd-chico" href="/gta/creditos.html">Créditos del proyecto original</a>
 </section>`);
 ui.querySelectorAll('[data-personaje]').forEach(b=>b.onclick=()=>sala.enviar({t:'personaje',id:b.dataset.personaje}));
 ui.querySelector('#cd-start').onclick=()=>sala.enviar({t:'empezar'});ui.querySelector('#cd-copy').onclick=()=>navigator.clipboard.writeText(location.href).then(()=>aviso('Invitación copiada')).catch(()=>aviso(location.href));
}
async function inicio(){document.querySelector('#boot').style.display='none';usuario=await cuenta().catch(()=>null);if(code)return abrir(code);
 ui.innerHTML=marco(`${hero('Ferchus y Vicky toman la ciudad. Misiones, autos, armas, tiendas y caos multijugador con los personajes del club. Teclado y mouse, recomendado para PC.')}
 <section class="panel"><h2>Armar una sala</h2>
  <form id="cd-crear" style="display:grid;gap:12px">
   ${usuario?'':`<label><span class="etq">Tu nombre</span><input class="entrada" name="nombre" maxlength="20" required value="${esc(nombreGuardado()||'')}" placeholder="¿Cómo te llaman?"></label>`}
   <label class="cd-check"><input type="checkbox" name="publica" checked> Pública (cualquiera puede entrar)</label>
   <button class="btn btn-lima btn-grande">Crear sala</button>
  </form>
 </section>
 <section class="panel"><h2>Entrar a una sala</h2>
  <form class="fila-form" id="cd-join"><input class="entrada" aria-label="Código de sala" placeholder="Código, ej: K7QX2" maxlength="16" autocapitalize="characters" required><button class="btn">Entrar</button></form>
  <h2 style="margin-top:22px">Salas abiertas</h2>
  <div class="salas" id="cd-open"><div class="vacio">Buscando…</div></div>
 </section>`);
 ui.querySelector('#cd-crear').onsubmit=async ev=>{ev.preventDefault();if(creando||sala)return;creando=true;const boton=ev.target.querySelector('button');boton.disabled=true;const f=new FormData(ev.target);const nombre=usuario?.nombre||f.get('nombre')||nombreGuardado()||'Invitado';if(!usuario)guardarNombre?.(nombre);
  try{const d=await api('/api/gta/crear',{pid:pid(),nombre,opciones:{publica:f.get('publica')==='on'}});abrir(d.code);}catch(err){aviso(err.message);}finally{creando=false;if(!sala)boton.disabled=false;}};
 ui.querySelector('#cd-join').onsubmit=ev=>{ev.preventDefault();if(creando||sala)return;const c=ev.target.querySelector('input').value.trim().toUpperCase().replace(/.*\//,'');if(/^[A-Z0-9-]{3,16}$/.test(c))abrir(c);};
 const cargar=async()=>{const el=ui.querySelector('#cd-open');if(!el)return;try{const d=await api('/api/gta/lobby');el.innerHTML=(d.salas||[]).map(s=>`<a class="sala-fila" href="/gta/?sala=${esc(s.code)}"><span class="avatar" style="--av:${COLOR}">${s.jugadores}</span><span class="q"><b>${esc(s.titulo)}</b><small>${s.jugadores}/8 jugadores</small></span><span class="btn btn-chico btn-lima">Entrar</span></a>`).join('')||'<div class="vacio">Todavía no hay salas abiertas. Armá la primera.</div>';}catch{el.innerHTML='<div class="vacio">No se pudieron consultar las salas.</div>';}};
 cargar();const t=setInterval(()=>{if(!ui.isConnected||sala)return clearInterval(t);cargar();},5000);
}
inicio().catch(e=>aviso(e.message));
