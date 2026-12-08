import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test.use({ actionTimeout: 15000 })

async function expectAccessible(page) {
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
    result.violations.map((item) => ({
      rule: item.id,
      nodes: item.nodes.map((node) => ({ target: node.target, failure: node.failureSummary })),
    })),
  ).toEqual([])
}
async function login(page, account = 'design', query = '') {
  await page.goto(`/account/login?next=${encodeURIComponent('/domains' + query)}`)
  await page.locator('#login-identifier').fill(`browser-${account}`)
  await page.locator('#login-password').fill('browser-test-password')
  await page
    .locator('form')
    .filter({ has: page.locator('#login-password') })
    .getByRole('button', { name: 'Login', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: 'Domains', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Public websites/ })).toBeVisible()
}
function list(page, name = 'Public websites') {
  return page
    .locator('.design-domain-list')
    .filter({ has: page.locator('.design-list-name', { hasText: name }) })
}
async function openList(page, name = 'Public websites') {
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(list(page, name).locator('.design-domain-cell').first()).toBeVisible()
  return list(page, name)
}
async function labelsDoNotOverlap(page) {
  const geometry = await page
    .getByRole('dialog')
    .locator('.design-field > label')
    .evaluateAll((labels) =>
      labels.map((label) => {
        const input = document.getElementById(label.htmlFor)
        const field = input.closest('.v-input').getBoundingClientRect()
        return {
          label: label.textContent,
          bottom: label.getBoundingClientRect().bottom,
          fieldTop: field.top,
        }
      }),
    )
  expect(geometry.length).toBeGreaterThan(0)
  for (const field of geometry)
    expect(field.bottom, field.label).toBeLessThanOrEqual(field.fieldTop)
}
test.beforeEach(async ({ page }) => {
  await page.route('https://matomo.internet.nl/**', (route) => route.abort())
})

for (const skin of ['internetnl', 'neutral']) {
  for (const mode of ['light', 'dark']) {
    test(`design ${skin} ${mode} has menu controls, clean lists and accessible list settings`, async ({
      page,
    }, info) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.setViewportSize({ width: 1440, height: 1050 })
      await login(page, `design-${skin}-${mode}`, `?skin=${skin}&mode=${mode}`)
      await expect(page.locator('.design-preview-bar')).toHaveCount(0)
      await expect(page.getByRole('combobox', { name: 'Skin', exact: true })).toHaveCount(0)
      await expect(
        page.getByText(
          /Try example data|WORKSPACE \/ DOMAINS|Bring your domains together|A domain can belong to multiple lists/,
        ),
      ).toHaveCount(0)
      await expect(page.locator('.design-brand img')).toHaveCount(skin === 'internetnl' ? 1 : 0)
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        'content',
        mode === 'dark'
          ? skin === 'internetnl'
            ? '#191919'
            : '#121212'
          : skin === 'internetnl'
            ? '#f5fafc'
            : '#FFFFFF',
      )
      await page.getByRole('button', { name: 'Profile', exact: true }).click()
      await page.getByRole('button', { name: 'Language: English', exact: true }).click()
      await expect(
        page.getByRole('menuitemradio', { name: 'Nederlands', exact: true }),
      ).toBeVisible()
      await expectAccessible(page)
      await page.keyboard.press('Escape')
      await expect(
        page.getByRole('dialog', { name: 'Profile options', exact: true }),
      ).not.toBeVisible()
      await page.getByRole('button', { name: 'Profile', exact: true }).click()
      await page.getByRole('button', { name: new RegExp('^Theme: ') }).click()
      await expect(page.getByRole('menuitemradio', { name: 'System', exact: true })).toBeVisible()
      await expect(
        page.getByRole('menuitemradio', { name: mode === 'dark' ? 'Dark' : 'Light', exact: true }),
      ).toHaveAttribute('aria-checked', 'true')
      await expectAccessible(page)
      await page.keyboard.press('Escape')
      await expect(
        page.getByRole('dialog', { name: 'Profile options', exact: true }),
      ).not.toBeVisible()
      const current = await openList(page)
      await expect(current.locator('.design-list-badges')).toHaveCount(0)
      await expectAccessible(page)
      await current.getByRole('button', { name: 'List settings', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'List', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Sharing', exact: true })).toBeVisible()
      const bounds = await page.getByRole('dialog').boundingBox()
      expect(bounds.width).toBeGreaterThanOrEqual(950)
      await labelsDoNotOverlap(page)
      await expectAccessible(page)
      await page.screenshot({ path: info.outputPath(`list-settings-${skin}-${mode}.png`) })
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await page.screenshot({
        path: info.outputPath(`domains-${skin}-${mode}.png`),
        fullPage: true,
      })
      expect(errors).toEqual([])
    })
  }
}

