import { NPCS } from '/comun/npcs.js';
import { levels, forms, STEP, spawn, tick } from './pista.js';
import { draw, drawHead } from './dibujo.js';

const el = id => document.getElementById(id);
const canvas = el('game'), ctx = canvas.getContext('2d');
const trackSelect = el('track'), skinSelect = el('skin'), atlas = new Image();
function get(key, fallback) {
  try { return localStorage.getItem('cadadash.' + key) ?? fallback; } catch { return fallback; }
}
function set(key, value) {
  try { localStorage.setItem('cadadash.' + key, value); } catch {}
}
for (const [i, level] of levels.entries()) trackSelect.add(new Option(level.name + ' · ' + level.difficulty, i));
for (const npc of NPCS) skinSelect.add(new Option(npc.nombre, npc.id));
trackSelect.value = get('level', '0');
skinSelect.value = get('skin', 'ferchus');
if (trackSelect.selectedIndex < 0) trackSelect.selectedIndex = 0;
if (skinSelect.selectedIndex < 0) skinSelect.selectedIndex = 0;

let redraw = true;
let track, p, screen = 'menu', practice = false, attempts = 0, checkpoints = [];
let elapsed = 0, last = performance.now(), accumulator = 0, beatIndex = -1, deathTime = 0;
let trail = [], trailTimer = 0, pressed = false, muted = get('mute','0') === '1', audio;
const inputs = new Set();
const bestKey = () => 'v2.best.' + trackSelect.value;
const best = () => Number(get(bestKey(), 0)) || 0;
const collected = bits => [1,2,4].filter(bit => bits & bit).length;
function recordLabel() {
  return 'Récord personal · ' + best() + '%　◆ ' + collected(Number(get(bestKey()+'.coins', 0))) + '/3';
}
function progress() { return p.status === 'won' ? 100 : Math.min(99, Math.floor(100*p.x/track.length)); }

function updateSelection() {
  redraw = true;
  track = levels[trackSelect.selectedIndex];
  document.body.style.setProperty('--accent', track.color);
  set('level', trackSelect.value); set('skin', skinSelect.value);
  const head = el('head').getContext('2d');
  head.clearRect(0,0,72,72); drawHead(head, atlas, skinSelect.value, 0, 0, 72);
  p = spawn(track);
  el('record').textContent = recordLabel();
}
atlas.onload = () => {
  redraw = true;
  const head = el('head').getContext('2d');
  head.clearRect(0,0,72,72); drawHead(head, atlas, skinSelect.value,0,0,72);
};
atlas.src = './caras.webp';
trackSelect.onchange = skinSelect.onchange = updateSelection;
updateSelection();

function unlockAudio() {
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume().catch(()=>{}); } catch {}
}
function tone(freq, length, volume, wave = 'triangle', end = freq) {
  if (!audio || muted || audio.state !== 'running') return;
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
  osc.type = wave;
  osc.frequency.setValueAtTime(freq,t); osc.frequency.exponentialRampToValueAtTime(end,t+length);
  gain.gain.setValueAtTime(.001,t); gain.gain.exponentialRampToValueAtTime(volume,t+.006);
  gain.gain.exponentialRampToValueAtTime(.001,t+length);
  osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t+length+.01);
}
const melodies = [[0,7,12,10,3,7,14,10],[12,7,3,10,14,12,7,5],[0,3,10,7,15,10,14,5]];
function music() {
  const eighth = Math.floor(elapsed / track.beat * 2);
  if (eighth === beatIndex) return;
  beatIndex = eighth;
  const level = trackSelect.selectedIndex;
  const root = [130.81,146.83,164.81][level] * 2 ** ([0,-2,3,-5][Math.floor(eighth/16)%4]/12);
  const note = melodies[level][eighth%8];
  tone(root * 2 ** (note/12), track.beat*.35, .028);
  if (eighth%2===0) tone(135,.13,.09,'sine',36);
  if (eighth%4===2) tone(225,.09,.027,'triangle',72);
  if (eighth%4===0) tone(root/2,track.beat*.8,.055,'sine');
}
function soundLabel() {
  el('sound').textContent = muted ? 'Sonido apagado' : 'Sonido activo';
  el('sound').setAttribute('aria-pressed', String(!muted));
}
soundLabel();
el('sound').onclick = () => { muted = !muted; set('mute', muted?'1':'0'); unlockAudio(); soundLabel(); };

