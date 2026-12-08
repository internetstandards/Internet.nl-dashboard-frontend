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
  expect(
    result.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => ({ target: node.target, message: node.failureSummary })),
    })),
  ).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
async function login(page, user, next) {
  await page.goto(`/account/login?next=${encodeURIComponent(next)}`)
  await page.locator('#login-identifier').fill(`browser-${user}`)
  await page.locator('#login-password').fill('browser-test-password')
  await page.locator('form').getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(next.replaceAll('/', '\/')))
}
async function select(page, label, option) {
  const input = page.getByRole('combobox', { name: label, exact: true })
  await input.focus()
  await input.press('ArrowDown')
  await page
    .locator(`#${await input.getAttribute('aria-controls')}`)
    .getByRole('option', { name: option, exact: true })
    .click()
}
async function footer(page) {
  return page.locator('.design-footer').evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    color: getComputedStyle(element).backgroundColor,
    body: getComputedStyle(document.body).backgroundColor,
    html: getComputedStyle(document.documentElement).backgroundColor,
  }))
}
test.beforeEach(async ({ page }) => {
  await page.route('https://matomo.internet.nl/**', (route) => route.abort())
})

for (const skin of ['internetnl', 'neutral'])
  for (const mode of ['light', 'dark']) {
    test(`main shell and grouped homepage ${skin} ${mode} work on desktop and mobile`, async ({
      page,
    }, info) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.setViewportSize({ width: 1440, height: 1050 })
      await page.goto(`/?skin=${skin}&mode=${mode}`)
      await expect(
        page.getByRole('heading', { name: 'Internet standards dashboard', exact: true }),
      ).toBeVisible()
      const group = page
        .locator('.design-report-group')
        .filter({ has: page.getByRole('heading', { name: 'Public websites', exact: true }) })
      await expect(group.locator('.design-report-set')).toHaveCount(2)
      const web = group.locator('.design-report-set').first()
      await expect(web.locator('.design-report-trend canvas')).toBeVisible()
      await expect(web.locator('.design-report-score-cell .v-progress-circular')).toHaveCount(3)
      await expect(web.locator('.v-data-table tbody tr')).toHaveCount(3)
      await expect(web.locator('h4 .v-icon')).toBeVisible()
      const actions = await page
        .locator('main a')
        .evaluateAll((links) =>
          links
            .filter((link) =>
              ['/tour', '/signup', '/account/login'].includes(link.getAttribute('href')),
            )
            .map((link) => link.getAttribute('href')),
        )
      expect(actions).toEqual(['/tour', '/signup', '/account/login'])
      const reportButton = web.getByRole('link', { name: /^Open report for/ }).first()
      await expect(reportButton).toHaveClass(/bg-primary/)
      await web.getByRole('button', { name: 'Go to page 2', exact: true }).click()
      await expect
        .poll(() =>
          [...new URL(page.url()).searchParams].some(
            ([key, value]) => key.startsWith('page_') && value === '2',
          ),
        )
        .toBe(true)
      await page.reload()
      await expect(web.getByRole('button', { name: /Page 2, Current page/i })).toBeVisible()
      await page
        .getByRole('textbox', { name: 'Find a report', exact: true })
        .fill('missing report name')
      await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('missing report name')
      await page.reload()
      await expect(page.getByRole('textbox', { name: 'Find a report', exact: true })).toHaveValue(
        'missing report name',
      )
      await page.getByRole('textbox', { name: 'Find a report', exact: true }).fill('')
      await expect(group).toBeVisible()
      await accessible(page)
      const first = await footer(page)
      expect(first.body).toBe(first.color)
      expect(first.html).toBe(first.color)
      await page.screenshot({ path: info.outputPath(`home-${skin}-${mode}.png`), fullPage: true })
      await page.goto('/design')
      const second = await footer(page)
      expect(Math.abs(first.height - second.height)).toBeLessThan(1)
      await expect(page.getByRole('link', { name: 'Design', exact: true })).toHaveCount(0)
      await page.goto('/home')
      await page.getByRole('button', { name: 'Profile', exact: true }).click()
      const profile = page.getByRole('dialog', { name: 'Profile options', exact: true })
      await expect(profile).toBeVisible()
      for (const removed of ['Home', 'Demo', 'Design', 'Current dashboard'])
        await expect(profile.getByRole('link', { name: removed, exact: true })).toHaveCount(0)
      await expect(
        profile.getByRole('button', { name: 'Language: English', exact: true }),
      ).toBeVisible()
      await expect(page.locator('.design-nav-wrap > .design-menu-settings')).toHaveCount(0)
      await accessible(page)
      await profile.getByRole('button', { name: 'Language: English', exact: true }).click()
      await page.getByRole('menuitemradio', { name: 'Nederlands', exact: true }).click()
      await page.getByRole('button', { name: 'Profiel', exact: true }).click()
      await expect(
        page.getByRole('heading', {
          name: 'Openbare rapporten samengesteld door dashboard beheerders',
          exact: true,
        }),
      ).toBeVisible()
      await expect(
        page.getByText(
          'Deze rapporten worden gemaakt, samengesteld en gedeeld door het internet.nl dashboard team',
          { exact: true },
        ),
      ).toBeVisible()
      await expect(
        page.getByRole('link', { name: 'Neem de tour door het dashboard', exact: true }),
      ).toBeVisible()
      await page.setViewportSize({ width: 390, height: 844 })
      await accessible(page)
      await page.screenshot({
        path: info.outputPath(`home-mobile-${skin}-${mode}.png`),
        fullPage: true,
      })
      const lastGroup = await page.locator('.design-report-group').last().boundingBox()
      const sharedForm = await page.locator('.design-compare-form').boundingBox()
      expect(sharedForm.y).toBeGreaterThan(lastGroup.y + lastGroup.height)
      expect(errors).toEqual([])
    })
  }

