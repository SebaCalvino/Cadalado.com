import {crearPeaton,atacar,tickPeatones,vistaPeatones,IDS} from './peatones.js';
import { crearJuego, idPublico } from '../../../shared/salas.js';
const valid = n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
const pose = p => p && ['x','y','z','yaw'].every(k => valid(p[k]));
export const reglasCiudad = {
  id: 'gta',
  nueva() { const ciclo=Math.floor(Math.random()*IDS.length);return { fase: 'lobby', poses: {}, vehiculos: {}, secuencias: {}, max: 8, mapa: 'club-v2', personajes: {}, peatones:Array.from({length:12},(_,i)=>crearPeaton(i,ciclo)), salud:{}, ataques:{} }; },
  admitir(r, pid) { return !r.jugadores[pid] && Object.keys(r.jugadores).length >= r.max ? 'La ciudad está llena (8 jugadores).' : null; },
  accion(r, m, ctx) {
    const id = idPublico(ctx.pid);
    if (m.t === 'personaje') {
      if (!['ferchus','vicky','cuenta'].includes(m.id)) return {error:'Personaje inválido.'};
      (r.personajes ||= {})[id]=m.id; return {};
    }
    if (m.t === 'empezar') {
      if (!ctx.esHost) return {error:'Solo el anfitrión puede abrir la ciudad.'};
      r.fase = 'jugando'; return {};
    }
    if (r.fase !== 'jugando') return {error:'La ciudad todavía no abrió.'};
    if (m.t === 'atacar') return atacar(r,m,id,ctx.now);
    if (m.t === 'reaparecer') {
      if ((r.salud[id]??100)>0) return {error:'Todavía estás en pie.'};
      r.salud[id]=100;delete r.poses[id];return {};
    }
    if (m.t === 'autos') {
      if (!ctx.esHost || Object.keys(r.vehiculos).length) return {};
      if (!Array.isArray(m.autos) || m.autos.length > 1024 || m.autos.some(v => !pose(v) || !Number.isInteger(v.id) || v.id < 0 || v.id > 1024)) return {error:'Autos inválidos.'};
      for (const v of m.autos) r.vehiculos[v.id] = {id:v.id,x:v.x,y:v.y,z:v.z,yaw:v.yaw,owner:null,speed:0};
      return {};
    }
    if (m.t === 'tomar') {
      const v = r.vehiculos[m.id], p = r.poses[id];
      if (!v || !p || Math.hypot(v.x-p.x,v.z-p.z) > 6) return {error:'Acercate al auto para subir.'};
      if (v.owner && v.owner !== id) return {error:'Ese auto ya tiene conductor.'};
      if (Object.values(r.vehiculos).some(v => v.owner === id && v.id !== m.id)) return {error:'Ya tenés un auto.'};
      v.owner=id; v.modificado=true; return {};
    }
    if (m.t === 'soltar') { for(const v of Object.values(r.vehiculos)) if(v.owner===id) {v.owner=null;v.speed=0;} return {}; }
    if (m.t === 'mover') {
      if (!pose(m.p) || !Number.isSafeInteger(m.seq) || m.seq <= (r.secuencias[id] ?? -1)) return {error:'Posición inválida.'};
      const prev=r.poses[id], elapsed=prev?Math.min(5,Math.max(.15,(ctx.now-prev.ts)/1000)):5;
      const car=Object.values(r.vehiculos).find(v=>v.owner===id);
      // Movement remains client-predicted, with generous bounds for respawns and latency.
      if(prev && !m.p.reaparecio && Math.hypot(m.p.x-prev.x,m.p.z-prev.z)> (car?130:15)*elapsed+15) return {error:'Movimiento fuera de rango.'};
      r.secuencias[id]=m.seq;
      r.poses[id]={x:m.p.x,y:m.p.y,z:m.p.z,yaw:m.p.yaw,anim:['quieto','camina','corre','salto','muerto','dispara'].includes(m.p.anim)?m.p.anim:'quieto',car:car?.id??null,ts:ctx.now};
      if(car && pose(m.auto)) { car.x=m.auto.x;car.y=m.auto.y;car.z=m.auto.z;car.yaw=m.auto.yaw;car.speed=valid(m.auto.speed)?Math.max(-130,Math.min(130,m.auto.speed)):0; }
      return {};
    }
    return {error:'Acción desconocida.'};
  },
  tick(r,ctx) { const online=new Set([...ctx.online].map(idPublico));
    if(r.mapa==='club-v2' && r.fase==='jugando') {r.conectados=online;tickPeatones(r,ctx);delete r.conectados;}  for(const v of Object.values(r.vehiculos)) if(v.owner&&!online.has(v.owner)) {v.owner=null;v.speed=0;} },
  vista(r) { return {mapa:r.mapa,personajes:r.personajes||{},peatones:vistaPeatones(r),salud:r.salud||{},fase:r.fase,poses:r.poses,vehiculos:Object.fromEntries(Object.entries(r.vehiculos).filter(([,v])=>v.modificado)),autosListos:Object.keys(r.vehiculos).length>0,max:r.max}; },
  lobby(r) { return {titulo:'GTA Gays City',fase:r.fase,jugadores:Object.keys(r.jugadores).length,max:r.max}; },
  podar(r,ids) { for(const p of ids) {const id=idPublico(p);delete r.poses[id];delete r.secuencias[id];if(r.personajes)delete r.personajes[id];if(r.salud)delete r.salud[id];if(r.ataques)delete r.ataques[id];for(const v of Object.values(r.vehiculos)) if(v.owner===id) v.owner=null;delete r.jugadores[p];} },
};
export const gta = crearJuego(reglasCiudad);
