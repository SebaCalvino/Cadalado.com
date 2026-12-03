import { SIZE, ROOF, forms } from './pista.js';
import { faces } from './caras.js';

const TAU = 2 * Math.PI;
const themes = [
  ['#111634', '#125d77', '#073b55'],
  ['#1c1036', '#612a8c', '#33235d'],
  ['#240f32', '#962d56', '#532043']
];
const portalColors = {
  cube: '#a1f565', ship: '#ff87c9', wave: '#68eafa', ufo: '#ffa14d',
  ball: '#ff686f', robot: '#f1f5ff', spider: '#bf89ff', swing: '#ffe155'
};

function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function platform(ctx, x, top, width, height, color) {
  ctx.fillStyle = '#111528';
  ctx.fillRect(x, top, width, height);
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, top + 1, width - 2, height - 2);
  if (height < 12) return;
  polygon(ctx, [[x+4,top+4],[x+width-4,top+4],[x+width-11,top+11],[x+11,top+11]], color + '99');
  ctx.strokeStyle = color + '55'; ctx.lineWidth = 1;
  ctx.strokeRect(x+7, top+7, width-14, height-14);
}

export function drawHead(ctx, atlas, id, x, y, size) {
  const index = faces.indexOf(id);
  if (index < 0 || !atlas.naturalWidth) return;
  ctx.drawImage(atlas, index % 6 * 96, Math.floor(index / 6) * 96, 96, 96, x, y, size, size);
}

function icon(ctx, p, atlas, id, color) {
  const mode = p.mode;
  if (mode === 'ship' || mode === 'wave') {
    polygon(ctx, [[-22,-8],[26,0],[-22,15],[-15,2]], color, '#ffffff');
    polygon(ctx, [[-20,-3],[-33,4],[-20,8]], '#ffbc48');
  }
  if (mode === 'robot' || mode === 'spider') {
    for (const side of [-1,1]) polygon(ctx, [[side*10,4],[side*20,14],[side*23,18],[side*15,16]], color, '#fff');
  }
  if (mode === 'ball' || mode === 'swing' || mode === 'ufo') {
    ctx.beginPath(); ctx.arc(0,0,16,0,TAU); ctx.fillStyle=color; ctx.fill(); ctx.strokeStyle='#fff'; ctx.stroke();
    if (mode === 'ufo') polygon(ctx,[[-23,5],[23,5],[15,13],[-15,13]],color,'#fff');
  } else {
    ctx.fillStyle = '#10152b'; ctx.fillRect(-17,-17,34,34);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(-16,-16,32,32);
    ctx.fillStyle = color; ctx.fillRect(-14,-14,28,28);
  }
  drawHead(ctx, atlas, id, -15, -16, 30);
}

