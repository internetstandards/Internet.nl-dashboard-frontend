// SPDX-License-Identifier: Apache-2.0
import {chromium} from '@playwright/test'
import {preview} from 'vite'
import {setTimeout as delay} from 'node:timers/promises'
import {mailReport} from '../e2e/mailReport.js'

const reports = Array.from({length: 68}, (_, i) => ({
  urllist_id: i % 2, urllist_name: 'List ' + i % 2,
  report_type: i % 4 < 2 ? 'mail' : 'web',
  at_when: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
  public_report_code: String(i + 1), average_internet_nl_score: 50 + i % 50, total_urls: 500,
}))
const responses = {
  '/api/v1/allauth/browser/v1/config': {status: 200, data: {account: {}}},
  '/api/v1/allauth/browser/v1/auth/session': {status: 401, meta: {is_authenticated: false}},
  '/api/v1/config': {show: {signup_form: true}, app: {layout: 'internet_nl', supported_languages: ['en', 'nl']}},
  '/api/v1/settings/account/report': {},
  '/api/v1/public-reports': reports,
  '/api/v1/scans': [],
  '/api/v1/reports': [{id: 1, list_name: 'Mail', urllist_id: 1, type: 'mail', at_when: '2026-01-01T12:00:00Z'}],
  '/api/v1/reports/1': mailReport(1),
  '/api/v1/reports/1/differences': {both_are_equal: true, number_of_urls_in_urllist: 500},
  '/api/v1/urllists/1/tags': [],
}

async function measure(browser, origin, home) {
  const page = await browser.newPage({viewport: {width: 1366, height: 850}})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate', {rate: 2})
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      const json = !home && url.pathname.endsWith('/auth/session')
        ? {status: 200, data: {user: {id: 1, account_id: 1, account_name: 'Benchmark'}}}
        : responses[url.pathname]
      if (!json) {
        errors.push('Unexpected request ' + url.pathname)
        return route.abort()
      }
      await delay(100)
      return route.fulfill({status: json.status ?? 200, json})
    })
    await page.addInitScript(() => {
      window.timings = {}
      new PerformanceObserver(entries => {
        window.timings.lcp = entries.getEntries().at(-1).startTime
      }).observe({type: 'largest-contentful-paint', buffered: true})
      document.addEventListener('input', event => {
        if (event.target.id === 'url_filter') window.timings.input = performance.now()
      })
    })
    await page.goto(origin + (home ? '/home' : '/report/1'), {waitUntil: 'domcontentloaded'})
    const ready = home ? '.public-report-set table tbody tr' : '#report-table .tabulator-row'
    const readyMs = await page.waitForFunction(selector =>
      document.querySelector(selector) && performance.now(), ready)
    const result = {rowsMs: await readyMs.jsonValue()}
    if (home) {
      await page.waitForFunction(() => document.querySelectorAll('.timeline-chart canvas').length === 4)
    } else {
      await page.locator('#url_filter').fill('mail-42.example')
      const filter = await page.waitForFunction(() =>
        document.querySelector('.report-metrics [role=status]')?.textContent.trim() === '1 / 500'
          && performance.now() - window.timings.input)
      result.filterMs = await filter.jsonValue()
    }
    // Allow the browser to deliver the final paint entries.
    await delay(200)
    if (errors.length) throw new Error(errors.join('\n'))
    return {...result, ...await page.evaluate(() => ({
      fcpMs: performance.getEntriesByName('first-contentful-paint')[0].startTime,
      lcpMs: window.timings.lcp,
      jsKB: performance.getEntriesByType('resource').filter(e => e.name.endsWith('.js'))
        .reduce((total, e) => total + e.decodedBodySize, 0) / 1000,
      canvases: document.querySelectorAll('canvas').length,
    }))}
  } finally {
    await page.close()
  }
}

const server = await preview({configFile: false, preview: {host: '127.0.0.1', port: 0}})
try {
  const browser = await chromium.launch()
  try {
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port
    const results = {}
    for (const name of ['home', 'report']) {
      const samples = []
      for (let i = 0; i < 5; i++) samples.push(await measure(browser, origin, name === 'home'))
      results[name] = Object.fromEntries(Object.keys(samples[0]).map(key =>
        [key, Math.round(samples.map(sample => sample[key]).sort((a, b) => a - b)[2])]))
    }
    console.log('Cold Chromium medians, 5 runs, 2x CPU slowdown, 100 ms per mock API call. JS is decoded kB.')
    console.table(results)
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
