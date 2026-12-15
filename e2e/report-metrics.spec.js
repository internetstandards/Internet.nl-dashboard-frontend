// SPDX-License-Identifier: Apache-2.0
import {expect, test} from '@playwright/test'

test.beforeEach(async ({page}) => {
  await page.route('https://matomo.internet.nl/**', route => route.abort())
  await page.route('**/api/v1/settings/account/report', route => route.fulfill({json: {}}))
})

function headerLayout(table) {
  return table.evaluate(grid => ({
    height: grid.querySelector('.tabulator-header').offsetHeight,
    bodyTop: grid.querySelector('.tabulator-tableholder').getBoundingClientRect().top
      - grid.closest('.report-metrics').getBoundingClientRect().top,
  }))
}

function mailReport(id) {
  const passed = {test_result: 'passed', simple_progression: 400, since: 1700000000, evidence: '{"example":"<b>text</b>"}'}
  const failed = {test_result: 'failed', simple_progression: 100}
  const urls = Array.from({length: 500}, (_, i) => {
    const score = i === 1 && id === 1 ? 100 : 40
    const result = score === 100 ? passed : failed
    const ratings = {
      internet_nl_score: {internet_nl_score: score, internet_nl_url: 'https://internet.nl/'},
      internet_nl_mail_dashboard_tls: result,
      internet_nl_mail_starttls_tls_available: result,
    }
    return {url: `mail-${i}.example`, endpoints: [id === 1 ? {ratings} : {ratings_by_type: ratings}]}
  })
  return {
    id, report_type: 'mail', urllist_id: 1, urllist_name: 'Mail', at_when: '2026-01-01T12:00:00Z',
    average_internet_nl_score: 40, total_urls: urls.length, calculation: {urls, statistics_per_issue_type: {}},
  }
}

test('normal reports retain filtering and comparisons when zooming into mail metrics', async ({page}) => {
  await page.route('**/auth/session', route => route.fulfill({
    json: {status: 200, data: {user: {id: 1, account_id: 1, account_name: 'Browser test'}}},
  }))
  await page.route('**/api/v1/reports', route => route.fulfill({json: []}))
  await page.route('**/api/v1/reports/*/differences', route => route.fulfill({json: {both_are_equal: true, number_of_urls_in_urllist: 500}}))
  await page.route('**/api/v1/reports/*', route => route.fulfill({json: mailReport(Number(route.request().url().split('/').pop()))}))
  await page.goto('/report/1/2')

  const table = page.locator('#report-table')
  const rows = table.locator('.tabulator-row')
  await expect(rows.first()).toContainText('mail-0.example')
  expect(await rows.count()).toBeLessThan(500)
  const heading = await page.locator('#metrics-title').boundingBox()
  const width = await page.getByRole('button', {name: 'Use full page width'}).boundingBox()
  expect(Math.abs(heading.y + heading.height / 2 - width.y - width.height / 2)).toBeLessThan(2)
  const legend = await page.getByRole('button', {name: /Legend of used icons/}).boundingBox()
  const grid = await table.boundingBox()
  expect(legend.y).toBeGreaterThan(grid.y + grid.height)
  await table.locator('.score .sort-label').click()
  await expect(rows.first().locator('.score a')).toHaveText('100%')
  await expect(rows.first().locator('.score img')).toHaveAttribute('src', /improved/)
  await page.locator('#url_filter').fill('MaIL-1.ExAmPlE')
  await expect(rows).toHaveCount(1)
  const overview = await headerLayout(table)
  await table.locator('[data-zoom="internet_nl_mail_dashboard_tls"]').click()
  await expect(table.locator('.tabulator-col.group-start').first()).toBeVisible()
  await expect(rows).toHaveCount(1)
  const result = rows.first().locator('.metric-result').first()
  await expect(result.locator('img')).toHaveAttribute('src', /improved/)
  await result.hover()
  await expect(page.getByRole('tooltip')).toContainText('<b>text</b>')
  const back = page.getByRole('button', {name: 'Back to the category view'})
  const filterBox = await page.locator('#url_filter').boundingBox()
  expect(await headerLayout(table)).toEqual(overview)
  const backBox = await back.boundingBox()
  expect(backBox.x).toBe(filterBox.x)
  expect(backBox.y).toBeGreaterThan(filterBox.y + filterBox.height)
  await back.click()
  expect(await headerLayout(table)).toEqual(overview)
  await expect(table.locator('[data-zoom="internet_nl_mail_dashboard_tls"]')).toBeVisible()
  await expect(rows).toHaveCount(1)
  await page.locator('#url_filter').fill('no-match')
  await expect(rows).toHaveCount(0)
  await expect(page.locator('.report-metrics [role=status]')).toHaveText('0 / 500')
  await page.locator('#url_filter').fill('')
  await expect(page.locator('.report-metrics [role=status]')).toHaveText('500 / 500')
  await expect(rows.first().locator('.score a')).toHaveText('100%')
})

