import {NPCS,SECRETOS} from '../../../shared/public/npcs.js';
import {RETIRADOS} from '../../../shared/public/npcs-retirados.js';
import {HISTORICOS} from './elenco-historico.js';
import {avanzarNpc,golpear,distanciaRayo,mover} from './simulacion.js';
export const ELENCO=[...new Map([...NPCS,...SECRETOS,...RETIRADOS,...HISTORICOS].map(n=>[n.id,n])).values()];
export const IDS=ELENCO.map(n=>n.id);
export function crearPeaton(i,ciclo=0) {
  const centros=[[-80,-80],[0,-80],[80,-80],[-80,0],[80,0],[-80,80],[0,80],[80,80]];
  const [x,z]=i>=8?[0,0]:centros[i%8],r=i>=8?24:31,ruta=[{x:x-r,z:z-r},{x:x+r,z:z-r},{x:x+r,z:z+r},{x:x-r,z:z+r}],punto=i%4;
  return {id:i,skin:IDS[(i+ciclo*12)%IDS.length],ciclo,ruta,punto:(punto+1)%4,x:ruta[punto].x,z:ruta[punto].z,yaw:0,hp:75,cooldown:0};
}
export function atacar(r,m,id,now) {
  const p=r.poses[id],n=r.peatones?.find(n=>n.id===m.id),weapon=['puños','pistola','rifle'].includes(m.arma)?m.arma:null;
  if(!p || !n || !weapon || p.car!==null || (r.salud[id]??100)<=0 || n.hp<=0)return {error:'No hay un objetivo disponible.'};
  const cd=weapon==='rifle'?160:weapon==='pistola'?360:430;
  if(now-(r.ataques[id]||0)<cd)return {};
  const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz),range=weapon==='puños'?2.8:65;
  if(d>range || distanciaRayo(p.x,p.z,dx/(d||1),dz/(d||1),d)<d-.65)return {error:'El objetivo está fuera de alcance.'};
  r.ataques[id]=now;golpear(n,weapon==='puños'?25:weapon==='pistola'?34:22,id,now/1000);return {};
}
export function tickPeatones(r,ctx) {
  const now=ctx.now/1000,dt=Math.min(.3,Math.max(0,now-(r.ultimoTick??now)));
  r.ultimoTick=now;
  const players=Object.entries(r.poses).filter(([id])=>r.conectados.has(id)).map(([id,p])=>({...p,id,hp:r.salud[id]??100}));
  for(let i=0;i<r.peatones.length;i++) {
    let n=r.peatones[i];
    n.nacio??=now;
    const renovar=n.hp>0&&!n.objetivo&&now-n.nacio>50&&players.every(p=>Math.hypot(p.x-n.x,p.z-n.z)>35);
    if(renovar || n.hp<=0 && now-n.muerto>15) {n=r.peatones[i]=crearPeaton(i,n.ciclo+1);}
    for(const other of r.peatones) {if(other.id>=n.id||other.hp<=0||n.hp<=0)continue;const dx=n.x-other.x,dz=n.z-other.z,d=Math.hypot(dx,dz);if(d<.85) {const push=(.85-d)*.5;mover(n,(dx/(d||1)||1)*push,dz/(d||1)*push);mover(other,-(dx/(d||1)||1)*push,-dz/(d||1)*push);}}
    const hit=avanzarNpc(n,players.filter(p=>p.car===null),dt,now);
    if(hit)r.salud[hit.jugador]=Math.max(0,(r.salud[hit.jugador]??100)-hit.damage);
    for(const p of players) if(p.car!==null && n.hp>0 && Math.hypot(n.x-p.x,n.z-p.z)<1.7 && Math.abs(r.vehiculos[p.car]?.speed||0)>8)golpear(n,75,p.id,now);
  }
}
export function vistaPeatones(r) {return (r.peatones||[]).map(({id,skin,x,z,yaw,hp,muerto,andando,objetivo,cooldown})=>({id,skin,x,z,yaw,hp,muerto,andando,agresivo:!!objetivo,golpe:cooldown>.7}));}
