// Herramienta opcional offline. Ver games/gta/README.md; no corre durante el build.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,prune,dedup,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptSimplifier,MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import {ELENCO} from '../games/gta/lib/peatones.js';
import {writeFile,stat,mkdir} from 'node:fs/promises';
await MeshoptEncoder.ready;await MeshoptSimplifier.ready;await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const base=new URL('../',import.meta.url).pathname,out=base+'games/gta/client/public/ligero/modelos/',list={};
await mkdir(out,{recursive:true});
for(const n of ELENCO) {
 if(!n.look?.modelo)continue;
 try {
 const d=await io.read(base+'shared/public/modelos/'+n.look.modelo+'.glb');
 d.getRoot().listAnimations().forEach(a=>{a.listChannels().forEach(c=>c.dispose());a.listSamplers().forEach(s=>s.dispose());a.dispose();});
 for(const m of d.getRoot().listMaterials()){m.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null);m.setMetallicFactor(0);m.setRoughnessFactor(1);}
 await d.transform(prune(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.2,error:.05}),dedup(),textureCompress({encoder:sharp,targetFormat:'webp',resize:[256,256],quality:75}),prune());
 await d.transform(meshopt({encoder:MeshoptEncoder,level:'high'}));
 await io.write(out+n.id+'.glb',d);list[n.id]=n.id;console.log(n.id,Math.round((await stat(out+n.id+'.glb')).size/1024)+'KB');
 }catch(e){console.log('FALLBACK',n.id,e.message);}
}
const anim=await io.read(base+'shared/public/modelos/anim-julo.glb');
for(const a of anim.getRoot().listAnimations())if(!['Walking','Running','Long_Breathe_and_Look_Around','dying_backwards'].includes(a.getName())){a.listChannels().forEach(c=>c.dispose());a.listSamplers().forEach(s=>s.dispose());a.dispose();}
for(const n of anim.getRoot().listNodes())n.setMesh(null);
await anim.transform(prune(),meshopt({encoder:MeshoptEncoder,level:'high'}));await io.write(out+'movimientos.glb',anim);
await writeFile(base+'games/gta/client/src/modelos-ligeros.js','// Modelos derivados optimizados; las skins originales no se modifican.\nexport const MODELOS = '+JSON.stringify(list)+';\n');
