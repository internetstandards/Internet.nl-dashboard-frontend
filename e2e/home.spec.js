// SPDX-License-Identifier: Apache-2.0
import {expect, test} from '@playwright/test'

test('home loads Dutch on demand and keeps it across reloads', async ({page}) => {
  await page.route('https://matomo.internet.nl/**', route => route.abort())
  await page.route('**/api/v1/public-reports', route => route.fulfill({json: [{
    urllist_id: 1, urllist_name: 'Example', report_type: 'web', at_when: '2026-01-15T12:00:00Z',
    average_internet_nl_score: 80, total_urls: 10, public_report_code: 'example',
  }]}))
  const translations = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/src/locales/')) translations.push(path)
  })
  await page.goto('/home')
  const reports = page.locator('.public-report-set')
  await expect(reports.locator('canvas')).toHaveCount(1)
  await expect(reports.getByRole('table')).toContainText('Publication date')
  expect(translations).toEqual(['/src/locales/en.json'])
  await page.getByRole('button', {name: 'English'}).click()
  await page.getByText('Nederlands', {exact: true}).click()
  await expect(reports.getByRole('table')).toContainText('Gepubliceerd op')
  await expect(reports.getByRole('table')).toContainText('januari')
  expect(translations).toContain('/src/locales/nl.json')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl')
  await expect(page.getByRole('heading', {level: 1})).toContainText('Welkom')
  await expect(reports.getByRole('table')).toContainText('januari')
})
