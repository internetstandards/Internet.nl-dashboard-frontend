import {afterEach, expect, it} from 'vitest'
import i18n, {activateLocale, dateLocales} from '@/i18n'

afterEach(async () => { await activateLocale('en') })

it('keeps the most recent language choice when an earlier download finishes later', async () => {
  const first = activateLocale('fr')
  await activateLocale('en')
  expect(await first).toBe(false)
  expect(i18n.global.locale).toBe('en')
})

it.each([
  ['nl', 'nl'], ['de', 'de'], ['fr', 'fr'], ['pt', 'pt'], ['dk', 'da'], ['cz', 'cs'],
])('loads the translations and matching date format for %s', async (locale, language) => {
  expect(await activateLocale(locale)).toBe(true)
  expect(i18n.global.locale).toBe(locale)
  expect(i18n.global.te('home.page.title', locale)).toBe(true)
  expect(dateLocales[locale].code).toBe(language)
  expect(document.documentElement.lang).toBe(language)
})

it('ignores unknown persisted languages', async () => {
  expect(await activateLocale('unknown')).toBe(false)
  expect(i18n.global.locale).toBe('en')
})
