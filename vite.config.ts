import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  root: 'src/client',
  plugins: [svelte()],
  // 設定画面に出す。いま見ている画面がいつのビルドかを、利用者が確かめられるようにする（JST。ビルドする環境のタイムゾーンによらない）
  define: { __BUILD__: JSON.stringify(new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')) },
  build: { outDir: '../../dist/client', emptyOutDir: true },
  server: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  test: { root: '.', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
});
