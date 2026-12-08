import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const spreadsheet = resolve(
  'public/static_frontend/sample_spreadsheets/microsoft_office_spreadsheet_with_example_data.xlsx',
)
async function openList(page) {
  await page.goto('/domains')
  await page.getByRole('button', { name: /^Browser uploads/ }).click()
  await expect(
    page.locator('.design-domain-cell').getByText('existing.nl', { exact: true }),
  ).toBeVisible()
  return (await (await page.request.get('/api/v1/urllists')).json()).lists.find(
    (list) => list.name === 'Browser uploads',
  )
}
async function listUpload(page) {
  const list = await openList(page)
  await page.getByRole('button', { name: 'More actions for Browser uploads' }).click()
  await page.getByRole('menuitem', { name: 'Upload a spreadsheet', exact: true }).click()
  return list
}
async function dropSpreadsheet(page) {
  const transfer = await page.evaluateHandle(
    ({ bytes }) => {
      const file = new File(
        [Uint8Array.from(atob(bytes), (character) => character.charCodeAt(0))],
        'example.xlsx',
        { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      )
      const data = new DataTransfer()
      data.items.add(file)
      return data
    },
    { bytes: readFileSync(spreadsheet).toString('base64') },
  )
  const zone = page.locator('.design-file-drop')
  await zone.dispatchEvent('dragover', { dataTransfer: transfer })
  await expect(zone).toHaveClass(/is-dragging/)
  await zone.dispatchEvent('drop', { dataTransfer: transfer })
  await expect(zone).not.toHaveClass(/is-dragging/)
  await transfer.dispose()
}
async function checkFile(page, endpoint, file = spreadsheet, drop = false, review = true) {
  if (drop) await dropSpreadsheet(page)
  else await page.getByLabel('Spreadsheet file', { exact: true }).setInputFiles(file)
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === endpoint,
  )
  await page.getByRole('dialog').getByRole('button', { name: 'Check domains', exact: true }).click()
  const response = await responsePromise
  expect(response.status(), await response.text()).toBe(202)
  expect(response.request().headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/)
  expect(response.request().postDataBuffer().includes(Buffer.from('name="file"; filename='))).toBe(
    true,
  )
  const batch = await response.json()
  const progress = page.getByRole('dialog').locator('.design-batch')
  if (review)
    await expect(
      progress.getByRole('button', { name: 'Resolve and add valid domains', exact: true }),
    ).toBeEnabled()
  expect(batch.id).toBeGreaterThan(0)
  return { batch, progress }
}
async function complete(progress) {
  await progress.getByRole('button', { name: 'Resolve and add valid domains', exact: true }).click()
  await expect(progress.getByRole('status')).toContainText('Import completed.')
}
async function contents(page, id) {
  return (await (await page.request.get(`/api/v1/urllists/${id}/urls`)).json()).urls
}

test.beforeEach(async ({ page }, info) => {
  await page.route('https://matomo.internet.nl/**', (route) => route.abort())
  await page.goto('/account/login')
  await page.locator('#login-identifier').fill(`browser-${info.title.split(' ')[0]}`)
  await page.locator('#login-password').fill('browser-test-password')
  await page.locator('form').getByRole('button', { name: 'Login', exact: true }).click()
  await expect(page).toHaveURL(/\/domains(?:\?|$)/)
})

test('picker uploads the example spreadsheet with real multipart parsing and requires confirmation', async ({
  page,
}) => {
  await page.goto('/domains/upload')
  const { batch, progress } = await checkFile(page, '/api/v1/urllists/import-spreadsheets')
  expect(
    (await (await page.request.get(`/api/v1/urllists/domain-batches/${batch.id}`)).json()).counts
      .added ?? 0,
  ).toBe(0)
  await complete(progress)
  const completed = await (
    await page.request.get(`/api/v1/urllists/domain-batches/${batch.id}`)
  ).json()
  expect(completed.status).toBe('completed')
  expect(completed.counts.added).toBeGreaterThan(0)
  await expect(
    progress.getByRole('link', { name: `Open ${completed.lists[0].name}`, exact: true }),
  ).toBeVisible()
})

