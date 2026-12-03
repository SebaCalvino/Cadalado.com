import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  publicDir: false,
  root: fileURLToPath(new URL('./client', import.meta.url)), base: '/gta/',
  build: { outDir: '../public', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 4000,
    rollupOptions: { external: id => id === 'three' || id.startsWith('/comun/') } },
});
