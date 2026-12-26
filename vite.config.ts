import { defineConfig } from 'vite';

export default defineConfig({
  base: '/biblical-cosmos/',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
});