test('TanStack reuses the account list cache and invalidates it after list changes', async ({
  page,
}) => {
  const requests = []
  page.on('request', (request) => {
    if (request.method() === 'GET' && new URL(request.url()).pathname === '/api/v1/urllists')
      requests.push(request.url())
  })
  await login(page, 'design-query', '?skin=neutral&mode=light')
  expect(requests).toHaveLength(1)
  await page
    .getByRole('navigation', { name: 'Main navigation', exact: true })
    .getByRole('link', { name: 'Reports', exact: true })
    .click()
  await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Domains', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Public websites/ })).toBeVisible()
  await expect(page.locator('.design-brand img')).toHaveCount(0)
  expect(requests).toHaveLength(1)
  await page.getByRole('button', { name: 'New list', exact: true }).click()
  await page.getByRole('textbox', { name: 'List name', exact: true }).fill('Query cache list')
  await page.getByRole('button', { name: 'Create list', exact: true }).click()
  const current = list(page, 'Query cache list')
  await expect(
    current.getByRole('heading', { name: 'Your list is ready for its first domains' }),
  ).toBeVisible()
  expect(requests.length).toBeGreaterThan(1)
  await current.getByRole('button', { name: 'List settings', exact: true }).click()
  await page.getByRole('textbox', { name: 'List name', exact: true }).fill('Renamed cache list')
  await page.getByRole('button', { name: 'Save changes', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Renamed cache list/ })).toBeVisible()
  await list(page, 'Renamed cache list')
    .getByRole('button', { name: 'More actions for Renamed cache list' })
    .click()
  await page.getByRole('menuitem', { name: 'Delete list', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete list', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Renamed cache list/ })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Renamed cache list/ })).toHaveCount(0)
})

test('domain search and searchable multi-tag filtering are independent and combine', async ({
  page,
}) => {
  await login(page, 'design-filters')
  const current = await openList(page)
  const cells = current.locator('.design-domain-cell')
  const domains = current.getByRole('textbox', { name: 'Search domains', exact: true })
  const tags = current.getByRole('combobox', { name: 'Filter by tags', exact: true })
  await domains.fill('production')
  await expect(cells).toHaveCount(0)
  await domains.fill('')
  await tags.fill('prod')
  await expect(page.getByRole('option', { name: 'services', exact: true })).toHaveCount(0)
  await page.getByRole('option', { name: 'production', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(cells).toHaveCount(2)
  await domains.fill('PORTAL')
  await expect(cells).toHaveCount(0)
  await tags.fill('serv')
  await page.getByRole('option', { name: 'services', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(cells).toHaveCount(1)
  await expect(cells.first()).toHaveText('portal.example.nl')
  await expect(current.getByText('Matches any selected tag', { exact: true })).toBeVisible()
  await expectAccessible(page)
  await domains.fill('')
  await expect(cells).toHaveCount(3)
  await current.getByRole('button', { name: 'Remove filter production', exact: true }).click()
  await expect(cells).toHaveCount(1)
  await current.getByRole('button', { name: 'Remove filter services', exact: true }).click()
  await expect(cells).toHaveCount(3)
  await expectAccessible(page)
})

test('language and System/Light/Dark menus work on mobile, persist and preserve work', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await login(page, 'design-language', '?skin=internetnl&mode=system')
  await openList(page)
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#191919')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f5fafc')
  await page.getByRole('button', { name: 'Profile', exact: true }).click()
  await page.getByRole('button', { name: 'Theme: System', exact: true }).click()
  await expectAccessible(page)
  await page.getByRole('menuitemradio', { name: 'Dark', exact: true }).click()
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#191919')
  await page.getByRole('button', { name: 'Language: English', exact: true }).click()
  await expectAccessible(page)
  await page.getByRole('menuitemradio', { name: 'Nederlands', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl')
  await page.getByRole('button', { name: 'Profiel', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Domeinen', exact: true })).toBeVisible()
  await expect(page.getByText('internet.nl', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lijstinstellingen', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Lijst', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Delen', exact: true })).toBeVisible()
  await labelsDoNotOverlap(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await expectAccessible(page)
  await page.screenshot({ path: info.outputPath('mobile-list-settings-nl.png') })
  for (const width of [768, 1024]) {
    await page.setViewportSize({ width, height: 1024 })
    await labelsDoNotOverlap(page)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    await expectAccessible(page)
    await page.screenshot({ path: info.outputPath(`tablet-${width}-list-settings-nl.png`) })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Annuleren', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Domeinen', exact: true })).toBeVisible()
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#191919')
  await page.getByRole('button', { name: 'Profiel', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Thema: Donker', exact: true })).toBeVisible()
})

test('list and domain CRUD, staged corrections and tags use the real API', async ({ page }) => {
  await login(page, 'design-crud')
  await page.getByRole('button', { name: 'New list', exact: true }).click()
  await page.getByRole('textbox', { name: 'List name', exact: true }).fill('Prototype list')
  await page.getByRole('button', { name: 'Create list', exact: true }).click()
  const current = list(page, 'Prototype list')
  await expect(current.getByText('Your list is ready for its first domains')).toBeVisible()
  await current.getByRole('button', { name: 'Add domains', exact: true }).click()
  await page
    .getByRole('textbox', { name: 'Domain names', exact: true })
    .fill('internet.nl\nbroken\nexample.org')
  await page.getByRole('button', { name: 'Check domains', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review rejected rows' })).toBeVisible()
  await page.getByRole('button', { name: 'Resolve and add valid domains', exact: true }).click()
  await expect(page.getByText('Import completed. 2 domains added.', { exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Domain for row 2' }).fill('corrected.nl')
  await page.getByRole('button', { name: 'Check corrections', exact: true }).click()
  await page.getByRole('button', { name: 'Resolve and add valid domains', exact: true }).click()
  await expect(page.getByText('Import completed. 3 domains added.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(current.getByText('corrected.nl', { exact: true })).toBeVisible()
  const row = current.getByRole('row').filter({ hasText: 'corrected.nl' })
  await row.getByRole('checkbox').check()
  await current.getByRole('combobox', { name: 'Tag for selected domains' }).fill('production')
  await current.getByRole('combobox', { name: 'Tag for selected domains' }).press('Enter')
  await current.getByRole('button', { name: 'Add tag', exact: true }).click()
  await expect(row.getByText('production', { exact: true })).toBeVisible()
  await current.getByRole('button', { name: 'Edit domain corrected.nl', exact: true }).click()
  await page.getByRole('textbox', { name: 'Domain name', exact: true }).fill('renamed.nl')
  await page.getByRole('button', { name: 'Save domain', exact: true }).click()
  await expect(current.getByText('renamed.nl', { exact: true })).toBeVisible()
  await current.getByRole('button', { name: 'Delete domain renamed.nl', exact: true }).click()
  await page.getByRole('button', { name: 'Remove domains', exact: true }).click()
  await expect(current.getByText('renamed.nl', { exact: true })).toHaveCount(0)
})

test('CSV imports and explicit list replacement use the real API', async ({ page }) => {
  await login(page, 'design-imports')
  await page.getByRole('button', { name: 'Import spreadsheet', exact: true }).click()
  await page.getByLabel('Spreadsheet file', { exact: true }).setInputFiles({
    name: 'lists.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Domain,Tags,List\nexample.nl,alpha,CSV websites\nexample.org,partner,CSV partners\n',
    ),
  })
  await page.getByRole('button', { name: 'Check domains', exact: true }).click()
  await page.getByRole('button', { name: 'Resolve and add valid domains', exact: true }).click()
  await expect(page.getByText('Import completed. 2 domains added.', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Open CSV websites', exact: true }).click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  const current = list(page, 'CSV websites')
  await expect(current.getByText('example.nl', { exact: true })).toBeVisible()
  await current.getByRole('button', { name: 'More actions for CSV websites' }).click()
  await page.getByRole('menuitem', { name: 'Upload a spreadsheet', exact: true }).click()
  await page.getByLabel('Spreadsheet file', { exact: true }).setInputFiles({
    name: 'replacement.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Domain,Tags\nreplacement.nl,new\n'),
  })
  await page.getByRole('button', { name: 'Check domains', exact: true }).click()
  await page.getByLabel('Replace this list instead of adding to it', { exact: true }).check()
  await expect(page.getByRole('button', { name: 'Replace list', exact: true })).toBeDisabled()
  await page.getByRole('textbox', { name: 'Type overwrite to confirm' }).fill('overwrite')
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Replace list', exact: true }).click()
  await expect(page.getByText('List replaced. 1 domain added.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(current.getByText('replacement.nl', { exact: true })).toBeVisible()
  await expect(current.getByText('example.nl', { exact: true })).toHaveCount(0)
})

test('running scan badges update even for collapsed lists and errors are not shown as running', async ({
  page,
}) => {
  await login(page, 'design-mobile')
  const current = list(page)
  await expect(current.locator('.design-list-badges')).toHaveCount(0)
  const response = await page.request.get('/api/v1/urllists')
  const data = await response.json()
  const target = data.lists.find((item) => item.name === 'Public websites')
  expect(target.num_urls).toBeLessThan(10)
  let state = 'running'
  await page.route('**/api/v1/urllists', async (route) => {
    const copy = structuredClone(data)
    Object.assign(
      copy.lists.find((item) => item.id === target.id),
      {
        last_scan_id: 123,
        last_scan_state: state,
        last_scan_finished: false,
        scan_now_available: false,
      },
    )
    await route.fulfill({ json: copy })
  })
  await page.getByRole('button', { name: 'Refresh domain lists' }).click()
  await expect(current.locator('.design-list-badges')).toHaveText('Scanning')
  state = 'error_user_token'
  await page.getByRole('button', { name: 'Refresh domain lists' }).click()
  await expect(current.locator('.design-list-badges')).toHaveCount(0)
  await page.unroute('**/api/v1/urllists')
  await page.getByRole('button', { name: 'Refresh domain lists' }).click()
  await expect(current.locator('.design-list-badges')).toHaveCount(0)
})

test('guest domain management requires sign-in and never shows example data', async ({ page }) => {
  await page.goto('/domains?demo=1')
  await expect(page.locator('#login-identifier')).toBeVisible()
  await expect(page.locator('.design-domain-list')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New list', exact: true })).toHaveCount(0)
  expect(new URL(page.url()).searchParams.has('demo')).toBe(false)
  await expectAccessible(page)
})
