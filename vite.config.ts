import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import type { Connect } from 'vite'
import type { ProxyOptions } from 'vite'

const api: Record<string, ProxyOptions> = {
  '/api': {
    target: 'http://127.0.0.1:4318',
    configure(proxy) {
      proxy.on('proxyReq', (outgoing, incoming) => {
        // Browsers omit Origin on same-origin GETs. Fetch Metadata is browser-controlled.
        if (!incoming.headers.origin && incoming.headers['sec-fetch-site'] === 'same-origin' &&
          /^(?:127\.0\.0\.1|localhost):(?:5173|4173)$/.test(incoming.headers.host ?? '')) {
          outgoing.setHeader('Origin', 'http://' + incoming.headers.host)
        }
      })
    },
  },
}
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
