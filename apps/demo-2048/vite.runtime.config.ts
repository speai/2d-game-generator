import { defineConfig } from 'vite';

/**
 * Builds the self-contained runtime bundle that the generator (apps/studio)
 * inlines into a single-file HTML game. CSS is imported with `?inline` inside
 * src/runtime.ts, so the output is one IIFE JS file with no separate assets.
 *
 *   npm run build:runtimes   (from repo root)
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
      name: 'Game2048Runtime',
      formats: ['iife'],
      fileName: () => '2048.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});