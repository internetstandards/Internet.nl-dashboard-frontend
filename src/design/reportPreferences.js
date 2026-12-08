import { computed } from 'vue'
import defaults from './defaultReportPreferences.json'
import { useAccountQuery } from './workspaceQueries'

export function reportSettingsData(value) {
  // Deployed backends return an operation envelope; newer versions return
  // the settings directly. Keep this compatibility local to report settings.
  if (typeof value?.success !== 'boolean' && typeof value?.error !== 'boolean') return value
  if (value.error === true || value.success === false)
    throw new Error(value.message || 'Unable to load report preferences.')
  return value.data
}

export function reportPreferences(value) {
  value = reportSettingsData(value)
  if (!value || !Object.keys(value).length) return structuredClone(defaults)
  const saved = JSON.parse(JSON.stringify(value))
  return Object.fromEntries(
    Object.entries(defaults)
      .map(([key, entry]) => [key, { ...entry, ...saved[key] }])
      .concat(Object.entries(saved).filter(([key]) => !(key in defaults))),
  )
}
export function useReportPreferences() {
  const query = useAccountQuery('report-preferences', '/api/v1/settings/account/report', {
    select: reportSettingsData,
  })
  return { ...query, preferences: computed(() => reportPreferences(query.data.value)) }
}
