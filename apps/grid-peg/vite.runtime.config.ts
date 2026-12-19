import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/grid-peg.js */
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
      name: 'GameGridPegRuntime',
      formats: ['iife'],
      fileName: () => 'grid-peg.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
