import {vestir3D} from './skins-ligeras.js';
import * as T from 'three';
import {NPCS,SECRETOS} from '/comun/npcs.js';
import {RETIRADOS} from '/comun/npcs-retirados.js';
import {HISTORICOS} from '../../lib/elenco-historico.js';
import {AUTOS,mover,distanciaRayo,alturaSuelo} from '../../lib/simulacion.js';
import {crearPersona,crearAuto,construirCiudad,animar} from './ciudad-simple.js';
import {progreso,terminarCarga} from './carga.js';
import './ligero.css';
const catalogo=new Map([...NPCS,...SECRETOS,...RETIRADOS,...HISTORICOS].map(n=>[n.id,n]));
const club=window.ciudad,canvas=document.querySelector('#game'),hud=document.querySelector('#hud');
let e=club.estado,seq=Date.now(),busy=false,lastSend=0,pause=false,chat=false,view=localStorage.getItem('gta-vista')||'tercera',quality=T.MathUtils.clamp(Number(localStorage.getItem('gta-resolucion'))||.85,.6,1);
const keys=new Set(),p={x:0,z:16,y:.46,yaw:Math.PI,hp:100,vy:0},cars=AUTOS.map(v=>({...v})),peers=new Map(),npcs=new Map();
let yaw=Math.PI,pitch=.22,driving=null,fire=false,right=false,weapon='puños',lastShot=0,punchUntil=0,carBusy=false,alive=true,ready=false;
const scene=new T.Scene();scene.background=new T.Color('#9dcfea');scene.fog=new T.Fog('#9dcfea',65,180);
const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.15,185);
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false});renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;
scene.add(new T.HemisphereLight('#e5f8ff','#8b7187',2.3));const sun=new T.DirectionalLight('#fff0dc',2);sun.position.set(-30,70,40);scene.add(sun);
function resize(){renderer.setSize(Math.round(innerWidth*quality),Math.round(innerHeight*quality),false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
progreso(35,'Construyendo calles y plazas…');
const art=construirCiudad(scene);
const colors=['#c8f449','#ed62a6','#51cbd2','#ffc76e','#ad8aec','#e8eae6'];
cars.forEach((c,i)=>{c.mesh=crearAuto(colors[i%colors.length]);scene.add(c.mesh);c.mesh.position.set(c.x,0,c.z);c.mesh.rotation.y=c.yaw;});
function identidad(id) {const choice=e.personajes?.[id]||'ferchus',j=e.jugadores.find(j=>j.id===id);return choice==='cuenta'?(catalogo.get(j?.look?.npc)||{id:'cuenta-'+id,nombre:j?.nombre,look:j?.look||{}}):catalogo.get(choice);}
let me=crearPersona(identidad(e.yo)),myChoice=e.personajes?.[e.yo]||'ferchus';scene.add(me);const miModelo=vestir3D(me,identidad(e.yo));
const saved=e.poses[e.yo];if(saved) {p.x=saved.x;p.z=saved.z;p.y=saved.y;}
if(saved?.car!=null)club.sala.enviar({t:'soltar'});
hud.innerHTML=`<header class="gc-top"><a href="/">cadalado</a><b>GTA <span>GAYS CITY</span></b><span id="gc-room"></span><button id="gc-menu">Esc · Menú</button></header><div class="gc-map"><canvas id="gc-map" width="150" height="150" aria-label="Mapa de la ciudad: verde jugadores, rosa peatones, celeste autos"></canvas><small>VERDE VOS · ROSA NPC · CELESTE AUTO</small></div><div class="gc-reticle">+</div><div class="gc-bottom"><div class="gc-vitals"><b id="gc-life">100</b><span>VIDA</span><meter id="gc-meter" max="100" value="100"></meter><strong id="gc-weapon">PUÑOS</strong></div><div id="gc-hint">WASD mover · Shift correr · Espacio saltar · F auto · 1/2/3 armas · V cámara</div></div><div id="gc-target"></div><div id="gc-notice" role="status"></div><div class="gc-chat"><div id="gc-messages" aria-live="polite"></div><form id="gc-chat-form" hidden><input maxlength="280" aria-label="Mensaje al grupo" placeholder="Escribí al grupo… Enter para enviar"></form><small id="gc-chat-help">T · Chat del grupo</small></div><section id="gc-pause" hidden><div class="gc-panel"><small>CADALADO / TU PARTIDA</small><h2>La ciudad te espera.</h2><p>El mundo sigue activo mientras abrís este menú.</p><button id="gc-resume">Volver a jugar</button><label>Personaje<select id="gc-personaje"><option value="ferchus">Ferchus</option><option value="vicky">Vicky</option><option value="cuenta">Mi skin del club</option></select></label><label>Cámara<select id="gc-view"><option value="tercera">Tercera persona</option><option value="primera">Primera persona</option></select></label><label>Resolución<select id="gc-quality"><option value="0.6">Máximo rendimiento</option><option value="0.85">Equilibrada</option><option value="1">Nítida</option></select></label><details><summary>Controles</summary><p>WASD: moverte / manejar<br>Shift: correr · Espacio: saltar / frenar<br>F: subir o bajar · V: cambiar cámara<br>Click: pegar o disparar · 1/2/3: arma<br>Arrastrá con click derecho para mirar<br>T: chat · Escape: menú</p></details><a href="/gta/">Cambiar de sala</a><a href="/">Volver al lobby</a></div></section><section id="gc-death" hidden><h2>TE BAJARON</h2><p>La ciudad siempre da revancha.</p><button id="gc-respawn">Volver a la plaza</button></section>`;
const $=s=>document.querySelector(s),say=t=>{const n=$('#gc-notice');n.textContent=t;clearTimeout(say.timer);say.timer=setTimeout(()=>n.textContent='',2200);};
$('#gc-room').textContent='SALA '+e.code;
function setPause(v){pause=v;$('#gc-pause').hidden=!v;keys.clear();fire=false;right=false;if(v && document.pointerLockElement)document.exitPointerLock();}
$('#gc-menu').onclick=()=>setPause(true);$('#gc-resume').onclick=()=>setPause(false);
$('#gc-personaje').value=e.personajes?.[e.yo]||'ferchus';$('#gc-personaje').onchange=ev=>club.sala.enviar({t:'personaje',id:ev.target.value});
$('#gc-view').value=view;$('#gc-view').onchange=ev=>{view=ev.target.value;localStorage.setItem('gta-vista',view);};
$('#gc-quality').value=String(quality);$('#gc-quality').onchange=ev=>{quality=Number(ev.target.value);localStorage.setItem('gta-resolucion',quality);resize();};
function setChat(v){chat=v;$('#gc-chat-form').hidden=!v;$('#gc-chat-help').hidden=v;keys.clear();fire=false;if(v){if(document.pointerLockElement)document.exitPointerLock();$('#gc-chat-form input').focus();}else $('#gc-chat-form input').blur();}
$('#gc-chat-form').onsubmit=ev=>{ev.preventDefault();const input=$('#gc-chat-form input');if(input.value.trim())club.sala.enviar({t:'chat',texto:input.value});input.value='';setChat(false);};
club.evento=ev=>{if(ev.k!=='chat')return;const row=document.createElement('p'),name=document.createElement('b');name.textContent=ev.nombre+': ';row.append(name,document.createTextNode(ev.texto));$('#gc-messages').append(row);while($('#gc-messages').children.length>5)$('#gc-messages').firstChild.remove();setTimeout(()=>row.remove(),14000);};
function respawn(){if(alive)return;club.sala.enviar({t:'reaparecer'}).then(()=>{if((club.estado.salud?.[e.yo]??100)<=0)return;p.x=0;p.z=16;p.y=0;p.vy=0;keys.clear();send(true);});}
$('#gc-respawn').onclick=respawn;
addEventListener('keydown',ev=>{
 if(chat){if(ev.code==='Escape'){ev.preventDefault();setChat(false);}return;}
 if(ev.code==='KeyT'&&!pause){ev.preventDefault();setChat(true);return;}
 if(ev.code==='Escape'){ev.preventDefault();setPause(!pause);return;}
 if(pause||!alive)return;
 if(['Space','Tab','ArrowUp','ArrowDown'].includes(ev.code))ev.preventDefault();
 keys.add(ev.code);if(ev.repeat)return;
 if(ev.code==='KeyF')toggleCar();
 if(ev.code==='KeyV'){view=view==='tercera'?'primera':'tercera';$('#gc-view').value=view;localStorage.setItem('gta-vista',view);}
 if(/^Digit[123]$/.test(ev.code)){weapon=['puños','pistola','rifle'][Number(ev.code.at(-1))-1];$('#gc-weapon').textContent=weapon.toUpperCase();}
 if(ev.code==='Space'&&p.y<=alturaSuelo(p.x,p.z)+.01&&driving===null)p.vy=6;
});
addEventListener('keyup',ev=>keys.delete(ev.code));addEventListener('blur',()=>{keys.clear();fire=false;right=false;});
canvas.addEventListener('contextmenu',ev=>ev.preventDefault());
canvas.addEventListener('mousedown',ev=>{if(pause||chat||!alive)return;if(ev.button===2)right=true;if(ev.button===0)fire=true;});
addEventListener('mouseup',ev=>{if(ev.button===2)right=false;if(ev.button===0)fire=false;});
addEventListener('mousemove',ev=>{if(pause||chat||(!right&&document.pointerLockElement!==canvas))return;yaw-=ev.movementX*.004;pitch=T.MathUtils.clamp(pitch+ev.movementY*.003,-.3,1.1);});
let currentTarget=null;
async function toggleCar(){
 if(carBusy)return;carBusy=true;
 try{if(driving!==null){await club.sala.enviar({t:'soltar'});mover(p,2,0,.5);}
 else {const c=cars.filter(c=>!c.owner).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];if(!c||Math.hypot(c.x-p.x,c.z-p.z)>5)return say('Acercate a un auto y apretá F.');await send();await club.sala.enviar({t:'tomar',id:c.id});}}
 finally{carBusy=false;}
}
function disposeAvatar(g){g.userData.disposed=true;g.userData.mixer?.stopAllAction();g.traverse(o=>{if(o.userData.propio){o.geometry.dispose();o.material.dispose();}});scene.remove(g);}
function actualizar(state){
 e=state;p.hp=e.salud?.[e.yo]??100;alive=p.hp>0;$('#gc-death').hidden=alive;$('#gc-life').textContent=p.hp;$('#gc-meter').value=p.hp;
 $('#gc-personaje').value=e.personajes?.[e.yo]||'ferchus';const choice=e.personajes?.[e.yo]||'ferchus';if(choice!==myChoice){disposeAvatar(me);me=crearPersona(identidad(e.yo));scene.add(me);vestir3D(me,identidad(e.yo));myChoice=choice;}
 driving=null;
 for(const c of cars){const v=e.vehiculos[c.id];if(v){c.owner=v.owner;if(c.owner===e.yo)driving=c.id;else Object.assign(c,v);}}
 for(const n of e.peatones||[]){let entry=npcs.get(n.id);if(!entry||entry.skin!==n.skin){if(entry)disposeAvatar(entry.mesh);entry={...n,mesh:crearPersona(catalogo.get(n.skin)||NPCS[0])};scene.add(entry.mesh);entry.mesh.position.set(n.x,0,n.z);npcs.set(n.id,entry);}if(entry.hp>0&&n.hp===0&&currentTarget===n.id)say('BAJASTE A '+(catalogo.get(n.skin)?.nombre||'un peatón'));Object.assign(entry,n);}
 const online=new Set();
 for(const j of e.jugadores){if(j.id===e.yo||!j.online)continue;online.add(j.id);const pose=e.poses[j.id];if(!pose)continue;const choice=e.personajes?.[j.id]||'ferchus';let entry=peers.get(j.id);if(!entry||entry.choice!==choice){if(entry)disposeAvatar(entry.mesh);entry={mesh:crearPersona(identidad(j.id)),choice};scene.add(entry.mesh);entry.mesh.position.set(pose.x,pose.y,pose.z);peers.set(j.id,entry);}entry.pose=pose;entry.hp=e.salud?.[j.id]??100;}
 for(const [id,entry]of peers)if(!online.has(id)){disposeAvatar(entry.mesh);peers.delete(id);}
}
club.actualizar=actualizar;actualizar(e);
async function send(reaparecio=false){
 if(busy||!ready)return;busy=true;lastSend=performance.now();
 try{const car=driving===null?null:cars[driving];await club.sala.enviar({t:'mover',seq:++seq,p:{x:p.x,y:p.y,z:p.z,yaw:p.yaw,anim:!alive?'muerto':p.y>alturaSuelo(p.x,p.z)+.1?'salto':keys.size?'corre':'quieto',reaparecio},auto:car?{x:car.x,y:0,z:car.z,yaw:car.yaw,speed:car.speed}:undefined});}
 finally{busy=false;}
}
const tracer=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:'#ffeab4'}));scene.add(tracer);tracer.visible=false;let tracerUntil=0;
function aim(){
 let best=null,bestD=weapon==='puños'?2.8:65;const dx=Math.sin(yaw),dz=Math.cos(yaw),wall=distanciaRayo(p.x,p.z,dx,dz,bestD);
 for(const n of npcs.values()){if(n.hp<=0)continue;const x=n.mesh.position.x-p.x,z=n.mesh.position.z-p.z,d=Math.hypot(x,z),dot=(x*dx+z*dz)/(d||1),cross=Math.abs(x*dz-z*dx);if(d<bestD&&d<=wall+.6&&dot>(weapon==='puños'?.4:.95)&&(weapon==='puños'||cross<.85)){best=n;bestD=d;}}
 return best;
}
function attack(now){
 const interval=weapon==='rifle'?180:weapon==='pistola'?380:450;if(now-lastShot<interval||driving!==null)return;
 lastShot=now;punchUntil=now+180;p.yaw=yaw;const target=aim();currentTarget=target?.id??null;
 if(target){club.sala.enviar({t:'atacar',id:target.id,arma:weapon});}
 if(weapon!=='puños') {const len=target?Math.hypot(target.x-p.x,target.z-p.z):distanciaRayo(p.x,p.z,Math.sin(yaw),Math.cos(yaw),65);tracer.geometry.attributes.position.setXYZ(0,p.x,1.35,p.z);tracer.geometry.attributes.position.setXYZ(1,p.x+Math.sin(yaw)*len,1.35,p.z+Math.cos(yaw)*len);tracer.geometry.attributes.position.needsUpdate=true;tracer.geometry.computeBoundingSphere();tracerUntil=now+70;}
}
progreso(80,'Preparando personajes y carteles del club…');await Promise.all([art,miModelo]);
if(!e.autosListos&&e.yo===e.host)await club.sala.enviar({t:'autos',autos:AUTOS});
ready=true;await send();terminarCarga();
const mini=$('#gc-map').getContext('2d');let lastMap=0;
function pintarMapa(){mini.fillStyle='#222b29';mini.fillRect(0,0,150,150);mini.strokeStyle='#50575c';mini.lineWidth=5;for(const v of [-120,-40,40,120]){const c=75+v*.45;mini.beginPath();mini.moveTo(c,7);mini.lineTo(c,143);mini.moveTo(7,c);mini.lineTo(143,c);mini.stroke();}const dot=(x,z,color,r)=>{mini.fillStyle=color;mini.beginPath();mini.arc(75+x*.45,75+z*.45,r,0,Math.PI*2);mini.fill();};cars.forEach(c=>dot(c.x,c.z,'#58d0d9',1.7));npcs.forEach(n=>{if(n.hp>0)dot(n.x,n.z,'#f26caa',2);});peers.forEach(n=>dot(n.pose.x,n.pose.z,'#fff',2.5));dot(p.x,p.z,'#c8f449',3.8);}
let previous=performance.now(),frames=0,fpsStart=previous,fps=60,slow=0;
const targetVec=new T.Vector3(),camPos=new T.Vector3();
window.__gta={get stats(){return {fps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,resolution:quality,npcs:npcs.size,players:peers.size+1,cars:cars.length};}};
function frame(now){
 requestAnimationFrame(frame);const dt=Math.min(.15,(now-previous)/1000);previous=now;const time=now/1000;
 if(!pause&&!chat&&alive){
  if(driving!==null){const c=cars[driving],acc=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),turn=(keys.has('KeyA')?1:0)-(keys.has('KeyD')?1:0);
   c.speed=T.MathUtils.clamp(c.speed+acc*16*dt,-10,27);if(!acc)c.speed*=Math.exp(-1.5*dt);if(keys.has('Space'))c.speed*=Math.exp(-8*dt);c.yaw+=turn*dt*1.9*Math.min(1,Math.abs(c.speed)/5)*Math.sign(c.speed);
   const oldX=c.x,oldZ=c.z;mover(c,Math.sin(c.yaw)*c.speed*dt,Math.cos(c.yaw)*c.speed*dt,1.1);if(Math.hypot(c.x-oldX,c.z-oldZ)<Math.abs(c.speed)*dt*.3)c.speed*=.4;
   p.x=c.x;p.z=c.z;p.y=.3;p.yaw=c.yaw;if(!right)yaw=T.MathUtils.damp(yaw,c.yaw,2,dt);
  }else{
   const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),norm=Math.hypot(forward,side)||1,speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?8:4.5;
   const dx=(Math.sin(yaw)*forward-Math.cos(yaw)*side)/norm,dz=(Math.cos(yaw)*forward+Math.sin(yaw)*side)/norm;
   mover(p,dx*speed*dt,dz*speed*dt);if(forward||side)p.yaw=Math.atan2(dx,dz);
   p.vy-=16*dt;const floor=alturaSuelo(p.x,p.z);p.y=Math.max(floor,p.y+p.vy*dt);if(p.y===floor)p.vy=0;
  }
  if(fire)attack(now);
 }
 if(driving!==null&&(pause||chat||!alive))cars[driving].speed=0;
 me.position.set(p.x,p.y,p.z);me.rotation.y=p.yaw;me.visible=view!=='primera';animar(me,time,driving===null&&keys.size>0&&alive&&!pause&&!chat,!alive,now<punchUntil);
 for(const c of cars){c.mesh.position.lerp(targetVec.set(c.x,0,c.z),1-Math.exp(-12*dt));c.mesh.rotation.y=c.yaw;}
 for(const n of npcs.values()){n.mesh.position.lerp(targetVec.set(n.x,alturaSuelo(n.x,n.z),n.z),1-Math.exp(-9*dt));n.mesh.rotation.y=n.yaw;const near=Math.hypot(n.x-p.x,n.z-p.z);n.mesh.visible=near<85;if(near<45)vestir3D(n.mesh,n.mesh.userData.personaje);if(n.mesh.visible)animar(n.mesh,time,n.andando&&n.hp>0,n.hp<=0,n.golpe&&n.agresivo);}
 for(const n of peers.values()){const v=n.pose;n.mesh.position.lerp(targetVec.set(v.x,v.y,v.z),1-Math.exp(-12*dt));n.mesh.rotation.y=v.yaw;vestir3D(n.mesh,n.mesh.userData.personaje);animar(n.mesh,time,v.anim==='corre'||v.anim==='camina',n.hp<=0);}
 targetVec.set(p.x,p.y+1.65,p.z);
 if(view==='primera'){camera.position.copy(targetVec);camera.lookAt(p.x+Math.sin(yaw)*10,p.y+1.65-Math.sin(pitch)*10,p.z+Math.cos(yaw)*10);}
 else {const distance=driving!==null?8:5.5,limit=distanciaRayo(p.x,p.z,-Math.sin(yaw),-Math.cos(yaw),distance),d=Math.max(.5,Math.min(distance,limit-.45));camPos.set(p.x-Math.sin(yaw)*d*Math.cos(pitch),p.y+1.9+Math.sin(pitch)*d,p.z-Math.cos(yaw)*d*Math.cos(pitch));camera.position.copy(camPos);camera.lookAt(targetVec);}
 tracer.visible=now<tracerUntil;
 const near=aim();$('#gc-target').textContent=near?(catalogo.get(near.skin)?.nombre||'Peatón')+' · '+near.hp+' HP'+(near.agresivo?' · ¡Se defiende!':''):'';
 if(now-lastSend>150)send();
 if(now-lastMap>250){pintarMapa();lastMap=now;}
 renderer.render(scene,camera);
 frames++;if(now-fpsStart>2000){fps=Math.round(frames*1000/(now-fpsStart));frames=0;fpsStart=now;if(fps<28&&!document.hidden)slow++;else slow=0;if(slow>=2&&quality>.6){quality=Math.max(.6,quality-.1);resize();slow=0;}}
}
requestAnimationFrame(frame);
