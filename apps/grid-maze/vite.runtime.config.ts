import { defineConfig } from 'vite';

/** Self-contained runtime bundle inlined by the Studio generator. Output: apps/studio/public/runtimes/grid-maze.js */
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
      name: 'GameGridMazeRuntime',
      formats: ['iife'],
      fileName: () => 'grid-maze.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
