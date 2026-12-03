import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { clientDocument } from './scripts/client-document.mjs'

// BASE_PATH is set by the Pages workflow, so the app works at https://hypersona-org.github.io/cookbook-demo/.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    clientDocument('Cookbook (Demo)'),
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('hypersona-') } } }),
    VitePWA({
      // Installable, and the app shell opens offline. Only the build's own files and the fonts are cached: the data
      // lives in the person's Hypersona and syncs on its own, so no request to Hypersona goes through the cache.
      // A new version waits until the app is next opened, so it never reloads the page in the middle of a sign-in.
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Family cookbook', short_name: 'Cookbook', description: 'A family cookbook with no backend, kept in your own Hypersona.',
        theme_color: '#fbf7f0', background_color: '#fbf7f0', display: 'standalone', start_url: '.', scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The demos share the github.io origin, so each app names its own caches.
        cacheId: 'cookbook-demo',
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\//, handler: 'StaleWhileRevalidate', options: { cacheName: 'cookbook-demo-font-styles' } },
          { urlPattern: /^https:\/\/fonts\.gstatic\.com\//, handler: 'CacheFirst',
            options: { cacheName: 'cookbook-demo-font-files', expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 3600 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
    }),
  ],
  build: { target: 'es2022' },
})
