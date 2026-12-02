import {montarMuro} from './muro.js';
import {montarBarra} from './barra.js';
import {montarLobby} from './lobby.js';
const $=s=>document.querySelector(s);
// Muro de publicaciones, a la izquierda de la lobby.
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
import('./podio-mini.js').then((m) => m.montarPodioMini()).catch(() => {});
