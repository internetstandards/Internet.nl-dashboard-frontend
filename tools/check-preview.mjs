import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium, expect } from '@playwright/test'
import './check-browser-toolchain.mjs'
import { designFixtureResponse } from '../e2e/designFixtures.js'

const baseURL = 'http://127.0.0.1:4174'
const server = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    '4174',
    '--strictPort',
  ],
  { stdio: 'inherit' },
)
let browser
try {
  let ready = false
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null)
      throw new Error('Production preview server stopped before becoming ready.')
    try {
      ready = (await fetch(baseURL)).ok
    } catch {
      /* Wait for the preview listener. */
    }
    if (ready) break
    await delay(100)
  }
  if (!ready) throw new Error('Production preview server did not become ready.')
  browser = await chromium.launch({ channel: 'chromium' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } })
  const errors = []
  let authenticated = true
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/v1/**', (route) => {
    if (new URL(route.request().url()).pathname.endsWith('/auth/session') && !authenticated)
      return route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 401,
          data: { flows: [{ id: 'login' }] },
          meta: { is_authenticated: false },
        }),
      })
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(designFixtureResponse(new URL(route.request().url()).pathname)),
    })
  })
  for (const skin of ['internetnl', 'neutral']) {
    for (const mode of ['light', 'dark']) {
      await page.goto(`${baseURL}/domains?skin=${skin}&mode=${mode}`)
      await expect(page.getByRole('heading', { name: 'Domains', exact: true })).toBeVisible()
      await page.getByRole('button', { name: /^Public websites/ }).click()
      await expect(page.getByText('internet.nl', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'More actions for Public websites' }).click()
      await expect(page.getByRole('menuitem', { name: 'Download list', exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      const styles = await page.evaluate(() =>
        [...document.styleSheets].map((sheet) => sheet.href).filter(Boolean),
      )
      expect(styles.some((href) => /dashboard-.*\.css/.test(href))).toBe(false)
      console.log(`${skin} ${mode}: production route, theme, table and menu passed.`)
    }
  }
  await page.goto(`${baseURL}/design`)
  await expect(page.getByRole('heading', { name: 'Design system', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Design system', exact: true })).toBeVisible()
  for (const [path, title] of [
    ['scans', 'Scan monitor'],
    ['reports', 'Reports'],
    ['report/201', 'Domain results'],
    ['shared/report/preview-public-report', 'Domain results'],
    ['published/42', 'Published reports'],
    ['latest/101/web', 'Domain results'],
    ['switch-account', 'Switch account'],
    ['add-user', 'Add user'],
    ['usage-statistics', 'Usage statistics'],
    ['action-statistics', 'Action statistics'],
    ['user-statistics', 'User statistics'],
    ['home', 'Internet standards dashboard'],
    ['demo', 'Demo'],
    ['settings/notifications', 'Account settings'],
    ['settings/web_metrics', 'Account settings'],
    ['settings/mail_metrics', 'Account settings'],
    ['account', 'Account Security'],
    ['account/email', 'Email Addresses'],
    ['account/password/change', 'Change Password'],
    ['account/2fa', 'Two-Factor Authentication'],
    ['account/providers', 'Connected Providers'],
  ]) {
    await page.goto(`${baseURL}/${path}?skin=internetnl&mode=dark`)
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    console.log(`${path}: production route passed.`)
  }
  authenticated = false
  for (const path of [
    'home',
    'demo',
    'signup',
    'unsubscribe',
    'account/login',
    'account/login/code',
    'account/login/code/confirm',
    'account/password/reset',
    'account/password/reset/confirm',
    'account/password/reset/complete',
    'account/verify-email',
    'account/verify-email/invalid-key',
    'account/provider/callback?error=access_denied',
  ]) {
    await page.goto(`${baseURL}/${path}`)
    await expect(page.locator('h1')).toBeVisible()
    console.log(`${path}: public production route passed.`)
  }
  expect(errors).toEqual([])
  console.log('Production overview reload passed; no browser errors.')
} finally {
  await browser?.close()
  server.kill('SIGTERM')
}
