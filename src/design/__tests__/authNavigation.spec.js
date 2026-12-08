import { describe, it, expect } from 'vitest'
import { designPath } from '../auth/navigation'
import { pathForFlow, pathForPendingFlow, pathForReauthentication } from '../auth/flows'
import { reportPreferences } from '../reportPreferences'
import { designAuthRedirect } from '../auth/guards'
import { createDesignI18n } from '../i18n'

describe('prototype authentication navigation', () => {
  it('maps legacy account and return links while preserving query strings and hashes', () => {
    expect(designPath('/account/verify-email/abc')).toBe('/account/verify-email/abc')
    expect(designPath('/profile/authentication/2fa')).toBe('/profile/authentication/2fa')
    expect(designPath('/domains?open=42#42')).toBe('/domains?open=42#42')
    expect(designPath('/settings/notifications')).toBe('/profile/notifications')
  })
  it('rejects off-site or malformed return destinations', () => {
    for (const value of [
      'https://example.test',
      '//example.test',
      '/\\example.test',
      '/\naccount',
      '/unrelated',
      ['nested'],
    ])
      expect(designPath(value)).toBe('/domains')
  })
  it('maps MFA, provider and verification flows into the prototype', () => {
    expect(
      pathForFlow({ id: 'mfa_authenticate', types: ['totp', 'recovery_codes'] }, 'recovery_codes'),
    ).toBe('/account/authenticate/recovery-codes')
    expect(
      pathForPendingFlow({ data: { flows: [{ id: 'provider_signup', is_pending: true }] } }),
    ).toBe('/account/provider/signup')
    expect(
      pathForPendingFlow({ data: { flows: [{ id: 'verify_email', is_pending: true }] } }),
    ).toBe('/account/verify-email')
    expect(
      pathForReauthentication({
        status: 401,
        meta: { is_authenticated: true },
        data: { flows: [{ id: 'mfa_reauthenticate', types: ['webauthn'] }] },
      }),
    ).toBe('/account/reauthenticate/webauthn')
    expect(pathForPendingFlow({ data: { flows: [{ id: 'login' }] } })).toBe(null)
  })
})
describe('account report preferences', () => {
  it('uses independent default configurations and retains false settings', () => {
    const first = reportPreferences({}),
      second = reportPreferences({})
    first.internet_nl_web_ipv6.visible = false
    expect(second.internet_nl_web_ipv6.visible).toBe(true)
    const saved = reportPreferences({
      internet_nl_web_ipv6: { visible: false, show_dynamic_average: false },
    })
    expect(saved.internet_nl_web_ipv6).toEqual({ visible: false, show_dynamic_average: false })
    expect(saved.internet_nl_mail_ipv6_mx_address).toHaveProperty('visible')
  })
})
describe('pending authentication transitions', () => {
  const pending = {
    status: 401,
    meta: { is_authenticated: false },
    data: {
      flows: [{ id: 'mfa_authenticate', is_pending: true, types: ['totp', 'recovery_codes'] }],
    },
  }
  it('retains the selected recovery factor after a session refresh', () => {
    expect(
      designAuthRedirect(pending, {
        path: '/account/authenticate/recovery-codes',
        fullPath: '/account/authenticate/recovery-codes?next=original',
        query: { next: '/scans' },
      }),
    ).toBe(null)
  })
  it('preserves the original return destination across a second factor', () => {
    expect(
      designAuthRedirect(pending, {
        path: '/account/login',
        fullPath: '/account/login',
        query: { next: '/scans' },
      }),
    ).toEqual({ path: '/account/authenticate/totp', query: { next: '/scans' } })
  })
  it('opens the required reauthentication method when the flow changes', () => {
    const message = {
      status: 401,
      meta: { is_authenticated: true },
      data: { flows: [{ id: 'mfa_reauthenticate', is_pending: true, types: ['totp'] }] },
    }
    expect(
      designAuthRedirect(message, {
        path: '/account/reauthenticate',
        fullPath: '/account/reauthenticate',
        query: { next: '/account/email' },
      }),
    ).toEqual({
      path: '/account/reauthenticate/totp',
      query: { next: '/profile/authentication/email' },
    })
  })
  it('resolves both existing account translations and prototype source strings', () => {
    const i18n = createDesignI18n('nl')
    expect(i18n.global.t('authentication.login.title')).toBe('Inloggen')
    expect(i18n.global.t('Two-factor authentication')).toBe('Tweefactorauthenticatie')
    expect(createDesignI18n('en').global.t('authentication.login.title')).toBe('Login')
  })
})
