import {mkdir,cp} from 'node:fs/promises';
import { build } from 'vite';
// One Three instance for the city and the shared GLB skin loader (import map).
const vendor = new URL('../games/gta/client/public/vendor/', import.meta.url);
await mkdir(vendor, {recursive:true});
for (const file of ['three.module.js','three.core.js']) await cp(new URL('../node_modules/three/build/'+file,import.meta.url), new URL(file,vendor));
await cp(new URL('../node_modules/three/LICENSE',import.meta.url),new URL('LICENSE-three.txt',vendor));
await build({ configFile: new URL('../games/gta/vite.config.js', import.meta.url).pathname });
