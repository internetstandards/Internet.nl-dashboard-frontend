import {createI18n} from 'vue-i18n'
import {enGB} from 'date-fns/locale/en-GB'
import en from './locales/en.json'

const i18n = createI18n({
  locale: 'en',
  warnHtmlMessage: false,
  fallbackLocale: 'en',
  messages: {en},
})

export const dateLocales = {en: enGB}

const loadDates = {
  nl: () => import('date-fns/locale/nl'),
  fr: () => import('date-fns/locale/fr'),
  de: () => import('date-fns/locale/de'),
  pt: () => import('date-fns/locale/pt'),
  dk: () => import('date-fns/locale/da'),
  cz: () => import('date-fns/locale/cs'),
}
const messages = import.meta.glob(['./locales/*.json', '!./locales/en.json'], {import: 'default'})
let latestRequest = 0

export async function activateLocale(locale) {
  const request = ++latestRequest
  if (!Object.hasOwn(dateLocales, locale)) {
    if (!Object.hasOwn(loadDates, locale)) return false
    try {
      const [translations, dates] = await Promise.all([
        messages[`./locales/${locale}.json`](),
        loadDates[locale](),
      ])
      i18n.global.setLocaleMessage(locale, translations)
      dateLocales[locale] = dates.default
    } catch (error) {
      console.error('Unable to load locale', locale, error)
      return false
    }
  }

  // A later language selection may have finished while this download was in flight.
  if (request !== latestRequest) return false
  i18n.global.locale = locale
  document.documentElement.lang = {dk: 'da', cz: 'cs'}[locale] ?? locale
  return true
}

export default i18n
