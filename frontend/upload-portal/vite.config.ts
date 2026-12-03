import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: {
      '/neerneeti-api': {
        target: 'http://127.0.0.1:8005',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/neerneeti-api/, '/api'),
      },
      '/neerneeti-ws': {
        target: 'ws://127.0.0.1:8005',
        ws: true,
        rewrite: (path) => path.replace(/^\/neerneeti-ws/, '/ws'),
      },
    },
  },
  plugins: [react(), tailwindcss()],
})
