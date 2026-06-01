import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true // Allows testing PWA in dev mode
      },
      manifest: {
        name: 'Orbix POS',
        short_name: 'Orbix POS',
        description: 'Taquilla de boletos para Orbix Events',
        theme_color: '#0f172a',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'orbix-logo.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'orbix-logo.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'orbix-logo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
})