test('drop accepts XLSX and restores pending import history after reload', async ({ page }) => {
  await page.goto('/domains/upload')
  const { batch } = await checkFile(page, '/api/v1/urllists/import-spreadsheets', spreadsheet, true)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: /example.xlsx/ }).click()
  const progress = page.locator('.design-batch')
  await complete(progress)
  expect(
    (await (await page.request.get(`/api/v1/urllists/domain-batches/${batch.id}`)).json()).status,
  ).toBe('completed')
})

test('list uploads retain existing domains and tags', async ({ page }) => {
  const list = await listUpload(page)
  const { progress } = await checkFile(
    page,
    `/api/v1/urllists/${list.id}/spreadsheets`,
    spreadsheet,
    true,
  )
  await complete(progress)
  const urls = await contents(page, list.id)
  expect(urls.map((url) => url.url)).toContain('existing.nl')
  expect(urls).toHaveLength(3)
})

test('corrections preserve duplicate-aware capacity, input order and tags', async ({ page }) => {
  const list = await listUpload(page)
  const { progress } = await checkFile(page, `/api/v1/urllists/${list.id}/spreadsheets`, {
    name: 'corrections.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Domain,Tags\nexisting.nl,keep\nz.nl,first\nbroken,corrected\na.nl,later\nb.nl,later\ndiscard-me,discard\n',
    ),
  })
  await expect(progress.getByText(/3 new domains, with 2 places available/)).toBeVisible()
  await progress.getByRole('textbox', { name: 'Domain for row 4', exact: true }).fill('second.nl')
  await progress.getByRole('textbox', { name: 'Domain for row 7', exact: true }).fill('')
  await expect(
    progress.getByRole('button', { name: 'Resolve and add valid domains', exact: true }),
  ).toBeDisabled()
  await progress.getByRole('button', { name: 'Check corrections', exact: true }).click()
  await complete(progress)
  const urls = await contents(page, list.id)
  expect(urls.map((url) => url.url)).toEqual(
    expect.arrayContaining(['existing.nl', 'z.nl', 'second.nl']),
  )
  expect(urls).toHaveLength(3)
  expect(urls.find((url) => url.url === 'second.nl').tags).toContain('corrected')
})

test('text sends over 500 domains as JSON and filters paginated rejections locally', async ({
  page,
}) => {
  const list = await openList(page)
  await page.getByRole('button', { name: 'Add domains', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const input = Array.from({ length: 501 }, (_, index) => `d${index}.example.nl`).join('\n')
  await dialog.getByRole('textbox', { name: 'Domain names', exact: true }).fill(input)
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === `/api/v1/urllists/${list.id}/urls`,
  )
  await dialog.getByRole('button', { name: 'Check domains', exact: true }).click()
  const response = await responsePromise
  expect(response.status()).toBe(202)
  expect(response.request().headers()['content-type']).toContain('application/json')
  expect(response.request().postDataJSON()).toEqual({ raw_urls: input })
  const progress = dialog.locator('.design-batch')
  await expect(
    progress.getByRole('button', { name: 'Resolve and add valid domains', exact: true }),
  ).toBeEnabled()
  await complete(progress)
  const urls = await contents(page, list.id)
  expect(urls.map((url) => url.url)).toEqual(
    expect.arrayContaining(['existing.nl', 'd0.example.nl', 'd1.example.nl']),
  )
  expect(urls).toHaveLength(3)
  const requests = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('/rejections')) requests.push(request.url())
  })
  const filter = progress.getByRole('textbox', { name: 'Filter rejected rows', exact: true })
  await expect(progress.locator('.design-corrections tbody tr')).toHaveCount(20)
  await filter.fill('d500.example.nl')
  await expect(progress.locator('.design-corrections tbody tr')).toHaveCount(1)
  await expect(
    progress.getByRole('textbox', { name: 'Domain for row 501', exact: true }),
  ).toHaveValue('d500.example.nl')
  await filter.fill('')
  await progress.getByRole('button', { name: 'Next rows', exact: true }).click()
  await expect(
    progress.getByRole('textbox', { name: 'Domain for row 23', exact: true }),
  ).toBeVisible()
  expect(requests).toEqual([])
})

