// Física compartible y determinista. Sin Three, DOM ni modelos pesados.
export const LIMITE = 146;
export const EDIFICIOS = [];
for (const x of [-80,0,80]) for (const z of [-80,0,80]) {
  if (!x && !z) continue;
  for (const dx of [-16,16]) for (const dz of [-16,16]) {
    const i=EDIFICIOS.length;
    EDIFICIOS.push({x:x+dx,z:z+dz,w:23,d:23,h:12+(i*17%29),color:i%6});
  }
}
export const AUTOS = Array.from({length:18},(_,id)=>({id,x:-127+(id%6)*48,z:id<6?-38:id<12?42:122,y:0,yaw:Math.PI/2,speed:0,owner:null}));
export function libre(x,z,r=.45) {
  return Math.abs(x)<LIMITE-r && Math.abs(z)<LIMITE-r && !EDIFICIOS.some(b=>Math.abs(x-b.x)<b.w/2+r && Math.abs(z-b.z)<b.d/2+r);
}
export function mover(p,dx,dz,r=.45) {
  // Subpasos impiden atravesar paredes incluso después de un frame lento.
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.3));
  for(let i=0;i<n;i++) { if(libre(p.x+dx/n,p.z,r))p.x+=dx/n;if(libre(p.x,p.z+dz/n,r))p.z+=dz/n; }
}
export function distanciaRayo(ox,oz,dx,dz,max=80) {
  let hit=max;
  for(const b of EDIFICIOS) {
    let near=0,far=max;
    for(const [o,d,c,w] of [[ox,dx,b.x,b.w],[oz,dz,b.z,b.d]]) {
      if(Math.abs(d)<1e-8) {if(Math.abs(o-c)>w/2)far=-1;continue;}
      const a=(c-w/2-o)/d,v=(c+w/2-o)/d;near=Math.max(near,Math.min(a,v));far=Math.min(far,Math.max(a,v));
    }
    if(far>=near)hit=Math.min(hit,near);
  }
  return hit;
}
export function golpear(n,damage,atacante,now) {
  if(n.hp<=0)return false;
  n.hp=Math.max(0,n.hp-damage);n.objetivo=atacante;n.alerta=now+18;n.flash=.16;
  if(n.hp===0) {n.muerto=now;n.objetivo=null;}
  return true;
}
export function avanzarNpc(n,jugadores,dt,now) {
  if(n.hp<=0)return null;
  n.flash=Math.max(0,(n.flash||0)-dt);n.cooldown=Math.max(0,(n.cooldown||0)-dt);
  const target=jugadores.find(p=>p.id===n.objetivo && p.hp>0);
  if(!target || now>n.alerta || Math.hypot(n.x-target.x,n.z-target.z)>35)n.objetivo=null;
  let tx,tz,speed=1.8;
  if(n.objetivo) {tx=target.x;tz=target.z;speed=4.2;} else {
    const point=n.ruta[n.punto];tx=point.x;tz=point.z;
    if(Math.hypot(tx-n.x,tz-n.z)<.7) {n.punto=(n.punto+1)%n.ruta.length;}
  }
  const dx=tx-n.x,dz=tz-n.z,d=Math.hypot(dx,dz);
  n.andando=d>.9;
  if(n.objetivo && d<1.65) {
    n.andando=false;
    if(n.cooldown<=0) {n.cooldown=1;n.puño=.3;return {jugador:target.id,damage:8};}
  } else if(d>.01) {
    n.yaw=Math.atan2(dx,dz);const before={x:n.x,z:n.z};mover(n,dx/d*speed*dt,dz/d*speed*dt);
    // Si la persecución queda encerrada, vuelve a la vereda; nunca atraviesa edificios.
    n.trabado=Math.hypot(n.x-before.x,n.z-before.z)<dt*.2?(n.trabado||0)+dt:0;
    if(n.trabado>1.2) {n.objetivo=null;n.trabado=0;}
  }
  return null;
}

export function alturaSuelo(x,z) {
  if(Math.abs(x)<=32&&Math.abs(z)<=32)return Math.abs(x)<2.5||Math.abs(z)<2.5 ? .46 : .36;
  if([-80,0,80].some(v=>Math.abs(x-v)<=32)&&[-80,0,80].some(v=>Math.abs(z-v)<=32))return .21;
  return .11;
}
