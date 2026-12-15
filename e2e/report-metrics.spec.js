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

test('compare picker matches the list and scan type and keeps actions with each report', async ({page}) => {
  await page.route('**/auth/session', route => route.fulfill({
    json: {status: 200, data: {user: {id: 1, account_id: 1, account_name: 'Browser test'}}},
  }))
  const first = {id: 1, list_name: 'Mail', urllist_id: 1, type: 'mail', at_when: '2026-01-01T12:00:00Z'}
  const second = {...first, id: 2, at_when: '2025-12-01T12:00:00Z'}
  const reports = [first, second, {...first, id: 3, type: 'web'}, {...first, id: 4, urllist_id: 2}]
  await page.route('**/api/v1/reports', route => route.fulfill({json: reports}))
  await page.route('**/api/v1/urllists/1/tags', route => route.fulfill({json: ['infra']}))
  await page.route('**/api/v1/reports/*/differences', route => route.fulfill({json: {both_are_equal: true, number_of_urls_in_urllist: 500}}))
  await page.route('**/api/v1/reports/1', route => route.fulfill({json: mailReport(1)}))
  await page.route('**/api/v1/reports/2', route => route.fulfill({
    json: {...mailReport(2), at_when: second.at_when, average_internet_nl_score: 78.2},
  }))
  await page.route('**/api/v1/reports/2/share', route => route.fulfill({
    json: {is_publicly_shared: true, public_report_code: 'example-code'},
  }))
  await page.route('**/api/v1/reports/2/share/report-code', route => route.fulfill({
    json: {public_report_code: 'refreshed-code'},
  }))
  await page.goto('/report/1')
  const picker = page.getByLabel('Compare with another report')
  await expect(picker.locator('option:enabled')).toHaveCount(1)
  await expect(picker.locator('option:enabled')).toContainText('#2')
  const prompt = await page.locator('label[for="compare-report"]').boundingBox()
  const heading = await page.getByRole('article').getByRole('heading').boundingBox()
  expect(Math.abs(prompt.y - heading.y)).toBeLessThan(4)
  await picker.selectOption('2')
  await expect(page).toHaveURL(/\/report\/1\/2$/)
  await expect(picker).toHaveCount(0)
  const primary = page.getByRole('article', {name: /Report #1/})
  const comparison = page.getByRole('article', {name: /Compared to #2/})
  await expect(primary.getByRole('img', {name: /40%/})).toBeVisible()
  await expect(comparison.getByRole('img', {name: /78.2%/})).toBeVisible()
  expect((await primary.boundingBox()).y).toEqual((await comparison.boundingBox()).y)
  for (const format of ['xlsx', 'ods', 'csv']) {
    await expect(comparison.getByText(format.toUpperCase(), {exact: true})).toHaveAttribute('href', new RegExp('/reports/2/spreadsheets/' + format + '$'))
  }
  await comparison.getByRole('button', {name: /sharing options of report #2/}).click()
  const dialog = page.getByRole('dialog')
  const feedback = dialog.getByRole('alert')
  const reportLink = dialog.getByLabel('Report link')
  const ok = dialog.locator('.modal-footer').getByRole('button', {name: 'OK'})
  await expect(ok).toBeVisible()
  await dialog.getByRole('button', {name: /Share with anyone/}).click()
  await expect(feedback).toContainText('Report shared')
  await expect(reportLink).toHaveValue(new URL('/shared/report/example-code', page.url()).href)
  expect((await feedback.boundingBox()).y).toBeLessThan((await reportLink.boundingBox()).y)
  await dialog.getByRole('button', {name: 'Refresh link'}).click()
  await expect(feedback).toContainText('Report link updated')
  await expect(reportLink).toHaveValue(new URL('/shared/report/refreshed-code', page.url()).href)
  await expect(dialog.getByRole('link', {name: 'Open'})).toHaveAttribute('href', /refreshed-code$/)
  await ok.click()
  await expect(dialog).toBeHidden()
  await expect(comparison.getByRole('button', {name: /^Shared/})).toBeVisible()
  await expect(primary.getByRole('button')).toHaveAccessibleName(/^Not Shared/)
  await page.setViewportSize({width: 390, height: 844})
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await comparison.boundingBox()).y).toBeGreaterThan((await primary.boundingBox()).y)
  await expect(comparison.getByRole('combobox')).toBeDisabled()
  await comparison.getByRole('button', {name: 'Remove report #2 from comparison'}).click()
  await expect(page).toHaveURL(/\/report\/1$/)
  await expect(picker).toBeEnabled()
  reports.push({...first, id: 5, at_when: '2024-06-01T12:00:00Z'}, {...first, id: 6, at_when: '2025-03-01T12:00:00Z'})
  await page.getByRole('button', {name: 'Update', exact: true}).click()
  await expect(picker.locator('optgroup')).toHaveCount(2)
  await expect(picker.locator('optgroup').first()).toHaveAttribute('label', '2025')
  await expect(picker.locator('optgroup[label="2025"] option')).toHaveText([/#2$/, /#6$/])
  await expect(picker.locator('optgroup[label="2024"] option')).toHaveText(/#5$/)
  await page.route('**/api/v1/reports', route => route.fulfill({json: [first]}))
  await page.getByRole('button', {name: 'Update', exact: true}).click()
  await expect(picker).toBeDisabled()
  await expect(picker).toContainText('No reports available.')
})

test('sharing feedback stays visible and password changes only take effect on success', async ({page}) => {
  await page.setViewportSize({width: 390, height: 480})
  await page.route('**/auth/session', route => route.fulfill({
    json: {status: 200, data: {user: {id: 1, account_id: 1, account_name: 'Browser test'}}},
  }))
  await page.route('**/api/v1/reports', route => route.fulfill({json: []}))
  await page.route('**/api/v1/reports/1', route => route.fulfill({
    json: {...mailReport(1), is_publicly_shared: true, public_report_code: 'example-code', public_share_code: 'example'},
  }))
  await page.route('**/api/v1/reports/1/differences', route => route.fulfill({json: {both_are_equal: true, number_of_urls_in_urllist: 500}}))
  await page.route('**/api/v1/reports/1/share', route => route.fulfill({json: {is_publicly_shared: false}}))
  await page.route('**/api/v1/reports/1/share/share-code', route => route.fulfill({json: route.request().postDataJSON()}))
  await page.route('**/api/v1/reports/1/share/share-code', route => route.fulfill({
    status: 400, json: {detail: 'Could not remove password.'},
  }), {times: 1})
  await page.goto('/report/1')
  await page.getByRole('button', {name: /sharing options of report #1/}).click()
  const dialog = page.getByRole('dialog')
  const feedback = dialog.getByRole('alert')
  const password = dialog.getByLabel('Password (optional)')
  const remove = dialog.getByRole('button', {name: 'Remove password'})
  await remove.click()
  await expect(feedback).toContainText('Could not remove password.')
  await expect(feedback).toBeInViewport()
  await expect(password).toHaveValue('example')
  await remove.click()
  await expect(password).toHaveValue('')
  await expect(remove).toHaveCount(0)
  await password.fill('replacement')
  await dialog.getByRole('button', {name: 'Set password'}).click()
  await expect(remove).toBeVisible()
  await expect(feedback).toBeInViewport()
  await dialog.getByRole('button', {name: 'Stop sharing'}).click()
  await expect(feedback).toContainText('Stopped sharing report')
  await expect(dialog.getByLabel('Report link')).toHaveCount(0)
  await dialog.getByRole('button', {name: 'OK'}).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('article').getByRole('button')).toHaveAccessibleName(/^Not Shared/)
})

test('three reports can be replaced and removed independently while keeping the timeline open', async ({page}) => {
  await page.route('**/auth/session', route => route.fulfill({
    json: {status: 200, data: {user: {id: 1, account_id: 1, account_name: 'Browser test'}}},
  }))
  const reports = [1, 2, 3, 4, 5].map(id => ({
    id, urllist_id: 1, list_name: 'Mail', type: 'mail', at_when: `2026-0${id}-01T12:00:00Z`,
  }))
  const data = reports.map(report => ({
    report: String(report.id), date: report.at_when.slice(0, 10), average_internet_nl_score: 40,
  }))
  await page.route('**/api/v1/reports', route => route.fulfill({json: reports}))
  await page.route('**/api/v1/urllists/1/tags', route => route.fulfill({json: []}))
  await page.route('**/api/v1/reports/*', route => {
    const id = Number(route.request().url().split('/').pop())
    return route.fulfill({json: {...mailReport(id), at_when: reports[id - 1].at_when}})
  })
  await page.route('**/urllists/1/timeline-graph/mail', route => route.fulfill({json: [{name: 'Mail', data}]}))
  await page.goto('/report/1/2/3')
  await expect(page.getByRole('article').getByRole('img', {name: /40%/})).toHaveCount(3)
  const graphs = page.getByRole('tab', {name: 'Graphs', exact: true})
  await expect(graphs).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', {name: 'Metrics table'})).toHaveCount(0)

  const timeline = page.getByRole('group', {name: 'Application of internet standards over time'})
  await expect(page.getByRole('tab', {name: 'Table', exact: true})).toHaveCount(0)
  await expect(timeline.getByRole('table')).toHaveCount(1)
  await timeline.getByRole('button', {name: /^Table/}).click()
  await expect(timeline.getByRole('region')).toBeFocused()
  await expect(timeline.getByRole('row')).toHaveCount(6)
  await page.keyboard.press('Escape')

  const second = page.getByLabel('Change comparison report #2')
  await expect(second.locator('option:enabled')).toHaveCount(2)
  await expect(second.locator('optgroup[label="2026"] option')).toHaveText([/#5$/, /#4$/])
  await second.selectOption('4')
  await expect(page).toHaveURL(/\/report\/1\/4\/3$/)
  await page.getByLabel('Change comparison report #3').selectOption('5')
  await expect(page).toHaveURL(/\/report\/1\/4\/5$/)
  await page.getByRole('button', {name: 'Remove report #5 from comparison'}).click()
  await expect(page).toHaveURL(/\/report\/1\/4$/)
  await expect(graphs).toHaveAttribute('aria-selected', 'true')
  await page.goBack()
  await page.getByRole('button', {name: 'Remove report #4 from comparison'}).click()
  await expect(page).toHaveURL(/\/report\/1\/5$/)
  await expect(page.getByLabel('Change comparison report #5')).toBeVisible()
  await expect(timeline.locator('canvas')).toBeVisible()
})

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

  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('article').locator('a, button')).toHaveCount(0)
  await expect(page.getByLabel('Compare with another report')).toHaveCount(0)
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
