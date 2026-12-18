import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/arcade-jump.js */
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
      name: 'GameArcadeJumpRuntime',
      formats: ['iife'],
      fileName: () => 'arcade-jump.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});