test('missing metrics stay blank and the optional switch works alongside domain search', async ({page}) => {
  const report = mailReport(1)
  report.calculation.urls[0].endpoints = []
  report.calculation.urls[1].endpoints[0].ratings.internet_nl_mail_dashboard_tls = {test_result: 'error_in_test'}
  report.calculation.urls[1].endpoints[0].ratings.internet_nl_score.internet_nl_score = 0
  report.calculation.urls[10].endpoints[0].ratings = {
    internet_nl_score: {internet_nl_score: 'error', internet_nl_url: 'Error'},
    internet_nl_mail_dashboard_tls: {test_result: 'error'},
  }
  await page.route('**/api/v1/public-reports/*', route => route.fulfill({json: report}))
  await page.goto('/shared/report/00000000-0000-4000-8000-000000000001')

  const rows = page.locator('#report-table .tabulator-row')
  const count = page.locator('.report-metrics [role=status]')
  const toggle = page.getByLabel('Hide domains without metric results')
  await expect(toggle).not.toBeChecked()
  await expect(count).toHaveText('500 / 500')
  await expect(rows.first()).toContainText('mail-0.example')
  await expect(rows.first().locator('.metric-result')).toHaveCount(0)
  await expect(rows.nth(1).locator('.metric-result')).toHaveCount(1)
  await expect(rows.nth(1).locator('[data-result="error_in_test"]')).toBeVisible()
  const errorScore = rows.filter({hasText: 'mail-10.example'}).locator('.score')
  await expect(errorScore).toHaveText('—')
  await errorScore.hover()
  await expect(page.getByRole('tooltip')).toContainText('Test error')
  await toggle.check()
  await expect(count).toHaveText('498 / 500')
  await expect(rows.first()).toContainText('mail-1.example')
  await expect(rows.first().locator('.score')).toHaveText('0%')
  await page.locator('[data-zoom="internet_nl_mail_dashboard_tls"]').click()
  await expect(rows.first().locator('.metric-result')).toHaveCount(1)
  await expect(rows.first().locator('[data-result="passed"]')).toBeVisible()
  await page.locator('#url_filter').fill('mail-0.example')
  await expect(count).toHaveText('0 / 500')
  await toggle.uncheck()
  await expect(count).toHaveText('1 / 500')
  await expect(rows.first().locator('.metric-result')).toHaveCount(0)
})

