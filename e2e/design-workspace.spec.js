import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test.use({ actionTimeout: 15000 })

async function accessible(page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => {})),
    ),
  )
  const result = await new AxeBuilder({ page }).analyze()
  await test.info().attach('axe-report', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  })
  expect(
    result.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => ({ target: node.target, message: node.failureSummary })),
    })),
  ).toEqual([])
}
async function login(page, user = 'design-workspace', next = '/scans') {
  await page.goto(`/account/login?next=${encodeURIComponent(next)}`)
  await page.locator('#login-identifier').fill(`browser-${user}`)
  await page.locator('#login-password').fill('browser-test-password')
  await page
    .locator('form')
    .filter({ has: page.locator('#login-password') })
    .getByRole('button', { name: 'Login', exact: true })
    .click()
  await expect(page).toHaveURL(
    (url) => url.pathname === new URL(next, 'http://frontend.test').pathname,
  )
}
async function select(page, label, option) {
  const input = page.getByRole('combobox', { name: label, exact: true })
  await input.focus()
  await input.press('ArrowDown')
  await page.getByRole('option', { name: option, exact: true }).click()
}
test.beforeEach(async ({ page }) => {
  await page.route('https://matomo.internet.nl/**', (route) => route.abort())
})

for (const skin of ['internetnl', 'neutral'])
  for (const mode of ['light', 'dark']) {
    test(`shared report ${skin} ${mode} has charts, metric details and accessible controls`, async ({
      page,
    }, info) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.goto(`/shared/report/design-public-web?skin=${skin}&mode=${mode}`)
      await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
      await expect(page.getByText('internet.nl', { exact: true })).toBeVisible()
      await expect(
        page.getByRole('heading', { name: 'Standards adoption', exact: true }),
      ).toBeVisible()
      await accessible(page)
      await select(page, 'Metric category', 'IPv6')
      await page
        .getByRole('button', { name: /^internet\.nl, .*Passed\. Show details\.$/ })
        .first()
        .click()
      await expect(
        page.getByRole('dialog').getByText('example evidence', { exact: false }),
      ).toBeVisible()
      await accessible(page)
      await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
      const initialColumns = await page.locator('.design-report-table thead th').count()
      await page.getByRole('button', { name: 'Visible metrics', exact: true }).click()
      await accessible(page)
      await page.getByRole('dialog').getByRole('checkbox').first().uncheck()
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      await expect(page.locator('.design-report-table thead th')).toHaveCount(initialColumns - 1)
      const download = page.waitForEvent('download')
      await page
        .getByRole('button', { name: /^Download chart / })
        .first()
        .click()
      expect((await download).suggestedFilename()).toMatch(/\.png$/)
      await page.screenshot({ path: info.outputPath(`shared-${skin}-${mode}.png`), fullPage: true })
      expect(errors).toEqual([])
    })
  }
