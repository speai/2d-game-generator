import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/gomoku.js */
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
      name: 'GameGomokuRuntime',
      formats: ['iife'],
      fileName: () => 'gomoku.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});