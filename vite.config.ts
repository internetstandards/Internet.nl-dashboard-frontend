import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

import Icons from 'unplugin-icons/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Components from 'unplugin-vue-components/vite'
import {BootstrapVueNextResolver} from 'bootstrap-vue-next'
import {translationEditorPlugin} from './vite.translation-editor'

// https://vite.dev/config/
export default defineConfig({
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
