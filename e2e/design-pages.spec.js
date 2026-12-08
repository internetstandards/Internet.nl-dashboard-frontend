import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { backendCookieName } from '../tools/backend-proxy.mjs'
test.use({ actionTimeout: 15000, baseURL: 'http://localhost:4173' })

async function accessible(page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  )
  const result = await new AxeBuilder({ page }).analyze()
  expect(
    result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({ target: n.target, message: n.failureSummary })),
    })),
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
async function login(
  page,
  user = 'design-auth',
  next = '/account',
  password = 'browser-test-password',
) {
  await page.goto(`/account/login?next=${encodeURIComponent(next)}`)
  await page.locator('#login-identifier').fill(`browser-${user}`)
  await page.locator('#login-password').fill(password)
  const response = page.waitForResponse(
    (result) => result.url().endsWith('/auth/login') && result.request().method() === 'POST',
  )
  await page.locator('form').getByRole('button', { name: 'Login', exact: true }).click()
  await response
}
function totp(secret) {
  let bits = ''
  for (const char of secret.replace(/=/g, ''))
    bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
      .indexOf(char.toUpperCase())
      .toString(2)
      .padStart(5, '0')
  const bytes = Buffer.from((bits.match(/.{8}/g) || []).map((x) => parseInt(x, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const hash = createHmac('sha1', bytes).update(counter).digest(),
    offset = hash.at(-1) & 15
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0')
}
test.beforeEach(async ({ page }) => {
  await page.route('https://matomo.internet.nl/**', (route) => route.abort())
})
for (const skin of ['internetnl', 'neutral'])
  for (const mode of ['light', 'dark']) {
    test(`public pages ${skin} ${mode} are accessible on desktop and mobile`, async ({
      page,
    }, info) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      for (const [path, title] of [
        ['home', 'Internet standards dashboard'],
        ['demo', 'Demo'],
        ['account/login', 'Login'],
        ['signup', 'Access request'],
        ['unsubscribe', 'Unsubscribe'],
      ]) {
        await page.goto(`/${path}?skin=${skin}&mode=${mode}`)
        await expect(page.locator('h1')).toBeVisible()
        if (path === 'home')
          await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
        await accessible(page)
      }
      await page.goto(`/demo?skin=${skin}&mode=${mode}`)
      await page
        .getByRole('button', { name: /^Enlarge screenshot:/ })
        .first()
        .click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await accessible(page)
      await page.getByRole('button', { name: 'Next screenshot', exact: true }).click()
      await page.getByRole('button', { name: 'Close', exact: true }).click()
      await page.setViewportSize({ width: 390, height: 844 })
      for (const path of ['home', 'demo', 'account/login', 'signup', 'unsubscribe']) {
        await page.goto(`/${path}?skin=${skin}&mode=${mode}`)
        await expect(page.locator('h1')).toBeVisible()
        await accessible(page)
      }
      await page.screenshot({ path: info.outputPath(`public-${skin}-${mode}.png`), fullPage: true })
      expect(errors).toEqual([])
    })
  }
test('prototype login handles errors, safe return URLs and explicit logout', async ({ page }) => {
  await login(page, 'design-auth', '/profile/notifications', 'wrong-password')
  await expect(page.locator('.design-form-errors')).toBeVisible()
  await accessible(page)
  await page.locator('#login-password').fill('browser-test-password')
  await page.locator('form').getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/notifications/)
  await page.goto('/account/logout')
  await accessible(page)
  await page.getByRole('button', { name: 'Logout', exact: true }).click()
  await expect(page).toHaveURL(/\/home/)
  const session = await page.request.get('/api/v1/allauth/browser/v1/auth/session')
  expect(session.status()).toBe(401)
  await login(page, 'design-auth', '//example.invalid/stolen')
  await expect(page).toHaveURL(/\/domains(?:\?|$)/)
})
test('notification and metric preferences save through the existing API and survive reload', async ({
  page,
}) => {
  await login(page, 'design-settings', '/profile/notifications')
  await page.getByLabel('Addressee, first name', { exact: true }).fill('Browser')
  await page.getByLabel('Addressee, last name', { exact: true }).fill('Settings')
  await page
    .getByLabel('E-mail address', { exact: true })
    .fill('browser-design-settings@example.test')
  const language = page.getByRole('combobox', { name: 'E-mail language', exact: true })
  await language.focus()
  await language.press('ArrowDown')
  await page.getByRole('option', { name: 'English', exact: true }).click()
  await page.getByRole('button', { name: 'Save settings', exact: true }).click()
  await expect(page.getByText('Notification settings saved.', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Addressee, first name', { exact: true })).toHaveValue('Browser')
  await accessible(page)
  for (const type of ['web', 'mail']) {
    await page.goto(`/settings/${type}_metrics`)
    await page.getByRole('button', { name: 'IPv6', exact: true }).click()
    await page.getByRole('button', { name: 'Hide all metrics', exact: true }).first().click()
    await page.getByRole('button', { name: 'Save settings', exact: true }).click()
    await expect(page.getByText('Report preferences saved.', { exact: true })).toBeVisible()
    const settings = await (await page.request.get('/api/v1/settings/account/report')).json()
    expect(
      settings[type === 'web' ? 'internet_nl_web_ipv6' : 'internet_nl_mail_dashboard_ipv6'].visible,
    ).toBe(false)
    await page.reload()
    await page.getByRole('button', { name: 'IPv6', exact: true }).click()
    await expect(
      page.locator('.v-expansion-panel--active .v-checkbox').getByRole('checkbox').first(),
    ).not.toBeChecked()
    await accessible(page)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of [
    'settings/notifications',
    'settings/web_metrics',
    'account/email',
    'account/password/change',
    'account/2fa',
    'account/providers',
  ]) {
    await page.goto(`/${path}?mode=dark`)
    await expect(page.locator('h1')).toBeVisible()
    await accessible(page)
  }
})
test('MFA login, recovery codes and reauthentication stay inside the prototype', async ({
  page,
  context,
}) => {
  await login(page, 'design-mfa', '/profile/notifications')
  await expect(page).toHaveURL(/\/account\/authenticate\/totp/)
  // Another localhost app can change/delete these cookies, regardless of port.
  await context.addCookies([
    { name: 'sessionid', value: 'another-local-app-session', url: 'http://localhost:4173' },
    { name: 'csrftoken', value: 'another-local-app-csrf', url: 'http://localhost:4173' },
  ])
  await page.reload()
  await expect(page.locator('#auth-totp-code')).toBeVisible()
  await context.clearCookies({ name: 'sessionid' })
  await context.clearCookies({ name: 'csrftoken' })
  await accessible(page)
  await page.locator('#auth-totp-code').fill(totp('JBSWY3DPEHPK3PXP'))
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/notifications/)
  await page.goto('/account/2fa')
  await expect(page.getByText('Authenticator app is active.', { exact: true })).toBeVisible()
  await accessible(page)
  await page.getByRole('link', { name: 'Generate', exact: true }).click()
  await accessible(page)
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await expect(page).toHaveURL(/\/recovery-codes(?:\?|$)/)
  await expect(page.locator('pre')).not.toBeEmpty()
  await accessible(page)
  const code = (await page.locator('pre').innerText()).split('\n')[0]
  await page.goto('/account/logout')
  await page.getByRole('button', { name: 'Logout', exact: true }).click()
  await login(page, 'design-mfa', '/scans')
  await expect(page).toHaveURL(/\/account\/authenticate\/(totp|recovery-codes)/)
  if (new URL(page.url()).pathname.endsWith('/recovery-codes'))
    await page.getByRole('link', { name: 'Authenticator app', exact: true }).click()
  await expect(page).toHaveURL(/\/account\/authenticate\/totp/)
  await page.getByRole('link', { name: 'Use a recovery code', exact: true }).click()
  await page.locator('#auth-recovery-code').fill(code)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/scans(?:\?|$)/)
  await page.goto('/account/reauthenticate?next=%2Faccount%2Femail')
  await page.locator('#reauth-password').fill('browser-test-password')
  await page.getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/authentication\/email(?:\?|$)/)
})
test('a lost MFA session displays a restart action instead of silently rejecting codes', async ({
  page,
  context,
}) => {
  await login(page, 'design-mfa', '/scans')
  await expect(page).toHaveURL(/\/account\/authenticate\//)
  await page.goto('/account/authenticate/totp?next=%2Fscans')
  await page.waitForLoadState('networkidle')
  await expect(page.locator('#auth-totp-code')).toBeVisible()
  await context.clearCookies({ name: backendCookieName('http://127.0.0.1:18765', 'sessionid') })
  const failed = page.waitForResponse((response) =>
    response.url().endsWith('/auth/2fa/authenticate'),
  )
  await page.locator('#auth-totp-code').fill('000000')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const response = await (await failed).json()
  expect(response.meta.is_authenticated).toBe(null)
  await expect(
    page.getByText('Your sign-in session expired or was reset. Start sign-in again.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.locator('#auth-totp-code')).toHaveCount(0)
  await accessible(page)
  await page.getByRole('link', { name: 'Sign in again', exact: true }).click()
  await expect(page).toHaveURL(/\/account\/login/)
  expect(new URL(page.url()).searchParams.get('next')).toBe('/scans')
})
test('password recovery validates a real reset key and signs in with the new password', async ({
  page,
}) => {
  const { reset_key } = JSON.parse(readFileSync('.cache/e2e-auth-fixtures.json', 'utf8'))
  await page.goto('/account/password/reset')
  await page.locator('#password-reset-email').fill('browser-design-reset@example.test')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(
    page.getByText('Password reset instructions were sent if your account exists.', {
      exact: true,
    }),
  ).toBeVisible()
  await page.goto(`/account/password/reset/key/${reset_key}`)
  await page.locator('#password-reset-new-1').fill('browser-new-recovery-password')
  await page.locator('#password-reset-new-2').fill('browser-new-recovery-password')
  await accessible(page)
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(page).toHaveURL(/\/account\/login/)
  await login(page, 'design-reset', '/domains', 'browser-new-recovery-password')
  await expect(page).toHaveURL(/\/domains(?:\?|$)/)
})
test('passkey setup, rename and passwordless login use a browser authenticator', async ({
  page,
  context,
}) => {
  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  await login(page, 'design-passkey', '/account/2fa/webauthn/add')
  await page.locator('#webauthn-name').fill('Browser passkey')
  await page.getByLabel('Passwordless (passkey)', { exact: true }).check()
  await page.getByRole('button', { name: 'Add key', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/authentication\/2fa\/(recovery-codes|webauthn)(?:\?|$)/)
  await page.goto('/account/2fa/webauthn')
  await expect(page.locator('tbody')).toContainText('Browser passkey')
  await accessible(page)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Renamed browser passkey')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('tbody')).toContainText('Renamed browser passkey')
  await page.goto('/account/logout')
  await page.getByRole('button', { name: 'Logout', exact: true }).click()
  await page.goto('/account/login?next=%2Fprofile%2Fnotifications')
  await page.getByRole('button', { name: 'Sign in using Passkey', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/notifications/)
})
test('access requests submit the existing payload and unsubscribe requires confirmation', async ({
  page,
}) => {
  await page.goto('/signup')
  for (const [field, value] of [
    ['Name', 'Browser applicant'],
    ['Email', 'applicant@example.test'],
    ['Mobile phone number', '0612345678'],
    ['Organization name', 'Browser organisation'],
  ]) {
    await page.getByRole('textbox', { name: field, exact: true }).fill(value)
  }
  const organisation = page.getByRole('combobox', { name: 'Nature of organization', exact: true })
  await organisation.focus()
  await organisation.press('ArrowDown')
  await page.getByRole('option').first().click()
  await page.locator('textarea').fill('Testing access request workflow')
  await page.getByLabel('Intended usage frequency', { exact: true }).fill('Monthly')
  await page
    .getByLabel('To prevent automated sign-ups: what is the answer to 23 * 2 - 4?', { exact: true })
    .fill('42')
  await page.getByRole('checkbox').check()
  const submitted = page.waitForResponse(
    (r) => r.url().endsWith('/api/v1/signup') && r.request().method() === 'POST',
  )
  await page.locator('form').getByRole('button', { name: /./ }).last().click()
  expect((await submitted).status()).toBe(202)
  const calls = []
  await page.route('**/api/v1/mail/unsubscriptions', async (route) => {
    calls.push(route.request().postDataJSON())
    await route.fulfill({ status: 204 })
  })
  await page.goto('/unsubscribe?feed=scans&unsubscribe_code=browser-code')
  expect(calls).toHaveLength(0)
  await accessible(page)
  await page.locator('form').getByRole('button').click()
  await expect.poll(() => calls.length).toBe(1)
  expect(calls).toEqual([{ feed: 'scans', unsubscribe_code: 'browser-code' }])
})

test('email verification, password changes and TOTP setup use real Allauth operations', async ({
  page,
}) => {
  const { verification_key } = JSON.parse(readFileSync('.cache/e2e-auth-fixtures.json', 'utf8'))
  await login(page, 'design-auth', '/account/email')
  await expect(page.getByRole('heading', { name: 'Email Addresses', exact: true })).toBeVisible()
  await page.goto(`/account/verify-email/${verification_key}`)
  await page.getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/authentication\/email/)
  const verified = page.locator('tbody tr').filter({ hasText: 'verify-auth@example.test' })
  await expect(verified.getByText('Yes', { exact: true })).toBeVisible()
  await page.locator('#new-email').fill('secondary-auth@example.test')
  await page.locator('form').getByRole('button', { name: 'Add', exact: true }).click()
  const secondary = page.locator('tbody tr').filter({ hasText: 'secondary-auth@example.test' })
  await expect(secondary).toBeVisible()
  await accessible(page)
  await secondary.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(secondary).toHaveCount(0)
  await page.goto('/account/2fa/totp/activate')
  await expect(page.locator('#totp-secret')).not.toHaveValue('')
  const secret = await page.locator('#totp-secret').inputValue()
  expect(secret).not.toBe('')
  await accessible(page)
  await page.locator('#totp-code').fill(totp(secret))
  await page.getByRole('button', { name: 'Activate', exact: true }).click()
  await expect(page.getByText('Authenticator app is active.', { exact: true })).toBeVisible()
  await page.goto('/account/2fa/totp/deactivate')
  await page.getByRole('button', { name: 'Deactivate', exact: true }).click()
  await expect(page.getByText('Authenticator app is not active.', { exact: true })).toBeVisible()
  await page.goto('/account/password/change')
  await page.locator('#password-change-current').fill('browser-test-password')
  await page.locator('#password-change-new-1').fill('NorthHarbor!8294_River')
  await page.locator('#password-change-new-2').fill('NorthHarbor!8294_River')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Account Security', exact: true })).toBeVisible()
})

test('provider redirects preserve the prototype callback and closed signup shows the access request', async ({
  page,
}) => {
  await page.goto('/account/signup')
  await expect(page).toHaveURL(/\/account\/login/)
  await expect(
    page.getByText('Account registration is closed. You can request access to the dashboard.', {
      exact: false,
    }),
  ).toBeVisible()
  await page.route('**/api/v1/allauth/browser/v1/config', async (route) => {
    const response = await route.fetch()
    const data = await response.json()
    data.data.socialaccount = {
      providers: [{ id: 'oidc-demo', name: 'Example identity provider' }],
    }
    await route.fulfill({ response, json: data })
  })
  let submitted
  await page.route('**/api/v1/allauth/browser/v1/auth/provider/redirect', async (route) => {
    submitted = new URLSearchParams(route.request().postData())
    await route.fulfill({
      status: 302,
      headers: { location: '/account/provider/callback?error=access_denied' },
    })
  })
  await page.goto('/account/login?next=%2Fscans')
  await page.getByRole('button', { name: 'Example identity provider', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Third-party Login Failure', exact: true }),
  ).toBeVisible()
  expect(submitted.get('callback_url')).toBe(
    'http://localhost:4173/account/provider/callback?next=%2Fscans',
  )
  expect(submitted.get('process')).toBe('login')
  await accessible(page)
})