test('shared report access codes, comparison, filtering and wide tables use the real API', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1050 })
  await page.goto('/shared/report/design-protected-web')
  await expect(page.getByText('This shared report requires an access code.')).toBeVisible()
  const code = page.getByLabel('Access code for Public websites', { exact: true })
  await code.fill('incorrect-code')
  await page.getByRole('button', { name: 'Open report', exact: true }).click()
  await expect(page.getByText('The access code was not accepted.')).toBeVisible()
  await code.fill('browser-share-code')
  await page.getByRole('button', { name: 'Open report', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
  await page
    .getByRole('textbox', { name: 'Compare with a shared report link or code' })
    .fill('http://localhost:5173/shared/report/design-previous-web')
  await page.getByRole('button', { name: 'Compare reports', exact: true }).click()
  await expect(page).toHaveURL(/design-protected-web\/design-previous-web/)
  await expect(page.getByText('Previous: 0%', { exact: true })).toBeVisible()
  await select(page, 'Result filter', 'Improved')
  await expect(page.locator('.design-report-table tbody tr')).toHaveCount(1)
  await select(page, 'Chart format', 'Donut charts')
  await page.getByLabel('Combine reports as an average', { exact: true }).check()
  await expect(page.locator('.design-donut-grid .design-chart')).toHaveCount(5)
  await page.getByText('Show chart data', { exact: true }).first().click()
  await page.getByLabel('Use full page width', { exact: true }).check()
  expect((await page.locator('#design-content').boundingBox()).width).toBeGreaterThan(1280)
  await accessible(page)
  await page.getByRole('button', { name: 'Remove comparison', exact: true }).click()
  await expect(page).not.toHaveURL(/design-previous-web/)
  await expect(page.locator('.design-report-table tbody tr')).toHaveCount(3)
})
test('shared reports work on phones and tablets in both colour modes', async ({ page }, info) => {
  for (const width of [390, 768])
    for (const mode of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`/shared/report/design-public-web?skin=internetnl&mode=${mode}`)
      await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      )
      await accessible(page)
      await page.screenshot({
        path: info.outputPath(`shared-${width}-${mode}.png`),
        fullPage: true,
      })
    }
})
test('scan monitor loads history, cancels with confirmation and opens prototype reports', async ({
  page,
}) => {
  await login(page)
  await expect(page.getByRole('heading', { name: 'Scan monitor', exact: true })).toBeVisible()
  const active = page
    .locator('.design-scan-card')
    .filter({ has: page.getByRole('button', { name: 'Cancel scan', exact: true }) })
  await expect(active).toHaveCount(1)
  await active.getByText('Scan history', { exact: true }).click()
  await expect(active.locator('.design-scan-history')).toBeVisible()
  await accessible(page)
  await active.getByRole('button', { name: 'Cancel scan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cancel this scan?', exact: true })).toBeVisible()
  await accessible(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel scan', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cancel scan', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Cancel scan', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Open report', exact: true }).click()
  await expect(page).toHaveURL(/\/report\/\d+/)
  await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
})
test('administration is hidden and never fetches admin data without superuser access', async ({
  page,
}) => {
  const requests = []
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/admin/')) requests.push(request.url())
  })
  await page.goto('/user-statistics')
  await expect(page.locator('#login-identifier')).toBeVisible()
  expect(requests).toEqual([])
  await login(page, 'design-workspace', '/user-statistics')
  await expect(page.getByText('Administrator access is required to view this page.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Admin', exact: true })).toHaveCount(0)
  expect(requests).toEqual([])
  await accessible(page)
})
test('admin account switching refreshes allauth and separates cached account data', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1050 })
  await login(page, 'design-admin', '/switch-account')
  await page
    .getByRole('textbox', { name: 'Find an account or user' })
    .fill('Browser design-workspace')
  await page
    .getByRole('button', { name: 'Switch account to Browser design-workspace', exact: true })
    .click()
  await expect(
    page.getByText('Current account: Browser design-workspace', { exact: true }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Domains', exact: true }).first().click()
  await expect(page.getByRole('button', { name: /^Public websites/ })).toBeVisible()
  const state = await (await page.request.get('/api/v1/allauth/browser/v1/auth/session')).json()
  expect(state.data.user.is_superuser).toBe(true)
  const accounts = await (await page.request.get('/api/v1/admin/accounts')).json()
  expect(state.data.user.account_id).toBe(accounts.current_account.id)
  await page.goto('/switch-account')
  await page.getByRole('textbox', { name: 'Find an account or user' }).fill('Browser design-admin')
  await page
    .getByRole('button', { name: 'Switch account to Browser design-admin', exact: true })
    .click()
  await expect(
    page.getByText('Current account: Browser design-admin', { exact: true }),
  ).toBeVisible()
  await accessible(page)
})
test('admin creates users in existing and new accounts, including credential checks', async ({
  page,
}) => {
  await login(page, 'design-admin', '/add-user')
  await page
    .getByRole('combobox', { name: 'Select an account', exact: true })
    .fill('Browser design-workspace')
  await page.getByRole('option', { name: /Browser design-workspace$/ }).click()
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('prototype-existing-user')
  await page
    .getByRole('textbox', { name: 'Email address', exact: true })
    .fill('existing@example.nl')
  await page.getByLabel('Password', { exact: true }).fill('prototype-test-password')
  await accessible(page)
  await page.getByRole('button', { name: 'Create user', exact: true }).click()
  await expect(page.getByText('User prototype-existing-user created.')).toBeVisible()
  await select(page, 'Account setup', 'New account')
  await page
    .getByRole('textbox', { name: 'Account name', exact: true })
    .fill('Prototype created account')
  await page.getByRole('textbox', { name: 'API username', exact: true }).fill('test-api-user')
  await page.getByLabel('API password', { exact: true }).fill('test-api-password')
  await page.getByRole('button', { name: 'Check API credentials', exact: true }).click()
  await expect(page.getByText('Unable to connect with these API credentials.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('prototype-new-user')
  await page.getByRole('textbox', { name: 'Email address', exact: true }).fill('new@example.nl')
  await page.getByLabel('Password', { exact: true }).fill('prototype-test-password')
  await page.getByRole('button', { name: 'Create user', exact: true }).click()
  await expect(page.getByText('User prototype-new-user created.')).toBeVisible()
  const accounts = await (await page.request.get('/api/v1/admin/accounts')).json()
  expect(
    accounts.accounts.find((account) => account.name === 'Prototype created account').users,
  ).toContain('prototype-new-user')
})
test('all admin pages support light/dark, mobile layouts, statistics filters and Axe', async ({
  page,
}, info) => {
  await login(page, 'design-admin', '/switch-account')
  const pages = [
    ['switch-account', 'Switch account'],
    ['add-user', 'Add user'],
    ['usage-statistics', 'Usage statistics'],
    ['action-statistics', 'Action statistics'],
    ['user-statistics', 'User statistics'],
  ]
  for (const mode of ['light', 'dark'])
    for (const [path, title] of pages) {
      const loaded = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
            `/api/v1/admin/${path.endsWith('-statistics') ? path : 'accounts'}` &&
          response.request().method() === 'GET',
      )
      await page.goto(`/${path}?skin=internetnl&mode=${mode}`)
      expect((await loaded).status()).toBe(200)
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
      await expect(page.getByRole('progressbar', { name: 'Loading', exact: true })).toHaveCount(0)
      await accessible(page)
      await page.screenshot({ path: info.outputPath(`${path}-${mode}.png`), fullPage: true })
    }
  await page.getByLabel('Start date', { exact: true }).fill('2000-01-01')
  await page.getByLabel('End date', { exact: true }).fill('2099-12-31')
  await page.getByRole('spinbutton', { name: 'Max records', exact: true }).fill('2')
  const response = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/admin/user-statistics?') &&
      response.url().includes('maxRecords=2'),
  )
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click()
  expect((await (await response).json()).max_records).toBe(2)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [path, title] of pages) {
    await page.goto(`/${path}?skin=internetnl&mode=dark`)
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page.getByRole('progressbar', { name: 'Loading', exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await accessible(page)
  }
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  const drawer = page.locator('#design-navigation')
  await drawer.getByRole('button', { name: 'Administration', exact: true }).click()
  await expect(drawer.getByRole('link', { name: 'Switch account', exact: true })).toBeVisible()
  await accessible(page)
  await drawer.getByRole('link', { name: 'Switch account', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Switch account', exact: true })).toBeVisible()
})

test('published collections and latest-report links open prototype reports', async ({
  page,
  context,
}) => {
  await login(page, 'design-workspace', '/reports')
  const session = await (await page.request.get('/api/v1/allauth/browser/v1/auth/session')).json()
  const report = await (await page.request.get('/api/v1/public-reports/design-public-web')).json()
  await context.clearCookies()
  await page.goto(`/published/${session.data.user.account_id}`)
  await expect(page.getByRole('heading', { name: 'Published reports', exact: true })).toBeVisible()
  await expect(
    page.getByRole('link', { name: /^Open report for Public websites from / }).first(),
  ).toBeVisible()
  await accessible(page)
  await page.goto(`/latest/${report.urllist_id}/web`)
  await expect(page).toHaveURL(/\/shared\/report\/design-public-web/)
  await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
})

test('private reports retain sharing controls and refresh the shared link after changes', async ({
  page,
}) => {
  await login(page, 'design-workspace', '/reports')
  await page
    .getByRole('link', { name: /^Open report for Public websites from / })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Stop sharing', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Share report', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Share report', exact: true }).click()
  const link = page.getByRole('textbox', { name: 'Report link', exact: true })
  await expect(link).toBeVisible()
  const original = await link.inputValue()
  await page.getByRole('textbox', { name: 'Access code', exact: true }).fill('updated-share-code')
  await page.getByRole('button', { name: 'Save access code', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Save access code', exact: true })).not.toHaveClass(
    /v-btn--loading/,
  )
  const code = original.split('/').at(-1)
  const protectedReport = await page.request.get(`/api/v1/public-reports/${code}`)
  expect(protectedReport.status()).toBe(403)
  const opened = await page.request.post(`/api/v1/public-reports/${code}`, {
    data: { share_code: 'updated-share-code' },
  })
  expect(opened.status()).toBe(200)
  await page.getByRole('button', { name: 'Change share link', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click()
  await expect(link).not.toHaveValue(original)
  await accessible(page)
})
