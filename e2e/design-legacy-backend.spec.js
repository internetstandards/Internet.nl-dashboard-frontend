import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { backendCookieName } from '../tools/backend-proxy.mjs'

test.use({ baseURL: 'http://localhost:4173' })

// Exercise the deployed API contract against real sessions, lists and writes.
// Only strip the new adapter fields and translate staged writes to old responses.
async function olderBackend(page) {
  let metadata
  const calls = { metadata: 0, batches: 0, writes: 0 }
  await page.route('https://matomo.internet.nl/**', (route) => route.abort())
  await page.route('**/api/v1/allauth/browser/v1/**', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    if (json.data?.user) {
      const { account_id, account_name, is_superuser, ...user } = json.data.user
      metadata = {
        is_authenticated: json.meta.is_authenticated,
        account_id,
        account_name,
        is_superuser,
      }
      json.data.user = user
    }
    await route.fulfill({ response, json })
  })
  await page.route('**/api/v1/session/status', async (route) => {
    calls.metadata++
    expect(metadata?.is_authenticated).toBe(true)
    await route.fulfill({ json: metadata })
  })
  await page.route('**/api/v1/urllists/domain-batches**', async (route) => {
    calls.batches++
    await route.fulfill({ status: 405, json: { detail: 'Method not allowed' } })
  })
  return calls
}

async function signIn(page) {
  await page.goto('/account/login?next=%2Fdomains')
  await page.locator('#login-identifier').fill('browser-design-legacy')
  await page.locator('#login-password').fill('browser-test-password')
  await page.locator('form').getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page).toHaveURL(/\/domains(?:\?|$)/)
}

test('older remote backends load real lists, account privileges and direct imports', async ({
  page,
  context,
}) => {
  const calls = await olderBackend(page)
  // Fulfil the old import contract while actually updating the disposable database.
  await page.route(
    /\/api\/v1\/urllists(?:\/\d+\/(?:urls|spreadsheets)|\/import-spreadsheets)$/,
    async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      calls.writes++
      const response = await route.fetch()
      expect(response.status()).toBe(202)
      const batch = await response.json()
      const path = `/api/v1/urllists/domain-batches/${batch.id}`
      await expect
        .poll(async () => (await (await page.request.get(path)).json()).status)
        .toBe('review')
      const csrf = (await context.cookies()).find(
        (cookie) => cookie.name === backendCookieName('http://127.0.0.1:18765', 'csrftoken'),
      )
      const confirmation = await page.request.post(`${path}/confirm`, {
        headers: { 'X-CSRFToken': csrf.value },
        data: {},
      })
      expect(confirmation.ok()).toBe(true)
      await expect
        .poll(async () => (await (await page.request.get(path)).json()).status)
        .toBe('completed')
      await route.fulfill({ status: 201, json: { success: true, error: false, state: 'success' } })
    },
  )
  await signIn(page)
  await expect(page.getByRole('button', { name: 'Profile', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Admin', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Public websites/ })).toBeVisible()
  await expect(page.locator('.design-domain-list')).toHaveCount(3)
  await expect(page.getByText('No domain lists yet', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Recent imports', exact: true })).toHaveCount(0)
  await expect.poll(() => calls.batches).toBe(1)
  expect(calls.metadata).toBe(1)

  await page.getByRole('button', { name: 'New list', exact: true }).click()
  await page.getByRole('textbox', { name: 'List name', exact: true }).fill('Legacy direct imports')
  await page.getByRole('button', { name: 'Create list', exact: true }).click()
  const list = page
    .locator('.design-domain-list')
    .filter({ has: page.locator('.design-list-name', { hasText: 'Legacy direct imports' }) })
  await list.getByRole('button', { name: 'Add domains', exact: true }).click()
  await expect(
    page.getByText('This backend adds domains directly. Check your input before submitting.'),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check domains', exact: true })).toHaveCount(0)
  await page
    .getByRole('textbox', { name: 'Domain names', exact: true })
    .fill('internet.nl\nexample.org')
  await page.getByRole('dialog').getByRole('button', { name: 'Add domains', exact: true }).click()
  await expect(
    page.getByText('Import submitted. Refresh the list to see the results.', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(list.getByText('internet.nl', { exact: true })).toBeVisible()
  await expect(list.getByText('example.org', { exact: true })).toBeVisible()
  expect(calls.batches).toBe(1)

  await page.getByRole('button', { name: 'Import spreadsheet', exact: true }).click()
  await page.getByLabel('Spreadsheet file', { exact: true }).setInputFiles({
    name: 'legacy.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Domain,Tags,List\nexample.nl,legacy,Legacy CSV list\n'),
  })
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Import spreadsheet', exact: true })
    .click()
  await expect(
    page.getByText('Import submitted. Refresh the list to see the results.', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Legacy CSV list/ })).toBeVisible()
  expect(calls.writes).toBe(2)
  expect(calls.batches).toBe(1)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Legacy direct imports/ })).toBeVisible()
  await expect(page.locator('.v-alert[role="alert"]')).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('missing account metadata shows a retry instead of an empty account', async ({ page }) => {
  await olderBackend(page)
  await page.route('**/api/v1/session/status', (route) => route.fulfill({ status: 503 }))
  await signIn(page)
  await expect(
    page.getByText('Unable to load the dashboard account.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByText('No domain lists yet', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New list', exact: true })).toHaveCount(0)
  await page.unroute('**/api/v1/session/status')
  // Recover using the modern adapter on the next Allauth session refresh.
  await page.unroute('**/api/v1/allauth/browser/v1/**')
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Public websites/ })).toBeVisible()
  await expect(
    page.getByText('Unable to load the dashboard account.', { exact: false }),
  ).toHaveCount(0)
})
