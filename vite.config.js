import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const apiTarget = env.API_PROXY_TARGET || `http://127.0.0.1:${env.PORT || 3001}`

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', (err) => {
              console.error(
                `\n[proxy] Could not reach the API at ${apiTarget}: ${err.message}` +
                  '\n[proxy] Start it with "npm run dev" (runs API + web) or "npm run server".\n'
              )
            })
          },
        },
      },
    },
  }
})

