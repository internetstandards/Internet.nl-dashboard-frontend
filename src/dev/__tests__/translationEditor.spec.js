// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import { createMemoryHistory, createRouter } from 'vue-router'
import { translationEditorPlugin } from '../../../vite.translation-editor'
import { pageTranslationEntries, setupPageTranslationKeyCollector } from '../translationKeyCollector'

it('collects native, fallback and missing keys from the dashboard Vue I18n instance', async () => {
  const i18n = createI18n({
    locale: 'nl',
    fallbackLocale: 'en',
    silentFallbackWarn: true,
    messages: { nl: { title: 'Welkom' }, en: { subtitle: 'A dashboard' } },
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/home', '/tour'].map(path => ({ path, component: {} })),
  })
  setupPageTranslationKeyCollector(i18n.global, router)
  await router.push('/home')

  expect(i18n.global.t('title')).toBe('Welkom')
  expect(i18n.global.t('subtitle')).toBe('A dashboard')
  expect(i18n.global.t('missing')).toBe('missing')
  await Promise.resolve()

  expect(pageTranslationEntries.value).toMatchObject([
    { key: 'missing', source: 'missing' },
    { key: 'subtitle', source: 'fallback', sourceLocale: 'en', value: 'A dashboard' },
    { key: 'title', source: 'native', sourceLocale: 'nl', value: 'Welkom' },
  ])

  await router.push('/tour')
  expect(pageTranslationEntries.value).toHaveLength(0)
  await router.push('/home')
  expect(pageTranslationEntries.value).toHaveLength(3)
  i18n.global.locale = 'en'
  i18n.global.t('subtitle')
  await Promise.resolve()
  expect(pageTranslationEntries.value).toMatchObject([{ key: 'subtitle', source: 'native', sourceLocale: 'en' }])
})

it('serializes locale writes and registers a new key in the BabelEdit project', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dashboard-translation-editor-'))
  try {
    const localeFile = join(directory, 'en.json')
    const projectFile = join(directory, 'dashboard-frontend.babel')
    const metadata = await readFile(new URL('../../locales/dashboard-frontend.babel', import.meta.url), 'utf8')
    await writeFile(localeFile, '{\n\t"home": {\n\t\t"page": {\n\t\t\t"title": "Dashboard"\n\t\t}\n\t}\n}\n')
    await writeFile(projectFile, metadata)
    let middleware
    translationEditorPlugin(directory).configureServer({ middlewares: { use: handler => { middleware = handler } } })

    const key = 'home.page.verified_translation_key'
    async function request(method, body) {
      const request = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), {
        method,
        url: `/__translation-editor/key?${new URLSearchParams({ key })}`,
        socket: { remoteAddress: '127.0.0.1' },
        headers: { host: 'localhost:5173', 'content-type': 'application/json' },
      })
      const response = { statusCode: 0, setHeader() {}, end(contents) { this.body = JSON.parse(contents) } }
      await middleware(request, response)
      return response
    }

    const catalog = await request('GET')
    const [locale] = catalog.body.locales
    expect(locale).toMatchObject({ locale: 'en', exists: false, value: '' })
    const results = await Promise.all(['One', 'Two'].map(value =>
      request('PUT', { key, locale: 'en', revision: locale.revision, value })))
    expect(results.map(result => result.statusCode).sort()).toEqual([200, 409])
    const saved = results.find(result => result.statusCode === 200).body
    expect(results.find(result => result.statusCode === 409).body.current).toEqual(saved)
    expect(JSON.parse(await readFile(localeFile, 'utf8')).home.page).toEqual({
      title: 'Dashboard', verified_translation_key: saved.value,
    })
    const updatedMetadata = await readFile(projectFile, 'utf8')
    expect(updatedMetadata).toContain('<name>verified_translation_key</name>')
    const addedConcept = /^\t{9}<concept_node>\n\t{10}<name>verified_translation_key<\/name>\n[\s\S]*?^\t{9}<\/concept_node>\n/m
    expect(updatedMetadata.replace(addedConcept, '')).toBe(metadata)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
