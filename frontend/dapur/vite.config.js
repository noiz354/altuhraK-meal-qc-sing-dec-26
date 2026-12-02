import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "node:path"
import { fileURLToPath } from "node:url"
import { VitePWA } from 'vite-plugin-pwa'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  resolve: { alias: { "@shared": path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../shared/packages") } },
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Meal QC · Dapur',
        short_name: 'Dapur',
        theme_color: '#07362A',
        background_color: '#F6FAF8',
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
            urlPattern: ({ url }) => url.pathname.startsWith('/v1/'),
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  server: {
    port: 5174,
    proxy: {
      '/v1': process.env.VITE_API_TARGET || 'http://localhost:8000',
      '/hls': {
        target: process.env.VITE_HLS_TARGET || 'http://localhost:19888',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/hls/, ''),
      },
    },
  },
})
