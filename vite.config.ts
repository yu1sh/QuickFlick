import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  root: 'src/client',
  plugins: [svelte()],
  // 設定画面に出す。いま見ている画面がいつのビルドかを、利用者が確かめられるようにする
  define: { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') },
  build: { outDir: '../../dist/client', emptyOutDir: true },
  server: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  test: { root: '.', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
});
