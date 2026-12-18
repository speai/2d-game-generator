import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/2248.js */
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
      name: 'Game2248Runtime',
      formats: ['iife'],
      fileName: () => '2248.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});