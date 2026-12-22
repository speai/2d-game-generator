import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/board-bingo.js */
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
      name: 'GameBoardBingoRuntime',
      formats: ['iife'],
      fileName: () => 'board-bingo.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});