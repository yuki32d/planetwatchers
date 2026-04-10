import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,   // bind to 0.0.0.0 — phone on same WiFi can access
    port: 5173,   // always use 5173 so QR URLs stay consistent
    proxy: {
      // Proxy /api calls from Vite frontend → Express backend on :4000
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
