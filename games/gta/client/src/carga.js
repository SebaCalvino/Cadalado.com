const slides=['/img/gta/carga-atardecer.webp','/img/gta/carga-picada.webp','/img/gta/portada.webp'];
let timer,actual=0;
export function iniciarCarga() {
 const boot=document.querySelector('#boot');boot.classList.remove('done');boot.style.display='block';
 boot.innerHTML=`<div class="load-art visible" style="background-image:url('${slides[0]}')"></div><div class="load-art"></div><div class="load-copy"><small>CADALADO PRESENTA</small><h1>GTA<br><em>GAYS CITY</em></h1><p id="boot-msg" role="status">Preparando la ciudad…</p><div id="boot-bar"><div id="boot-fill"></div></div><p class="load-tip">WASD para moverte · F para manejar · T para chatear</p></div>`;
 actual=0;let layer=0;clearInterval(timer);
 timer=setInterval(()=>{const img=new Image();actual=(actual+1)%slides.length;img.onload=()=>{const layers=boot.querySelectorAll('.load-art');if(layers.length!==2)return;layer=1-layer;layers[layer].style.backgroundImage=`url('${img.src}')`;layers[layer].classList.add('visible');layers[1-layer].classList.remove('visible');};img.src=slides[actual];},5500);
}
export function progreso(n,msg){const fill=document.querySelector('#boot-fill');if(fill)fill.style.width=n+'%';const text=document.querySelector('#boot-msg');if(text)text.textContent=msg;}
export function terminarCarga(){clearInterval(timer);progreso(100,'¡La ciudad está lista!');document.querySelector('#boot').classList.add('done');setTimeout(()=>{document.querySelector('#boot').style.display='none';},650);}
