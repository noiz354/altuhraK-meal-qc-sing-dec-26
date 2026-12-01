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
        name: 'Meal QC — Publik',
        short_name: 'Publik',
        theme_color: '#16A34A',
        background_color: '#F8FAFC',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg}'] },
    }),
  ],
  server: {
    port: 5176,
    proxy: { '/v1': process.env.VITE_API_TARGET || 'http://localhost:8000' },
  },
})
