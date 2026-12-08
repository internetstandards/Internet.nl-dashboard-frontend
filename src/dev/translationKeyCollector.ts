import { readonly, shallowRef, watch } from 'vue'
import type { VueI18n } from 'vue-i18n'
import type { Router } from 'vue-router'

export type PageTranslationSource = 'native' | 'fallback' | 'missing'

export interface PageTranslationEntry {
  key: string
  source: PageTranslationSource
  sourceLocale?: string
  value: string
}

const activePath = shallowRef('/')
const activeLocale = shallowRef('en')
const activeEntries = shallowRef<PageTranslationEntry[]>([])

export const pageTranslationPath = readonly(activePath)
export const pageTranslationLocale = readonly(activeLocale)
export const pageTranslationEntries = readonly(activeEntries)

export function setupPageTranslationKeyCollector(i18n: VueI18n, router: Router) {
  const entriesByPage = new Map<string, Map<string, PageTranslationEntry>>()
  let pageEntries = new Map<string, PageTranslationEntry>()
  let publishQueued = false

  function publish() {
    activeEntries.value = [...pageEntries.values()].sort((left, right) => left.key.localeCompare(right.key))
  }

  watch([() => router.currentRoute.value.path, () => i18n.locale], ([path, locale]) => {
    activePath.value = path
    activeLocale.value = locale
    const page = JSON.stringify([path, locale])
    pageEntries = entriesByPage.get(page) ?? new Map()
    entriesByPage.set(page, pageEntries)
    publish()
  }, { immediate: true, flush: 'sync' })

  function record(key: string, value: unknown, sourceLocale?: string) {
    if (!key) return

    const source = sourceLocale === i18n.locale ? 'native' : sourceLocale ? 'fallback' : 'missing'
    const preview = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
    pageEntries.set(key, { key, source, sourceLocale, value: preview })
    if (publishQueued) return

    publishQueued = true
    queueMicrotask(() => {
      publishQueued = false
      publish()
    })
  }

  function sourceLocale(key: string) {
    if (i18n.te(key, i18n.locale)) return i18n.locale
    const fallback = i18n.fallbackLocale
    if (typeof fallback === 'string' && i18n.te(key, fallback)) return fallback
  }

  const previousPostTranslation = i18n.postTranslation
  i18n.postTranslation = (value, key) => {
    const translated = previousPostTranslation ? previousPostTranslation(value, key) : value
    record(key, translated, sourceLocale(key))
    return translated
  }

  // vue-i18n skips postTranslation when a key is absent from every locale in the fallback chain.
  const previousMissing = i18n.missing
  i18n.missing = (locale, key, instance, type) => {
    const value = previousMissing?.(locale, key, instance, type)
    if (type === 'translate' && !sourceLocale(key)) record(key, value ?? key)
    return value
  }
}
