import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/sim-farm.js */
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
      name: 'GameSimFarmRuntime',
      formats: ['iife'],
      fileName: () => 'sim-farm.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