test.describe('mobile shared reports', () => {
  test.use({viewport: {width: 390, height: 844}, hasTouch: true})

  test('keeps headers aligned when swiping, zooming and scrolling to the last row', async ({page}) => {
    await page.route('**/api/v1/public-reports/*', route => route.fulfill({json: mailReport(1)}))
    await page.goto('/shared/report/00000000-0000-4000-8000-000000000001')
    const table = page.locator('#report-table')
    const header = table.locator('.tabulator-header-contents')
    const body = table.locator('.tabulator-tableholder')
    const rows = table.locator('.tabulator-row')
    await expect(rows.first()).toContainText('mail-0.example')
    const bounds = await table.boundingBox()
    const first = await header.locator('.metric-heading .sort-label').first().boundingBox()
    expect(first.x + first.width).toBeLessThanOrEqual(bounds.x + bounds.width)
    await header.evaluate(el => {el.scrollLeft = 300})
    await expect.poll(() => body.evaluate(el => el.scrollLeft)).toBe(300)
    const result = rows.first().locator('.metric-result').first()
    await expect(result).toHaveCSS('cursor', 'zoom-in')
    // Let Playwright bring the tap target into view before recording its position.
    await result.tap({trial: true})
    const summaryLeft = await body.evaluate(el => el.scrollLeft)
    const overview = await headerLayout(table)
    await result.tap()
    await expect(table.locator('.tabulator-col.group-start').first()).toBeVisible()
    await expect(result).toHaveCSS('cursor', 'zoom-out')
    expect(await headerLayout(table)).toEqual(overview)
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await body.evaluate(el => {el.scrollLeft = el.scrollWidth})
    await expect.poll(() => header.evaluate(el => el.scrollLeft)).toBe(await body.evaluate(el => el.scrollLeft))
    const last = await header.locator('.metric-heading .sort-label').last().boundingBox()
    expect(last.x + last.width).toBeLessThanOrEqual(bounds.x + bounds.width)
    await body.evaluate(el => {el.scrollTop = el.scrollHeight})
    await expect(rows.last()).toContainText('mail-99.example')
    await body.evaluate(el => {el.scrollLeft = 0})
    await rows.last().locator('.metric-result').first().tap()
    await expect(table.locator('[data-zoom="internet_nl_mail_dashboard_tls"]')).toBeVisible()
    await expect(rows.last()).toContainText('mail-99.example')
    await expect(rows.last().locator('.metric-result')).toHaveCSS('cursor', 'zoom-in')
    await expect(rows.last().locator('.metric-result')).toBeInViewport()
    expect(await headerLayout(table)).toEqual(overview)
    await expect.poll(() => body.evaluate(el => el.scrollLeft)).toBe(summaryLeft)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
})

test('shared report charts have a single keyboard-accessible table and PNG download', async ({page}) => {
  const report = mailReport(1)
  report.calculation.statistics_per_issue_type = {
    internet_nl_mail_dashboard_ipv6: {pct_ok: 75.13, pct_high: 24.87},
    internet_nl_mail_dashboard_tls: {pct_ok: 65, pct_high: 35},
  }
  await page.route('**/api/v1/public-reports/*', route => route.fulfill({json: report}))
  await page.goto('/shared/report/00000000-0000-4000-8000-000000000001')

  const donuts = page.locator('.donut-layout').first()
  await expect(donuts.locator('canvas')).toHaveCount(2)
  const bounds = await donuts.locator('.echart').evaluateAll(charts => charts.map(chart => ({
    bottom: chart.querySelector('canvas').getBoundingClientRect().bottom,
    top: chart.querySelector('button').getBoundingClientRect().top,
  })))
  expect(Math.min(...bounds.map(b => b.top))).toBeGreaterThan(Math.max(...bounds.map(b => b.bottom)))

  const checkChart = async chart => {
    const toggle = chart.getByRole('button', {name: /^Table – /})
    const table = chart.getByRole('table')
    await expect(table).toHaveCount(1)
    await expect(table).toHaveAccessibleName(/IPv6|Adoption/)
    await expect(table.getByRole('cell', {name: '75.13%'})).toHaveCount(1)
    await toggle.focus()
    await page.keyboard.press('Enter')
    const panel = chart.getByRole('region')
    await expect(panel).toBeFocused()
    await expect(table).toHaveCount(1)
    const close = chart.getByRole('button', {name: /^Close – /})
    await expect(close).toHaveAttribute('aria-expanded', 'true')
    await expect(close).toHaveAttribute('aria-controls', await panel.getAttribute('id'))
    await page.keyboard.press('Escape')
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Space')
    await expect(panel).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(toggle).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(chart.getByRole('button', {name: /^Download graph – /})).toBeFocused()
    const download = page.waitForEvent('download')
    await page.keyboard.press('Enter')
    expect((await download).suggestedFilename()).toMatch(/\.png$/)
  }

  await checkChart(donuts.locator('.echart').first())
  await checkChart(page.locator('.report-bars'))
  await page.getByLabel('Show as donuts').check()
  await checkChart(page.locator('.donut-layout').last().locator('.echart').first())
})
