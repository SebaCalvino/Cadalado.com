import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EDIFICIOS,libre,mover,distanciaRayo,avanzarNpc,golpear,AUTOS} from '../lib/simulacion.js';
import {reglasCiudad} from '../lib/gta.js';
import {crearPeaton,IDS,atacar,tickPeatones} from '../lib/peatones.js';
import {idPublico} from '../../../shared/salas.js';
test('paredes bloquean pasos grandes y permiten deslizarse por su borde',()=>{
 const b=EDIFICIOS[0],p={x:b.x-b.w/2-1,z:b.z};mover(p,30,3);assert.ok(libre(p.x,p.z));assert.ok(p.x<b.x-b.w/2);assert.ok(p.z>b.z+2.9);
 assert.equal(distanciaRayo(b.x-30,b.z,1,0,80),30-b.w/2);
});
test('spawn de autos y rutas de todos los peatones están libres',()=>{
 for(const c of AUTOS)assert.ok(libre(c.x,c.z,1.1),'auto '+c.id);
 for(let i=0;i<12;i++){const n=crearPeaton(i);for(const p of n.ruta)assert.ok(libre(p.x,p.z));for(let step=0;step<1000;step++){avanzarNpc(n,[],.05,step*.05);assert.ok(libre(n.x,n.z));}}
});
test('el elenco incluye actuales, secretos, retirados y recuperados del historial',()=>{
 for(const id of ['ferchus','vicky','angeles','glinsky','sandra','julo','faur','marti','asman','colon'])assert.ok(IDS.includes(id),id);
 const vistos=new Set();for(let c=0;c<IDS.length;c++)for(let i=0;i<12;i++)vistos.add(crearPeaton(i,c).skin);assert.equal(vistos.size,IDS.length);
});
test('solo el NPC agredido persigue al atacante, golpea con cooldown y deja de atacar muerto',()=>{
 const n=crearPeaton(0),other=crearPeaton(1),p={id:'yo',x:n.x+1,z:n.z,hp:100};golpear(n,25,'yo',0);
 assert.equal(n.objetivo,'yo');assert.equal(other.objetivo,undefined);assert.deepEqual(avanzarNpc(n,[p],.05,.05),{jugador:'yo',damage:8});assert.equal(avanzarNpc(n,[p],.05,.1),null);
 golpear(n,50,'yo',.2);assert.equal(n.hp,0);assert.equal(avanzarNpc(n,[p],1,1),null);
});
test('daño compartido valida distancia, paredes, cadencia y muerte; luego reaparece otro personaje',()=>{
 const r=reglasCiudad.nueva();r.fase='jugando';const n=r.peatones[0],id='jugador';r.poses[id]={x:n.x+1,z:n.z,y:0,yaw:0,car:null};
 assert.ok(!atacar(r,{id:0,arma:'puños'},id,1000).error);assert.equal(n.hp,50);
 atacar(r,{id:0,arma:'puños'},id,1100);assert.equal(n.hp,50);
 atacar(r,{id:0,arma:'puños'},id,1500);atacar(r,{id:0,arma:'puños'},id,2000);assert.equal(n.hp,0);
 r.conectados=new Set([id]);tickPeatones(r,{now:18000});assert.equal(r.peatones[0].hp,75);assert.notEqual(r.peatones[0].skin,n.skin);
 r.poses[id].x=140;assert.ok(atacar(r,{id:0,arma:'puños'},id,19000).error);
 const b=EDIFICIOS[0];r.poses[id]={x:b.x-15,z:b.z,car:null};r.peatones[0].x=b.x+15;r.peatones[0].z=b.z;assert.ok(atacar(r,{id:0,arma:'rifle'},id,20000).error);
});
test('protagonista es individual y visible sin modificar la skin de la cuenta',()=>{
 const r=reglasCiudad.nueva(),ctx={pid:'a',now:1000},id=idPublico('a');
 assert.ok(!reglasCiudad.accion(r,{t:'personaje',id:'vicky'},ctx).error);assert.equal(reglasCiudad.vista(r).personajes[id],'vicky');assert.ok(reglasCiudad.accion(r,{t:'personaje',id:'inventado'},ctx).error);assert.equal(r.mapa,'club-v2');
});