test('failure displays an unreadable file and accepts a new upload on the same page', async ({
  page,
}) => {
  await page.goto('/domains/upload')
  await checkFile(
    page,
    '/api/v1/urllists/import-spreadsheets',
    {
      name: 'unreadable.xlsx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('not a spreadsheet'),
    },
    false,
    false,
  )
  await expect(page.getByRole('dialog')).toContainText('The spreadsheet could not be read')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Import spreadsheet', exact: true }).click()
  const { progress } = await checkFile(page, '/api/v1/urllists/import-spreadsheets')
  await expect(
    progress.getByRole('button', { name: 'Resolve and add valid domains', exact: true }),
  ).toBeEnabled()
})

test('cancel stops a reviewed import and history retains the cancellation', async ({ page }) => {
  const list = await listUpload(page)
  const { batch, progress } = await checkFile(page, `/api/v1/urllists/${list.id}/spreadsheets`)
  await progress.getByRole('button', { name: 'Cancel import', exact: true }).click()
  await expect(progress.getByRole('status')).toContainText('Import cancelled.')
  expect((await contents(page, list.id)).map((url) => url.url)).toEqual(['existing.nl'])
  expect(
    (await (await page.request.get(`/api/v1/urllists/domain-batches/${batch.id}`)).json()).status,
  ).toBe('cancelled')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.goto('/domains')
  await page.getByRole('button', { name: /microsoft_office_spreadsheet/ }).click()
  await expect(page.locator('.design-batch').getByRole('status')).toContainText('Import cancelled.')
})

test('stalled worker history has indeterminate progress and can be cancelled', async ({ page }) => {
  await page.getByRole('button', { name: /stalled.csv/ }).click()
  const progress = page.locator('.design-batch')
  await expect(progress.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await progress.getByRole('button', { name: 'Cancel import', exact: true }).click()
  await expect(progress.getByRole('status')).toContainText('Import cancelled.')
  await expect(progress.getByRole('button', { name: 'Resume import' })).toHaveCount(0)
})

test('overwrite requires confirmation, replaces contents, and keeps domain loading local', async ({
  page,
}) => {
  const list = await listUpload(page)
  const { progress } = await checkFile(page, `/api/v1/urllists/${list.id}/spreadsheets`, {
    name: 'replacement.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Domain,Tags\nexisting.nl,incoming\nz.nl,one\na.nl,two\n'),
  })
  const toggle = progress.getByLabel('Replace this list instead of adding to it', { exact: true })
  await toggle.check()
  await expect(progress.getByRole('button', { name: 'Replace list', exact: true })).toBeDisabled()
  await progress
    .getByRole('textbox', { name: 'Type overwrite to confirm', exact: true })
    .fill('wrong')
  await expect(progress.getByRole('button', { name: 'Replace list', exact: true })).toBeDisabled()
  await progress
    .getByRole('textbox', { name: 'Type overwrite to confirm', exact: true })
    .fill('overwrite')
  await progress.getByRole('button', { name: 'Replace list', exact: true }).click()
  await expect(progress.getByRole('status')).toContainText('List replaced. 3 domains added.')
  const urls = await contents(page, list.id)
  expect(urls.map((url) => url.url)).toEqual(
    expect.arrayContaining(['existing.nl', 'z.nl', 'a.nl']),
  )
  expect(urls.find((url) => url.url === 'existing.nl').tags).toEqual(['incoming'])
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(
    page.locator('.design-domain-cell').getByText('remove.nl', { exact: true }),
  ).toHaveCount(0)
  await expect(
    page.locator('.design-domain-cell').getByText('existing.nl', { exact: true }),
  ).toBeVisible()
})
