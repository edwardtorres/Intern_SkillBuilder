import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import type { Connect } from 'vite'

const api = { '/api': 'http://127.0.0.1:4318' }
const allowPythonRuntime: Connect.NextHandleFunction = (_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  next()
}

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: 'python-runtime-cors',
      configureServer(server) {
        server.middlewares.use('/pyodide', allowPythonRuntime)
      },
      configurePreviewServer(server) {
        server.middlewares.use('/pyodide', allowPythonRuntime)
      },
    },
  ],
  optimizeDeps: { include: ['sql.js'] },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: api,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/server/**', '**/content/private/**'] },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy: api },
})
