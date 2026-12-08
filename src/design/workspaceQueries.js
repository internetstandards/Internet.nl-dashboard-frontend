import { computed, toValue } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useDisplay } from 'vuetify'
import { dashboardStore } from '@/dashboardStore'
import http from '@/httpclient'

export const accountQueryKey = (accountId, ...parts) => ['design', 'accounts', accountId, ...parts]
export function useAccountQuery(name, path, { admin = false, params, ...options } = {}) {
  const dashboard = dashboardStore()
  return useQuery({
    queryKey: computed(() =>
      accountQueryKey(dashboard.user.account_id, toValue(name), toValue(params) || {}),
    ),
    enabled: computed(
      () =>
        dashboard.user.is_authenticated &&
        dashboard.user.account_id != null &&
        (!admin || dashboard.user.is_superuser),
    ),
    queryFn: async ({ signal }) =>
      (await http.get(toValue(path), { signal, params: toValue(params) })).data,
    ...options,
  })
}
export function useAdminAccounts() {
  return useAccountQuery('admin-accounts', '/api/v1/admin/accounts', { admin: true })
}
export function useMobileTableHeaders(label, breakpoint = 650) {
  const { width } = useDisplay()
  // Vuetify's mobile row contains sorting controls, rather than column headings.
  return computed(() =>
    width.value < breakpoint ? { tag: 'td', 'aria-label': toValue(label) } : undefined,
  )
}
export function dateTime(value, locale = 'en') {
  const date = new Date(value)
  if (!value || Number.isNaN(date.valueOf())) return '—'
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
export function duration(value) {
  const seconds = Math.max(0, Math.floor((Number(value) || 0) / 1000))
  const parts = [
    [86400, 'd'],
    [3600, 'h'],
    [60, 'm'],
    [1, 's'],
  ]
  let remainder = seconds
  return (
    parts
      .map(([size, suffix]) => {
        const count = Math.floor(remainder / size)
        remainder %= size
        return count ? `${count}${suffix}` : ''
      })
      .filter(Boolean)
      .slice(0, 2)
      .join(' ') || '0s'
  )
}
export function scanDuration(scan) {
  const elapsed = new Date(scan.finished_on) - new Date(scan.started_on)
  return duration(
    scan.finished_on && scan.started_on && Number.isFinite(elapsed) ? elapsed : scan.runtime,
  )
}
export function safeWebUrl(value) {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}
