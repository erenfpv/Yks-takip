import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// "npm run build:e2e" test sürümünü ayrı klasöre derler; docs/ yalnızca gerçek yayındır.
export default defineConfig(({ mode }) => ({
  // Göreli yol: site /yks-takip/ altında çalışır, depo adının büyük/küçük harfi fark etmez.
  base: './',
  build: {
    outDir: mode === 'e2e' ? '.e2e-site/yks-takip' : 'docs',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        globIgnores: ['bildirim-sw.js'],
        // Yeni sürüm beklemeden devreye girer; açık ekran yenilenmez, sonraki açılışta görünür.
        skipWaiting: true,
        // Gelen bildirimi gösteren dosya; public/ içindedir.
        importScripts: ['bildirim-sw.js'],
        clientsClaim: true,
      },
      manifest: {
        name: 'YKS Takip',
        short_name: 'YKS Takip',
        description: 'YKS çalışma süresi takibi',
        lang: 'tr',
        start_url: './',
        scope: './',
        display: 'standalone',
        // Ahududu; src/renk.ts
        background_color: '#FBEFEF',
        theme_color: '#FBEFEF',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}));
