import {mergeConfig} from 'vite'
import config from '../vite.config'
import {backendCookieName, backendProxy} from '../tools/backend-proxy.mjs'

export default mergeConfig(config, {
  define: {
    'import.meta.env.VITE_CSRF_COOKIE_NAME': JSON.stringify(backendCookieName('http://127.0.0.1:18765', 'csrftoken')),
    'import.meta.env.VITE_DEV_LEGACY_ACCOUNT_METADATA': JSON.stringify('true'),
  },
  server: {
    host: '127.0.0.1', port: 4173, strictPort: true,
    // Preserve the browser host for Allauth's WebAuthn relying-party checks.
    proxy: {'/api': {...backendProxy('http://127.0.0.1:18765'), changeOrigin: false}},
  },
})
