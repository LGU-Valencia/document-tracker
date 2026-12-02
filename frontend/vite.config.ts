
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },

  build: {
    sourcemap: false,
    minify: 'esbuild',
  },

  server: {
    port: 5173,
    host: true,

    proxy: {
      '/api': {
        target: 'http://192.168.1.72:3000',
        changeOrigin: true,
        cookieDomainRewrite: '',
      },
    },
  },
})

