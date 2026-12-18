import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/breakout.js */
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
      name: 'GameBreakoutRuntime',
      formats: ['iife'],
      fileName: () => 'breakout.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});