test('profile sections, running scans and domain report links use original application paths', async ({
  page,
}) => {
  await login(page, 'design-admin', '/switch-account')
  await page
    .getByRole('textbox', { name: 'Find an account or user', exact: true })
    .fill('Browser design-workspace')
  await page
    .getByRole('button', { name: 'Switch account to Browser design-workspace', exact: true })
    .click()
  await expect(
    page.getByText('Current account: Browser design-workspace', { exact: true }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Domains', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Domains', exact: true })).toBeVisible()
  const navigation = page.getByRole('navigation', { name: 'Main navigation', exact: true })
  await expect(navigation.getByRole('link', { name: /Scans 1 running scans/ })).toBeVisible()
  await expect(
    navigation.getByRole('button', { name: 'Admin', exact: true }).locator('.v-btn__append'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Profile', exact: true }).click()
  const profile = page.getByRole('dialog', { name: 'Profile options', exact: true })
  await expect(profile).toContainText('browser-design-admin')
  await profile.getByRole('link', { name: 'Metrics', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/web_metrics/)
  await expect(page.getByRole('tab', { name: 'Metrics', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.getByRole('tab', { name: 'Email metrics', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/mail_metrics/)
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Email metrics', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.getByRole('tab', { name: 'Authentication', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/authentication\/email/)
  await page.getByRole('tab', { name: 'Two-factor authentication', exact: true }).click()
  await expect(page).toHaveURL(/\/profile\/authentication\/2fa/)
  await expect(page.getByRole('link', { name: 'Connected accounts', exact: true })).toHaveCount(0)
  await accessible(page)
  await navigation.getByRole('link', { name: 'Domains', exact: true }).click()
  const list = page
    .locator('.design-domain-list')
    .filter({ has: page.locator('.design-list-name', { hasText: 'Public websites' }) })
  await list.getByRole('button', { name: /^Public websites/ }).click()
  const data = await (await page.request.get('/api/v1/urllists')).json()
  const current = data.lists.find((list) => list.name === 'Public websites')
  await expect(list.locator('.design-list-metadata a').first()).toHaveAttribute(
    'href',
    `/report/${current.last_report_id}`,
  )
  await list.getByRole('button', { name: 'Edit sharing settings', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sharing', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await list.locator('.design-list-metadata a').first().click()
  await expect(page.getByRole('heading', { name: 'Domain results', exact: true })).toBeVisible()
  // Restore the shared administrator fixture for subsequent account-switch tests.
  await page.goto('/switch-account')
  await page
    .getByRole('textbox', { name: 'Find an account or user', exact: true })
    .fill('Browser design-admin')
  await page
    .getByRole('button', { name: 'Switch account to Browser design-admin', exact: true })
    .click()
  await expect(
    page.getByText('Current account: Browser design-admin', { exact: true }),
  ).toBeVisible()
})

test('domain, scan and report filters survive reloads and browser navigation', async ({ page }) => {
  await login(page, 'design-workspace', '/domains')
  await page.getByRole('textbox', { name: 'Find a list', exact: true }).fill('Public')
  await select(page, 'Scan type', 'Website')
  await page.getByRole('button', { name: /^Public websites/ }).click()
  const list = page
    .locator('.design-domain-list')
    .filter({ has: page.locator('.design-list-name', { hasText: 'Public websites' }) })
  await list.getByRole('textbox', { name: 'Search domains', exact: true }).fill('internet')
  await list.getByRole('combobox', { name: 'Filter by tags', exact: true }).fill('prod')
  await page.getByRole('option', { name: 'production', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(list.locator('.design-domain-cell')).toHaveCount(1)
  const filteredDomains = page.url()
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Find a list', exact: true })).toHaveValue(
    'Public',
  )
  await expect(list.getByRole('textbox', { name: 'Search domains', exact: true })).toHaveValue(
    'internet',
  )
  await expect(list.locator('.design-domain-cell')).toHaveCount(1)
  const navigation = page.getByRole('navigation', { name: 'Main navigation', exact: true })
  await navigation.getByRole('link', { name: /^Scans/ }).click()
  await expect(page.getByRole('heading', { name: 'Scan monitor', exact: true })).toBeVisible()
  await expect(page.locator('.design-stat-grid')).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Find a scan', exact: true }).fill('Public')
  await select(page, 'Scan status', 'Active scans')
  await expect.poll(() => new URL(page.url()).searchParams.get('status')).toBe('active')
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Find a scan', exact: true })).toHaveValue(
    'Public',
  )
  await expect(page.locator('.design-scan-card')).toHaveCount(1)
  await navigation.getByRole('link', { name: 'Reports', exact: true }).click()
  await page.getByRole('textbox', { name: 'Find a report', exact: true }).fill('Public')
  await select(page, 'Scan type', 'Website')
  await expect.poll(() => new URL(page.url()).searchParams.get('type')).toBe('web')
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Find a report', exact: true })).toHaveValue(
    'Public',
  )
  await expect(page.locator('.design-report-trend canvas')).toHaveCount(1)
  await expect(page.locator('.design-report-score-cell')).toHaveCount(3)
  await accessible(page)
  await page.goBack()
  await expect(page.getByRole('textbox', { name: 'Find a scan', exact: true })).toHaveValue(
    'Public',
  )
  await page.goBack()
  expect(page.url()).toBe(filteredDomains)
  await expect(list.locator('.design-domain-cell')).toHaveCount(1)
})
