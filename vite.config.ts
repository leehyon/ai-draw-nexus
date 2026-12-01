import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'path'

// Dev ports. The Vite dev server owns the frontend; the local Express backend
// (or Wrangler) owns /api. Override with env vars when a port is already
// taken on your machine.
const FRONTEND_PORT = Number(process.env.VITE_PORT || 8787)
const API_PORT = Number(process.env.VITE_API_PORT || 8790)

/**
 * Whether the build leaves the draw.io copy out.
 *
 * The copy is 125MB of upstream release. A self-hosted deployment serves it
 * from its own origin and needs it; a Cloudflare Pages deployment does not
 * carry it — the deployment has its own address for the editor, and the
 * copy would be the bulk of the upload.
 */
const SKIP_DRAWIO_COPY = process.env.SKIP_DRAWIO_COPY === '1'

/**
 * Where the app lives.
 *
 * A deployment under a subpath — https://host/sketchforge/ — needs the
 * prefix on every asset, so it is a build-time value:
 *
 *   VITE_BASE_PATH=/sketchforge/ pnpm run build
 *
 * The app reads the same prefix (import.meta.env.BASE_URL) to find its API,
 * its bundled draw.io copy and the example files, so the two cannot
 * disagree.
 */
const BASE_PATH = process.env.VITE_BASE_PATH || '/'

/**
 * Takes the draw.io copy out of the build.
 *
 * The copy lives in public/, so Vite copies it with everything else. It is
 * removed after the build, where it is known.
 */
function skipDrawioInBuild(): Plugin {
  return {
    name: 'skip-drawio-copy',
    apply: 'build',
    closeBundle() {
      const target = path.resolve(__dirname, 'dist/drawio')
      if (!fs.existsSync(target)) return
      fs.rmSync(target, { recursive: true, force: true })
      console.log('[vite] left the draw.io copy out of the build')
    },
  }
}

// https://vite.dev/config/
export default defineConfig(() => {
  // Without the bundled copy the editor comes from somewhere else, so the
  // address has to name one: a path would point at nothing. The address is
  // the environment's, and the official CDN when it says nothing.
  const drawioBaseUrl = SKIP_DRAWIO_COPY
    ? (process.env.VITE_DRAWIO_BASE_URL || 'https://embed.diagrams.net')
    : undefined

  return {
    base: BASE_PATH,
    plugins: [
      react(),
      tailwindcss(),
      ...(SKIP_DRAWIO_COPY ? [skipDrawioInBuild()] : []),
    ],
    define: drawioBaseUrl
      ? { 'import.meta.env.VITE_DRAWIO_BASE_URL': JSON.stringify(drawioBaseUrl) }
      : {},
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
        // leave 'host' undefined to let Vite infer it from the incoming requests;
        // set the explicit `VITE_DEV_SERVER_HOST` env var for custom HMR host.
        host: process.env.VITE_DEV_SERVER_HOST || undefined,
      },
      // The bundled draw.io is 3100+ files. Watching them would reload the
      // page on every one of them.
      watch: {
        ignored: ['**/public/drawio/**'],
      },
      proxy: {
        // The API lives inside the app, so the proxy follows the prefix:
        // without it, a dev server under /sketchforge/ would send the API
        // calls to the page instead of to the backend.
        [`${BASE_PATH}api`]: {
          target: `http://localhost:${API_PORT}`,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
