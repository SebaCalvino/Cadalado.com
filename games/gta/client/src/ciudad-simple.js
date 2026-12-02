import {animarSkin} from './skins-ligeras.js';
import * as T from 'three';
import {EDIFICIOS} from '../../lib/simulacion.js';
import {AFICHES,cargarAfiches,dibujarAfiche} from './world/billboards/club.js';
const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(.5,10,8);
const mats=new Map();
export function material(c){if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}));return mats.get(c);}
export function pieza(parent,c,w,h,d,x,y,z,g=box){const m=new T.Mesh(g,material(c));m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;}
// Todas las cajas estáticas de un color comparten una sola draw call.
export function construirCiudad(scene) {
  const ventanas=[],lotes=new Map(),dummy=new T.Object3D();
  const add=(c,w,h,d,x,y,z)=>{if(!lotes.has(c))lotes.set(c,[]);lotes.get(c).push([w,h,d,x,y,z]);};
  add('#75aa79',310,.4,310,0,-.3,0);
  for(const p of [-120,-40,40,120]) {add('#393c4c',16,.1,300,p,0,0);add('#393c4c',300,.1,16,0,.01,p);}
  for(const x of [-80,0,80])for(const z of [-80,0,80]) add('#d1bcac',64,.3,64,x,.05,z);
  const colores=['#ed9b87','#a6c2e5','#c5addc','#f2c774','#78bdb0','#e6baca'];
  EDIFICIOS.forEach((b,i)=>{
    add(colores[b.color],b.w,b.h,b.d,b.x,b.h/2,b.z);
    add('#f8eee0',b.w+1,.7,b.d+1,b.x,b.h,b.z);
    add('#3b3850',b.w*.8,1,b.d*.8,b.x,b.h+.5,b.z);
    for(let y=3;y<b.h-2;y+=4)for(let p=-8;p<=8;p+=4) {
      ventanas.push([b.x+p,y,b.z-b.d/2-.07,Math.PI]);
      ventanas.push([b.x+p,y,b.z+b.d/2+.07,0]);
      ventanas.push([b.x-b.w/2-.07,y,b.z+p,-Math.PI/2]);
      ventanas.push([b.x+b.w/2+.07,y,b.z+p,Math.PI/2]);
    }
    add(i%2?'#ec589e':'#c8f449',b.w,1.3,2,b.x,3,b.z-b.d/2-1);
    add('#252d42',3,2.8,.15,b.x,1.4,b.z-b.d/2-.1);
  });
  // Plaza, puestos y árboles geométricos; ninguna sombra dinámica ni PBR.
  add('#81b187',55,.2,55,0,.25,0);add('#f3d9bb',5,.3,60,0,.3,0);add('#f3d9bb',60,.3,5,0,.3,0);
  add('#eee6cf',10,.8,10,0,.7,0);add('#58cbd6',8,.15,8,0,1.15,0);add('#ebecdb',1,4,1,0,2,0);
  for(const x of [-25,25])for(const z of [-25,-12,12,25]) {add('#8d5f4c',.7,4,.7,x,2,z);add('#4f8e6b',4,3,4,x,5,z);add('#6ca67a',2.7,2.6,2.7,x,7,z);}
  for(const p of [-120,-40,40,120])for(let v=-140;v<145;v+=9) {
    if([-120,-40,40,120].some(c=>Math.abs(v-c)<12))continue;
    add('#f8e9a8',.25,.06,3,p,.11,v);add('#f8e9a8',3,.06,.25,v,.12,p);
  }
  for(const [c,items] of lotes) {
    const mesh=new T.InstancedMesh(box,material(c),items.length);
    items.forEach(([w,h,d,x,y,z],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
    mesh.computeBoundingSphere();scene.add(mesh);
  }
  const vidrio=new T.InstancedMesh(new T.PlaneGeometry(2.1,2.3),material('#52687e'),ventanas.length);
  ventanas.forEach(([x,y,z,r],i)=>{dummy.position.set(x,y,z);dummy.scale.set(1,1,1);dummy.rotation.y=r;dummy.updateMatrix();vidrio.setMatrixAt(i,dummy.matrix);});vidrio.computeBoundingSphere();scene.add(vidrio);
  // Limite visible: agua, cerco bajo y horizonte de la ciudad.
  pieza(scene,'#65bbd1',900,.2,900,0,-1,0);
  return cargarAfiches().then(afiches=>{
    afiches.forEach((a,i)=>{
      const b=EDIFICIOS[(i*3)%EDIFICIOS.length],canvas=document.createElement('canvas');canvas.width=512;canvas.height=384;
      dibujarAfiche(canvas.getContext('2d'),0,0,512,384,a);
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
      const m=new T.Mesh(new T.PlaneGeometry(13,9.75),new T.MeshBasicMaterial({map:tex}));m.position.set(b.x,10,b.z+b.d/2+.2);scene.add(m);
    });
  });
}
const carParts={
  color:[[1.45,.3,2.5,0,.5,0],[1.25,.3,.8,0,.63,1.05],[.3,.34,1.2,-.85,.5,0],[.3,.34,1.2,.85,.5,0],[1.8,.12,.48,0,1.05,-1.15]],
  dark:[[.9,.18,1,0,.75,-.15],[.9,.7,.15,0,1,-.55],[.12,.45,.12,-.65,.8,-1.15],[.12,.45,.12,.65,.8,-1.15]],
  wheels:[[-.9,.42,-.9],[.9,.42,-.9],[-.9,.42,.9],[.9,.42,.9]]
};
function mergedBoxes(parts) {
  const positions=[],normals=[];
  for(const [w,h,d,x,y,z] of parts) {
    const g=box.clone().toNonIndexed();g.scale(w,h,d);g.translate(x,y,z);positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);g.dispose();
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));return g;
}
const body=mergedBoxes(carParts.color),seat=mergedBoxes(carParts.dark),wheels=mergedBoxes(carParts.wheels.map(([x,y,z])=>[.38,.65,.65,x,y,z]));
// Silueta del kart clásico de La Picada, reunida en tres mallas compartidas.
export function crearAuto(color) {const g=new T.Group();for(const [geo,c] of [[body,color],[seat,'#293045'],[wheels,'#242430']])g.add(new T.Mesh(geo,material(c)));return g;}
const faces=new Map();
function texturaCara(n) {
  const key=n.id||JSON.stringify(n.look);if(faces.has(key))return faces.get(key);
  const look=n.look||{},c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
  ctx.fillStyle=look.piel||'#e9be9c';ctx.fillRect(0,0,128,128);ctx.fillStyle=look.pelo?.color||'#35291f';
  if(look.pelo?.estilo!=='calvo')ctx.fillRect(0,0,128,25);
  ctx.fillStyle='white';ctx.fillRect(22,49,29,23);ctx.fillRect(77,49,29,23);ctx.fillStyle=look.ojos||'#362c28';ctx.fillRect(32,52,15,18);ctx.fillRect(80,52,15,18);
  ctx.strokeStyle='#744d3f';ctx.lineWidth=4;ctx.beginPath();ctx.arc(64,80,21,.2,Math.PI-.2);ctx.stroke();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;faces.set(key,t);return t;
}
export function crearPersona(n) {
  const l=n.look||{},g=new T.Group(),shirt=l.ropa?.remera||'#c8f449',skin=l.piel||'#ebc5a7',pants=l.ropa?.pantalon||'#30465b';
  pieza(g,shirt,.85,.95,.6,0,1.13,0,sphere);
  const head=pieza(g,skin,.72,.72,.65,0,1.83,0,sphere);
  const face=new T.Mesh(new T.PlaneGeometry(.61,.64),new T.MeshBasicMaterial({map:texturaCara(n)}));face.position.set(0,0,.511);face.userData.propio=true;head.add(face);face.scale.set(1/.61,1/.64,1/.55);
  const arms=[-1,1].map(s=>{const pivot=new T.Group();pivot.position.set(s*.48,1.43,0);g.add(pivot);pieza(pivot,skin,.23,.65,.27,0,-.24,0);return pivot;});
  const legs=[-1,1].map(s=>{const pivot=new T.Group();pivot.position.set(s*.2,.8,0);g.add(pivot);pieza(pivot,pants,.29,.73,.32,0,-.36,0);return pivot;});
  if(n.id==='vicky'||l.sombrero)pieza(g,n.id==='vicky'?'#253659':l.sombrero,.66,.24,.6,0,2.17,0);
  else if(l.pelo?.estilo!=='calvo')pieza(g,l.pelo?.color||'#302522',.65,.22,.58,0,2.12,-.02);
  g.userData={arms,legs,nombre:n.nombre,personaje:n};return g;
}
export function animar(g,time,walking,dead,attack=false) {
  if(animarSkin(g,time,walking,dead,attack))return;
  g.rotation.z=T.MathUtils.damp(g.rotation.z,dead?Math.PI/2:0,10,.016);
  g.userData.legs.forEach((l,i)=>l.rotation.x=walking?Math.sin(time*10+i*Math.PI)*.65:0);
  g.userData.arms.forEach((a,i)=>a.rotation.x=attack?-1.6:walking?Math.sin(time*10+i*Math.PI)*-.55:0);
}
