import { defineConfig } from 'vite';

// Kütüphanesiz tek dosya: bildirim/worker.js. Cloudflare'e elle yapıştırılır, bu yüzden sıkıştırılmaz.
export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  build: {
    outDir: '../bildirim',
    emptyOutDir: true,
    minify: false,
    target: 'es2022',
    lib: { entry: 'kaynak.ts', formats: ['es'], fileName: () => 'worker.js' },
  },
});
