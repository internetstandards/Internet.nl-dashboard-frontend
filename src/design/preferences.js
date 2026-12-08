import { computed, inject, onScopeDispose, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { dashboardStore } from '@/dashboardStore'
import { updateQuery } from './urlState'

const contextKey = Symbol('design-preferences')
export function provideDesignPreferences() {
  const route = useRoute()
  const router = useRouter()
  const dashboard = dashboardStore()
  const { locale } = useI18n()
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem('internetnl:design-preferences') || '{}') || {}
  } catch {
    /* Storage is optional. */
  }
  const skin = ref(
    ['internetnl', 'neutral'].includes(route.query.skin)
      ? route.query.skin
      : ['internetnl', 'neutral'].includes(saved.skin)
        ? saved.skin
        : 'internetnl',
  )
  const choices = ['system', 'light', 'dark']
  const appearance = ref(
    choices.includes(route.query.mode)
      ? route.query.mode
      : choices.includes(saved.appearance || saved.mode)
        ? saved.appearance || saved.mode
        : 'system',
  )
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const systemDark = ref(media.matches)
  const updateSystem = (event) => {
    systemDark.value = event.matches
  }
  media.addEventListener('change', updateSystem)
  onScopeDispose(() => media.removeEventListener('change', updateSystem))
  const mode = computed(() =>
    appearance.value === 'system' ? (systemDark.value ? 'dark' : 'light') : appearance.value,
  )
  const themeName = computed(() =>
    skin.value === 'neutral'
      ? mode.value
      : mode.value === 'dark'
        ? 'internetnlDark'
        : 'internetnlLight',
  )
  watch(
    [skin, appearance],
    () => {
      try {
        localStorage.setItem(
          'internetnl:design-preferences',
          JSON.stringify({ skin: skin.value, appearance: appearance.value }),
        )
      } catch {
        /* Storage is optional. */
      }
    },
    { immediate: true },
  )
  watch(locale, (value) => dashboard.set_locale(value))
  function setLocale(value) {
    locale.value = value
    dashboard.set_locale(value)
  }
  watch([skin, appearance], () => {
    updateQuery(router, { skin: skin.value, mode: appearance.value })
  })
  watch(
    () => route.query,
    (query) => {
      if (['internetnl', 'neutral'].includes(query.skin)) skin.value = query.skin
      if (choices.includes(query.mode)) appearance.value = query.mode
      if ('demo' in query) updateQuery(router, { demo: undefined })
    },
    { immediate: true },
  )
  const value = { skin, appearance, mode, themeName, dashboard, setLocale }
  provide(contextKey, value)
  return value
}
export function useDesignPreferences() {
  return inject(contextKey)
}
export function errorMessage(error) {
  const data = error?.response?.data
  return (
    data?.detail ||
    data?.message ||
    error?.message ||
    'The request could not be completed. Please try again.'
  )
}
export function formatDate(value, locale = 'en') {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return ''
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
