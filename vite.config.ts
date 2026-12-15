import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

import Icons from 'unplugin-icons/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Components from 'unplugin-vue-components/vite'
import {BootstrapVueNextResolver} from 'bootstrap-vue-next'
import {translationEditorPlugin} from './vite.translation-editor.ts'

const liveApi = process.env.INTERNETNL_API

// https://vite.dev/config/
export default defineConfig({
  optimizeDeps: {
    // The component resolver adds these imports after Vite's initial dependency scan.
    entries: ['index.html'],
    include: ['bootstrap-vue-next/components/*', 'bootstrap-vue-next/directives/*'],
  },
  server: {
    // Keep Django session and CSRF cookies on the development origin.
    proxy: liveApi ? {
      '/api/': {
        target: liveApi,
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyReq, req) => {
            if (req.headers.origin === `http://127.0.0.1:${req.socket.localPort}`) {
              proxyReq.setHeader('Origin', liveApi)
            }
          })
        },
      },
    } : undefined,
  },
  define: {
    __TRANSLATION_EDITOR__: false,
  },
  plugins: [
    vue(),
    vueDevTools(),
    translationEditorPlugin(),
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
})
