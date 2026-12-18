import { defineConfig } from 'vite';

/**
 * Builds the self-contained runtime bundle that the generator (apps/studio)
 * inlines into a single-file HTML game. Output: apps/studio/public/runtimes/whack.js
 */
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
      name: 'GameWhackRuntime',
      formats: ['iife'],
      fileName: () => 'whack.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});