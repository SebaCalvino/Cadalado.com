import { SIZE } from './pista.js';

export function draw(ctx, width, height, track, p, portrait, name, preview, trail, elapsed) {
  const scale = Math.min(width / 640, height / 390, 1.7);
  const w = width / scale, h = height / scale;
  const floor = h * .79, playerX = preview ? w * .77 : Math.min(w * .25, 185);
  const scroll = p.x - playerX;
  ctx.save();
  ctx.scale(scale, scale);
  const sky = ctx.createLinearGradient(0, 0, 0, floor);
  sky.addColorStop(0, '#101527'); sky.addColorStop(1, track.color + '82');
  ctx.fillStyle = '#181b32'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, floor);
  const beat = (elapsed / track.beat) % 1;
  ctx.fillStyle = track.color;
  ctx.globalAlpha = .09 + .035 * (1 - beat);
  ctx.beginPath(); ctx.arc(w * .79, floor * .38, h * .22, 0, 2 * Math.PI); ctx.fill();
  ctx.globalAlpha = 1;
  for (const layer of [1, 2]) {
    const spacing = layer === 1 ? 73 : 101;
    const offset = scroll * layer * .13;
    ctx.fillStyle = layer === 1 ? '#23304b' : '#172737';
    for (let n = Math.floor(offset / spacing) - 1; n * spacing - offset < w; n++) {
      const x = n * spacing - offset, top = floor - 20 - (1 + Math.sin(n * 7 + layer)) * (layer === 1 ? 49 : 29);
      ctx.fillRect(x, top, spacing - 6, floor - top);
      ctx.fillStyle = track.color + '42';
      ctx.fillRect(x + 8, top + 8, spacing * .32, 3);
      ctx.fillStyle = layer === 1 ? '#23304b' : '#172737';
    }
  }
  ctx.fillStyle = '#15212c'; ctx.fillRect(0, floor, w, h - floor);
  ctx.strokeStyle = track.color + '55'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -(scroll % 46) - 48; x < w + 50; x += 46) { ctx.moveTo(x, floor); ctx.lineTo(x - 25, h); }
  for (let y = floor + 14; y < h; y += 21) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
  ctx.stroke();
  ctx.fillStyle = track.color; ctx.fillRect(0, floor, w, 3);
  const block = (x, y, bw, bh) => {
    ctx.fillStyle = '#1d2840'; ctx.strokeStyle = '#c6f9fb'; ctx.lineWidth = 2;
    ctx.fillRect(x, y, bw, bh); ctx.strokeRect(x, y, bw, bh);
    ctx.strokeStyle = track.color + '99'; ctx.strokeRect(x + 5, y + 5, bw - 10, bh - 10);
  };
  for (const o of track.objects) {
    const x = o.x - scroll;
    if (x < -85) continue;
    if (x > w + 10) break;
    if (o.kind === 'spike') {
      ctx.beginPath(); ctx.moveTo(x, floor); ctx.lineTo(x + o.w / 2, floor - o.h); ctx.lineTo(x + o.w, floor);
      ctx.closePath(); ctx.fillStyle = '#241c37'; ctx.fill(); ctx.strokeStyle = '#ffabbe'; ctx.lineWidth = 2; ctx.stroke();
    } else if (o.kind === 'block') block(x, floor - o.h, o.w, o.h);
    else if (o.kind === 'pad') {
      ctx.fillStyle = '#ffdc65'; ctx.beginPath(); ctx.ellipse(x + o.w / 2, floor, o.w / 2, 8, 0, Math.PI, 2 * Math.PI); ctx.fill();
    } else if (o.kind === 'gate') {
      block(x, floor - o.low, o.w, o.low); block(x, floor - 290, o.w, 290 - o.high);
    } else {
      ctx.beginPath(); ctx.ellipse(x, floor - 61, 12, 60, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#9866ff44'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#deb1ff'; ctx.stroke();
      ctx.font = 'bold 12px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(o.mode === 'ship' ? 'NAVE' : 'CUBO', x - 16, floor - 132);
    }
  }
  const finish = track.length - scroll;
  if (finish < w) {ctx.fillStyle = '#c5f04a';ctx.fillRect(finish, floor - 130, 5, 130);ctx.fillText('META', finish + 8, floor - 114);}
  for (const point of trail) {
    ctx.fillStyle = track.color + '77'; ctx.fillRect(point.x - scroll, floor - point.y - SIZE / 2, 5, 5);
  }
  const factor = preview ? 2.7 : 1;
  ctx.translate(playerX + SIZE / 2, floor - p.y - SIZE / 2 - (preview ? 35 : 0));
  ctx.rotate(preview ? -.15 : p.angle);ctx.scale(factor, factor);
  if (p.mode === 'ship') {
    ctx.fillStyle = '#ffbb58';ctx.beginPath();ctx.moveTo(-17, 3);ctx.lineTo(-31, 10);ctx.lineTo(-17, 15);ctx.fill();
    ctx.fillStyle = track.color;ctx.beginPath();ctx.moveTo(-21, 7);ctx.lineTo(30, 12);ctx.lineTo(8, 22);ctx.lineTo(-16, 18);ctx.fill();
  }
  ctx.fillStyle = '#182630'; ctx.fillRect(-17, -17, 34, 34);
  ctx.fillStyle = track.color; ctx.fillRect(-15, -15, 30, 30);
  if (portrait?.naturalWidth) {
    const iw = portrait.naturalWidth, ih = portrait.naturalHeight;
    ctx.drawImage(portrait, iw * .1, ih * .06, iw * .80, ih * .79, -15, -15, 30, 30);
  } else {ctx.fillStyle = '#14212b';ctx.font = 'bold 18px system-ui';ctx.fillText(name.slice(0,1), -6, 7);}
  ctx.strokeStyle = '#fff';ctx.lineWidth = 1.5;ctx.strokeRect(-17,-17,34,34);ctx.restore();
}
