import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'KoraStock Enterprise ERP',
        short_name: 'KoraStock',
        description: 'Multi-Warehouse Metal Inventory & Unified Quintal ERP',
        theme_color: '#060a12',
        background_color: '#060a12',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // Atomic content-hashed precache -> 0ms launch + zero stale/mixed JS files
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/voice\/.*\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'korastock-amharic-voices-v24',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Keep heavy export libraries out of initial boot bundle (loaded only on PDF/Photo tap!)
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'zustand', 'dexie'],
          'vendor-export': ['jspdf', 'html2canvas'],
        },
      },
    },
  },
});
