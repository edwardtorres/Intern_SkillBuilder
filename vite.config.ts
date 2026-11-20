import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

const api = { '/api': 'http://127.0.0.1:4318' }
const headers = { 'Access-Control-Allow-Origin': '*' }

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: 'python-runtime-cors',
      configureServer(server) {
        server.middlewares.use('/pyodide', (_req, res, next) => {
          res.setHeader('Access-Control-Allow-Origin', '*')
          next()
        })
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: api,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/**', '**/content/private/**'] },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy: api, headers },
})
