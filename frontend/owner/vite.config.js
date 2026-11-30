import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "node:path"
import { fileURLToPath } from "node:url"
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: { alias: { "@shared": path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../shared/packages") } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Meal QC — Web Owner',
        short_name: 'Meal QC Owner',
        theme_color: '#2563EB',
        background_color: '#F8FAFC',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/v1/') && url.search.includes(''),
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/v1': 'http://localhost:8017',
    },
  },
  preview: {
    proxy: {
      '/v1': 'http://localhost:8017',
    },
  },
})
