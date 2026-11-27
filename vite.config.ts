import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// Dev ports. The Vite dev server owns the frontend; the local Express backend
// (or Wrangler) owns /api. Override with env vars when a port is already
// taken on your machine.
const FRONTEND_PORT = Number(process.env.VITE_PORT || 8787)
const API_PORT = Number(process.env.VITE_API_PORT || 8790)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    // Bind to all interfaces so the dev server is reachable from other
    // devices on the LAN (and from a browser in a VM/WSL).
    host: true,
    port: FRONTEND_PORT,
    strictPort: true,
    // HMR will try to connect back to the host used to access the site.
    // If you access via the host IP the default settings should work.
    // You can also set VITE_DEV_SERVER_HOST env var for custom HMR host.
    hmr: {
      // leave `host` undefined to let Vite infer it from the incoming requests;
      // set the explicit `VITE_DEV_SERVER_HOST` env var when needed.
      host: process.env.VITE_DEV_SERVER_HOST || undefined,
    },
    // The bundled draw.io is 3100+ files. Watching them would reload the
    // page on every one of them.
    watch: {
      ignored: ['**/public/drawio/**'],
    },
    proxy: {
      '/api': {
        target: `http://localhost:${API_PORT}`,
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