function panel(mode) {
  redraw = true;
  screen=mode; inputs.clear(); pressed=false;
  const menu=mode==='menu', playing=mode==='running', dead=mode==='dead';
  el('panel').hidden=playing||dead; el('hud').hidden=menu; el('pause').hidden=!playing;
  el('choices').hidden=!menu; el('menu').hidden=menu; el('practice').hidden=!menu;
  el('guide').hidden=!playing; el('tools').hidden=!playing||!practice;
  const title=el('panel').querySelector('h1');
  if (menu) title.innerHTML='Cada<span>Dash</span>';
  else title.textContent=mode==='won'?(practice?'¡Práctica completa!':'¡Pista completa!'):'En pausa';
  el('message').textContent=menu?'Elegí tu pista y la cara que llevás al cubo.':track.name+' · '+attempts+' intentos';
  el('play').textContent=mode==='paused'?'Continuar':mode==='won'?'Jugar de nuevo':'Jugar';
  el('record').textContent=recordLabel();
  if (!el('panel').hidden && !menu) el('play').focus({preventScroll:true});
}
function guide() {
  el('guide').textContent=forms[p.mode][0]+' · '+forms[p.mode][1]+(p.inverted && p.mode!=='swing'?' · Gravedad invertida':'')+(p.rate>1?' · ×'+p.rate:'');
}
function points() {
  el('points').textContent=checkpoints.length ? Math.floor(checkpoints.at(-1).p.x/track.length*100)+'%' : 'Inicio';
  el('back').disabled=!checkpoints.length;
}
function mark() {
  if (screen!=='running' || !practice || checkpoints.at(-1)?.p.x===p.x) return;
  checkpoints.push({p:{...p,buffer:0}, elapsed});
  points();
}
function unmark() {
  if (practice && screen==='running') { checkpoints.pop(); points(); }
}
el('mark').onclick=mark; el('back').onclick=unmark;
function start(retry = false) {
  unlockAudio();
  if (!retry) { attempts=0; checkpoints=[]; }
  const checkpoint=practice && checkpoints.at(-1);
  p=checkpoint?{...checkpoint.p}:spawn(track); elapsed=checkpoint?checkpoint.elapsed:0;
  attempts++; accumulator=0; last=performance.now(); beatIndex=-1; trail=[]; trailTimer=0;
  panel('running'); guide(); points();
  el('attempt').textContent=(practice?'Práctica · ':'')+'Intento '+attempts;
  canvas.focus({preventScroll:true});
}
function pause() { if (screen==='running') panel('paused'); }
function resume() {
  unlockAudio(); panel('running'); last=performance.now(); accumulator=0;
  canvas.focus({preventScroll:true});
}
el('pause').onclick=pause;
el('play').onclick=()=>{if(screen==='paused') resume(); else {if(screen==='menu') practice=false; start();}};
el('practice').onclick=()=>{practice=true;start();};
el('menu').onclick=()=>{p=spawn(track);elapsed=0;attempts=0;trail=[];panel('menu');};
panel('menu');

function down(id) {
  if (screen!=='running') return;
  if (!inputs.size) pressed=true;
  inputs.add(id);
}
canvas.addEventListener('pointerdown',e=>{
  if (e.button!==0) return;
  canvas.setPointerCapture(e.pointerId); down(e.pointerId);
});
canvas.addEventListener('lostpointercapture',e=>inputs.delete(e.pointerId));
const jumpKeys=['Space','ArrowUp','KeyW'];
addEventListener('keydown',e=>{
  if (e.code==='Escape'&&!e.repeat) { if(screen==='running')pause();else if(screen==='paused')resume();return; }
  if (screen!=='running') return;
  if (jumpKeys.includes(e.code)) { e.preventDefault();if(!e.repeat)down(e.code); }
  if (practice && !e.repeat) { if(e.code==='KeyZ')mark();if(e.code==='KeyX')unmark(); }
});
addEventListener('keyup',e=>inputs.delete(e.code));
addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

function simulate() {
  const oldMode=p.mode, oldGravity=p.inverted, oldRate=p.rate, oldOrb=p.orb, oldCoins=p.coins;
  tick(p,track,inputs.size>0,pressed);
  pressed=false; elapsed+=STEP; trailTimer+=STEP;
  if (oldMode!==p.mode || oldGravity!==p.inverted || oldRate!==p.rate) guide();
  if (oldMode!==p.mode) tone(380,.09,.035,'sine',800);
  if (p.coins!==oldCoins) tone(1050,.16,.045,'sine',1660);
  if (p.orb!==oldOrb) tone(730,.15,.05,'sine',1150);
  if (trailTimer>=.018) {
    trail.push({x:p.x,y:p.y}); if (trail.length>16) trail.shift(); trailTimer=0;
  }
  music();
  if (p.status!=='running') {
    if (!practice && progress()>best()) set(bestKey(),progress());
    if (p.status==='dead') {
      tone(160,.16,.065,'sawtooth',45); panel('dead'); deathTime=performance.now();
    } else {
      if (!practice) set(bestKey()+'.coins', Number(get(bestKey()+'.coins',0)) | p.coins);
      tone(523,.3,.07); panel('won');
    }
  } else if (practice && p.grounded && p.x-(checkpoints.at(-1)?.p.x??0)>track.speed*3.5) {
    const danger=track.objects.slice(p.cursor).some(o=>o.x+(o.w||0)>p.x-10 && o.x<p.x+track.speed*.45);
    if (!danger) mark();
  }
}
new ResizeObserver(()=>{
  redraw=true;
  const ratio=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);
}).observe(canvas);
function frame(now) {
  const dt=Math.min(.12,(now-last)/1000);last=now;
  if (screen==='running') {
    accumulator+=dt;
    while(accumulator>=STEP && screen==='running'){simulate();accumulator-=STEP;}
  } else if(screen==='dead' && now-deathTime>360 && !document.hidden && document.hasFocus()) start(true);
  if (!redraw && screen!=='running' && screen!=='dead') { requestAnimationFrame(frame); return; }
  redraw=false;
  const percent=progress();
  const coins="◆ "+collected(p.coins)+"/3";
  if(el('coins').textContent!==coins) el('coins').textContent=coins;
  if(el('bar').value!==percent){el('pct').textContent=percent+'%';el('bar').value=percent;}
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(width&&height){
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    draw(ctx,width,height,track,p,atlas,skinSelect.value,screen==='menu',trail,elapsed,screen==='dead'?(now-deathTime)/1000:-1);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
