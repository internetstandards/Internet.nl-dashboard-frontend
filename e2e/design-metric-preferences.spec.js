import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { backendCookieName } from '../tools/backend-proxy.mjs'

test.use({ baseURL: 'http://localhost:4173' })

const initial = {
  internet_nl_web_ipv6: { visible: true, show_dynamic_average: false },
  internet_nl_web_ipv6_ns_address: { visible: true },
  internet_nl_web_ipv6_ns_reach: { visible: false },
  internet_nl_web_https_tls_version: { visible: false },
  internet_nl_mail_dashboard_ipv6: { visible: true, show_dynamic_average: false },
  internet_nl_mail_ipv6_ns_address: { visible: true },
  internet_nl_mail_ipv6_ns_reach: { visible: false },
  internet_nl_mail_starttls_tls_version: { visible: false },
}

for (const format of ['direct', 'legacy'])
  for (const type of ['web', 'mail']) {
    test(`${type} metric settings round-trip and control reports with ${format} API responses`, async ({
      page,
      context,
    }) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.route('https://matomo.internet.nl/**', (route) => route.abort())
      await page.goto('/account/login?next=%2Fdomains')
      await page.locator('#login-identifier').fill('browser-design-metric-preferences')
      await page.locator('#login-password').fill('browser-test-password')
      await page.locator('form').getByRole('button', { name: 'Login', exact: true }).click()
      await expect(page).toHaveURL(/\/domains(?:\?|$)/)
      const csrf = (await context.cookies()).find(
        (cookie) => cookie.name === backendCookieName('http://127.0.0.1:18765', 'csrftoken'),
      )
      const settingsPath = '/api/v1/settings/account/report'
      const seed = await page.request.post(settingsPath, {
        headers: { 'X-CSRFToken': csrf.value },
        data: { filters: initial },
      })
      expect(seed.ok()).toBe(true)
      let submitted
      await page.route(`**${settingsPath}`, async (route) => {
        if (route.request().method() === 'POST') submitted = route.request().postDataJSON()
        if (format === 'direct') return route.continue()
        const response = await route.fetch()
        expect(response.ok()).toBe(true)
        await route.fulfill({
          response,
          status: 200,
          json: {
            success: true,
            error: false,
            message:
              route.request().method() === 'GET'
                ? 'settings.restored_from_database'
                : 'settings.updated',
            data: route.request().method() === 'GET' ? await response.json() : null,
            state: '',
            timestamp: '2026-11-05T11:00:00Z',
          },
        })
      })
      const prefix = type === 'web' ? 'internet_nl_web' : 'internet_nl_mail'
      const otherPrefix = type === 'web' ? 'internet_nl_mail' : 'internet_nl_web'
      await page.goto(`/settings/${type}_metrics`)
      await page.getByRole('button', { name: 'IPv6', exact: true }).click()
      const address = page.getByRole('checkbox', {
        name: 'IPv6 addresses for name servers',
        exact: true,
      })
      const reach = page.getByRole('checkbox', {
        name: 'IPv6 reachability of name servers',
        exact: true,
      })
      await expect(address).toBeChecked()
      await expect(reach).not.toBeChecked()
      await expect(
        page.getByLabel('Include category average', { exact: true }).first(),
      ).not.toBeChecked()
      await address.uncheck()
      await reach.check()
      await page.getByRole('button', { name: 'Save settings', exact: true }).click()
      await expect(page.getByText('Report preferences saved.', { exact: true })).toBeVisible()
      expect(submitted.filters[`${prefix}_ipv6_ns_address`].visible).toBe(false)
      expect(submitted.filters[`${prefix}_ipv6_ns_reach`].visible).toBe(true)
      expect(submitted.filters[`${otherPrefix}_ipv6_ns_address`].visible).toBe(true)
      expect(submitted.filters[`${otherPrefix}_ipv6_ns_reach`].visible).toBe(false)
      for (const key of ['data', 'success', 'error', 'message', 'state', 'timestamp'])
        expect(submitted.filters).not.toHaveProperty(key)
      await page.reload()
      await page.getByRole('button', { name: 'IPv6', exact: true }).click()
      await expect(address).not.toBeChecked()
      await expect(reach).toBeChecked()

      const reports = await (await page.request.get('/api/v1/reports')).json()
      const report = reports.find((report) => report.type === type)
      expect(report).toBeTruthy()
      await page.goto(`/report/${report.id}`)
      const table = page.locator('.design-report-table')
      await expect(table.getByRole('columnheader', { name: 'IPv6', exact: true })).toBeVisible()
      await expect(table.getByRole('columnheader', { name: 'DNSSEC', exact: true })).toBeVisible()
      await expect(table.locator('tbody tr')).toHaveCount(3)
      for (const label of ['Metric category', 'Chart category']) {
        const select = page.getByRole('combobox', { name: label, exact: true })
        await select.focus()
        await select.press('ArrowDown')
        const menu = page.locator(`#${await select.getAttribute('aria-controls')}`)
        await menu.getByRole('option', { name: 'IPv6', exact: true }).click()
      }
      await expect(
        table.getByRole('columnheader', { name: 'IPv6 reachability of name servers', exact: true }),
      ).toBeVisible()
      await expect(
        table.getByRole('columnheader', { name: 'IPv6 addresses for name servers', exact: true }),
      ).toHaveCount(0)
      await page.getByText('Show chart data', { exact: true }).click()
      const chartData = page.locator('.design-chart-data')
      await expect(
        chartData.getByRole('rowheader', {
          name: 'IPv6 reachability of name servers',
          exact: true,
        }),
      ).toBeVisible()
      await expect(
        chartData.getByRole('rowheader', { name: 'IPv6 addresses for name servers', exact: true }),
      ).toHaveCount(0)
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
            .map((animation) => animation.finished.catch(() => {})),
        ),
      )
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
      expect(errors).toEqual([])
    })
  }
