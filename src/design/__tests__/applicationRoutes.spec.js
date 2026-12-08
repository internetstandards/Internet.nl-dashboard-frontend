import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { designRoutes } from '../routes'
import { designAccountPages } from '../auth/routes'
import { designPath } from '../auth/navigation'

describe('application route compatibility', () => {
  const router = createRouter({ history: createMemoryHistory(), routes: designRoutes })
  it('keeps every original dashboard path and authentication page', () => {
    const paths = [
      '/',
      '/home',
      '/login',
      '/shared/report/code',
      '/shared/report/code/previous',
      '/published/42/',
      '/published/42/1/',
      '/latest/1/',
      '/latest/1/web/',
      '/latest/1/mail/',
      '/tour',
      '/demo',
      '/unsubscribe',
      '/signup',
      '/domains',
      '/domains/list/1',
      '/domains/upload',
      '/scans',
      '/report',
      '/report/1',
      '/report/1/2',
      '/report/1/2/3',
      '/switch-account',
      '/add-user',
      '/profile',
      '/profile/notifications',
      '/profile/web_metrics',
      '/profile/mail_metrics',
      '/profile/authentication',
      '/profile/authentication/email',
      '/profile/authentication/password/change',
      '/profile/authentication/2fa',
      '/profile/authentication/verify-email',
      '/usage',
      '/usage-statistics',
      '/action-statistics',
      '/user-statistics',
      '/beta',
      '/dev',
    ]
    for (const path of [
      ...paths,
      ...designAccountPages.map(([path]) => `/account/${path.replace(':key', 'example-key')}`),
    ]) {
      const matched = router.resolve(path).matched
      expect({ path, matched: matched.length > 0 }).toEqual({ path, matched: true })
      expect(matched.at(-1).path).not.toBe('/:pathMatch(.*)*')
    }
  })
  it('retains preview deep links, query strings and fragments', async () => {
    await router.push('/design/domains/list/42?type=mail#42')
    expect(router.currentRoute.value.fullPath).toBe('/domains?type=mail&open=42#42')
    await router.push('/design/domains/upload?q=existing')
    expect(router.currentRoute.value.fullPath).toBe('/domains?q=existing&import=1')
  })
  it('maps account return destinations to settings paths without admitting external URLs', () => {
    expect(designPath('/design/profile/mail_metrics')).toBe('/profile/mail_metrics')
    expect(designPath('/account/email?verified=true')).toBe(
      '/profile/authentication/email?verified=true',
    )
    expect(designPath('/account/2fa/webauthn/add')).toBe('/profile/authentication/2fa/webauthn/add')
    expect(designPath('/account/2fa/trust')).toBe('/account/2fa/trust')
    expect(designPath('//example.test')).toBe('/domains')
    expect(designPath('/\\example.test')).toBe('/domains')
  })
})
