import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/rhythm-memory.js */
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
      name: 'GameRhythmMemoryRuntime',
      formats: ['iife'],
      fileName: () => 'rhythm-memory.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});