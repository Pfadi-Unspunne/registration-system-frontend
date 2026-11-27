import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

/** Backend resources that the dev server forwards to the API. */
const apiPaths = [
  'login',
  'registration-link',
  'activity',
  'level',
  'leader',
  'user',
  'parent',
  'participant',
  'filter',
]

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const backend: ProxyOptions = {
    target: env.VITE_BACKEND_URL || 'http://localhost:3000',
    changeOrigin: true,
    // Page loads in the browser (e.g. reloading /login) must get the SPA, not the API.
    bypass: (req) => (req.headers.accept?.includes('text/html') ? '/index.html' : undefined),
  }

  return {
    plugins: [vue(), vueDevTools()],
    server: {
      proxy: Object.fromEntries(
        // Match "/user" and "/user/…" exactly, so e.g. the "/users" page isn't proxied.
        apiPaths.map((path) => [`^/${path}(/|\\?|$)`, backend]),
      ),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
