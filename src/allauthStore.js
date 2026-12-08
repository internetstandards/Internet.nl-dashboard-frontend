import { defineStore } from 'pinia'
import * as allauth from '@/allauth/lib/allauth'
import { pathForPendingFlow } from '@/allauth/flows'
import { dashboardStore } from '@/dashboardStore'
import http from '@/httpclient'

let authListenerInstalled = false
let authChangeHandler = null
const metadataRequests = new WeakMap()

export const allauthStore = defineStore('allauth', {
  state: () => ({
    auth: null,
    config: null,
    loading: false,
    bootstrapped: false,
    lastError: null,
  }),

  getters: {
    isAuthenticated(state) {
      if (!state.auth) {
        return false
      }
      return (
        state.auth.status === 200 ||
        (state.auth.status === 401 && state.auth.meta?.is_authenticated === true)
      )
    },

    requiresReauthentication(state) {
      if (!state.auth) {
        return false
      }
      return state.auth.status === 401 && state.auth.meta?.is_authenticated
    },

    pendingFlow(state) {
      return state.auth?.data?.flows?.find((flow) => flow.is_pending) ?? null
    },

    pendingFlowPath() {
      return pathForPendingFlow(this.auth)
    },
  },

  actions: {
    installAuthChangeListener() {
      if (authListenerInstalled) {
        return
      }

      authChangeHandler = (event) => {
        this.auth = event.detail
        this.syncDashboardSession()
      }

      document.addEventListener('allauth.auth.change', authChangeHandler)
      authListenerInstalled = true
    },

    async loadConfig() {
      this.config = await allauth.getConfig()
      return this.config
    },

    async loadAuth() {
      this.auth = await allauth.getAuth()
      await this.syncDashboardSession()
      return this.auth
    },

    syncDashboardSession() {
      const dashboard = dashboardStore()
      // Allauth can also return a user during incomplete login/password-reset
      // flows. Only use dashboard account data for an authenticated session.
      const user = this.isAuthenticated ? this.auth?.data?.user : null
      const dashboardUser = {
        is_authenticated: this.isAuthenticated,
        is_superuser: user?.is_superuser === true,
        account_name: user?.account_name ?? '',
        account_id: user?.account_id ?? null,
      }
      dashboard.set_user(dashboardUser)
      // The remote preview targets can run a backend predating the Allauth
      // account adapter. Bridge metadata only in development and only when
      // those fields are missing. Authentication/logout remain Allauth's job.
      if (
        import.meta.env.DEV &&
        import.meta.env.VITE_DEV_LEGACY_ACCOUNT_METADATA === 'true' &&
        user &&
        !Object.prototype.hasOwnProperty.call(user, 'account_id')
      ) {
        const snapshot = this.auth
        let pending = metadataRequests.get(snapshot)
        if (!pending) {
          pending = http
            .get('/api/v1/session/status')
            .then(({ data }) => {
              if (this.auth !== snapshot || !this.isAuthenticated) return dashboard.user
              if (data.is_authenticated !== true || data.account_id == null)
                throw new Error('Dashboard account metadata is unavailable.')
              snapshot.data.user = {
                ...snapshot.data.user,
                account_id: data.account_id,
                account_name: data.account_name || '',
                is_superuser: data.is_superuser === true,
              }
              return this.syncDashboardSession()
            })
            .catch((error) => {
              if (this.auth === snapshot) this.lastError = error
              return dashboard.user
            })
          metadataRequests.set(snapshot, pending)
        }
        return pending
      }
      return dashboardUser
    },

    async bootstrap() {
      if (this.bootstrapped) {
        return
      }

      this.loading = true
      this.lastError = null

      try {
        this.installAuthChangeListener()
        // Routing still needs the session result when loading config fails.
        const results = await Promise.allSettled([this.loadConfig(), this.loadAuth()])
        const failure = results.find((result) => result.status === 'rejected')
        if (failure) {
          throw failure.reason
        }
        this.bootstrapped = true
      } catch (error) {
        this.lastError = error
        throw error
      } finally {
        this.loading = false
      }
    },

    async refreshAuth() {
      this.lastError = null
      return await this.loadAuth()
    },

    async logout() {
      const response = await allauth.logout()
      // Allauth reports a successful logout as an unauthenticated 401.
      if (![401, 410].includes(response.status) || response.meta?.is_authenticated === true) {
        throw new Error('Unable to log out.')
      }
      this.auth = response
      this.syncDashboardSession()
      return response
    },
  },
})
