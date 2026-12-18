import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/idle-miner.js */
export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: '../studio/public/runtimes',
    emptyOutDir: false,
    target: 'es2022',
    cssCodeSplit: false,
    lib: {
      entry: 'src/runtime.ts',
      name: 'GameIdleMinerRuntime',
      formats: ['iife'],
      fileName: () => 'idle-miner.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
