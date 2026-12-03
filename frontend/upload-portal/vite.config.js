import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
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
})
