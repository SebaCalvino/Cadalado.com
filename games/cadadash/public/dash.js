import { NPCS } from '/comun/npcs.js';
import { levels, STEP, spawn, tick } from './pista.js';
import { draw } from './dibujo.js';

const el = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const get = (key, fallback) => { try { return localStorage.getItem('cadadash.' + key) ?? fallback; } catch { return fallback; } };
const set = (key,value) => { try { localStorage.setItem('cadadash.' + key,value); } catch {} };
const portraits = new Map();
const trackSelect = el('track'), skinSelect = el('skin');
levels.forEach((level,i) => trackSelect.add(new Option(level.name + ' · ' + level.difficulty, i)));
NPCS.forEach(n => skinSelect.add(new Option(n.nombre,n.id)));
trackSelect.value = get('level','0');
if (trackSelect.selectedIndex < 0) trackSelect.selectedIndex = 0;
skinSelect.value = get('skin','ferchus');
if (skinSelect.selectedIndex < 0) skinSelect.selectedIndex = 0;
let track, face, p = spawn(), screen = 'menu', attempts = 0, held = false, pressed = false;
let elapsed = 0, last = performance.now(), accumulator = 0, beatIndex = -1, deathTime = 0;
let trail = [], trailTimer = 0, audio, muted = get('mute','0') === '1';
const bestKey = () => 'best.' + trackSelect.value;
const best = () => Number(get(bestKey(),'0')) || 0;
function updateSelection() {
  track = levels[trackSelect.selectedIndex]; face = NPCS[skinSelect.selectedIndex];
  if (!portraits.has(face.id)) {
    const img = new Image(); img.src = '/img/personajes/' + face.id + '.webp'; portraits.set(face.id,img);
  }
  set('level',trackSelect.value); set('skin',face.id);
  el('record').textContent = 'Récord en este dispositivo · ' + best() + '%';
}
trackSelect.onchange = skinSelect.onchange = updateSelection;
updateSelection();

function unlockAudio() {
  try { audio ??= new AudioContext(); if(audio.state === 'suspended') audio.resume().catch(()=>{}); } catch {}
}
function tone(freq, length, volume, wave='triangle', end=freq) {
  if (!audio || muted || audio.state !== 'running') return;
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
  osc.type=wave; osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+length);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.007);gain.gain.exponentialRampToValueAtTime(.001,t+length);
  osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+length+.01);
}
function soundLabel() {
  el('sound').textContent = muted ? 'Sonido apagado' : 'Sonido activo';
  el('sound').setAttribute('aria-pressed', String(!muted));
}
soundLabel();
el('sound').onclick=()=>{muted=!muted;set('mute',muted?'1':'0');unlockAudio();soundLabel();};
function panel(mode) {
  screen=mode;held=false;pressed=false;
  el('panel').hidden = mode==='running' || mode==='dead';
  el('choices').hidden = mode!=='menu';el('menu').hidden=mode==='menu';
  el('pause').hidden=mode!=='running';
  const title=el('panel').querySelector('h1');
  if (mode==='menu') title.innerHTML='Cada<span>Dash</span>';
  else title.textContent=mode==='won'?'¡Pista completa!':'En pausa';
  el('message').textContent=mode==='menu'?'Saltá al ritmo. Mantené pulsado para encadenar saltos.':mode==='won'?track.name+' · '+attempts+' intentos':track.name;
  el('play').textContent=mode==='paused'?'Continuar':mode==='won'?'Jugar de nuevo':'Jugar';
  el('record').textContent='Récord en este dispositivo · '+best()+'%';
  if(!el('panel').hidden && mode!=='menu') el('play').focus({preventScroll:true});
}
function start() {
  unlockAudio(); attempts++;p=spawn();elapsed=0;accumulator=0;last=performance.now();beatIndex=-1;trail=[];trailTimer=0;
  panel('running');el('attempt').textContent='Intento '+attempts;
  canvas.tabIndex=-1;canvas.focus({preventScroll:true});
}
function pause() {if(screen==='running') panel('paused');}
function resume() {unlockAudio();panel('running');last=performance.now();accumulator=0;canvas.focus({preventScroll:true});}
el('pause').onclick=pause;
el('play').onclick=()=>screen==='paused'?resume():start();
el('menu').onclick=()=>{p=spawn();elapsed=0;attempts=0;trail=[];panel('menu');};
panel('menu');
function down(){if(screen==='running' && !held){held=true;pressed=true;}}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);down();});
canvas.addEventListener('lostpointercapture',()=>held=false);
addEventListener('pointerup',()=>held=false);
addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!e.repeat){if(screen==='running')pause();else if(screen==='paused')resume();return;}
  if(screen==='running' && ['Space','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();if(!e.repeat)down();}
});
addEventListener('keyup',e=>{if(['Space','ArrowUp','KeyW'].includes(e.code))held=false;});
addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
function progress(){return p.status==='won'?100:Math.min(99,Math.floor(100*p.x/track.length));}
function simulate(){
  tick(p,track,held,pressed);pressed=false;elapsed+=STEP;trailTimer+=STEP;
  if(trailTimer>.032){trail.push({x:p.x,y:p.y});if(trail.length>12)trail.shift();trailTimer=0;}
  const eighth=Math.floor(elapsed/track.beat*2);
  if(eighth!==beatIndex){beatIndex=eighth;const bass=[130.81,155.56,174.61,116.54][Math.floor(eighth/8)%4];
    if(eighth%2===0)tone(100,.11,.085,'sine',38);
    tone(bass*[1,2,1.5,2.5][eighth%4],.10,.032);
  }
  if(p.status!=='running'){
    if(progress()>best())set(bestKey(),progress());
    if(p.status==='dead'){tone(160,.16,.065,'sawtooth',45);panel('dead');deathTime=performance.now();}
    else{tone(523,.3,.07);panel('won');}
  }
}
const observer=new ResizeObserver(()=>{const ratio=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);});
observer.observe(canvas);
function frame(now){
  const dt=Math.min(.1,(now-last)/1000);last=now;
  if(screen==='running'){
    accumulator+=dt;
    while(accumulator>=STEP && screen==='running'){simulate();accumulator-=STEP;}
  }else if(screen==='dead' && now-deathTime>480 && !document.hidden && document.hasFocus())start();
  const percent=progress();el('pct').textContent=percent+'%';el('bar').value=percent;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(width&&height){
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    draw(ctx,width,height,track,p,portraits.get(face.id),face.nombre,screen==='menu',trail,elapsed);
    if(screen==='dead'){ctx.fillStyle='#30142199';ctx.fillRect(0,0,width,height);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 32px system-ui';ctx.fillText(percent+'%',width/2,height/2);ctx.textAlign='left';}
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
