import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/word-cross.js */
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
      name: 'GameWordCrossRuntime',
      formats: ['iife'],
      fileName: () => 'word-cross.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
