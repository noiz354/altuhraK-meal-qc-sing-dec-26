import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from "node:path"
import { fileURLToPath } from "node:url"
import { VitePWA } from 'vite-plugin-pwa'
import tailwindcss from '@tailwindcss/vite'

// Target API dev: .env.local (tidak di-commit) boleh berisi
//   VITE_API_TARGET=https://<backend-prototipe>   VITE_API_KEY=<key>
// supaya data lokal sama dengan prototipe yang sudah di-deploy (satu data).
export default defineConfig(({ mode }) => {
const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
const apiTarget = env.VITE_API_TARGET || 'http://localhost:8017'
return {
  resolve: { alias: { "@shared": path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../shared/packages") } },
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Meal QC · Web Owner',
        short_name: 'Meal QC Owner',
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
      // changeOrigin: Cloud Run menolak Host localhost; secure untuk https.
      '/v1': { target: apiTarget, changeOrigin: true, secure: true },
      '/hls': {
        target: env.VITE_HLS_TARGET || 'http://localhost:19888',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/hls/, ''),
      },
    },
  },
  preview: {
    proxy: {
      '/v1': { target: apiTarget, changeOrigin: true, secure: true },
      '/hls': {
        target: env.VITE_HLS_TARGET || 'http://localhost:19888',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/hls/, ''),
      },
    },
  },
}
})
