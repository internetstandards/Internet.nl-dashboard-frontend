import { createI18n } from 'vue-i18n'
import nl from './locales/nl.json'
import workspace from './locales/workspace.nl.json'
import pages from './locales/pages.nl.json'
import {
  authentication as englishAuthentication,
  account as englishAccount,
  home as englishHome,
  tour as englishTour,
  signup as englishSignup,
  mail as englishMail,
  scanmonitor as englishScanmonitor,
} from '@/locales/en.json'
import englishMessages from '@/locales/en.json'
const english = {
  authentication: englishAuthentication,
  account: englishAccount,
  home: englishHome,
  tour: englishTour,
  signup: englishSignup,
  mail: englishMail,
  'public-reports': englishMessages['public-reports'],
  scanmonitor: englishScanmonitor,
}
import {
  authentication as dutchAuthentication,
  account as dutchAccount,
  home as dutchHome,
  tour as dutchTour,
  signup as dutchSignup,
  mail as dutchMail,
  scanmonitor as dutchScanmonitor,
} from '@/locales/nl.json'
import dutchMessages from '@/locales/nl.json'
const dutch = {
  authentication: dutchAuthentication,
  account: dutchAccount,
  home: dutchHome,
  tour: dutchTour,
  signup: dutchSignup,
  mail: dutchMail,
  'public-reports': dutchMessages['public-reports'],
  scanmonitor: dutchScanmonitor,
}
function flatten(source, prefix = '', result = {}) {
  for (const [key, value] of Object.entries(source)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') result[path] = value
    else if (value && typeof value === 'object') flatten(value, path, result)
  }
  return result
}

export function createDesignI18n(locale = 'en') {
  const messages = { ...nl, ...workspace, ...pages }
  return createI18n({
    legacy: false,
    locale: locale === 'nl' ? 'nl' : 'en',
    fallbackLocale: 'en',
    warnHtmlMessage: false,
    // English source strings are flat keys, including punctuation.
    messageResolver: (messages, key) =>
      Object.prototype.hasOwnProperty.call(messages, key) ? messages[key] : null,
    messages: {
      en: {
        ...flatten(english),
        ...Object.fromEntries(Object.keys(messages).map((key) => [key, key])),
      },
      nl: { ...flatten(dutch), ...messages },
    },
  })
}
