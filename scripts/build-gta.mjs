import {mkdir,cp} from 'node:fs/promises';
import { build } from 'vite';
// One Three instance for the city and the shared GLB skin loader (import map).
const vendor = new URL('../games/gta/client/public/vendor/', import.meta.url);
await mkdir(vendor, {recursive:true});
for (const file of ['three.module.js','three.core.js']) await cp(new URL('../node_modules/three/build/'+file,import.meta.url), new URL(file,vendor));
await cp(new URL('../node_modules/three/LICENSE',import.meta.url),new URL('LICENSE-three.txt',vendor));
await build({ configFile: new URL('../games/gta/vite.config.js', import.meta.url).pathname });

// La ciudad liviana no distribuye los 85 MB de texturas y autos originales.
const out=new URL('../games/gta/public/',import.meta.url);
await cp(vendor,new URL('vendor/',out),{recursive:true});
for(const file of ['creditos.html','licencias.txt']) {
 try { await cp(new URL('../games/gta/client/public/'+file,import.meta.url),new URL(file,out)); } catch(e) { if(e.code!=='ENOENT')throw e; }
}
await cp(new URL('../games/gta/client/public/ligero/',import.meta.url),new URL('ligero/',out),{recursive:true});
await cp(new URL('../games/gta/client/public/como-jugar/',import.meta.url),new URL('como-jugar/',out),{recursive:true}); // guía estática
