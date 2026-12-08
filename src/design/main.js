import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import VueMatomo from 'vue-matomo'
import matomoConfig from '@/matomoConfig'
import router from '@/router/router'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { createDesignI18n } from './i18n'
import { bindQuerySession, designQueryClient } from './domainListsQuery'
import { dashboardStore } from '@/dashboardStore'
import { allauthStore } from '@/allauthStore'
import http from '@/httpclient'
import { vuetify } from './vuetify'
import DesignLayout from './DesignLayout.vue'
import { installDesignAuth } from './auth/guards'
import 'vuetify/styles'
import './styles.css'

const app = createApp(DesignLayout)
const pinia = createPinia().use(piniaPluginPersistedstate)
app.use(pinia)
const dashboard = dashboardStore()
const i18n = createDesignI18n(dashboard.locale)
bindQuerySession(dashboard)
const authReady = allauthStore()
  .bootstrap()
  .catch(() => {})
installDesignAuth(router, authReady)
app.use(vuetify).use(i18n).use(VueQueryPlugin, { queryClient: designQueryClient }).use(router)
app.use(VueMatomo, { ...matomoConfig, router })

Promise.allSettled([
  router.isReady(),
  authReady,
  http
    .get('/api/v1/config', { timeout: 8000 })
    .then((response) => dashboard.set_config(response.data)),
]).finally(() => app.mount('#design-app'))
