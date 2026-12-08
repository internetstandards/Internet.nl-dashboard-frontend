import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

import Icons from 'unplugin-icons/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Components from 'unplugin-vue-components/vite'
import {BootstrapVueNextResolver} from 'bootstrap-vue-next'
import { backendCookieName, backendProxy } from './tools/backend-proxy.mjs'

const proxyTarget = process.env.DASHBOARD_BACKEND_PROXY

// https://vite.dev/config/
export default defineConfig({
  ...(proxyTarget ? {
    define: {
      'import.meta.env.VITE_CSRF_COOKIE_NAME': JSON.stringify(backendCookieName(proxyTarget, 'csrftoken')),
      'import.meta.env.VITE_DEV_LEGACY_ACCOUNT_METADATA': JSON.stringify('true'),
    },
  } : {}),
  plugins: [
    {
      name: 'design-entry',
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          if (/^\/design(?:\/|\?|$)/.test(request.url || '') && request.headers.accept?.includes('text/html')) {
            const query = request.url?.includes('?') ? request.url.slice(request.url.indexOf('?')) : ''
            request.url = `/design.html${query}`
          }
          next()
        })
      },
      configurePreviewServer(server) {
        server.middlewares.use((request, _response, next) => {
          if (/^\/design(?:\/|\?|$)/.test(request.url || '') && request.headers.accept?.includes('text/html')) {
            const query = request.url?.includes('?') ? request.url.slice(request.url.indexOf('?')) : ''
            request.url = `/design.html${query}`
          }
          next()
        })
      },
    },
    vue(),
    ...(process.env.DASHBOARD_DEVTOOLS === '1' ? [vueDevTools({ appendTo: 'src/main.js' })] : []),
    Components({
      resolvers: [
        IconsResolver(), BootstrapVueNextResolver(),
      ],
    }),
    Icons(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  server: {
    ...(proxyTarget ? {
      host: 'localhost',
      strictPort: true,
      proxy: { '/api': backendProxy(proxyTarget) },
    } : {}),
    watch: {
      ignored: ['**/.cache/**', '**/.direnv/**'],
    },
  },
  build: {
    rollupOptions: {
      input: {
        dashboard: fileURLToPath(new URL('./index.html', import.meta.url)),
        design: fileURLToPath(new URL('./design.html', import.meta.url)),
      },
    },
  },
})
