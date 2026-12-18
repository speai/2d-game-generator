import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 4174 },
  preview: { port: 4174, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});