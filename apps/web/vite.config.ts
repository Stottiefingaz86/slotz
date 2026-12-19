import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: __dirname,
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: { input: { lobby: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin/index.html'), partners: resolve(__dirname, 'partners/index.html') } },
  },
});
