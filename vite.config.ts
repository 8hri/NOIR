import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'inline',
      includeAssets: [
        'icons/favicon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/apple-touch-icon-180.png',
      ],
      // generateSW strategy: Workbox precaches the whole app shell (HTML, JS,
      // CSS, fonts, icons) and serves it for navigations, so the app — and all
      // of the user's LocalStorage data — works fully offline once installed.
      // There is no backend, so no API responses are ever cached.
      workbox: {
        // `.woff` is deliberately excluded: iOS Safari and every browser we
        // target support WOFF2, and precaching both would nearly double the
        // install size for zero benefit.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // SPAs need the shell for every navigation, including deep links like
        // `/?tab=focus` and `/?action=new-task`.
        navigateFallback: 'index.html',
        // Keep the precache budget sane so an install stays fast on cellular.
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        // Never cache cross-origin requests (e.g. font CDNs) or analytics.
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
      manifest: {
        name: 'NOIR',
        short_name: 'NOIR',
        description: 'داشبورد شخصی دانشگاه و پروژه‌ها — کارهای امروز در یک نگاه',
        lang: 'fa',
        dir: 'rtl',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'browser'],
        orientation: 'portrait',
        background_color: '#0A0E0B',
        theme_color: '#0A0E0B',
        categories: ['productivity', 'education', 'utilities'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/apple-touch-icon-180.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
        ],
        shortcuts: [
          {
            name: 'افزودن کار',
            short_name: 'کار جدید',
            description: 'ساخت سریع یک کار جدید',
            url: '/?action=new-task',
          },
          {
            name: 'تمرکز',
            short_name: 'Focus',
            description: 'شروع تایمر پومودورو',
            url: '/?tab=focus',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
  },
  preview: {
    host: true,
    port: 4173,
  },
  server: {
    host: true,
    port: 5173,
  },
});
