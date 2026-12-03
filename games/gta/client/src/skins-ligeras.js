import * as T from 'three';
import {GLTFLoader} from '/comun/vendor/GLTFLoader.js';
import {MeshoptDecoder} from '/comun/vendor/meshopt_decoder.js';
import {clone} from '/comun/vendor/SkeletonUtils.js';
import {MODELOS} from './modelos-ligeros.js';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),cache=new Map();let movimientos;
function cargar(id){if(!cache.has(id))cache.set(id,loader.loadAsync('/gta/ligero/modelos/'+id+'.glb'));return cache.get(id);}
export async function vestir3D(grupo,n) {
 const id=MODELOS[n.id];if(!id||grupo.userData.cargando)return;grupo.userData.cargando=true;
 try {
  movimientos ||= cargar('movimientos');
  const [g,clips]=await Promise.all([cargar(id),movimientos]);if(grupo.userData.disposed)return;
  const model=clone(g.scene);if(n.look?.girar)model.rotation.y=n.look.girar;
  const box=new T.Box3().setFromObject(model),size=box.max.y-box.min.y,k=1.95/Math.max(.1,size);model.scale.multiplyScalar(k);model.position.y-=box.min.y*k;
  model.traverse(o=>{if(!o.isMesh)return;o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;
   const simple=m=>{if(!m.userData.liviano)m.userData.liviano=new T.MeshLambertMaterial({map:m.map,color:m.color,transparent:m.transparent,alphaTest:m.alphaTest,side:m.side});return m.userData.liviano;};
   o.material=Array.isArray(o.material)?o.material.map(simple):simple(o.material);
  });
  grupo.children.forEach(c=>c.visible=false);grupo.add(model);
  const mixer=new T.AnimationMixer(model),actions={};
  for(const [key,name] of [['idle','Long_Breathe_and_Look_Around'],['walk','Walking'],['run','Running']]) {
   const source=clips.animations.find(c=>c.name===name);if(!source)continue;
   // Solo rotaciones: respeta las proporciones de cada rig y evita deslizar la raíz.
   const tracks=source.tracks.filter(t=>t.name.endsWith('.quaternion')&&model.getObjectByName(t.name.slice(0,-11)));
   if(tracks.length)actions[key]=mixer.clipAction(new T.AnimationClip(key,source.duration,tracks));
  }
  const bones={};model.traverse(o=>{if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o;});
  Object.assign(grupo.userData,{mixer,actions,model,bones,skinReady:true,lastTime:null});
 }catch(error){console.warn('Skin liviana no disponible:',id,error.message);}
}
export function animarSkin(g,time,walking,dead,attack) {
 const d=g.userData;if(!d.skinReady)return false;
 const dt=d.lastTime===null?0:Math.min(.08,time-d.lastTime);d.lastTime=time;
 const key=walking?'walk':'idle';if(d.action!==key){d.actions[d.action]?.fadeOut(.15);d.actions[key]?.reset().fadeIn(.15).play();d.action=key;}
 d.mixer.update(dead?0:dt);
 if(attack&&d.bones.RightArm)d.bones.RightArm.rotation.z=-1.2;
 g.rotation.z=T.MathUtils.damp(g.rotation.z,dead?Math.PI/2:0,10,dt);
 return true;
}
