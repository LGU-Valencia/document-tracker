
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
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
      port: 5174,
      host: true,

      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET || 'http://192.168.1.43:3000',
          changeOrigin: true,
          cookieDomainRewrite: '',
        },
      },
    },
  }
})
