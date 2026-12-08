import { allauthStore } from '@/allauthStore'
import { designPath } from './navigation'
import { pathForReauthentication, pathForPendingFlow, pathForFlow } from './flows'

export function designAuthRedirect(message, current) {
  if (!message) return null
  const flows = message.data?.flows || []
  const flow = flows.find((item) => item.is_pending)
  const path =
    pathForReauthentication(message) ||
    ([
      'mfa_authenticate',
      'mfa_trust',
      'verify_email',
      'provider_signup',
      'mfa_signup_webauthn',
    ].includes(flow?.id)
      ? pathForPendingFlow(message)
      : null)
  // A session refresh must retain a valid factor selected by the user.
  const selectedFactor = flows.some((item) =>
    (item.types || []).some((type) => pathForFlow(item, type) === current.path),
  )
  if (!path || path === current.path || selectedFactor) return null
  return {
    path,
    query: {
      next: designPath(
        current.query.next ||
          (current.path.startsWith('/account/') && !message.meta?.is_authenticated
            ? '/domains'
            : current.fullPath),
      ),
    },
  }
}

export function installDesignAuth(router, ready) {
  const removeGuard = router.beforeEach(async (to) => {
    await ready
    if (to.path === '/' && to.hash.startsWith('#/')) return designPath(to.hash.slice(1), '/home')
    const auth = allauthStore()
    if (
      (to.meta.requiresAuth || ['private', 'admin'].includes(to.meta.access)) &&
      !auth.isAuthenticated
    )
      return {
        path: designPath(auth.pendingFlowPath || '/account/login'),
        query: { next: to.fullPath },
      }
    if (to.meta.requiresAnon && auth.isAuthenticated) {
      const next = designPath(to.query.next)
      return next.startsWith('/account') ? '/domains' : next
    }
    if (to.meta.requiresSignupOpen && auth.config?.data?.account?.is_open_for_signup === false)
      return { path: '/account/login', query: { signup: 'closed', ...to.query } }
  })
  let initialized = false
  let disposed = false
  const redirect = (message) => {
    if (!initialized || disposed) return
    const target = designAuthRedirect(message, router.currentRoute.value)
    if (target) router.replace(target)
  }
  const changed = (event) => redirect(event.detail)
  document.addEventListener('allauth.auth.change', changed)
  router.isReady().then(() => {
    initialized = true
    redirect(allauthStore().auth)
  })
  return () => {
    disposed = true
    removeGuard()
    document.removeEventListener('allauth.auth.change', changed)
  }
}