export function draw(ctx, width, height, track, p, atlas, id, preview, trail, elapsed, impact = -1) {
  const scale = Math.min(width / 660, height / 368, 1.8);
  const w = width / scale, h = height / scale, floor = h/2 + ROOF/2;
  const playerX = preview ? w * .76 : Math.min(w * .23, 176);
  const scroll = p.x - playerX;
  const [dark, sky, wall] = themes[track.bpm === 142 ? 0 : track.bpm === 158 ? 1 : 2];
  const pulse = 1 - (elapsed / track.beat % 1);
  ctx.save(); ctx.scale(scale, scale);
  const bg = ctx.createLinearGradient(0,0,0,h);
  bg.addColorStop(0,dark); bg.addColorStop(.83,sky); bg.addColorStop(1,wall);
  ctx.fillStyle = bg; ctx.fillRect(0,0,w,h);
  // Staggered panels scroll at two depths, well behind the white collision edges.
  for (const layer of [0,1]) {
    const grid = layer ? 72 : 142, offset = scroll * (layer ? .31 : .12);
    for (let i = Math.floor(offset/grid)-1; i*grid-offset<w; i++) {
      const x = i*grid-offset;
      for (let j = 0; j*grid<h; j++) {
        const y = j*grid + (i%2)*grid/2 - grid/2;
        ctx.fillStyle = layer ? dark+'38' : wall;
        ctx.fillRect(x+3,y+3,grid-6,grid-6);
        ctx.strokeStyle=track.color+'17';ctx.strokeRect(x+7,y+7,grid-14,grid-14);
        if ((i+j)%4===0) polygon(ctx, [[x+grid/2,y+grid*.31],[x+grid*.69,y+grid/2],[x+grid/2,y+grid*.69],[x+grid*.31,y+grid/2]],track.color+'18');
      }
    }
  }
  for (const edge of [floor, floor-ROOF]) {
    const upper = edge < floor;
    ctx.fillStyle=dark;ctx.fillRect(0,upper?0:edge,w,upper?edge:h-edge);
    ctx.fillStyle=track.color;ctx.fillRect(0,edge-1,w,2);
    ctx.fillStyle=track.color+'30';ctx.fillRect(0,upper?edge-5:edge+2,w,3);
    ctx.strokeStyle=track.color+'38'; ctx.beginPath();
    for(let x=-(scroll%42)-42;x<w+42;x+=42){ctx.moveTo(x,edge);ctx.lineTo(x-28,upper?0:h);}
    ctx.stroke();
  }
  for (let i=p.cursor; i<track.objects.length; i++) {
    const o=track.objects[i], x=o.x-scroll;
    if (x>w+45) break;
    if (x < -90) continue;
    const edge=o.inverted?floor-ROOF:floor, sign=o.inverted?1:-1;
    const y = altitude => edge+sign*altitude;
    if (o.kind==='spike') {
      polygon(ctx,[[x,edge],[x+o.w/2,y(o.h)],[x+o.w,edge]],dark,'#fff');
      polygon(ctx,[[x+5,y(2)],[x+o.w/2,y(o.h*.62)],[x+o.w-5,y(2)]],track.color);
    } else if (o.kind==='block') platform(ctx,x,Math.min(edge,y(o.h)),o.w,o.h,track.color);
    else if (o.kind==='gate') {
      platform(ctx,x,floor-o.low,o.w,o.low,track.color);
      platform(ctx,x,floor-ROOF,o.w,ROOF-o.high,track.color);
    } else if (o.kind==='saw') {
      const teeth = Array.from({length:24},(_,j)=>{
        const a=j*TAU/24+elapsed*2.8, r=o.w/2*(j%2?.76:1);
        return [x+o.w/2+Math.cos(a)*r,y(o.h/2)+Math.sin(a)*r];
      });
      polygon(ctx,teeth,dark,'#fff');
      ctx.beginPath();ctx.arc(x+o.w/2,y(o.h/2),6,0,TAU);ctx.fillStyle=track.color;ctx.fill();
    } else if (o.kind==='coin') {
      if (p.coins & o.bit) continue;
      const cx=x+o.w/2, cy=y(o.h);
      ctx.beginPath();ctx.ellipse(cx,cy,10+2*pulse,12,0,0,TAU);ctx.fillStyle='#ffcc53';ctx.fill();
      ctx.strokeStyle='#fff1a1';ctx.lineWidth=2;ctx.stroke();
      polygon(ctx,[[cx,cy-6],[cx+4,cy],[cx,cy+6],[cx-4,cy]],'#b86c22');
    } else if (o.kind==='orb') {
      const cx=x+o.w/2, cy=y(o.h);
      ctx.strokeStyle='#ffe579';ctx.lineWidth=2;
      for (const r of [13,17+pulse*5]) {ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.stroke();}
      ctx.fillStyle=p.orb===i?'#897547':'#ffda42';ctx.beginPath();ctx.arc(cx,cy,9,0,TAU);ctx.fill();
    } else if (o.kind==='pad') {
      ctx.beginPath();ctx.ellipse(x+o.w/2,edge,o.w/2,8,0,o.inverted?0:Math.PI,o.inverted?Math.PI:TAU);
      ctx.fillStyle='#ffda42';ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();
    } else {
      const cy=floor-ROOF/2;
      ctx.beginPath();ctx.ellipse(x,cy,15,ROOF/2-3,0,0,TAU);
      ctx.fillStyle=portalColors[o.mode]+'28';ctx.fill();ctx.strokeStyle=portalColors[o.mode];ctx.lineWidth=3;ctx.stroke();
      ctx.fillStyle='#fff';ctx.font='bold 12px system-ui';ctx.textAlign='center';
      ctx.fillText(forms[o.mode][0].toUpperCase()+(o.inverted?' ↑':''),x, floor-ROOF-8);
    }
  }
  const finish=track.length-scroll;
  if (finish<w) {
    for (let i=0;i<16;i++) for (let j=0;j<2;j++){
      ctx.fillStyle=(i+j)%2?'#fff':'#15152a';ctx.fillRect(finish+j*8,floor-8*(i+1),8,8);
    }
  }
  ctx.strokeStyle=track.color+'a8';ctx.lineWidth=p.mode==='wave'?5:3;
  ctx.beginPath();trail.forEach((pt,i)=>{const x=pt.x-scroll+SIZE/2,y=floor-pt.y-SIZE/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  ctx.translate(playerX+SIZE/2,floor-p.y-SIZE/2-(preview?74:0));
  if (impact>=0) {
    const f=Math.min(1,impact/.36);
    for(let i=0;i<18;i++){
      const a=i*2.4, d=(i%4*7+38)*f;
      ctx.fillStyle=i%2?track.color:'#fff';ctx.globalAlpha=1-f;
      ctx.fillRect(Math.cos(a)*d,Math.sin(a)*d+18*f*f,5,5);
    }
  } else {
    ctx.rotate(preview?0:p.angle);ctx.scale(preview?2.7:1,preview?2.7:1);
    icon(ctx,p,atlas,id,track.color);
  }
  ctx.restore();
}
