import {mergeConfig} from 'vite'
import config from '../vite.config.ts'

export default mergeConfig(config, {
  cacheDir: 'node_modules/.vite-e2e',
  server: {
    host: '127.0.0.1', port: 4173, strictPort: true,
    // Keep Vite from reloading a page in the middle of a browser test.
    hmr: false,
    watch: null,
    proxy: {'/api': {target: 'http://127.0.0.1:18765', changeOrigin: true}},
  },
})
