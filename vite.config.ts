import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  root: 'src/client',
  plugins: [svelte()],
  build: { outDir: '../../dist/client', emptyOutDir: true },
  server: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  test: { root: '.', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
});
