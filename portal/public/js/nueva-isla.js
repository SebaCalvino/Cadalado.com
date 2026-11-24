import {JUEGOS,salasAbiertas,RENDIMIENTO} from './datos.js';
// etiqueta de dónde anda bien (notebook del colegio o PC del labo)
const rend=j=>{const r=RENDIMIENTO[j.rendimiento];return r?`<span class="rend rend-${j.rendimiento}" title="${r.titulo}">${r.texto}</span>`:''};
import {montarMuro} from './muro.js';
import {montarBarra} from './barra.js';
import {montarLobby} from './lobby.js';
const $=s=>document.querySelector(s);
// el casino de Dobro: la tarjeta grande y dorada que ocupa toda la fila
const casinoGrande=j=>`<a class="game casino-oro" href="${j.url}"><div class="oro-luz"></div><div class="oro-chispas">${Array.from({length:14},(_,i)=>`<i style="--i:${i}"></i>`).join('')}</div><div class="game-art"><img src="${j.poster||j.captura}" alt="${j.nombre}" loading="lazy"><span class="tag oro">El juego de la casa</span></div><div class="game-body"><div class="oro-titulo"><small>Abierto toda la noche</small><h3>${j.nombre}</h3>${rend(j)}</div><p>${j.linea}</p><div class="oro-juegos">${j.datos[1][1].split(' · ').map(x=>`<span>${x}</span>`).join('')}</div><div class="game-meta"><span>${j.datos[2][1]}</span><span data-room="${j.id}"></span><span class="game-jugar">Jugar</span></div></div></a>`;
$('#games').innerHTML=[...JUEGOS].sort((a,b)=>(b.id==='casino')-(a.id==='casino')).map(j=>j.id==='casino'?casinoGrande(j):`<a class="game" href="${j.url}"><div class="game-art"><img src="${j.captura}" alt="${j.nombre}" loading="lazy"><span class="tag ${j.id==='royale'?'lime':''}">${j.id==='royale'?'Nueva isla · 3D':j.id==='casino'?'Fichas de mentira':j.id==='carrera'?'Carrera 3D':'Multijugador'}</span></div><div class="game-body"><div class="game-top"><h3>${j.nombre}</h3>${rend(j)}</div><p>${j.linea}</p><div class="game-meta"><span>${j.datos[0][1]}</span><span data-room="${j.id}"></span><span class="game-jugar">Jugar</span></div></div></a>`).join('');
async function cargar(){const todas=await salasAbiertas();for(const j of JUEGOS){try{const d=todas[j.id];if(!d)continue;const n=(d.salas||d.open||[]).length;const el=document.querySelector('[data-room="'+j.id+'"]');el.textContent=n?n+(n===1?' sala abierta':' salas abiertas'):'';el.classList.toggle('room-status',n>0);}catch{}}}
cargar();setInterval(()=>{if(!document.hidden)cargar();},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)cargar();});
// Muro de publicaciones (arriba) y sugerencias (abajo de todo).
montarMuro($('[data-muro]'));
// Clave de las publicaciones ocultas: ↑ ↑ ↓ ↓ ← → ← → C Enter (en la lobby, sin estar escribiendo en un campo).
// Hace un glitch rojo de "hackeado" y cambia las publicaciones por las ocultas (con botón para volver).
{
  const CLAVE=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyC','Enter'];
  let i=0;
  const aside=$('#muro'),titulo=aside?.querySelector('h2');
  const normal=()=>{aside.classList.remove('lb-muro-x');titulo.textContent='Publicaciones';montarMuro($('[data-muro]'));};
  const oculto=()=>{aside.classList.add('lb-muro-x');titulo.textContent='Publicaciones ocultas';montarMuro($('[data-muro]'),{zona:'x',alVolver:()=>glitch(normal,false)});};
  // glitch rojo solo sobre el panel de publicaciones (rápido y sin tapar la pantalla)
  function glitch(despues,entrando=true){
    aside.querySelector('.hk-glitch')?.remove();
    const capa=document.createElement('div');capa.className='hk-glitch';
    capa.innerHTML=`<div class="hk-barras">${Array.from({length:6},(_,k)=>`<i style="--k:${k}"></i>`).join('')}</div><b>${entrando?'acceso concedido':'desconectando'}</b>`;
    aside.append(capa);aside.classList.add('hk-sacude');
    setTimeout(despues,300);
    setTimeout(()=>{capa.remove();aside.classList.remove('hk-sacude');},700);
  }
  addEventListener('keydown',e=>{
    if(e.target.closest?.('input,textarea,select,[contenteditable]'))return;
    const k=e.code;
    if(k===CLAVE[i]){i++;if(i===CLAVE.length){i=0;e.preventDefault();if(aside&&!aside.classList.contains('lb-muro-x'))glitch(oculto);}}
    else i=k===CLAVE[0]?1:0;
  });
}
montarBarra({ fija: false });
montarLobby(document.querySelector('#lobby'));
// Novedades a pantalla completa (se abren solas si hay algo nuevo) y la tarjeta del evento de la paloma
import('./novedades.js').then((m) => m.montarNovedades());
